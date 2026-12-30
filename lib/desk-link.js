// 寫作工作台 ↔ AI 對話（Claude、Muse）的共用程式。暫存在 Cloudflare D1（綁定名稱 DESK_DB），到期就清掉。
// AI 只能「讀大正交辦的那一篇和寫稿規範」和「交回建議或草稿」。它沒有 GitHub 的權限，所以不能存進後台、不能發布，也看不到客人資料。
// doc:<編號> 是還沒存進後台的稿子（自動備份，AI 交的新稿也放這裡）。正本是 GitHub 的後台草稿，存進去後這裡就清掉。
export const REPO = 'goatziwei-destiny/dazhen-site';
// 登入完只准回到這兩個 AI 的固定網址，其他一律拒絕
export const APPS = {
  'https://claude.ai/api/mcp/auth_callback': 'Claude',
  'https://claude.com/api/mcp/auth_callback': 'Claude',
  'https://agent.meta.ai/api/hatch/oauth/callback': 'Muse',
};
export const KEEP = 90 * 86400;   // 沒存進後台的稿子，最後一次修改後留 90 天
export const DAY = 86400, now = () => Math.floor(Date.now() / 1000);
export const json = (status, body, more) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...more } });
export const rand = () => { const b = crypto.getRandomValues(new Uint8Array(32)); return b64u(b); };
export const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const sha = async (s) => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

let made = null;
export function store(env) {
  const db = env.DESK_DB; if (!db) return null;
  const ready = () => (made = made || db.prepare('CREATE TABLE IF NOT EXISTS desk (k TEXT PRIMARY KEY, v TEXT NOT NULL, exp INTEGER NOT NULL)').run().catch((e) => { made = null; throw e; }));
  return {
    async get(k) { await ready(); const r = await db.prepare('SELECT v FROM desk WHERE k = ? AND exp > ?').bind(k, now()).first(); return r ? JSON.parse(r.v) : null; },
    async put(k, v, ttl) { await ready(); await db.prepare('DELETE FROM desk WHERE exp <= ?').bind(now()).run(); await db.prepare('INSERT INTO desk (k, v, exp) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, exp = excluded.exp').bind(k, JSON.stringify(v), now() + ttl).run(); },
    // 只有還是第 rev 版才寫得進去（0＝還沒有這一筆）。比對和寫入同一步做完，兩台同時存也只有一台成功
    async swap(k, v, ttl, rev) {
      await ready(); await db.prepare('DELETE FROM desk WHERE exp <= ?').bind(now()).run(); const x = JSON.stringify(v), exp = now() + ttl;
      return !!(await (rev ? db.prepare("UPDATE desk SET v = ?, exp = ? WHERE k = ? AND json_extract(v, '$.rev') = ? RETURNING k").bind(x, exp, k, rev) : db.prepare('INSERT INTO desk (k, v, exp) VALUES (?, ?, ?) ON CONFLICT(k) DO NOTHING RETURNING k').bind(k, x, exp)).first());
    },
    // 只能用一次的東西：拿到就刪，兩個人同時拿也只有一個拿得到
    async take(k) { await ready(); const r = await db.prepare('DELETE FROM desk WHERE k = ? AND exp > ? RETURNING v').bind(k, now()).first(); return r ? JSON.parse(r.v) : null; },
    async list(p) { await ready(); const r = await db.prepare('SELECT v FROM desk WHERE k >= ? AND k < ? AND exp > ?').bind(p, p + '~', now()).all(); return r.results.map((x) => JSON.parse(x.v)); },
    async heads(p) { await ready(); const r = await db.prepare("SELECT k, json_extract(v, '$.rev') AS rev, json_extract(v, '$.gone') AS gone FROM desk WHERE k >= ? AND k < ? AND exp > ?").bind(p, p + '~', now()).all(); return r.results.map((x) => ({ id: x.k.slice(p.length), rev: x.rev, gone: !!x.gone })); },
    async wipe(p) { await ready(); await db.prepare('DELETE FROM desk WHERE k >= ? AND k < ?').bind(p, p + '~').run(); },
  };
}
// 是不是後台的人：GitHub 登入，而且能寫入這個網站的 repo
export async function editor(token) {
  if (!token) return false;
  const r = await fetch('https://api.github.com/repos/' + REPO, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'dazhen-site-cms' } });
  if (r.status >= 500 || r.status === 403 || r.status === 429) throw new Error('github');
  const d = r.ok ? await r.json() : null; return !!(d && d.permissions && d.permissions.push);
}
export async function issue(db, app, client) {
  const at = rand(), rt = rand(), v = { app, client, at: now() };
  await db.put('at:' + await sha(at), v, 8 * 3600); await db.put('rt:' + await sha(rt), v, 90 * DAY);
  return { access_token: at, token_type: 'Bearer', expires_in: 8 * 3600, refresh_token: rt, scope: 'desk' };
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export function page(status, title, body, more) {
  return new Response(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>:root{color-scheme:light dark}body{margin:0;background:#f3ecdc;color:#1f2a2e;font:17px/1.8 "Noto Sans TC","Microsoft JhengHei",sans-serif}main{max-width:30em;margin:8vh auto;padding:28px;background:#fffdf7;border-radius:14px}h1{font-size:22px;margin:0 0 12px;color:#1d3a40}ul{padding-left:1.3em}button{font:inherit;font-weight:700;min-height:48px;padding:6px 26px;border:0;border-radius:99px;background:#1d3a40;color:#fff;cursor:pointer}.s{color:#5d6664;font-size:15px}@media(prefers-color-scheme:dark){body{background:#15181b;color:#e9e4d8}main{background:#22262a}h1{color:#f0d9a0}button{background:#e5bd62;color:#1d2326}.s{color:#b3b0a6}}@media(max-width:560px){main{margin:0;min-height:100vh;border-radius:0;box-sizing:border-box}}</style><main><h1>${esc(title)}</h1>${body}</main></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'", 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex', ...more } });
}
export const say = (status, title, text) => page(status, title, '<p>' + esc(text) + '</p>');
