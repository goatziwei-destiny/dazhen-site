// AI 接上工作台的第一步：登記。不用存東西，因為登入完只准回到 lib/desk-link.js 的 APPS 那幾個網址。
import { APPS, json, rand } from '../../../../lib/desk-link.js';
export async function onRequestPost({ request }) {
  let d; try { d = await request.json(); } catch (e) { d = null; }
  const u = d && Array.isArray(d.redirect_uris) ? d.redirect_uris : [];
  if (!u.length || !u.every((x) => typeof x === 'string' && Object.hasOwn(APPS, x))) return json(400, { error: 'invalid_redirect_uri', error_description: 'Only the Claude and Muse callback URLs are accepted.' });
  return json(201, { client_id: 'desk-' + rand().slice(0, 16), client_id_issued_at: Math.floor(Date.now() / 1000), redirect_uris: u, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], client_name: String(d.client_name || '').slice(0, 80) || 'AI' });
}
