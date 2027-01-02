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
    const stub = env.DB.get(env.DB.idFromName("s1"));
    const res = await stub.api(url.pathname.slice(5), Object.fromEntries(url.searchParams), body, req.headers.get("CF-Connecting-IP") || "");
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
// 名前（2026-12-25 fix6）：全角半角をそろえ、見えない文字・画面を壊す記号をのぞき、空白は1つに。かぶりは nk（空白なし・小文字）でくらべる。クライアントの nmFix と同じ
const NM = (v) => String(v == null ? "" : v).normalize("NFKC").replace(/[\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u00ad]/g, "").replace(/[<>"'&\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);
const NK = (v) => NM(v).replace(/\s/g, "").toLowerCase();
const NAI = ["chisui", "nogyo", "shogyo", "kogyo", "kogei", "gakumon"];  // 内政の6つ
const WIN_DAY = 200;  // 1日にふやせる勝ち数の上限（クイズ番付・札バトル番付）
const KOKU_DAY = 1250;  // 1日にふやせる石の上限（石を半分にしたあとの最大は、荒山合戦の日で約900石（2026-12-26 第219回4：2500→1000））

/* 見張り（2026-12-29 たけさん「監視をしておけばいい・このプレイヤーでこの石の増え方はないってわかるだろ」）
   LIM(K)＝その人が1日にふやせる石の上限の見積もり。K＝その日の始めまでに稼いだ石の合計。
   ゲームの計算式で出した「1日の遊びを全部満点・すごろくの関所3回とも最大の目」の石：始めたばかり 約113石、建物・能力・図鑑が全部最大 約465石。
   物語の日の倍率と内政の分のゆとりを足して、始め160 → 育ちきって600。
   2027-01-01：果たし状の上限が15石→30石（クイズ15・札15）になったので、どこも15石ふやして 175 → 615。
   2027-01-02：建物の石をふやした（全部極で1日およそ+250石）ので 175 → 875
   2027-01-02：果たし状の上限が30石→60石、きょうの相手が1日7石。どこも37石ふやして 212 → 912 */
const LIM = (K) => 212 + 700 * Math.sqrt(Math.min(1, Math.max(0, K) / 17500));
const S1_DAY0 = "2026-12-27", GOAL_K = 400;  // すごろくのゴールは最大375石。443マスを1日3回×6マスで進むので、始めて24日より前には着かない
const dnum = (d) => Math.round(Date.parse(d) / 864e5), jd = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

/* 雪すかし（2026-12-30） */
// 挑まれた勝負のくわしい中身（2026-12-30 たけさん「何対何で勝った、負けたか、時間とかいろいろ知りたい」）。クイズ＝正解数・かかった秒／札＝倒した枚数どうし・手数・秒・やめ方。挑んだ部隊は、編成からだれだか見当がつくので入れない
const BD = (kind, o) => {
  const x = {}, n = (k, mx) => { const v = o[k] == null ? null : N(o[k], 0, mx); if (v != null) x[k] = Math.round(v); };
  n("sc", 36000);
  if (kind === "hs") n("n", 10);
  else { n("ka", 3); n("kb", 3); n("tn", 400); n("q", 2); }
  return x;
};
// 控えの番号。12/30までの果たし状は前の形のまま（途中で形を変えると、名無しで届いた勝負を、参加したあとに二重に数えてしまうため）
const RID = async (u, id) => (+(String(id).match(/(\d{6})$/) || [0, 0])[1] <= 261230 ? u + id : (await sha("rid" + u + id)).slice(0, 24));
const KW_FIRST = "2026-12-29";  // 瓦版の最初の号にのせた日
const YK_DAY = 3, YK_MATE = 60, YK_KI = ["ume", "momo", "kaki"], YK_P = ["bushi", "chonin", "kodomo", "musume"];
const ykP = (uid) => { let h = 0; for (const c of uid) h = (h * 31 + c.charCodeAt(0)) >>> 0; return YK_P[h % 4]; };  // 来る人の絵は番号から決める（年齢・性別はほかの人に伝えない）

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
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS tkkill(uid TEXT PRIMARY KEY, at INT);
      CREATE TABLE IF NOT EXISTS shobu(uid TEXT, day TEXT, pts INT, PRIMARY KEY(uid,day));
    `);
    try { this.sql.exec("ALTER TABLE users ADD COLUMN nk TEXT"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE stats ADD COLUMN inv TEXT"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE stats ADD COLUMN base TEXT"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE stats ADD COLUMN kouka TEXT"); this.sql.exec("UPDATE stats SET kouka=(SELECT kouka FROM users WHERE users.uid=stats.uid) WHERE kouka IS NULL"); } catch (e) {}  // その季にいた校下（2027-01-01：内政のLvを次の季へ引き継ぐ。引っ越しても、入れた石は町に残る）
    try { this.sql.exec("ALTER TABLE users ADD COLUMN hold INT"); } catch (e) {}  // 1＝番付から外している人（たけさんが見張りの画面で決める）
    this.sql.exec("CREATE TABLE IF NOT EXISTS kday(uid TEXT, day TEXT, gain REAL, lim REAL, ok REAL, PRIMARY KEY(uid,day))");  // 見張り：その日にふえたと言ってきた石と、上限の見積もり。ok＝「問題なし」にした時の石
    this.sql.exec("CREATE INDEX IF NOT EXISTS kday_day ON kday(day)");
    // 雪すかし：1軒は1日1回だけ（to_uid,day）。seen＝本人が「あんやと」を押した／thx 1＝お礼が届いている・2＝すかした人が見た
    this.sql.exec("CREATE TABLE IF NOT EXISTS yuki(to_uid TEXT, day TEXT, fr TEXT, ar TEXT, at INT, seen INT, thx INT, PRIMARY KEY(to_uid,day))");
    this.sql.exec("CREATE INDEX IF NOT EXISTS yuki_fr ON yuki(fr,day)");
    try { this.sql.exec("ALTER TABLE users ADD COLUMN yr INT"); } catch (e) {}  // 位（0〜4・家の絵）
    try { this.sql.exec("ALTER TABLE users ADD COLUMN yk TEXT"); } catch (e) {}  // 庭の木
    for (const c of ["fr2 TEXT", "thx2 INT"]) try { this.sql.exec("ALTER TABLE yuki ADD COLUMN " + c); } catch (e) {}  // 大雪の日の2人目
    // 瓦版（2026-12-29）：kday を作る前にその日の記録を送り終えていた人の分も、「その日の始め」との差から1回だけ起こす（初日の番付から抜けないように）
    try {
      if (!this.one("SELECT v FROM meta WHERE k='kwfill'")) {
        const d = jday();
        for (const r of this.all("SELECT uid,koku,base FROM stats")) { let o = null; try { o = JSON.parse(r.base || "null"); } catch (e) {} const g = o && o.d === d ? Math.round((r.koku - o.k) * 10) / 10 : 0; if (g > 0) this.sql.exec("INSERT OR IGNORE INTO kday(uid,day,gain,lim) VALUES(?,?,?,?)", r.uid, d, g, Math.round(LIM(o.k) * (1 + ((o.n || 1) - 1) * .25))); }
        this.sql.exec("INSERT OR IGNORE INTO meta VALUES('kwfill',?)", d);
      }
    } catch (e) { console.log("kwfill", String(e)); }
    this.sql.exec("CREATE TABLE IF NOT EXISTS toi(id INTEGER PRIMARY KEY AUTOINCREMENT, at INT, day TEXT, ih TEXT, name TEXT, kouka TEXT, kurai TEXT, w TEXT, t TEXT, m TEXT, ua TEXT, ver TEXT, seen INT)");  // お便り
    this.sql.exec("CREATE TABLE IF NOT EXISTS hata(uid TEXT, kind TEXT, day TEXT, c TEXT, at INT, PRIMARY KEY(uid,kind))");  // いま出ている果たし状（24時間）
    this.sql.exec("CREATE TABLE IF NOT EXISTS aite(uid TEXT PRIMARY KEY, fb TEXT, hs TEXT, hd TEXT, r INT, at INT)");  // きょうの相手：編成・最後の十問・位
    this.sql.exec("CREATE TABLE IF NOT EXISTS adef(uid TEXT, day TEXT, n INT, w INT, PRIMARY KEY(uid,day))");  // 自動で挑まれた数と勝ち
    this.sql.exec("CREATE TABLE IF NOT EXISTS asent(fr TEXT, too TEXT, kind TEXT, day TEXT, PRIMARY KEY(fr,too,kind,day))");  // 同じ人からは1日1回だけ数える（だれが挑んだかは外へ出さない）
    this.sql.exec("CREATE INDEX IF NOT EXISTS users_nk ON users(nk)");
    for (const r of this.sql.exec("SELECT uid,name FROM users WHERE nk IS NULL").toArray()) this.sql.exec("UPDATE users SET nk=? WHERE uid=?", NK(r.name), r.uid);
  }
  one(q, ...a) { const r = this.sql.exec(q, ...a).toArray(); return r[0] || null; }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }

  // 果たし状のリンクには uid の先頭10文字だけが入る（リンクを短くするため）。先頭から本人をさがす。2人以上に当てはまるときは届けない（2026-12-25）
  who(v) {
    const p = S(v, 40); if (p.length < 6 || !/^[0-9a-z]+$/.test(p)) return "";
    const u = this.one("SELECT uid FROM users WHERE uid=?", p); if (u) return u.uid;
    if (p.length > 10) return "";
    const L = this.all("SELECT uid FROM users WHERE uid>=? AND uid<? LIMIT 2", p, p + "{");
    return L.length === 1 ? L[0].uid : "";
  }

  async auth(b) {
    const uid = S(b && b.uid, 40), key = S(b && b.key, 80);
    if (uid.length < 8 || key.length < 16) return null;
    const u = this.one("SELECT * FROM users WHERE uid=?", uid);
    if (!u || u.kh !== (await sha(uid + ":" + key))) return null;
    return u;
  }

  async api(path, q, b, ip) {
    try {
      if (b && b.v !== "s1") return { ok: 0, err: "old", status: 400 }; // 前の版を開いたままのスマホの記録は、新しい季の箱に入れない（石や名前が混ざるため）
      switch (path) {
        case "open": return await this.open();
        case "time": return { ok: 1, now: Date.now() };
        case "name": { const k = NK(S(q.name, 40)); const u = k && this.one("SELECT uid FROM users WHERE nk=? AND uid<>?", k, S(q.uid, 40)); return { ok: 1, taken: !!u }; }
        case "reg": return await this.reg(b, ip);
        case "human": return (await this.human(b, ip)) || { ok: 1 };  // 確認が働いているかの点検用（だれも登録しない）
        case "sync": return await this.sync(b);
        case "kentei": return await this.kentei(b);
        case "shobu": { const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 }; const d = S(b.day, 10), p = N(b.pts, 0, 3000); if (!DAY.test(d) || (d !== jday() && d !== jday(-1)) || p == null) return { ok: 0, err: "bad", status: 400 }; this.sql.exec("INSERT OR IGNORE INTO shobu VALUES(?,?,?)", u.uid, d, Math.round(p * 10) / 10); return { ok: 1 }; }
        case "rank": return this.rank(q);
        case "kw": return this.kw(q);
        case "wx": { const v = await this.wx(); return { ok: v ? 1 : 0, wx: v, h: this.ykHeavy(jday()) ? 1 : 0 }; }  // 金沢の天気（確認用）
        case "yk": return await this.yk(b);
        case "hata": return await this.hata(b);
        case "aite": return await this.aite(b);
        case "watch": { const u = await this.auth(b); if (!this.isAdm(u)) return { ok: 0, err: "auth", status: 401 }; return this.watch(); }
        case "watchset": return await this.watchset(b);
        case "watchrep": {  // Claude の定時の報告用（2026-12-29 たけさん「お前が俺に報告して俺が最終判断をする」）：読むだけ。番号（uid）は出さない
          if (!this.env.WATCH_H || (await sha("hmqw:" + S((b && b.t) || q.t, 80)))  /* 合言葉は送る中身（b.t）で受ける。アドレスに入れない */ !== this.env.WATCH_H) return { ok: 0, err: "auth", status: 401 };
          const w = this.watch(), t = JST();
          return { ok: 1, jst: t.toISOString().slice(0, 16).replace("T", " "), players: this.one("SELECT COUNT(*) AS n FROM users").n, red: w.red, n: w.n,
            toi: this.all("SELECT at,name,kouka,w,t,ver,seen,CASE WHEN m='' THEN 0 ELSE 1 END AS mail FROM toi WHERE at>? ORDER BY id DESC LIMIT 30", Date.now() - 3 * 864e5).map(({ at, ...x }) => ({ ...x, jst: new Date(at + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ") })),  // お便り（返信先のメールそのものは出さない）
            list: w.list.map(({ name, kouka, day, gain, lim, koku, lv, goal }) => ({ name, kouka, day, gain, lim, koku, lv, goal })), held: w.held.map(({ name, kouka, koku }) => ({ name, kouka, koku })) };
        }
        case "watchall": {  // たけさんの一覧表用（2027-01-01「全員の石の動き、位、校下、誰から誘われて…をhtml化しろ」）：読むだけ。合言葉は watchrep と同じ。番号（uid）・年齢・性別は出さない
          const okT = this.env.WATCH_H && b && b.t && (await sha("hmqw:" + S(b.t, 80))) === this.env.WATCH_H;  // Claude の報告用の合言葉
          if (!okT && !this.isAdm(await this.auth(b))) return { ok: 0, err: "auth", status: 401 };  // または たけさんのスマホ（見張りの画面の「参加者一覧」・2027-01-01「更新ボタン装填しろ」）
          const nm = new Map(this.all("SELECT uid,name FROM users").map((r) => [r.uid, r.name]));
          const from = jday(-13), gd = new Map(), dc = new Map();
          for (const r of this.all("SELECT uid,day,gain FROM kday WHERE day>=? AND day<>'all'", from)) { if (!gd.has(r.uid)) gd.set(r.uid, {}); gd.get(r.uid)[r.day] = r.gain; }
          for (const r of this.all("SELECT uid,COUNT(*) AS n,MAX(day) AS ld FROM days GROUP BY uid")) dc.set(r.uid, r);
          const ymd = (t) => (t ? new Date(t + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "");
          const users = this.all("SELECT u.uid,u.name,u.kouka,u.yr,u.inv_by,u.created,IFNULL(u.hold,0) AS hold,s.koku,s.quiz,s.battle,s.inv,s.updated,(SELECT uid FROM credited c WHERE c.uid=u.uid) AS cr FROM users u LEFT JOIN stats s ON s.uid=u.uid AND s.season='S1' ORDER BY IFNULL(s.koku,0) DESC")
            .map((r) => { let nai = {}; try { nai = JSON.parse(r.inv || "{}") || {}; } catch (e) {} const d = dc.get(r.uid) || {};
              return { name: r.name, kouka: r.kouka, yr: r.yr || 0, by: r.inv_by ? nm.get(r.inv_by) || "（不明）" : "", cr: r.cr ? 1 : 0, hold: r.hold, reg: ymd(r.created), koku: r.koku || 0, quiz: r.quiz || 0, battle: r.battle || 0, nai, upd: ymd(r.updated), days: d.n || 0, last: d.ld || "", gain: gd.get(r.uid) || {} }; });
          return { ok: 1, jst: JST().toISOString().slice(0, 16).replace("T", " "), from, users };
        }
        case "toi": return await this.toi(b, ip);
        case "toilist": {  // お便りを読む（たけさんのスマホだけ）
          const u = await this.auth(b); if (!this.isAdm(u)) return { ok: 0, err: "auth", status: 401 };
          const up = N(b.upto, 1, 1e9); if (up != null) { this.sql.exec("UPDATE toi SET seen=1 WHERE id<=?", Math.floor(up)); return { ok: 1, toi: this.one("SELECT COUNT(*) AS n FROM toi WHERE seen=0").n }; }  // 画面に出し終わってから「読んだ」にする。お便りは消さない
          const L = this.all("SELECT * FROM toi ORDER BY id DESC LIMIT 300");
          return { ok: 1, all: this.one("SELECT COUNT(*) AS n FROM toi").n, list: L.map(({ ih, ua, ...x }) => ({ ...x, jst: new Date(x.at + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ") })) };
        }
        case "tick": return await this.tick(b);
        case "send": return await this.send(b, ip);
        case "inbox": return await this.inbox(b);
        case "tkkill": { const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 }; this.sql.exec("INSERT OR IGNORE INTO tkkill VALUES(?,?)", u.uid, Date.now()); return { ok: 1 }; }
        default: return { ok: 0, err: "path", status: 404 };
      }
    } catch (e) { return { ok: 0, err: "server", msg: String(e && e.message || e).slice(0, 120), status: 500 }; }
  }

  // 開幕の門（2026-12-26 たけさん「あくまでもトレイラーのあとに公開で！」）。ジャミンでトレイラーの再生を押すと remote/hq に {on:true, at:押した時刻} が入る。
  // 押してから33秒（動画30秒＋終わりの画面）たつまでは開けない。時刻だけでは絶対に開かない。12/27 15:00 より前の合図はリハーサルとみなして無視。
  // go:true は、たけさんのスマホの「いますぐ開く」。開いて2時間たったら meta に残し、あとは合図の置き場が無くなっても開いたまま。
  async open() {
    if (this.opened || (this.opened = !!this.one("SELECT v FROM meta WHERE k='open'"))) return { ok: 1, open: true };
    const now = Date.now();
    if (!this.hq || (Math.abs(now - this.hqAt) > 2000 && Math.abs(now - this.hqTry) > 1500)) {  // 1人が聞きに行くあいだ、ほかの人には直前の答えを返す
      this.hqTry = now;
      try {
          const r = await fetch("https://firestore.googleapis.com/v1/projects/jammin-game/databases/(default)/documents/remote/hq?key=AIzaSyAwEDo3jiR8Gcju5LFHvd1hQbhdonKm7dM", { signal: AbortSignal.timeout(5000) });
          if (r.status !== 200 && r.status !== 404) throw 0;
          const f = (r.status === 200 && (await r.json()).fields) || {};
          this.hq = { on: !!(f.on && f.on.booleanValue), go: !!(f.go && f.go.booleanValue), at: Number((f.at && (f.at.integerValue || f.at.doubleValue)) || 0) }; this.hqAt = Date.now();
      } catch (e) {}
    }
    if (!this.hq || now - this.hqAt > 60000) return { ok: 0, err: "hq" };
    const h = this.hq;
    if (!h.on || h.at < Date.UTC(2026, 11, 27, 6)) { this.hqOpen = false; return { ok: 1, open: false, sig: h.on ? 1 : 0 }; }
    const wait = h.go || this.hqOpen ? 0 : Math.max(0, h.at + 33000 - Date.now());
    if (wait) return { ok: 1, open: false, wait };
    this.hqOpen = true;
    if (Date.now() - h.at > 7200e3) { this.sql.exec("INSERT OR IGNORE INTO meta VALUES('open',?)", String(Date.now())); this.opened = true; }
    return { ok: 1, open: true };
  }

  // 登録・名前/校下の変更：はじめての uid は key を覚える。名前は全員でかぶらないように
  // 人間かどうかの確認（Cloudflare Turnstile・2026-12-29 たけさん「やれ」）：はじめて登録する人だけ。もう登録ずみの人には何も出ない。
  // TS_SITE（wrangler.toml・公開してよい鍵）と TS_SECRET（Cloudflare の画面で入れる秘密の鍵）の両方が入ったときだけ働く。
  async human(b, ip) {
    if (!this.env.TS_SITE || !this.env.TS_SECRET) return null;
    const ng = { ok: 0, err: "human", site: this.env.TS_SITE }, t = String((b && b.ts) || "");
    if (!t || t.length > 2048) return ng;
    try {
      const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: this.env.TS_SECRET, response: t, ...(ip ? { remoteip: ip } : {}) }), signal: AbortSignal.timeout(5000) });
      const j = await r.json();
      if (j.success && /(^|\.)stnv-dance\.com$/.test(j.hostname || "")) return null;  // 本番のサイトで受けた確認だけを通す（localhost などで作った分は通さない）
      console.log("turnstile", JSON.stringify(j["error-codes"] || []));
      return ng;
    } catch (e) { return { ok: 0, err: "human_net" }; }  // 確認の窓口につながらないときは通さず、次の回にやり直す
  }

  async reg(b, ip) {
    const uid = S(b.uid, 40), key = S(b.key, 80), name = NM(S(b.name, 40)), nk = NK(name);
    if (uid.length < 8 || key.length < 16 || !name) return { ok: 0, err: "bad", status: 400 };
    const kh = await sha(uid + ":" + key);
    let cur = this.one("SELECT * FROM users WHERE uid=?", uid);
    if (cur && cur.kh !== kh) return { ok: 0, err: "auth", status: 401 };
    if (!cur) {
      if (this.one("SELECT uid FROM users WHERE nk=? OR name=?", nk, name)) return { ok: 0, taken: 1 };  // 名前のかぶりは、確認の前に返す
      const ng = await this.human(b, ip); if (ng) return ng;
      cur = this.one("SELECT * FROM users WHERE uid=?", uid); if (cur && cur.kh !== kh) return { ok: 0, err: "auth", status: 401 };  // 確認を待つ間に同じ番号が入っていないか見直す
    }
    const other = this.one("SELECT uid FROM users WHERE (nk=? OR name=?) AND uid<>?", nk, name, uid);
    if (other && other.uid !== uid) return { ok: 0, taken: 1 };
    const kouka = clean(b.kouka, 20), age = N(b.age, 0, 120) || 0, g = clean(b.g, 4);
    if (cur) this.sql.exec("UPDATE users SET name=?,nk=?,kouka=?,age=?,g=? WHERE uid=?", name, nk, kouka, age, g, uid);
    else {
      const inv = this.who(b.invBy);
      const okInv = inv && inv !== uid ? inv : null;
      this.sql.exec("INSERT INTO users(uid,kh,name,kouka,age,g,inv_by,created,nk) VALUES(?,?,?,?,?,?,?,?,?)", uid, kh, name, kouka, age, g, okInv, Date.now(), nk);
    }
    return { ok: 1, name };
  }

  // 毎日の記録：今季の石高・クイズ番付の点・札バトルの勝ち数と、遊んだ日
  async sync(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    const season = S(b.season, 8), day = jday();
    if (!/^S\d{1,3}$/.test(season)) return { ok: 0, err: "bad", status: 400 };
    const last = this.one("SELECT koku,quiz,battle,inv,updated,base FROM stats WHERE uid=? AND season=?", u.uid, season);
    if (last && Date.now() - last.updated < 20000) return { ok: 1, skip: 1 };  // 20秒に1回まで
    let pinv = {}; try { pinv = JSON.parse((last && last.inv) || "{}") || {}; } catch (e) {}
    // 1日の上限は「その日の始めの記録」からの差で止める（2026-12-26：前は送るたびに上限が増えていた）。days＝前に送った日からの日数
    let base = null; try { base = JSON.parse((last && last.base) || "null"); } catch (e) {}
    if (!base || base.d !== day) base = { d: day, k: last ? last.koku : 0, q: last ? last.quiz : 0, b: last ? last.battle : 0, iv: pinv, n: last ? Math.max(1, Math.round((Date.parse(day) - Date.parse(new Date(last.updated + 9 * 3600e3).toISOString().slice(0, 10))) / 864e5)) : 1 };
    const days = base.n || 1;
    const koku = Math.min(N(b.koku, 0, 1e7) ?? 0, base.k + KOKU_DAY * days);
    const quiz = Math.min(N(b.quiz, 0, 1e5) ?? 0, base.q + WIN_DAY * days), battle = Math.min(N(b.battle, 0, 1e5) ?? 0, base.b + WIN_DAY * days);
    const inv = {}; let add = 0;
    for (const id of NAI) { const v = N(b.inv && b.inv[id], 0, 1e7), p0 = +(base.iv || {})[id] || 0; inv[id] = Math.round(v ?? (+pinv[id] || 0)); add += Math.max(0, inv[id] - p0); }
    if (add > KOKU_DAY * days) { const f = (KOKU_DAY * days) / add; for (const id of NAI) { const p0 = +(base.iv || {})[id] || 0; if (inv[id] > p0) inv[id] = Math.floor(p0 + (inv[id] - p0) * f); } }  // 内政も1日にふやせる上限で止める
    { const tot = NAI.reduce((t, id) => t + inv[id], 0), lim = koku + 200; if (tot > lim) { const f = lim / tot; for (const id of NAI) inv[id] = Math.floor(inv[id] * f); } }  // 今季の石より多くは入れられない（札を売った分などの少しのゆとり）
    this.sql.exec("INSERT INTO stats(uid,season,koku,quiz,battle,updated,inv,base,kouka) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(uid,season) DO UPDATE SET koku=excluded.koku,quiz=excluded.quiz,battle=excluded.battle,updated=excluded.updated,inv=excluded.inv,base=excluded.base,kouka=excluded.kouka",
      u.uid, season, koku, Math.round(quiz), Math.round(battle), Date.now(), JSON.stringify(inv), JSON.stringify(base), clean(b.kouka, 20) || u.kouka);
    this.kdaySet(u, season, day, days, base.k, N(b.koku, 0, 1e7) ?? 0);
    if (b.kouka && clean(b.kouka, 20) !== u.kouka) this.sql.exec("UPDATE users SET kouka=? WHERE uid=?", clean(b.kouka, 20), u.uid);
    this.sql.exec("INSERT OR IGNORE INTO days VALUES(?,?)", u.uid, day);
    // 援軍：さそわれて来た人が合計3日遊んだら、さそった人に1回だけ知らせる
    if (u.inv_by && !u.hold && !this.one("SELECT uid FROM credited WHERE uid=?", u.uid)) {
      const n = this.one("SELECT COUNT(*) AS n FROM days WHERE uid=?", u.uid).n;
      if (n >= 3) {
        this.sql.exec("INSERT INTO credited VALUES(?,?,?)", u.uid, u.inv_by, Date.now());
        this.sql.exec("INSERT INTO inbox(uid,kind,body,created) VALUES(?,?,?,?)", u.inv_by, "inv", JSON.stringify({ name: u.name, kouka: u.kouka }), Date.now());
      }
    }
    return { ok: 1 };
  }

  /* ---------- 見張り ---------- */
  // お便り（問い合わせ・2026-12-31 たけさん「送れませんでした。調べて直せ」）。だれでも送れる。1つの回線から1日10通・全部で1日300通まで
  async toi(b, ip) {
    const cut = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, n);
    const t = cut(b && b.t, 1000); if (!t) return { ok: 0, err: "bad", status: 400 };
    const d = jday(), h = (await sha("toi" + d + ip)).slice(0, 16);
    if (this.one("SELECT COUNT(*) AS n FROM toi WHERE day=? AND ih=?", d, h).n >= 10 || this.one("SELECT COUNT(*) AS n FROM toi WHERE day=?", d).n >= 300) return { ok: 0, err: "many", status: 429 };
    this.sql.exec("INSERT INTO toi(at,day,ih,name,kouka,kurai,w,t,m,ua,ver,seen) VALUES(?,?,?,?,?,?,?,?,?,?,?,0)", Date.now(), d, h, NM(b.name), clean(b.kouka, 20), clean(b.kurai, 20), cut(b.w, 60), t, cut(b.m, 80), cut(b.ua, 200), cut(b.ver, 40));
    return { ok: 1 };
  }
  isAdm(u) { return !!(u && this.env.ADMIN_UID && u.uid === this.env.ADMIN_UID); }
  // 記録が届くたびに、その日のふえ方（上限で切る前の、スマホが言ってきた数）と見積もりの上限を残す
  kdaySet(u, season, day, n, k0, now) {
    const gain = Math.round((now - k0) * 10) / 10; if (gain <= 0) return;
    const past = this.one("SELECT SUM(koku) AS s FROM stats WHERE uid=? AND season<>?", u.uid, season);
    let lim = LIM(((past && past.s) || 0) + k0); lim += (n - 1) * lim * .25;  // 開かなかった日の収穫はまとめて入る
    if (gain > lim * .7) {  // 多いときだけ、まとまって入る石を数えに行く
      const from = Date.parse(day) - 9 * 3600e3 - n * 864e5;
      lim += 110 * this.one("SELECT COUNT(*) AS n FROM credited WHERE inviter=? AND at>=?", u.uid, from - 864e5).n;  // 援軍（ふだん50石・物語の日は最大110石）
      if (this.one("SELECT uid FROM kentei WHERE uid=? AND kdate>=?", u.uid, jd(from))) lim += 60;  // 百万石検定
      if ((dnum(day) - dnum(S1_DAY0)) >= 49) lim += 900;  // 荒山合戦（50日目から）
    }
    this.sql.exec("INSERT INTO kday(uid,day,gain,lim) VALUES(?,?,?,?) ON CONFLICT(uid,day) DO UPDATE SET gain=MAX(gain,excluded.gain),lim=excluded.lim", u.uid, day, gain, Math.round(lim));
  }
  // lv 2＝ありえない（上限の見積もりをこえた）／1＝多い（7割をこえた）。goal＝すごろくのゴールの日ならありえる
  watch() {
    const t = Date.now(); if (this.wc && t - this.wc.at < 30000) return this.wc.v;
    const L = [];
    for (const r of this.all("SELECT k.uid,k.day,k.gain,k.lim,k.ok,u.name,u.kouka,u.created,s.koku FROM kday k JOIN users u ON u.uid=k.uid LEFT JOIN stats s ON s.uid=k.uid AND s.season='S1' WHERE k.day>=? AND k.gain>k.lim*.7 AND IFNULL(u.hold,0)=0", jday(-14))) {
      if (r.ok != null && r.gain <= r.ok * 1.1 + 10) continue;
      const goal = r.gain > r.lim && r.gain <= r.lim + GOAL_K && dnum(r.day) - dnum(jd(r.created)) >= 24 ? 1 : 0;
      L.push({ uid: r.uid, day: r.day, name: r.name, kouka: r.kouka, gain: r.gain, lim: r.lim, koku: r.koku, lv: r.gain > r.lim && !goal ? 2 : 1, goal });
    }
    // 見張りを始める前の分：始めてからの日数で、合計がありえる数かを見る
    for (const r of this.all("SELECT s.uid,s.koku,u.name,u.kouka,u.created,k.ok FROM stats s JOIN users u ON u.uid=s.uid LEFT JOIN kday k ON k.uid=s.uid AND k.day='all' WHERE s.season='S1' AND s.koku>110 AND IFNULL(u.hold,0)=0")) {
      let K = 0; const d = Math.min(400, dnum(jday()) - Math.max(dnum(jd(r.created)), dnum(S1_DAY0)) + 1); for (let i = 0; i < d; i++) K += LIM(K);
      if (r.koku > K) { K += 110 * this.one("SELECT COUNT(*) AS n FROM credited WHERE inviter=?", r.uid).n + (d >= 24 ? GOAL_K * Math.ceil(d / 24) : 0) + (d >= 50 ? 1800 : 0) + 60 * Math.ceil(d / 7); if (r.koku > K && !(r.ok != null && r.koku <= r.ok * 1.1 + 10)) L.push({ uid: r.uid, day: "all", name: r.name, kouka: r.kouka, gain: r.koku, lim: Math.round(K), koku: r.koku, lv: 2, goal: 0 }); }
    }
    L.sort((a, b) => b.lv - a.lv || b.gain / b.lim - a.gain / a.lim);
    { const seen = new Set(); for (let i = 0; i < L.length; i++) { if (seen.has(L[i].uid)) L.splice(i--, 1); else seen.add(L[i].uid); } }  // 1人1枚（いちばんおかしい分だけ）
    const v = { ok: 1, red: L.filter((x) => x.lv === 2).length, n: L.length, list: L.slice(0, 60),
      top: this.all("SELECT u.name,u.kouka,k.gain,k.lim FROM kday k JOIN users u ON u.uid=k.uid WHERE k.day=? AND IFNULL(u.hold,0)=0 ORDER BY k.gain DESC LIMIT 5", jday()),
      held: this.all("SELECT u.uid,u.name,u.kouka,s.koku FROM users u LEFT JOIN stats s ON s.uid=u.uid AND s.season='S1' WHERE u.hold=1 LIMIT 200") };
    this.wc = { at: t, v }; return v;
  }
  // do：hold＝番付・校下の石高から外す／back＝もどす／ok＝問題なし（同じ日の印を消す）。記録そのものは消さない
  async watchset(b) {
    const u = await this.auth(b); if (!this.isAdm(u)) return { ok: 0, err: "auth", status: 401 };
    const to = this.one("SELECT uid FROM users WHERE uid=?", S(b.to, 40)), day = b.day === "all" ? "all" : S(b.day, 10); if (!to) return { ok: 0, err: "bad", status: 400 };
    if (b.do === "hold" || b.do === "back") { this.sql.exec("UPDATE users SET hold=? WHERE uid=?", b.do === "hold" ? 1 : 0, to.uid); this.caches = new Map(); this.kwc = null; }
    else if (b.do === "ok" && (day === "all" || DAY.test(day))) {
      const st = this.one("SELECT koku FROM stats WHERE uid=? AND season='S1'", to.uid);
      this.sql.exec("INSERT INTO kday(uid,day,gain,lim,ok) VALUES(?,'all',0,0,?) ON CONFLICT(uid,day) DO UPDATE SET ok=excluded.ok", to.uid, (st && st.koku) || 0);
      this.sql.exec("UPDATE kday SET ok=gain WHERE uid=? AND day<>'all'", to.uid);
    }
    else return { ok: 0, err: "bad", status: 400 };
    this.wc = null; return this.watch();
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
    const td = jday(), key = season + "|" + kd + "|" + sd + "|" + td, now = Date.now();
    // 人数が増えたら作り直しの間をあける（無料枠：1日500万行の読み込みに収める）。日付ちがいの問い合わせが混ざっても作り直しが続かないよう、4つまで覚える
    this.caches = this.caches || new Map();
    { const c = this.caches.get(key); if (c && now - c.at < (c.players < 600 ? 60000 : c.players < 1500 ? 120000 : 300000)) return c; }
    const rows = this.all("SELECT s.uid,u.name,u.kouka,u.age,s.koku,s.quiz,s.battle,s.inv,s.updated FROM stats s JOIN users u ON u.uid=s.uid WHERE s.season=? AND IFNULL(u.hold,0)=0", season);
    const C = { key, at: now, season, players: rows.length, top: {}, rk: {}, kouka: [], mates: {}, kourou: {}, inv: {}, ages: [], has: {} };
    for (const col of ["koku", "quiz", "battle"]) {
      const L = rows.filter((r) => r[col] > 0).sort((a, b) => b[col] - a[col] || a.updated - b.updated);
      C.top[col] = L.slice(0, 50).map((r) => ({ name: r.name, kouka: r.kouka, v: r[col] }));
      const m = {}; let prev = null, pos = 0; L.forEach((r, i) => { if (r[col] !== prev) { pos = i + 1; prev = r[col]; } m[r.uid] = { v: r[col], rank: pos }; }); C.rk[col] = m;
    }
    const K = {}, A = {};
    rows.forEach((r) => {
      let iv = {}; try { iv = JSON.parse(r.inv || "{}") || {}; } catch (e) {}
      C.has[r.uid] = 1;
      const kt = NAI.reduce((t, id) => t + (+iv[id] || 0), 0); if (kt > 0) C.inv[r.uid] = iv;
      const k = (K[r.kouka] = K[r.kouka] || { kouka: r.kouka, sum: 0, n: 0, L: [], nai: {} }); k.sum += r.koku || 0; k.n++; k.L.push({ uid: r.uid, name: r.name, v: r.koku || 0, kt });
      for (const id of NAI) if (+iv[id] > 0) k.nai[id] = (k.nai[id] || 0) + (+iv[id]);
      const a = (A[r.age || 0] = A[r.age || 0] || [r.age || 0, 0, 0]); a[1]++; a[2] += r.koku || 0;
    });  // 校下の人数は今季の記録がある全員（0石の人も数える）
    // 前の季までに入れた石（その時の校下に残る）
    const sn = (x) => parseInt(String(x).slice(1)) || 0, cs = sn(season);
    for (const r of this.all("SELECT s.season,s.inv,COALESCE(s.kouka,u.kouka) AS kouka FROM stats s JOIN users u ON u.uid=s.uid WHERE s.season<>? AND IFNULL(u.hold,0)=0 AND s.inv IS NOT NULL AND s.inv<>'{}'", season)) {
      const k = K[r.kouka]; if (!k || sn(r.season) >= cs) continue; let iv = {}; try { iv = JSON.parse(r.inv) || {}; } catch (e) {}
      for (const id of NAI) if (+iv[id] > 0) k.nai[id] = (k.nai[id] || 0) + (+iv[id]);
    }
    C.kouka = Object.values(K).map(({ kouka, sum, n, nai }) => ({ kouka, sum, n, nai })).sort((a, b) => b.sum - a.sum);
    for (const k of Object.values(K)) { C.mates[k.kouka] = k.L.slice().sort((a, b) => b.v - a.v).slice(0, 61); C.kourou[k.kouka] = k.L.filter((x) => x.kt > 0).sort((a, b) => b.kt - a.kt).slice(0, 11); }
    C.ages = Object.values(A);  // [年齢, 人数, 石の合計]（年代の分け方は画面の側で）
    if (DAY.test(kd)) {
      const kr = this.all("SELECT k.uid,u.name,u.kouka,k.score AS v,k.n AS n FROM kentei k JOIN users u ON u.uid=k.uid WHERE k.kdate=? AND IFNULL(u.hold,0)=0 ORDER BY k.score DESC", kd);
      const ka = {}; kr.forEach((r) => { const a = (ka[r.kouka] = ka[r.kouka] || { kouka: r.kouka, s: 0, n: 0 }); a.s += r.v; a.n++; });
      const km = {}; let prev = null, pos = 0; kr.forEach((r, i) => { if (r.v !== prev) { pos = i + 1; prev = r.v; } km[r.uid] = { v: r.v, rank: pos }; });
      C.kentei = { n: kr.length, top: kr.slice(0, 50).map(({ name, kouka, v, n }) => ({ name, kouka, v, n })), kouka: Object.values(ka).filter((a) => a.n >= 5).map((a) => ({ kouka: a.kouka, avg: a.s / a.n, n: a.n })).sort((a, b) => b.avg - a.avg), rk: km };
    }
    const sb = (d) => ({ day: d, all: this.all("SELECT s.uid,s.pts,u.name,u.kouka FROM shobu s JOIN users u ON u.uid=s.uid WHERE s.day=? AND IFNULL(u.hold,0)=0 ORDER BY s.pts DESC LIMIT 2000", d) });
    if (DAY.test(sd)) C.shobu = sb(sd);
    if (td !== sd) C.shobuT = sb(td);  // きょうの勝負（いまの順位）
    C.tkkill = this.one("SELECT COUNT(*) AS n FROM tkkill").n;
    this.caches.delete(key); this.caches.set(key, C); while (this.caches.size > 4) this.caches.delete(this.caches.keys().next().value); return C;
  }
  rank(q) {
    const season = S(q.season, 8), uid = S(q.uid, 40), kd = S(q.kdate, 10), sd = S(q.sday, 10), myk = S(q.kouka, 20);
    const near = (d) => DAY.test(d) && d >= jday(-8) && d <= jday(1);
    const C = this.build(/^S\d{1,3}$/.test(season) ? season : "S1", near(kd) ? kd : "", near(sd) ? sd : "");
    const out = { ok: 1, season, players: C.players, koku: C.top.koku, quiz: C.top.quiz, battle: C.top.battle, kouka: C.kouka, tkkill: C.tkkill,
      me: uid ? { koku: C.rk.koku[uid] || null, quiz: C.rk.quiz[uid] || null, battle: C.rk.battle[uid] || null, inv: C.inv[uid] || null, has: !!C.has[uid] } : null, ages: C.ages };
    if (myk) { out.mates = (C.mates[myk] || []).filter((x) => x.uid !== uid).slice(0, 60).map(({ name, v }) => ({ name, v })); out.kourou = (C.kourou[myk] || []).filter((x) => x.uid !== uid).slice(0, 10).map(({ name, kt }) => ({ name, v: kt })); }
    const sbo = (X) => { const L = X.all.filter((x) => x.uid !== uid); return { day: X.day, pts: L.map((x) => x.pts), top: L.slice(0, 10).map(({ name, kouka, pts }) => ({ name, kouka, pts })) }; };  // 上位10人は名前つき（自分は画面の側で入れる）
    if (C.shobu) out.shobu = sbo(C.shobu);
    if (C.shobuT) out.shobuT = sbo(C.shobuT);
    if (C.kentei) { out.kentei = { n: C.kentei.n, top: C.kentei.top, kouka: C.kentei.kouka }; if (uid && C.kentei.rk[uid]) out.kentei.me = C.kentei.rk[uid]; }
    return out;
  }

  /* ---------- 雪すかし（2026-12-30 たけさん「装填して」） ----------
     do：town＝町を見る／dig＝1軒すかす／thx＝「あんやと」を返す／got＝届いた「あんやと」を見た／ki＝庭の木 */
  // 金沢の天気（2026-12-30 たけさん「天気の装填よろしく」）：気象庁 アメダス金沢（56227）。15分に1回だけ取りに行く。取れないときは前の天気（3時間まで）、それも無ければ無し
  async wx() {
    const now = Date.now(), c = this.wxc;
    if (c && now - c.t < (c.ok ? 15 : 3) * 60e3) return c.v;
    if (this.wxp) return this.wxp;
    this.wxp = (async () => {
      let v = null;
      try {
        const g = (u) => fetch("https://www.jma.go.jp/bosai/amedas/data/" + u, { signal: AbortSignal.timeout(2500) });
        const t = (await (await g("latest_time.txt")).text()).trim(), h = String(Math.floor(+t.slice(11, 13) / 3) * 3).padStart(2, "0");
        const P = await (await g(`point/56227/${t.slice(0, 10).replace(/-/g, "")}_${h}.json`)).json(), L = Object.keys(P).sort().map((k) => P[k]);
        const x = (k) => { for (let i = L.length - 1; i >= 0; i--) { const a = L[i][k]; if (a && a[0] != null && !(a[1] > 1)) return a[0]; } return null; };  // [値, 品質]：0・1が使える値
        const w = x("weather"), T = x("temp"), pr = x("precipitation10m") || 0;
        let k = w == null ? "" : w === 0 ? "hare" : w <= 3 ? "kumori" : w === 9 ? "mizore" : w === 16 ? "kaminari" : [10, 11, 12, 14].includes(w) ? "yuki" : "ame";
        if (!k) k = pr > 0 ? (T != null && T < 1.5 ? "yuki" : "ame") : (x("sun10m") || 0) > 3 ? "hare" : "kumori";
        const s24 = x("snow24h") || 0, s12 = x("snow12h") || 0, d = jday();
        if (s24 >= 10 || s12 >= 10) this.sql.exec("INSERT INTO meta VALUES('wxh',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", d);  // 大雪の日：24時間で10cm以上積もった日。その日の終わりまで
        v = { k, t: T, s: x("snow") };
      } catch (e) {}
      const old = c && now - c.g < 3 * 3600e3 ? c.v : null;
      this.wxc = { t: Date.now(), g: v ? Date.now() : c ? c.g : 0, ok: !!v, v: v || old }; this.wxp = null; return this.wxc.v;
    })();
    return this.wxp;
  }
  ykHeavy(d) { const m = this.one("SELECT v FROM meta WHERE k='wxh'"); return !!m && m.v === d; }
  ykNews(uid) {
    const g = this.all("SELECT u.uid,u.name FROM yuki y JOIN users u ON (u.uid=y.fr OR u.uid=y.fr2) WHERE y.to_uid=? AND y.seen=0 AND IFNULL(u.hold,0)=0 ORDER BY y.at DESC LIMIT 30", uid), t = this.all("SELECT u.name FROM yuki y JOIN users u ON u.uid=y.to_uid WHERE (y.fr=? AND y.thx=1) OR (y.fr2=? AND y.thx2=1) ORDER BY y.at DESC LIMIT 30", uid, uid);
    const seen = new Set(), got = []; for (const r of g) if (!seen.has(r.uid)) { seen.add(r.uid); got.push([r.name, ykP(r.uid)]); }
    return { got, thx: [...new Set(t.map((r) => r.name))] };
  }
  async yk(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    const d = jday(), left = () => Math.max(0, YK_DAY - this.one("SELECT COUNT(*) AS n FROM yuki WHERE (fr=? OR fr2=?) AND day=?", u.uid, u.uid, d).n);
    if (b.do === "thx") { this.sql.exec("UPDATE yuki SET seen=1,thx=1,thx2=1 WHERE to_uid=? AND seen=0", u.uid); return { ok: 1 }; }
    if (b.do === "got") { this.sql.exec("UPDATE yuki SET thx=2 WHERE fr=? AND thx=1", u.uid); this.sql.exec("UPDATE yuki SET thx2=2 WHERE fr2=? AND thx2=1", u.uid); return { ok: 1 }; }
    if (b.do === "ki") { if (!YK_KI.includes(b.ki)) return { ok: 0, err: "bad", status: 400 }; this.sql.exec("UPDATE users SET yk=? WHERE uid=?", b.ki, u.uid); return { ok: 1 }; }
    if (b.do === "dig") {
      const to = this.who(b.to); if (!to || to === u.uid || u.hold) return { ok: 0, err: "bad" };
      if (!left()) return { ok: 0, err: "max", left: 0 };
      const y0 = this.one("SELECT fr,fr2 FROM yuki WHERE to_uid=? AND day=?", to, d), hv = this.ykHeavy(d);
      if (this.one("SELECT uid FROM days WHERE uid=? AND day=?", to, d) || (y0 && (!hv || y0.fr2 || y0.fr === u.uid))) return { ok: 0, err: "done", left: left() };  // 本人がもう来た・ほかの人が先にすかした
      if (y0) { this.sql.exec("UPDATE yuki SET fr2=?,thx2=0,seen=0,at=? WHERE to_uid=? AND day=?", u.uid, Date.now(), to, d); return { ok: 1, left: left() }; }  // 大雪の日：2人がかり
      this.sql.exec("INSERT INTO yuki(to_uid,day,fr,ar,at,seen,thx) VALUES(?,?,?,?,?,0,0)", to, d, u.uid, this.one("SELECT kouka FROM users WHERE uid=?", to).kouka || "", Date.now());  // ar＝すかした家の校下
      return { ok: 1, left: left(), half: hv ? 1 : 0 };
    }
    if (b.do !== "town") return { ok: 0, err: "bad", status: 400 };
    const rk = N(b.r, 0, 4); if (rk != null && rk !== u.yr) this.sql.exec("UPDATE users SET yr=? WHERE uid=?", Math.round(rk), u.uid);
    this.sql.exec("INSERT OR IGNORE INTO days VALUES(?,?)", u.uid, d);
    // k＝見たい校下（たけさん「校下を選べて、そこにいるプレイヤーをみれたら」「全員どこで行けるように」）。だれでも、どの校下でも見られる・すかせる
    const k = S(b.k, 24) || u.kouka || "", t0 = Date.parse(d), wx = await this.wx(), hv = this.ykHeavy(d), dug = new Map(this.all("SELECT to_uid,fr,fr2 FROM yuki WHERE day=?", d).map((r) => [r.to_uid, hv && !r.fr2 ? (r.fr === u.uid ? 3 : 2) : 1])), LS = {}, M = [];
    for (const r of this.all("SELECT u.uid,u.name,u.kouka,u.yr,u.yk,u.created,(SELECT MAX(day) FROM days WHERE uid=u.uid) AS ld FROM users u WHERE IFNULL(u.hold,0)=0 OR u.uid=?", u.uid)) {
      const c = r.kouka || "", l = r.ld || jd(r.created || 0), n = Math.max(0, Math.round((t0 - Date.parse(l)) / 864e5)), sn = n > 0 && ![1, 3].includes(dug.get(r.uid)) ? 1 : 0;
      if (!c) continue; const e = LS[c] || (LS[c] = [c, 0, 0]); e[1]++; e[2] += sn; if (c === k && r.uid !== u.uid) M.push({ r, n, sn });
    }
    M.sort((x, y) => y.sn - x.sn || x.n - y.n || (x.r.uid < y.r.uid ? -1 : 1));
    const mates = M.slice(0, YK_MATE).map(({ r, n }) => [r.name, r.yr || 0, Math.min(3, n), "", r.yk || "", r.uid.slice(0, 10), n > 0 ? dug.get(r.uid) || 0 : 0]);
    return { ok: 1, day: d, wx: wx || hv ? { ...(wx || {}), h: hv ? 1 : 0 } : null, k, mates, ls: Object.values(LS), left: left(), y: this.one("SELECT COUNT(*) AS n FROM yuki WHERE ar=?", k).n, ki: u.yk || "", ...this.ykNews(u.uid) };
  }

  // 百万石瓦版（2026-12-29 たけさん「前日の稼いだ石のトップ10」）：きのう（日本時間）にふえた石の上位10人と、聞いた本人の順位。
  // きのうの記録はもう増えないので、1度作ったら日が変わるまで覚えておく。番付から外した人は出さない（外す・もどすのときは watchset で作り直し）
  kw(q) {
    // day＝見返したい日（2026-12-30 たけさん「瓦版 どこかで見返せるように」）。最初の号（12/29の番付）から、きのうまで
    const y = jday(-1), uid = S(q.uid, 40), day = /^\d{4}-\d\d-\d\d$/.test(q.day || "") && q.day >= KW_FIRST && q.day <= y ? q.day : y;
    if (!this.kwc || this.kwc.y !== y) this.kwc = { y, days: this.all("SELECT DISTINCT k.day FROM kday k JOIN users u ON u.uid=k.uid WHERE k.day>=? AND k.day<=? AND k.gain>0 AND IFNULL(u.hold,0)=0 ORDER BY k.day", KW_FIRST, y).map((r) => r.day), D: {} };
    if (!this.kwc.D[day]) {
      const L = this.all("SELECT k.uid,u.name,u.kouka,MIN(k.gain,?) AS v FROM kday k JOIN users u ON u.uid=k.uid WHERE k.day=? AND k.gain>0 AND IFNULL(u.hold,0)=0 ORDER BY v DESC,u.created", KOKU_DAY, day);
      const m = new Map(); let prev = null, pos = 0; L.forEach((r, i) => { if (r.v !== prev) { pos = i + 1; prev = r.v; } m.set(r.uid, { v: r.v, pos }); });
      this.kwc.D[day] = { n: L.length, m, top: L.slice(0, 10).map(({ uid, name, kouka, v }) => ({ name, kouka, v, pos: m.get(uid).pos })) };
    }
    const C = this.kwc.D[day]; return { ok: 1, day, days: this.kwc.days, n: C.n, top: C.top, me: (uid && C.m.get(uid)) || null };
  }

  // まとめて1回：記録の送信（変わったときだけ）・番付の受け取り・届いた知らせの受け取りを1つの通信で（無料枠の回数を3分の1に：2026-12-25 MUSE第214回）
  async tick(b) {
    b = b || {};
    const out = { ok: 1, now: Date.now() };
    const u = await this.auth(b);
    if (b.sync && u) out.sync = await this.sync({ ...b.sync, uid: b.uid, key: b.key });
    if (b.at && u) { this.aitePut(u, b.at); out.at = 1; }  // きょうの相手に出す編成・十問
    if (b.rank) out.rank = this.rank({ ...b.rank, uid: S(b.uid, 40) });
    if (u) out.inbox = await this.inbox({ uid: b.uid, key: b.key, ack: b.ack });
    out.reg = !!u;
    if (u) { const w = this.ykNews(u.uid); if (w.got.length || w.thx.length) out.yk = { g: w.got.length, t: w.thx }; }  // 雪すかしの知らせ
    if (this.isAdm(u)) { const w = this.watch(); out.watch = { red: w.red, n: w.n, toi: this.one("SELECT COUNT(*) AS n FROM toi WHERE seen=0").n, toiAll: this.one("SELECT COUNT(*) AS n FROM toi").n }; }  // 見張りの数（たけさんのスマホにだけ）
    return out;
  }

  // いま出ている果たし状の一覧（2027-01-01 たけさん「ストーリーに載せてるのを見れてすぐ挑戦できるシステムに」「果し状の一覧も装填」）
  // put＝ストーリーに出した時、そのリンクの中身を1人1種類1通だけ24時間あずかる（同じ日に出し直しても、時刻は最初のまま＝上に来続けない）／list＝一覧。出すのは出した人の名前と所属だけ。だれが挑んだかは、ここでは持たない・出さない
  // u はリンクに入っている番号と同じ先頭10文字（画面の側で、リンクの中身と出した人が同じか確かめるため）
  async hata(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    const now = Date.now(), H = 864e5;
    if (b.do === "put") {
      const kind = S(b.kind, 4), c = S(b.c, 300), d = jday();
      if (!(kind === "hs" ? /^H[\w~.\-]{20,250}$/ : kind === "fb" ? /^[FG][\w~.\-]{20,250}$/ : /^$a/).test(c)) return { ok: 0, err: "bad", status: 400 };
      this.sql.exec("DELETE FROM hata WHERE at<?", now - H);
      const o = this.one("SELECT day,at FROM hata WHERE uid=? AND kind=?", u.uid, kind);
      this.sql.exec("INSERT INTO hata(uid,kind,day,c,at) VALUES(?,?,?,?,?) ON CONFLICT(uid,kind) DO UPDATE SET day=excluded.day,c=excluded.c,at=excluded.at", u.uid, kind, d, c, o && o.day === d ? o.at : Math.round(Math.min(now, Math.max(now - H, N(b.at, 0, 1e15) ?? now))));  // b.at＝一覧ができる前にストーリーへ出した時刻
      return { ok: 1 };
    }
    return { ok: 1, list: this.all("SELECT h.uid,h.kind,h.c,h.at,u.name,u.kouka FROM hata h JOIN users u ON u.uid=h.uid WHERE h.at>? AND IFNULL(u.hold,0)=0 ORDER BY h.at DESC LIMIT 100", now - H).map((x) => ({ u: x.uid.slice(0, 10), n: x.name, o: x.kouka, k: x.kind, c: x.c, at: x.at })) };
  }

  // きょうの相手（2027-01-02 たけさん「一覧があってその日のバトルが自動でアップされてて、自分から選べる」）
  // 預かる：fb＝編成・hs＝最後の十問（どちらも果たし状のリンクと同じ中身）・r＝位。送られてきた分だけ書きかえる
  aitePut(u, a) {
    a = a || {}; const fb = S(a.fb, 300), hs = S(a.hs, 300), hd = S(a.hd, 10), r = Math.round(N(a.r, 0, 9) ?? 0);
    const f = /^[FG][\w~.\-]{20,250}$/.test(fb) ? fb : null, h = /^H[\w~.\-]{20,250}$/.test(hs) && DAY.test(hd) ? hs : null;
    this.sql.exec("INSERT INTO aite(uid,fb,hs,hd,r,at) VALUES(?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET fb=IFNULL(excluded.fb,fb),hs=IFNULL(excluded.hs,hs),hd=IFNULL(excluded.hd,hd),r=excluded.r,at=excluded.at", u.uid, f, h, h ? hd : null, r, Date.now());
  }
  // list＝3日以内に遊んだ人から、毎回ちがう順に最大60人（えらぶのは画面の側）。いま同じ種類の果たし状を出している人は、そちらで挑めるので入れない／res＝結果。挑んだ人の名前は持ち主にも返さず、数だけ
  async aite(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    const d = jday(), now = Date.now();
    if (b.do === "res") {
      this.sql.exec("DELETE FROM asent WHERE day<?", jday(-2));
      for (const x of (Array.isArray(b.L) ? b.L : []).slice(0, 30)) {
        const to = this.who(x && x.to), k = S(x && x.k, 4);
        if (!to || to === u.uid || !["hs", "fb"].includes(k)) continue;
        if (this.one("SELECT COUNT(*) AS n FROM asent WHERE fr=? AND kind=? AND day=?", u.uid, k, d).n >= (k === "fb" ? 5 : 2)) continue;  // 1日に 札5人・クイズ2人まで
        if (this.one("SELECT fr FROM asent WHERE fr=? AND too=? AND kind=? AND day=?", u.uid, to, k, d)) continue;
        this.sql.exec("INSERT INTO asent VALUES(?,?,?,?)", u.uid, to, k, d);
        this.sql.exec("INSERT INTO adef(uid,day,n,w) VALUES(?,?,1,?) ON CONFLICT(uid,day) DO UPDATE SET n=n+1,w=w+excluded.w", to, d, x.w ? 1 : 0);
      }
      return { ok: 1 };
    }
    const y3 = jday(-2), H = new Set(this.all("SELECT uid||kind AS k FROM hata WHERE at>?", now - 864e5).map((r) => r.k));
    const L = this.all("SELECT a.uid,a.fb,a.hs,a.hd,a.r,u.name,u.kouka FROM aite a JOIN users u ON u.uid=a.uid WHERE a.uid<>? AND IFNULL(u.hold,0)=0 AND (a.at>? OR EXISTS(SELECT 1 FROM days WHERE uid=a.uid AND day>=?)) ORDER BY RANDOM() LIMIT 60", u.uid, now - 3 * 864e5, y3)
      .map((x) => ({ u: x.uid.slice(0, 10), n: x.name, o: x.kouka, r: x.r, fb: H.has(x.uid + "fb") ? null : x.fb, hs: H.has(x.uid + "hs") || !x.hd || x.hd < y3 ? null : x.hs })).filter((x) => x.fb || x.hs);
    const df = this.one("SELECT n,w FROM adef WHERE uid=? AND day=?", u.uid, jday(-1));
    return { ok: 1, L, df: df ? [df.n, df.w] : null };
  }

  // 果たし状・札バトルの結果を、出した本人へ届ける（届け先 uid は果たし状のリンクに入っている）
  async send(b, ip) {
    b = b || {};
    if (b.guest) return await this.guest(b, ip);
    const from = await this.auth({ uid: b.fromUid, key: b.fromKey }); if (!from) return { ok: 0, err: "auth", status: 401 };  // 送り主の本人確認（2026-12-25 総チェック8班：作り物の結果を送らせない）
    const to = this.who(b.to), kind = S(b.kind, 4);
    if (to === from.uid) return { ok: 0, err: "self", status: 400 };
    this.sql.exec("CREATE TABLE IF NOT EXISTS sent(fr TEXT, too TEXT, kind TEXT, day TEXT, n INT, PRIMARY KEY(fr,too,kind,day))");
    const sn = this.one("SELECT n FROM sent WHERE fr=? AND too=? AND kind=? AND day=?", from.uid, to, kind, jday());
    if (sn && sn.n >= 3) return { ok: 0, err: "limit" };  // 同じ相手へは1日3通まで
    if (!["hs", "fb"].includes(kind) || !to) return { ok: 0, err: "bad", status: 400 };
    const o = b.body && typeof b.body === "object" ? b.body : {}, id = S(o.id, 20);
    const bo = { id, rid: await RID(from.uid, id) };  // 控えの番号はサーバーの記録から（同じ勝負を何度も数えさせるのを防ぐ：2026-12-26）。だれが挑んだかは相手に一切わたさない（2026-12-30 たけさん「挑んだ人の名前は相手に知られないように。じゃないと挑めない」）
    if (kind === "hs") { const v = N(o.s, 0, 1000); if (!id || v == null) return { ok: 0, err: "bad", status: 400 }; bo.s = Math.round(v * 10) / 10; } else { if (!id) return { ok: 0, err: "bad", status: 400 }; bo.win = o.win ? 1 : 0; }
    Object.assign(bo, BD(kind, o));
    const body = JSON.stringify(bo);
    const cnt = this.one("SELECT COUNT(*) AS n FROM inbox WHERE uid=?", to).n;
    if (cnt > 300) return { ok: 0, err: "full" };
    this.sql.exec("INSERT INTO inbox(uid,kind,body,created) VALUES(?,?,?,?)", to, kind, body, Date.now());
    this.sql.exec("INSERT INTO sent VALUES(?,?,?,?,1) ON CONFLICT(fr,too,kind,day) DO UPDATE SET n=n+1", from.uid, to, kind, jday());
    return { ok: 1 };
  }

  // まだ参加していない人の挑戦（2026-12-25 たけさん「直せ」）：名前は必ず「名無しの挑戦者」。番付の勝ち数にも数える（12/30〜・ゲームの側）。
  // かせぎ防止：同じ人から同じ相手へは1日1通・同じ回線からは1日5通・1人が受け取るのは種類ごとに1日30通まで
  async guest(b, ip) {
    const fr = S(b.fromUid, 40), to = this.who(b.to), kind = S(b.kind, 4), o = b.body && typeof b.body === "object" ? b.body : {}, d = jday();
    if (!/^[0-9a-z]{8,40}$/.test(fr) || !to || to === fr || !["hs", "fb"].includes(kind) || this.one("SELECT uid FROM users WHERE uid=?", fr)) return { ok: 0, err: "bad", status: 400 };
    this.sql.exec("CREATE TABLE IF NOT EXISTS sent(fr TEXT, too TEXT, kind TEXT, day TEXT, n INT, PRIMARY KEY(fr,too,kind,day))");
    const lim = [["g:" + fr, 1], ["ip:" + (await sha("hmq" + ip)).slice(0, 16), 5], ["gall", 30]];
    for (const [k, mx] of lim) { const r = this.one("SELECT n FROM sent WHERE fr=? AND too=? AND kind=? AND day=?", k, to, kind, d); if (r && r.n >= mx) return { ok: 0, err: "limit" }; }
    if (this.one("SELECT COUNT(*) AS n FROM inbox WHERE uid=?", to).n > 300) return { ok: 0, err: "full" };
    const body = { id: S(o.id, 20), rid: await RID(fr, S(o.id, 20)), g: 1 };
    if (kind === "hs") { const v = N(o.s, 0, 1000); if (v == null) return { ok: 0, err: "bad", status: 400 }; body.s = Math.round(v * 10) / 10; } else body.win = o.win ? 1 : 0;
    Object.assign(body, BD(kind, o));
    this.sql.exec("INSERT INTO inbox(uid,kind,body,created) VALUES(?,?,?,?)", to, kind, JSON.stringify(body), Date.now());
    for (const [k] of lim) this.sql.exec("INSERT INTO sent VALUES(?,?,?,?,1) ON CONFLICT(fr,too,kind,day) DO UPDATE SET n=n+1", k, to, kind, d);
    return { ok: 1 };
  }

  async inbox(b) {
    const u = await this.auth(b); if (!u) return { ok: 0, err: "auth", status: 401 };
    // ack＝前の回までに受け取った番号。そこまでを消し、残りを渡す（渡した分は、次に「受け取った」と言われるまで消さない＝返事が途中で切れても無くならない：2026-12-26）
    const ack = b.ack == null ? null : N(b.ack, 0, 1e15);
    if (ack) this.sql.exec("DELETE FROM inbox WHERE uid=? AND id<=?", u.uid, ack);
    const rows = this.all("SELECT id,kind,body,created FROM inbox WHERE uid=? ORDER BY id LIMIT 100", u.uid);
    if (ack == null && rows.length) this.sql.exec("DELETE FROM inbox WHERE uid=? AND id<=?", u.uid, rows[rows.length - 1].id);
    return { ok: 1, msgs: rows.map((r) => ({ id: r.id, kind: r.kind, at: r.created, body: ((o) => { if (r.kind === "hs" || r.kind === "fb") { delete o.nm; delete o.k; delete o.ds; delete o.ss; } return o; })(JSON.parse(r.body)) })) };
  }
}
