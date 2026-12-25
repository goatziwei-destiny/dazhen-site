// 部落格後台 GitHub 登入（functions/api/cms/）的離線測試：node tools/cms-login-test.mjs
import assert from 'node:assert/strict';
import { onRequestGet as auth } from '../functions/api/cms/auth.js';
import { onRequestGet as callback } from '../functions/api/cms/callback.js';

const env = { GITHUB_CLIENT_ID: 'cid', GITHUB_CLIENT_SECRET: 'sec' };
const ORIGIN = 'https://starrygoat.com';

// 1. 第一步：導到 GitHub，帶 client_id、回呼網址、最小權限、state；state 放 cookie
let r = await auth({ request: new Request(ORIGIN + '/api/cms/auth?provider=github&scope=repo'), env });
assert.equal(r.status, 302);
const loc = new URL(r.headers.get('Location'));
assert.equal(loc.origin + loc.pathname, 'https://github.com/login/oauth/authorize');
assert.equal(loc.searchParams.get('client_id'), 'cid');
assert.equal(loc.searchParams.get('redirect_uri'), ORIGIN + '/api/cms/callback');
assert.equal(loc.searchParams.get('scope'), 'public_repo');   // 不跟著 Decap 要的 repo（含私人 repo）權限
const state = loc.searchParams.get('state');
assert.match(r.headers.get('Set-Cookie'), new RegExp('cms_oauth_state=' + state + ';.*HttpOnly; Secure'));
// 沒設定 client id → 500，不導走
r = await auth({ request: new Request(ORIGIN + '/api/cms/auth'), env: {} });
assert.equal(r.status, 500);

// 2. 回呼：state 對不上 → 失敗頁，而且完全不去 GitHub 換憑證
let called = 0;
globalThis.fetch = async (url, opt) => { called++; assert.equal(url, 'https://github.com/login/oauth/access_token');
  const b = JSON.parse(opt.body); assert.equal(b.client_secret, 'sec'); assert.equal(b.code, 'C1');
  return new Response(JSON.stringify({ access_token: 'tok<script>' }), { headers: { 'Content-Type': 'application/json' } }); };
r = await callback({ request: new Request(ORIGIN + '/api/cms/callback?code=C1&state=bad', { headers: { Cookie: 'cms_oauth_state=' + state } }), env });
assert.equal(r.status, 400); assert.equal(called, 0);
r = await callback({ request: new Request(ORIGIN + '/api/cms/callback?code=C1&state=' + state), env });   // 沒有 cookie
assert.equal(r.status, 400); assert.equal(called, 0);

// 3. 回呼成功：憑證只用 postMessage 交給同一個網站，token 裡的 < 被跳脫，不會跑出 </script>
r = await callback({ request: new Request(ORIGIN + '/api/cms/callback?code=C1&state=' + state, { headers: { Cookie: 'a=1; cms_oauth_state=' + state } }), env });
assert.equal(r.status, 200); assert.equal(called, 1);
let html = await r.text();
assert.ok(html.includes('authorization:github:success:'));
assert.ok(!html.includes('tok<script>'));
assert.ok(html.includes('postMessage(msg, origin)'));
assert.ok(!/postMessage\([^)]*['"]\*['"]/.test(html), '不能用 * 當目標網站');
assert.equal(r.headers.get('Cache-Control'), 'no-store');
assert.match(r.headers.get('Set-Cookie'), /Max-Age=0/);

// 4. GitHub 沒給憑證 → 失敗頁
globalThis.fetch = async () => new Response(JSON.stringify({ error: 'bad_verification_code' }));
r = await callback({ request: new Request(ORIGIN + '/api/cms/callback?code=C1&state=' + state, { headers: { Cookie: 'cms_oauth_state=' + state } }), env });
assert.equal(r.status, 400);
html = await r.text(); assert.ok(html.includes('authorization:github:error:'));

// 5. 頁面上已經沒有 Netlify Identity
import fs from 'node:fs';
for (const f of ['layouts/_default/baseof.html', 'static/admin/index.html']) assert.ok(!/netlify-identity|netlifyIdentity/.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f);
console.log('cms-login-test：全部通過');
