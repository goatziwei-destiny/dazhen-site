// 部落格後台的 GitHub 登入：第二步，GitHub 授權完回到這裡，換到登入憑證後交給後台視窗。
// 憑證只用 postMessage 交給「同一個網站」打開的後台視窗，不存在伺服器、不放網址裡。
function page(status, payload) {
  const msg = JSON.stringify('authorization:github:' + status + ':' + JSON.stringify(payload)).replace(/</g, '\\u003c');
  const html = `<!doctype html><meta charset="utf-8"><title>登入中…</title><p>${status === 'success' ? '登入成功，這個視窗會自動關閉。' : '登入沒有成功，請關掉這個視窗再試一次。'}</p>
<script>
(function () {
  var msg = ${msg}, origin = location.origin;
  if (!window.opener) return;
  function receive(e) {
    if (e.origin !== origin) return;
    window.removeEventListener('message', receive);
    window.opener.postMessage(msg, origin);
    ${status === 'success' ? 'setTimeout(function () { window.close(); }, 300);' : ''}
  }
  window.addEventListener('message', receive);
  window.opener.postMessage('authorizing:github', origin);
})();
</script>`;
  return new Response(html, {
    status: status === 'success' ? 200 : 400,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      // 用過就清掉 state
      'Set-Cookie': 'cms_oauth_state=; Path=/api/cms; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
    },
  });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code') || '';
  const state = url.searchParams.get('state') || '';
  const cookie = request.headers.get('Cookie') || '';
  const saved = (cookie.match(/(?:^|;\s*)cms_oauth_state=([^;]+)/) || [])[1] || '';
  if (!code || !state || !saved || state !== saved) return page('error', { message: '登入逾時或來源不對，請重新登入。' });
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return page('error', { message: '後台登入還沒設定好。' });
  let data;
  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'dazhen-site-cms' },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: url.origin + '/api/cms/callback' }),
    });
    data = await r.json();
  } catch (e) {
    return page('error', { message: '連不到 GitHub，請稍後再試。' });
  }
  if (!data || !data.access_token) return page('error', { message: 'GitHub 沒有給登入憑證，請重新登入。' });
  return page('success', { token: data.access_token, provider: 'github' });
}
