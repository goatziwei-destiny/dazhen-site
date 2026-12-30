// AI 接上工作台的最後一步：憑條換通行證；通行證過期時換新的（舊的留兩分鐘，免得網路斷一下就要重接）。
import { issue, json, sha, store } from '../../../../lib/desk-link.js';
export async function onRequestPost({ request, env }) {
  const db = store(env); if (!db) return json(503, { error: 'temporarily_unavailable' });
  const f = await request.formData().catch(() => null), q = (k) => (f ? String(f.get(k) || '') : ''), no = (e) => json(400, { error: e });
  if (q('grant_type') === 'authorization_code') {
    const c = q('code') && await db.take('code:' + await sha(q('code')));
    if (!c || c.client !== q('client_id') || c.back !== q('redirect_uri') || !/^[\w.~-]{43,128}$/.test(q('code_verifier')) || await sha(q('code_verifier')) !== c.challenge) return no('invalid_grant');
    return json(200, await issue(db, c.app, c.client));
  }
  if (q('grant_type') === 'refresh_token') {
    const k = 'rt:' + await sha(q('refresh_token')), v = q('refresh_token') && await db.get(k); if (!v || (q('client_id') && v.client !== q('client_id'))) return no('invalid_grant');
    await db.put(k, v, 120); return json(200, await issue(db, v.app, v.client));
  }
  return no('unsupported_grant_type');
}
