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
// 日本時間（2026-12-25 総チェック8班：日付はスマホの言う日ではなく、サーバーの時刻で決める）
const JST = () => new Date(Date.now() + 9 * 3600e3);
const jday = (off = 0) => new Date(Date.now() + 9 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
const clean = (v, n) => S(v, n).replace(/[<>"'&\u0000-\u001f]/g, "").trim();  // 名前・校下名に、画面を壊す記号を入れさせない
const KOKU_DAY = 2500;  // 1日にふやせる石の上限（ゲームの最大は荒山合戦の日の約1,800石）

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
        case "shobu": { const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 }; const d = S(b.day, 10), p = N(b.pts, 0, 100000); if (!DAY.test(d) || (d !== jday() && d !== jday(-1)) || p == null) return { ok: 0, err: "bad", status: 400 }; this.sql.exec("INSERT OR IGNORE INTO shobu VALUES(?,?,?)", u.uid, d, Math.round(p)); return { ok: 1 }; }
        case "rank": return this.rank(q);
        case "tick": return await this.tick(b);
        case "send": return await this.send(b);
        case "inbox": return await this.inbox(b);
        case "tkkill": { const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 }; this.sql.exec("INSERT OR IGNORE INTO tkkill VALUES(?,?)", u.uid, Date.now()); return { ok: 1 }; }
        default: return { ok: 0, err: "path", status: 404 };
      }
    } catch (e) { return { ok: 0, err: "server", msg: String(e && e.message || e).slice(0, 120), status: 500 }; }
  }

  // 登録・名前/校下の変更：はじめての uid は key を覚える。名前は全員でかぶらないように
  async reg(b) {
    const uid = S(b.uid, 40), key = S(b.key, 80), name = clean(b.name, 12);
    if (uid.length < 8 || key.length < 16 || !name) return { ok: 0, err: "bad", status: 400 };
    const kh = await sha(uid + ":" + key);
    const cur = this.one("SELECT * FROM users WHERE uid=?", uid);
    if (cur && cur.kh !== kh) return { ok: 0, err: "auth", status: 401 };
    const other = this.one("SELECT uid FROM users WHERE name=?", name);
    if (other && other.uid !== uid) return { ok: 0, taken: 1 };
    const kouka = clean(b.kouka, 20), age = N(b.age, 0, 120) || 0, g = clean(b.g, 4);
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
    const season = S(b.season, 8), day = jday();
    if (!season) return { ok: 0, err: "bad", status: 400 };
    const last = this.one("SELECT koku,updated FROM stats WHERE uid=? AND season=?", u.uid, season);
    if (last && Date.now() - last.updated < 20000) return { ok: 1, skip: 1 };  // 20秒に1回まで
    let koku = N(b.koku, 0, 1e7) ?? 0;const quiz = N(b.quiz, 0, 1e5) ?? 0, battle = N(b.battle, 0, 1e5) ?? 0;
    { const prev = last ? last.koku : 0, days = last ? Math.max(1, Math.ceil((Date.now() - last.updated) / 864e5)) : 1, mx = prev + KOKU_DAY * days; if (koku > mx) koku = mx; }  // 石の急なふえ方は上限で止める
    this.sql.exec("INSERT INTO stats VALUES(?,?,?,?,?,?) ON CONFLICT(uid,season) DO UPDATE SET koku=excluded.koku,quiz=excluded.quiz,battle=excluded.battle,updated=excluded.updated",
      u.uid, season, koku, Math.round(quiz), Math.round(battle), Date.now());
    if (b.kouka && clean(b.kouka, 20) !== u.kouka) this.sql.exec("UPDATE users SET kouka=? WHERE uid=?", clean(b.kouka, 20), u.uid);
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
    { const t = JST(), m = t.getUTCHours() * 60 + t.getUTCMinutes(); if (kd !== jday() || m < 20 * 60 || m > 20 * 60 + 40) return { ok: 0, err: "time", status: 400 }; }  // 検定はその日の20:00〜20:40だけ受け付ける
    this.sql.exec("INSERT OR IGNORE INTO kentei VALUES(?,?,?,?)", u.uid, kd, Math.round(sc * 10) / 10, kn); // 1回目の点だけ
    return { ok: 1 };
  }

  // 番付：全員分の集計は60秒に1回だけ作り直して覚えておく（開くたびに全員分を読まない＝無料枠の読み込みを使い切らない）
  build(season, kd, sd) {
    const key = season + "|" + kd + "|" + sd, now = Date.now();
    if (this.cache && this.cache.key === key && now - this.cache.at < 60000) return this.cache;
    const rows = this.all("SELECT s.uid,u.name,u.kouka,s.koku,s.quiz,s.battle,s.updated FROM stats s JOIN users u ON u.uid=s.uid WHERE s.season=?", season);
    const C = { key, at: now, season, players: rows.length, top: {}, rk: {}, kouka: [], mates: {} };
    for (const col of ["koku", "quiz", "battle"]) {
      const L = rows.filter((r) => r[col] > 0).sort((a, b) => b[col] - a[col] || a.updated - b.updated);
      C.top[col] = L.slice(0, 50).map((r) => ({ name: r.name, kouka: r.kouka, v: r[col] }));
      const m = {}; let prev = null, pos = 0; L.forEach((r, i) => { if (r[col] !== prev) { pos = i + 1; prev = r[col]; } m[r.uid] = { v: r[col], rank: pos }; }); C.rk[col] = m;
    }
    const K = {}; rows.forEach((r) => { if (!(r.koku > 0)) return; const k = (K[r.kouka] = K[r.kouka] || { kouka: r.kouka, sum: 0, n: 0, L: [] }); k.sum += r.koku; k.n++; k.L.push({ uid: r.uid, name: r.name, v: r.koku }); });
    C.kouka = Object.values(K).map(({ kouka, sum, n }) => ({ kouka, sum, n })).sort((a, b) => b.sum - a.sum);
    for (const k of Object.values(K)) C.mates[k.kouka] = k.L.sort((a, b) => b.v - a.v).slice(0, 61);
    if (DAY.test(kd)) {
      const kr = this.all("SELECT k.uid,u.name,u.kouka,k.score AS v,k.n AS n FROM kentei k JOIN users u ON u.uid=k.uid WHERE k.kdate=? ORDER BY k.score DESC", kd);
      const ka = {}; kr.forEach((r) => { const a = (ka[r.kouka] = ka[r.kouka] || { kouka: r.kouka, s: 0, n: 0 }); a.s += r.v; a.n++; });
      const km = {}; let prev = null, pos = 0; kr.forEach((r, i) => { if (r.v !== prev) { pos = i + 1; prev = r.v; } km[r.uid] = { v: r.v, rank: pos }; });
      C.kentei = { n: kr.length, top: kr.slice(0, 50).map(({ name, kouka, v, n }) => ({ name, kouka, v, n })), kouka: Object.values(ka).filter((a) => a.n >= 5).map((a) => ({ kouka: a.kouka, avg: a.s / a.n, n: a.n })).sort((a, b) => b.avg - a.avg), rk: km };
    }
    if (DAY.test(sd)) C.shobu = { day: sd, all: this.all("SELECT uid,pts FROM shobu WHERE day=? ORDER BY pts DESC LIMIT 2000", sd) };
    C.tkkill = this.one("SELECT COUNT(*) AS n FROM tkkill").n;
    this.cache = C; return C;
  }
  rank(q) {
    const season = S(q.season, 8), uid = S(q.uid, 40), kd = S(q.kdate, 10), sd = S(q.sday, 10), myk = S(q.kouka, 20);
    const C = this.build(season, DAY.test(kd) ? kd : "", DAY.test(sd) ? sd : "");
    const out = { ok: 1, season, players: C.players, koku: C.top.koku, quiz: C.top.quiz, battle: C.top.battle, kouka: C.kouka, tkkill: C.tkkill,
      me: uid ? { koku: C.rk.koku[uid] || null, quiz: C.rk.quiz[uid] || null, battle: C.rk.battle[uid] || null } : null };
    if (myk) out.mates = (C.mates[myk] || []).filter((x) => x.uid !== uid).slice(0, 60).map(({ name, v }) => ({ name, v }));
    if (C.shobu) out.shobu = { day: C.shobu.day, pts: C.shobu.all.filter((x) => x.uid !== uid).map((x) => x.pts) };
    if (C.kentei) { out.kentei = { n: C.kentei.n, top: C.kentei.top, kouka: C.kentei.kouka }; if (uid && C.kentei.rk[uid]) out.kentei.me = C.kentei.rk[uid]; }
    return out;
  }

  // まとめて1回：記録の送信（変わったときだけ）・番付の受け取り・届いた知らせの受け取りを1つの通信で（無料枠の回数を3分の1に：2026-12-25 MUSE第214回）
  async tick(b) {
    b = b || {};
    const out = { ok: 1, now: Date.now() };
    const u = await this.auth(b);
    if (b.sync && u) out.sync = await this.sync({ ...b.sync, uid: b.uid, key: b.key });
    if (b.rank) out.rank = this.rank({ ...b.rank, uid: S(b.uid, 40) });
    if (u) out.inbox = await this.inbox({ uid: b.uid, key: b.key });
    out.reg = !!u;
    return out;
  }

  // 果たし状・札バトルの結果を、出した本人へ届ける（届け先 uid は果たし状のリンクに入っている）
  async send(b) {
    const from = await this.auth({ uid: b.fromUid, key: b.fromKey }); if (!from) return { ok: 0, err: "auth", status: 401 };  // 送り主の本人確認（2026-12-25 総チェック8班：作り物の結果を送らせない）
    const to = S(b.to, 40), kind = S(b.kind, 4);
    if (to === from.uid) return { ok: 0, err: "self", status: 400 };
    this.sql.exec("CREATE TABLE IF NOT EXISTS sent(fr TEXT, too TEXT, kind TEXT, day TEXT, n INT, PRIMARY KEY(fr,too,kind,day))");
    const sn = this.one("SELECT n FROM sent WHERE fr=? AND too=? AND kind=? AND day=?", from.uid, to, kind, jday());
    if (sn && sn.n >= 3) return { ok: 0, err: "limit" };  // 同じ相手へは1日3通まで
    if (!["hs", "fb"].includes(kind) || !this.one("SELECT uid FROM users WHERE uid=?", to)) return { ok: 0, err: "bad", status: 400 };
    const body = JSON.stringify(b.body || {}).slice(0, 2000);
    const cnt = this.one("SELECT COUNT(*) AS n FROM inbox WHERE uid=?", to).n;
    if (cnt > 300) return { ok: 0, err: "full" };
    this.sql.exec("INSERT INTO inbox(uid,kind,body,created) VALUES(?,?,?,?)", to, kind, body, Date.now());
    this.sql.exec("INSERT INTO sent VALUES(?,?,?,?,1) ON CONFLICT(fr,too,kind,day) DO UPDATE SET n=n+1", from.uid, to, kind, jday());
    return { ok: 1 };
  }

  async inbox(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    const rows = this.all("SELECT id,kind,body,created FROM inbox WHERE uid=? ORDER BY id LIMIT 100", u.uid);
    if (rows.length) this.sql.exec("DELETE FROM inbox WHERE uid=? AND id<=?", u.uid, rows[rows.length - 1].id);
    return { ok: 1, msgs: rows.map((r) => ({ kind: r.kind, at: r.created, body: JSON.parse(r.body) })) };
  }
}
