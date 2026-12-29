// 寫作工作台的 MCP 連接：Claude、Muse 在對話裡用這個讀大正交辦的文章，再把建議或草稿交回來。說明在 docs/writing-guide.md。
import { DAY, json, now, sha, store } from '../../../lib/desk-link.js';
const VER = ['2025-11-25', '2025-06-18', '2025-03-26'], MAX = 400000;
const S = (d, more) => ({ type: 'string', description: d, ...more });
const TOOLS = [
  { name: 'get_task', title: '讀交辦的文章', description: '讀大正剛從寫作工作台交辦的那一篇，裡面有大正寫的要求和文章全文。大正說「校正」「改」「寫」工作台的文章時，先用這個。', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { title: '讀交辦的文章', readOnlyHint: true, destructiveHint: false, openWorldHint: false } },
  { name: 'send_edits', title: '交回校正建議', description: '校正完，把要改的地方交回工作台。只列要改的，沒改的不用列。大正會在工作台逐項看過再決定要不要用，所以不會直接改到文章。', inputSchema: { type: 'object', additionalProperties: false, required: ['task_id'], properties: { task_id: S('get_task 給的編號'), title: S('改好的標題。不用改就不要給', { maxLength: 200 }), description: S('改好或新寫的摘要。不用改就不要給', { maxLength: 600 }), slug: S('網址代稱：小寫英文和 -，2～5 個字。交辦裡有請你想才給', { maxLength: 80 }),
    paragraphs: { type: 'array', maxItems: 300, description: '要改的段落', items: { type: 'object', additionalProperties: false, required: ['number', 'text'], properties: { number: { type: 'integer', minimum: 1, description: '段落編號' }, text: S('改好的整段'), why: S('為什麼改，一句話') } } }, notes: { type: 'array', maxItems: 40, items: { type: 'string' }, description: '要大正自己補或確認的地方' } } }, annotations: { title: '交回校正建議', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { name: 'send_draft', title: '交回草稿', description: '寫完草稿或其中一段，把 Markdown 全文交回工作台。大正會看過再放進稿紙，不會直接發布。', inputSchema: { type: 'object', additionalProperties: false, required: ['task_id', 'markdown'], properties: { task_id: S('get_task 給的編號'), markdown: S('草稿全文，Markdown 格式') } }, annotations: { title: '交回草稿', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
];
const text = (t, bad) => ({ content: [{ type: 'text', text: t }], ...(bad ? { isError: true } : {}) }), str = (x, n) => (typeof x === 'string' ? x.slice(0, n).trim() : '');
async function call(db, who, name, a) {
  a = a && typeof a === 'object' ? a : {};
  if (name === 'get_task') {
    const last = await db.get('last'), j = last && await db.get('job:' + last.id);
    if (!j || j.reply) return text(j ? '最新那篇已經交回去了。請大正在工作台再交辦一次。' : '現在沒有交辦的文章。請大正先在寫作工作台按「AI 校正」或「帶我寫」。');
    if (!j.seen) { j.seen = now(); j.by = who; await db.put('job:' + last.id, j, DAY); }
    return text(`交辦編號：${last.id}\n做完用 ${j.kind === 'polish' ? 'send_edits' : 'send_draft'} 交回工作台，task_id 填上面的編號。交回後，用一兩句話告訴大正改了什麼，不用把全文再貼一次。\n\n${j.text}`);
  }
  if (!TOOLS.some((x) => x.name === name)) return null;
  const id = str(a.task_id, 80), j = id && await db.get('job:' + id); if (!j) return text('找不到這個編號，可能已經過期。請大正在工作台再交辦一次。', true);
  let r;
  if (name === 'send_edits') {
    if (j.kind !== 'polish') return text('這次交辦的是寫草稿，請用 send_draft。', true);
    r = { items: [], tips: (Array.isArray(a.notes) ? a.notes : []).map((x) => str(x, 1000)).filter(Boolean).slice(0, 40) };
    [['title', 300], ['description', 1000], ['slug', 80]].forEach(([k, n]) => { const t = str(a[k], n); if (t) r.items.push({ k, text: t, why: '' }); });
    const seen = {}; (Array.isArray(a.paragraphs) ? a.paragraphs : []).slice(0, 300).forEach((p) => { const n = Number(p && p.number), t = str(p && p.text, 20000); if (Number.isInteger(n) && n > 0 && t && !seen[n]) { seen[n] = 1; r.items.push({ k: n, text: t, why: str(p.why, 300) }); } });
  } else if (name === 'send_draft') {
    if (j.kind !== 'write') return text('這次交辦的是校正，請用 send_edits。', true);
    r = { markdown: str(a.markdown, MAX) }; if (!r.markdown) return text('草稿是空的，請把全文放在 markdown。', true);
  } else return null;
  j.reply = r; j.done = now(); j.by = who; await db.put('job:' + id, j, DAY);
  return text('已經交回工作台。請大正回到工作台看，勾選要用的才會套用。');
}
export async function onRequest({ request, env }) {
  const u = new URL(request.url), db = store(env); if (!db) return json(503, { error: 'setup' });
  const t = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim(), who = t && await db.get('at:' + await sha(t));
  if (!who) return json(401, { error: 'login' }, { 'WWW-Authenticate': `Bearer resource_metadata="${u.origin}/.well-known/oauth-protected-resource/api/cms/mcp", scope="desk"${t ? ', error="invalid_token"' : ''}` });
  if (request.method !== 'POST') return json(405, { error: 'POST only' }, { Allow: 'POST' });
  const raw = await request.text(), err = (id, code, message, status) => json(status || 200, { jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message } }); if (raw.length > MAX * 2) return err(null, -32600, 'Too large', 413);
  let m; try { m = JSON.parse(raw); } catch (e) { return err(null, -32700, 'Parse error', 400); }
  if (!m || Array.isArray(m) || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return err(null, -32600, 'Invalid Request', 400);
  if (m.id === undefined) return new Response(null, { status: 202 });
  const ok = (result) => json(200, { jsonrpc: '2.0', id: m.id, result }), p = m.params || {};
  if (m.method === 'initialize') return ok({ protocolVersion: VER.includes(p.protocolVersion) ? p.protocolVersion : VER[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'dazhen-writing-desk', title: '寫作工作台', version: '1.0.0' }, instructions: '這是大正的寫作工作台。大正請你校正或寫文章時，先用 get_task 讀交辦的內容，照裡面的要求做，再用 send_edits 或 send_draft 交回。不要替大正編造經驗、案例、數字或出處。' });
  if (m.method === 'ping') return ok({});
  if (m.method === 'tools/list') return ok({ tools: TOOLS });
  if (m.method === 'tools/call') { try { const r = await call(db, who.app, p.name, p.arguments); return r ? ok(r) : err(m.id, -32602, 'Unknown tool'); } catch (e) { return ok(text('工作台暫時連不上，請等一下再試。', true)); } }
  return err(m.id, -32601, 'Method not found', request.headers.get('MCP-Protocol-Version') > '2026' ? 400 : 200);
}
