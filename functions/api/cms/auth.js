// 部落格後台（/admin/，Decap CMS）的 GitHub 登入：第一步，把大正帶到 GitHub 的「授權」畫面。
// 只在 Cloudflare Pages 上執行（Netlify 不會跑 functions/ 這個資料夾）。
// 需要在 Cloudflare Pages 專案設定兩個環境變數：GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET（後者設成「加密」）。
export async function onRequestGet({ request, env }) {
  if (!(env.GITHUB_CLIENT_ID || '').trim()) {
    return new Response('後台登入還沒設定好（缺 GITHUB_CLIENT_ID）。', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const origin = new URL(request.url).origin;
  const state = crypto.randomUUID();
  const to = new URL('https://github.com/login/oauth/authorize');
  to.searchParams.set('client_id', (env.GITHUB_CLIENT_ID || '').trim());
  to.searchParams.set('redirect_uri', origin + '/api/cms/callback');
  // 網站 repo 是公開的，只要「公開 repo 的寫入權」就夠，不拿私人 repo 的權限
  to.searchParams.set('scope', 'public_repo');
  to.searchParams.set('state', state);
  return new Response(null, {
    status: 302,
    headers: {
      Location: to.toString(),
      'Set-Cookie': `cms_oauth_state=${state}; Path=/api/cms; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      'Cache-Control': 'no-store',
    },
  });
}
