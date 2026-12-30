// AI 接上工作台的第三步：GitHub 確認是本人後，發一張只能用一次的憑條給 AI。GitHub 的權杖只用來確認身分，看完就作廢，不存也不給 AI。
import { editor, rand, say, sha, store } from '../../../../lib/desk-link.js';
export async function onRequestGet({ request, env, waitUntil }) {
  const u = new URL(request.url), code = u.searchParams.get('code') || '', key = u.searchParams.get('state') || '', mine = ((request.headers.get('Cookie') || '').match(/(?:^|;\s*)cms_link=([^;]+)/) || [])[1];
  const db = store(env), id = (env.GITHUB_CLIENT_ID || '').trim(), secret = (env.GITHUB_CLIENT_SECRET || '').trim();
  if (!db || !id || !secret) return say(503, '還沒設定好', '網站這邊的設定還沒完成，所以還不能連接。');
  const r = key && key === mine ? await db.take('req:' + key) : null; if (!r) return say(400, '時間過了', '請回到 AI 那邊，再按一次連接。');
  if (!code) return say(400, '沒有連接', 'GitHub 沒有確認身分。要再試的話，請回到 ' + r.app + ' 重新按連接。');
  try {
    const x = await fetch('https://github.com/login/oauth/access_token', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'dazhen-site-cms' }, body: JSON.stringify({ client_id: id, client_secret: secret, code, redirect_uri: u.origin + '/api/cms/callback/link' }) }), d = await x.json(), t = d && d.access_token;
    if (!t) return say(400, '沒有連接', 'GitHub 登入沒有成功，請回到 ' + r.app + ' 重新按連接。');
    const ok = await editor(t);
    waitUntil(fetch('https://api.github.com/applications/' + id + '/token', { method: 'DELETE', headers: { Authorization: 'Basic ' + btoa(id + ':' + secret), Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'dazhen-site-cms' }, body: JSON.stringify({ access_token: t }) }).catch(() => null));
    if (!ok) return say(403, '不能連接', '這個 GitHub 帳號不能編輯網站，所以不能連接。');
  } catch (e) { return say(502, '連不到 GitHub', '請等一下，再回到 ' + r.app + ' 重新按連接。'); }
  const c = rand(); await db.put('code:' + await sha(c), { app: r.app, client: r.client, back: r.back, challenge: r.challenge }, 120);
  const to = new URL(r.back); to.searchParams.set('code', c); if (r.state) to.searchParams.set('state', r.state); to.searchParams.set('iss', u.origin);
  return new Response(null, { status: 302, headers: { Location: to.toString(), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Set-Cookie': 'cms_link=; Path=/api/cms; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
}
