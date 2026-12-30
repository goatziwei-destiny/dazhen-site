// 工作台這一頭：把文章交給 AI、看回覆好了沒、中斷連接，還有自動備份還沒存進後台的稿子（docs、put、drop）。看狀態和交辦要後台登入；看回覆用那次交辦的編號（猜不到、一天就過期）。
import { DAY, KEEP, editor, json, now, rand, store } from '../../../lib/desk-link.js';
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
      const id = rand(); await db.put('job:' + id, { kind: d.kind, title: typeof d.title === 'string' ? d.title.trim().slice(0, 200) : '', text: d.text, at: now(), ...(d.full === true ? { full: true } : {}) }, DAY); await db.put('last', { id }, DAY); return json(200, { id });
    }
    // 自動備份：每份稿有版本號 rev。拿著舊版本來存就不收（clash），免得兩台電腦互相蓋掉
    if (d.do === 'docs') {
      const have = d.have && typeof d.have === 'object' ? d.have : {}, docs = [];
      for (const x of await db.heads('doc:')) { if (x.gone || have[x.id] === x.rev) docs.push(x); else { const j = await db.get('doc:' + x.id); if (j) docs.push({ id: x.id, rev: j.rev, gone: !!j.gone, doc: j.doc }); } }
      return json(200, { docs });
    }
    if (d.do === 'put' || d.do === 'drop') {
      if (typeof d.id !== 'string' || !/^[\w-]{3,60}$/.test(d.id)) return json(400, { error: 'bad' }); const k = 'doc:' + d.id, was = await db.get(k);
      if (d.do === 'drop') {   // 帶著版本來刪：別台剛存了新的就不刪
        if (was && !was.gone && ((d.rev && d.rev !== was.rev) || !(await db.swap(k, { rev: was.rev + 1, gone: true }, KEEP, was.rev)))) return json(200, { clash: true }); return json(200, { ok: true });
      }
      if (!d.doc || typeof d.doc !== 'object' || Array.isArray(d.doc)) return json(400, { error: 'bad' }); if (JSON.stringify(d.doc).length > 1500000) return json(413, { error: 'long' });
      if (was && !was.gone && was.rev !== d.rev) return json(200, { clash: true }); if (!was && (await db.heads('doc:')).length >= 300) return json(429, { error: 'full' });
      const rev = (was ? was.rev : 0) + 1, kept = await db.swap(k, { ...(was && !was.gone && was.ai ? { ai: was.ai, airev: was.airev, n: was.n } : {}), rev, doc: d.doc }, KEEP, was ? was.rev : 0); return json(200, kept ? { rev } : { clash: true });
    }
    if (d.do === 'off') { await db.wipe('at:'); await db.wipe('rt:'); await db.wipe('job:'); await db.wipe('last'); return json(200, { apps: [] }); }
    return json(400, { error: 'bad' });
  } catch (e) { return json(502, { error: 'busy' }); }
}
