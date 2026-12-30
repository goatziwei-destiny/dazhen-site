// 工作台這一頭：把文章交給 AI、看回覆好了沒、中斷連接。看狀態和交辦要後台登入；看回覆用那次交辦的編號（猜不到、一天就過期）。
import { DAY, editor, json, now, rand, store } from '../../../lib/desk-link.js';
export async function onRequestPost({ request, env }) {
  const db = store(env); if (!db) return json(200, { error: 'setup' });
  let d; try { d = await request.json(); } catch (e) { d = null; } if (!d) return json(400, { error: 'bad' });
  try {
    if (d.do === 'look') { const j = typeof d.id === 'string' && await db.get('job:' + d.id); return json(200, j ? { by: j.by || '', seen: !!j.seen, reply: j.reply || null } : { gone: true }); }
    if (!(await editor((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim()))) return json(401, { error: 'login' });
    const apps = async () => [...new Set((await db.list('rt:')).map((x) => x.app))].sort();
    if (d.do === 'status') return json(200, { apps: await apps() });
    if (d.do === 'send') {
      if (!/^(polish|write)$/.test(d.kind) || typeof d.text !== 'string' || !d.text.trim()) return json(400, { error: 'bad' }); if (d.text.length > 100000) return json(413, { error: 'long' });
      const id = rand(); await db.put('job:' + id, { kind: d.kind, text: d.text, at: now() }, DAY); await db.put('last', { id }, DAY); return json(200, { id });
    }
    if (d.do === 'off') { await db.wipe('at:'); await db.wipe('rt:'); return json(200, { apps: [] }); }
    return json(400, { error: 'bad' });
  } catch (e) { return json(502, { error: 'busy' }); }
}
