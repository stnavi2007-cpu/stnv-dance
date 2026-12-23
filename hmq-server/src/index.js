// 百万石クエスト サーバー（2026-12-23 たけさん「サーバー作るぞ」）
// Worker（入口）→ Durable Object「HmqDB」（SQLite 1つ）で全員の記録を持つ。
// uid＝人の番号（果たし状のリンクなどで人に見えることがある）／key＝本人だけが持つ合言葉（スマホの中だけ）。
// 記録を書きかえる操作は uid と key が合っているときだけ通す。
import { DurableObject } from "cloudflare:workers";

const ORIGINS = ["https://www.stnv-dance.com", "https://stnv-dance.com", "https://stnavi2007-cpu.github.io"];
const cors = (req) => {
  const o = req.headers.get("Origin") || "";
  const ok = ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return {
    "Access-Control-Allow-Origin": ok ? o : ORIGINS[0],
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
};

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return new Response("hmq-server", { headers: cors(req) });
    let body = null;
    if (req.method === "POST") {
      const t = await req.text();
      if (t.length > 20000) return json(req, { ok: 0, err: "big" }, 413);
      try { body = JSON.parse(t || "{}"); } catch { return json(req, { ok: 0, err: "json" }, 400); }
    }
    const stub = env.DB.get(env.DB.idFromName("main"));
    const res = await stub.api(url.pathname.slice(5), Object.fromEntries(url.searchParams), body);
    return json(req, res, res && res.status ? res.status : 200);
  },
};
const json = (req, o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(req) } });

const S = (v, n = 40) => String(v == null ? "" : v).slice(0, n);
const N = (v, lo, hi) => { v = Number(v); if (!Number.isFinite(v)) return null; return Math.min(hi, Math.max(lo, v)); };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

async function sha(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export class HmqDB extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users(uid TEXT PRIMARY KEY, kh TEXT, name TEXT, kouka TEXT, age INT, g TEXT, inv_by TEXT, created INT);
      CREATE UNIQUE INDEX IF NOT EXISTS users_name ON users(name);
      CREATE TABLE IF NOT EXISTS stats(uid TEXT, season TEXT, koku REAL, quiz INT, battle INT, updated INT, PRIMARY KEY(uid,season));
      CREATE TABLE IF NOT EXISTS kentei(uid TEXT, kdate TEXT, score INT, n INT, PRIMARY KEY(uid,kdate));
      CREATE TABLE IF NOT EXISTS days(uid TEXT, day TEXT, PRIMARY KEY(uid,day));
      CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, kind TEXT, body TEXT, created INT);
      CREATE INDEX IF NOT EXISTS inbox_uid ON inbox(uid);
      CREATE TABLE IF NOT EXISTS credited(uid TEXT PRIMARY KEY, inviter TEXT, at INT);
      CREATE TABLE IF NOT EXISTS tkkill(uid TEXT PRIMARY KEY, at INT);
      CREATE TABLE IF NOT EXISTS shobu(uid TEXT, day TEXT, pts INT, PRIMARY KEY(uid,day));
    `);
  }
  one(q, ...a) { const r = this.sql.exec(q, ...a).toArray(); return r[0] || null; }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }

  async auth(b) {
    const uid = S(b && b.uid, 40), key = S(b && b.key, 80);
    if (uid.length < 8 || key.length < 16) return null;
    const u = this.one("SELECT * FROM users WHERE uid=?", uid);
    if (!u || u.kh !== (await sha(uid + ":" + key))) return null;
    return u;
  }

  async api(path, q, b) {
    try {
      switch (path) {
        case "time": return { ok: 1, now: Date.now() };
        case "name": { const n = S(q.name, 12).trim(); const u = n && this.one("SELECT uid FROM users WHERE name=?", n); return { ok: 1, taken: !!(u && u.uid !== S(q.uid)) }; }
        case "reg": return await this.reg(b);
        case "sync": return await this.sync(b);
        case "kentei": return await this.kentei(b);
        case "shobu": { const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 }; const d = S(b.day, 10), p = N(b.pts, 0, 100000); if (!DAY.test(d) || p == null) return { ok: 0, err: "bad", status: 400 }; this.sql.exec("INSERT OR IGNORE INTO shobu VALUES(?,?,?)", u.uid, d, Math.round(p)); return { ok: 1 }; }
        case "rank": return this.rank(q);
        case "send": return this.send(b);
        case "inbox": return await this.inbox(b);
        case "tkkill": { const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 }; this.sql.exec("INSERT OR IGNORE INTO tkkill VALUES(?,?)", u.uid, Date.now()); return { ok: 1 }; }
        default: return { ok: 0, err: "path", status: 404 };
      }
    } catch (e) { return { ok: 0, err: "server", msg: String(e && e.message || e).slice(0, 120), status: 500 }; }
  }

  // 登録・名前/校下の変更：はじめての uid は key を覚える。名前は全員でかぶらないように
  async reg(b) {
    const uid = S(b.uid, 40), key = S(b.key, 80), name = S(b.name, 12).trim();
    if (uid.length < 8 || key.length < 16 || !name) return { ok: 0, err: "bad", status: 400 };
    const kh = await sha(uid + ":" + key);
    const cur = this.one("SELECT * FROM users WHERE uid=?", uid);
    if (cur && cur.kh !== kh) return { ok: 0, err: "auth", status: 401 };
    const other = this.one("SELECT uid FROM users WHERE name=?", name);
    if (other && other.uid !== uid) return { ok: 0, taken: 1 };
    const kouka = S(b.kouka, 20), age = N(b.age, 0, 120) || 0, g = S(b.g, 4);
    if (cur) this.sql.exec("UPDATE users SET name=?,kouka=?,age=?,g=? WHERE uid=?", name, kouka, age, g, uid);
    else {
      const inv = S(b.invBy, 40);
      const okInv = inv && inv !== uid && this.one("SELECT uid FROM users WHERE uid=?", inv) ? inv : null;
      this.sql.exec("INSERT INTO users VALUES(?,?,?,?,?,?,?,?)", uid, kh, name, kouka, age, g, okInv, Date.now());
    }
    return { ok: 1 };
  }

  // 毎日の記録：今季の石高・クイズ番付の点・札バトルの勝ち数と、遊んだ日
  async sync(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    const season = S(b.season, 8), day = S(b.day, 10);
    if (!season || !DAY.test(day)) return { ok: 0, err: "bad", status: 400 };
    const koku = N(b.koku, 0, 1e7) ?? 0, quiz = N(b.quiz, 0, 1e7) ?? 0, battle = N(b.battle, 0, 1e5) ?? 0;
    this.sql.exec("INSERT INTO stats VALUES(?,?,?,?,?,?) ON CONFLICT(uid,season) DO UPDATE SET koku=excluded.koku,quiz=excluded.quiz,battle=excluded.battle,updated=excluded.updated",
      u.uid, season, koku, Math.round(quiz), Math.round(battle), Date.now());
    if (b.kouka && S(b.kouka, 20) !== u.kouka) this.sql.exec("UPDATE users SET kouka=? WHERE uid=?", S(b.kouka, 20), u.uid);
    this.sql.exec("INSERT OR IGNORE INTO days VALUES(?,?)", u.uid, day);
    // 援軍：さそわれて来た人が合計3日遊んだら、さそった人に1回だけ知らせる
    if (u.inv_by && !this.one("SELECT uid FROM credited WHERE uid=?", u.uid)) {
      const n = this.one("SELECT COUNT(*) AS n FROM days WHERE uid=?", u.uid).n;
      if (n >= 3) {
        this.sql.exec("INSERT INTO credited VALUES(?,?,?)", u.uid, u.inv_by, Date.now());
        this.sql.exec("INSERT INTO inbox(uid,kind,body,created) VALUES(?,?,?,?)", u.inv_by, "inv", JSON.stringify({ name: u.name, kouka: u.kouka }), Date.now());
      }
    }
    return { ok: 1 };
  }

  async kentei(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    const kd = S(b.kdate, 10), sc = N(b.score, 0, 3000), kn = N(b.n, 0, 30) || 0;
    if (!DAY.test(kd) || sc == null) return { ok: 0, err: "bad", status: 400 };
    this.sql.exec("INSERT OR IGNORE INTO kentei VALUES(?,?,?,?)", u.uid, kd, Math.round(sc * 10) / 10, kn); // 1回目の点だけ
    return { ok: 1 };
  }

  // 番付：上位50人と自分の順位、校下の合計・平均
  rank(q) {
    const season = S(q.season, 8), uid = S(q.uid, 40), kd = S(q.kdate, 10);
    const top = (col) => this.all(`SELECT u.name,u.kouka,s.${col} AS v FROM stats s JOIN users u ON u.uid=s.uid WHERE s.season=? AND s.${col}>0 ORDER BY s.${col} DESC, s.updated ASC LIMIT 50`, season);
    const myRank = (col) => {
      const me = this.one(`SELECT ${col} AS v FROM stats WHERE uid=? AND season=?`, uid, season);
      if (!me || !(me.v > 0)) return null;
      return { v: me.v, rank: this.one(`SELECT COUNT(*)+1 AS r FROM stats WHERE season=? AND ${col}>?`, season, me.v).r };
    };
    const ksum = this.all("SELECT u.kouka AS kouka, SUM(s.koku) AS sum, COUNT(*) AS n FROM stats s JOIN users u ON u.uid=s.uid WHERE s.season=? AND s.koku>0 GROUP BY u.kouka ORDER BY sum DESC", season);
    const players = this.one("SELECT COUNT(*) AS n FROM stats WHERE season=?", season).n;
    const out = { ok: 1, season, players, koku: top("koku"), quiz: top("quiz"), battle: top("battle"), kouka: ksum,
      me: uid ? { koku: myRank("koku"), quiz: myRank("quiz"), battle: myRank("battle") } : null,
      tkkill: this.one("SELECT COUNT(*) AS n FROM tkkill").n };
    const myk = S(q.kouka, 20);
    if (myk) out.mates = this.all("SELECT u.name, s.koku AS v FROM stats s JOIN users u ON u.uid=s.uid WHERE s.season=? AND u.kouka=? AND u.uid<>? ORDER BY s.koku DESC LIMIT 60", season, myk, uid);
    const sd = S(q.sday, 10);
    if (DAY.test(sd)) out.shobu = { day: sd, pts: this.all("SELECT pts FROM shobu WHERE day=? AND uid<>? ORDER BY pts DESC LIMIT 1000", sd, uid).map((r) => r.pts) };
    if (DAY.test(kd)) {
      out.kentei = {
        n: this.one("SELECT COUNT(*) AS n FROM kentei WHERE kdate=?", kd).n,
        top: this.all("SELECT u.name,u.kouka,k.score AS v,k.n AS n FROM kentei k JOIN users u ON u.uid=k.uid WHERE k.kdate=? ORDER BY k.score DESC LIMIT 50", kd),
        kouka: this.all("SELECT u.kouka AS kouka, AVG(k.score) AS avg, COUNT(*) AS n FROM kentei k JOIN users u ON u.uid=k.uid WHERE k.kdate=? GROUP BY u.kouka HAVING n>=5 ORDER BY avg DESC", kd),
      };
      const mine = uid && this.one("SELECT score FROM kentei WHERE uid=? AND kdate=?", uid, kd);
      if (mine) out.kentei.me = { v: mine.score, rank: this.one("SELECT COUNT(*)+1 AS r FROM kentei WHERE kdate=? AND score>?", kd, mine.score).r };
    }
    return out;
  }

  // 果たし状・札バトルの結果を、出した本人へ届ける（届け先 uid は果たし状のリンクに入っている）
  send(b) {
    const to = S(b.to, 40), kind = S(b.kind, 4);
    if (!["hs", "fb"].includes(kind) || !this.one("SELECT uid FROM users WHERE uid=?", to)) return { ok: 0, err: "bad", status: 400 };
    const body = JSON.stringify(b.body || {}).slice(0, 2000);
    const cnt = this.one("SELECT COUNT(*) AS n FROM inbox WHERE uid=?", to).n;
    if (cnt > 300) return { ok: 0, err: "full" };
    this.sql.exec("INSERT INTO inbox(uid,kind,body,created) VALUES(?,?,?,?)", to, kind, body, Date.now());
    return { ok: 1 };
  }

  async inbox(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    const rows = this.all("SELECT id,kind,body,created FROM inbox WHERE uid=? ORDER BY id LIMIT 100", u.uid);
    if (rows.length) this.sql.exec("DELETE FROM inbox WHERE uid=? AND id<=?", u.uid, rows[rows.length - 1].id);
    return { ok: 1, msgs: rows.map((r) => ({ kind: r.kind, at: r.created, body: JSON.parse(r.body) })) };
  }
}
