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
  if (!(env.GITHUB_CLIENT_ID || '').trim() || !(env.GITHUB_CLIENT_SECRET || '').trim()) return page('error', { message: '後台登入還沒設定好。' });
  let data;
  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'dazhen-site-cms' },
      body: JSON.stringify({ client_id: (env.GITHUB_CLIENT_ID || '').trim(), client_secret: (env.GITHUB_CLIENT_SECRET || '').trim(), code, redirect_uri: url.origin + '/api/cms/callback' }),
    });
    data = await r.json();
  } catch (e) {
    return page('error', { message: '連不到 GitHub，請稍後再試。' });
  }
  if (!data || !data.access_token) {
    // 把 GitHub 回的錯誤代碼一起顯示（例如 incorrect_client_credentials＝金鑰不對；bad_verification_code＝登入碼過期或用過），方便查原因。代碼不含任何機密。
    const why = data && typeof data.error === 'string' ? data.error.replace(/[^a-z_]/g, '').slice(0, 40) : '';
    const hint = why === 'incorrect_client_credentials' ? '（後台金鑰不對，要重設 GITHUB_CLIENT_SECRET）'
      : why === 'bad_verification_code' ? '（登入碼過期或已用過，關掉視窗再登入一次）'
      : why === 'redirect_uri_mismatch' ? '（回呼網址不符）' : '';
    return page('error', { message: 'GitHub 沒有給登入憑證，請重新登入。' + (why ? ' 原因：' + why + hint : '') });
  }
  return page('success', { token: data.access_token, provider: 'github' });
}
