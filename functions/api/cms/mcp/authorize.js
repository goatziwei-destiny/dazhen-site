// AI 接上工作台的第二步：大正看清楚能做什麼，按同意，再用 GitHub 登入確認是本人。
import { APPS, page, rand, say, store } from '../../../../lib/desk-link.js';
const COOKIE = 'cms_link', bake = (v, age) => `${COOKIE}=${v}; Path=/api/cms; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), q = (k) => u.searchParams.get(k) || '', db = store(env), id = (env.GITHUB_CLIENT_ID || '').trim();
  const back = q('redirect_uri'), app = Object.hasOwn(APPS, back) ? APPS[back] : '';
  if (!app) return say(400, '不能連接', '這個連接不是從 Claude 或 Muse 來的，所以擋下來了。');
  if (!db || !id) return say(503, '還沒設定好', '網站這邊的設定還沒完成，所以還不能連接。');
  if (q('response_type') !== 'code' || q('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(q('code_challenge')) || !q('client_id') || q('client_id').length > 300 || q('state').length > 2000) return say(400, '不能連接', '連接的資料不完整，請回到 ' + app + ' 再按一次。');
  const res = q('resource'); if (res && res.replace(/\/$/, '') !== u.origin + '/api/cms/mcp') return say(400, '不能連接', '連接的網址不對，請確認貼的是 ' + u.origin + '/api/cms/mcp');
  const key = rand(); await db.put('req:' + key, { app, back, client: q('client_id'), state: q('state'), challenge: q('code_challenge') }, 600);
  return page(200, `讓 ${app} 連接你的寫作工作台？`, `<p>同意之後，${app} 可以：</p><ul><li>讀你在工作台交辦的那一篇</li><li>讀寫稿規範，和已上線文章的標題</li><li>把建議或新的草稿放進工作台，等你看過再決定用不用</li></ul><p>它不能存進後台、不能發布，也看不到你其他的稿子、客人資料和預約。</p><p class="s">按下去會用 GitHub 確認是你本人，然後回到 ${new URL(back).hostname}。如果不是你自己按的連接，請直接關掉這一頁。</p><form method="post"><input type="hidden" name="key" value="${key}"><button>同意，連接 ${app}</button></form>`, { 'Set-Cookie': bake(key, 600) });
}
export async function onRequestPost({ request, env }) {
  const f = await request.formData().catch(() => null), key = f ? String(f.get('key') || '') : '', mine = ((request.headers.get('Cookie') || '').match(/(?:^|;\s*)cms_link=([^;]+)/) || [])[1];
  const db = store(env); if (!key || key !== mine || !db || !(await db.get('req:' + key))) return say(400, '時間過了', '請回到 AI 那邊，再按一次連接。');
  const to = new URL('https://github.com/login/oauth/authorize');
  to.searchParams.set('client_id', (env.GITHUB_CLIENT_ID || '').trim()); to.searchParams.set('redirect_uri', new URL(request.url).origin + '/api/cms/callback/link'); to.searchParams.set('scope', 'public_repo'); to.searchParams.set('state', key);
  return new Response(null, { status: 303, headers: { Location: to.toString(), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
