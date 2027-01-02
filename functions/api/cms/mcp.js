// 寫作工作台的 MCP 連接：Claude、Muse 在對話裡用這個讀大正交辦的文章，再把建議或草稿交回來；也可以自己拿規範寫一篇新的，直接放進工作台。說明在 docs/writing-guide.md。
import { DAY, KEEP, json, now, rand, sha, store } from '../../../lib/desk-link.js';
import C from '../../../static/admin/writing-core.js';
import { draft, facts, judge, rules } from '../../../lib/desk-write.js';
const VER = ['2025-11-25', '2025-06-18', '2025-03-26'], MAX = 400000;
const S = (d, more) => ({ type: 'string', description: d, ...more });
const TOOLS = [
  { name: 'get_task', title: '讀交辦的文章', description: '讀大正剛從寫作工作台交辦的那一篇，裡面有大正寫的要求和文章全文。大正說「讀我剛交辦的」「校正」「改」工作台的文章時用這個。每次交辦都要重新用這個讀，不要拿對話裡之前讀過的文章來改。要寫一篇全新的，改用 get_rules。', inputSchema: { type: 'object', properties: { title: S('大正說要改的那一篇的標題。有說就填，工作台會核對', { maxLength: 200 }) }, additionalProperties: false }, annotations: { title: '讀交辦的文章', readOnlyHint: true, destructiveHint: false, openWorldHint: false } },
  { name: 'send_edits', title: '交回校正建議', description: '校正完，把要改的地方交回工作台。只列要改的，沒改的不用列。大正會在工作台逐項看過再決定要不要用，所以不會直接改到文章。', inputSchema: { type: 'object', additionalProperties: false, required: ['task_id'], properties: { task_id: S('get_task 給的編號'), title: S('改好的標題。不用改就不要給', { maxLength: 200 }), description: S('改好或新寫的摘要。不用改就不要給', { maxLength: 600 }), slug: S('網址代稱：小寫英文和 -，2～5 個字。交辦裡有請你想才給', { maxLength: 80 }),
    paragraphs: { type: 'array', maxItems: 300, description: '要改的段落', items: { type: 'object', additionalProperties: false, required: ['number', 'text'], properties: { number: { type: 'integer', minimum: 1, description: '段落編號' }, text: S('改好的整段'), why: S('為什麼改，一句話') } } },
    faq: { type: 'array', maxItems: 10, description: '要改的常見問題。問題或回答有改才填', items: { type: 'object', additionalProperties: false, required: ['number'], properties: { number: { type: 'integer', minimum: 1, description: '第幾題' }, q: S('改好的問題'), a: S('改好的回答'), why: S('為什麼改，一句話') } } },
    rules: { type: 'array', maxItems: 7, description: '7 條規則逐條的結果，交辦裡有列 7 條時每一條都要有', items: { type: 'object', additionalProperties: false, required: ['number', 'result'], properties: { number: { type: 'integer', minimum: 1, maximum: 7, description: '第幾條' }, result: S('有做到、要改、要我確認，三選一', { enum: ['有做到', '要改', '要我確認'] }), note: S('要改或要確認的，說清楚在第幾段、缺什麼') } } }, reader: { type: 'array', maxItems: 12, description: '當客人讀一遍的結果。交辦裡有請你看才填', items: { type: 'object', additionalProperties: false, required: ['kind', 'text'], properties: { kind: S('哪一種', { enum: ['沒答到', '像廣告', '誰都能說'] }), text: S('沒答到：寫問題。其他兩種：照抄原句'), why: S('原因，一句話') } } },
    questions: { type: 'array', maxItems: 10, description: '讀者接著會問的小問題，8 題左右。交辦裡有請你看才填，有回答的也要列', items: { type: 'object', additionalProperties: false, required: ['question', 'state'], properties: { question: S('小問題'), state: S('文章裡有沒有回答', { enum: ['有回答', '只提到', '沒有'] }), paragraph: { type: 'integer', minimum: 1, description: '在第幾段；沒有的，填補在第幾段後面' }, add: S('可以補進去的 2～3 句。和 ask 二選一'), ask: S('要問大正的問題。和 add 二選一') } } },
    notes: { type: 'array', maxItems: 40, items: { type: 'string' }, description: '要大正自己補或確認的地方' } } }, annotations: { title: '交回校正建議', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { name: 'send_draft', title: '交回草稿', description: '寫完草稿或其中一段，把 Markdown 全文交回工作台。大正會看過再放進稿紙，不會直接發布。', inputSchema: { type: 'object', additionalProperties: false, required: ['task_id', 'markdown'], properties: { task_id: S('get_task 給的編號'), markdown: S('草稿全文，Markdown 格式') } }, annotations: { title: '交回草稿', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { name: 'get_rules', title: '拿寫稿規範', description: '大正請你寫一篇新的部落格文章時，先用這個。給題目，會拿到大正的 SEO 規範、大標題順序、可以連的舊文章。還沒有題目就不要給，會拿到建議的題目。', inputSchema: { type: 'object', additionalProperties: false, properties: { title: S('題目，例如：2027 流年怎麼看', { maxLength: 100 }), keyword: S('主要關鍵字。大正沒說就不要給', { maxLength: 40 }) } }, annotations: { title: '拿寫稿規範', readOnlyHint: true, destructiveHint: false, openWorldHint: false } },
  { name: 'new_draft', title: '把新稿放進工作台', description: '照 get_rules 寫好後，用這個交稿。會放進大正的「寫到一半」，不會發布。交完會回報哪幾項規範沒過，改好用同一個 draft_id 整篇再交。', inputSchema: { type: 'object', additionalProperties: false, required: ['title', 'keyword', 'description', 'markdown'], properties: { draft_id: S('重交時才給：上次交稿拿到的編號', { maxLength: 60 }), title: S('標題，32 字以內', { maxLength: 200 }), keyword: S('主要關鍵字', { maxLength: 60 }), description: S('摘要，80～120 字，直接回答標題', { maxLength: 600 }), slug: S('網址代稱：小寫英文和 -，2～5 個字', { maxLength: 80 }), tags: { type: 'array', maxItems: 8, items: { type: 'string' }, description: '標籤，3～6 個' }, markdown: S('內文，Markdown。大標題用 ##，不要放標題、摘要和常見問題'), faq: { type: 'array', maxItems: 8, description: '常見問題，2～5 題', items: { type: 'object', additionalProperties: false, required: ['q', 'a'], properties: { q: S('問題'), a: S('回答') } } }, notes: { type: 'array', maxItems: 40, items: { type: 'string' }, description: '要大正補或確認的地方，和用了哪幾則貼文' } } }, annotations: { title: '把新稿放進工作台', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false } },
];
const text = (t, bad) => ({ content: [{ type: 'text', text: t }], ...(bad ? { isError: true } : {}) }), str = (x, n) => (typeof x === 'string' ? x.slice(0, n).trim() : '');
const tidy = (L) => (Array.isArray(L) ? L : []).map((x) => str(x, 1000).replace(/^[\[【(（](?:建議|提醒|注意|備註)[\]】)）]\s*[：:]?\s*/, '')).filter(Boolean).slice(0, 40);
// AI 自己開的新稿：放進「寫到一半」。大正動過就不再蓋掉
async function fresh(db, who, a, F) {
  const d = draft(a, F.index); if (!d.title || !d.body) return text('少了標題或內文，沒有收。請補齊再交一次。', true); if (typeof a.markdown === 'string' && a.markdown.length > 60000) return text('內文太長，沒有收。請縮到 6 萬字以內。', true);
  const v = judge(d, F); if (v.stop.length) return text('沒有收，因為：\n- ' + v.stop.join('\n- ') + '\n請拿掉再交一次。', true);
  let id = str(a.draft_id, 60), was = null, n = 1;
  if (id) { was = await db.get('doc:' + id); if (!was || was.gone || !was.ai || was.ai !== who) return text('找不到這份稿，可能大正已經存進後台或刪掉了。不用再交，把結果告訴大正就好。', true); if (was.rev !== was.airev) return text('大正已經開始改這一份，所以沒有蓋掉。剩下要改的，直接用文字告訴大正。', true); n = (was.n || 1) + 1; }
  else { if ((await db.heads('doc:')).filter((x) => !x.gone).length >= 100) return text('工作台還沒存的稿子太多了，請大正先整理。', true); id = 'a' + rand().replace(/[^\w]/g, '').slice(0, 16); }
  const rev = was ? was.rev + 1 : 1, kept = await db.swap('doc:' + id, { rev, airev: rev, ai: who, n, doc: { id, ...d, at: Date.now(), ai: { by: who, at: Date.now(), notes: tidy(a.notes), seen: false } } }, KEEP, was ? was.rev : 0); if (!kept) return text('大正剛好也在改這一份，所以沒有蓋掉。剩下要改的，直接用文字告訴大正。', true);
  const more = v.must.concat(v.should), done = !more.length || n >= 3;
  return text(`已經放進工作台的「寫到一半」，draft_id：${id}\n` + (more.length ? `還有 ${more.length} 項規範沒過：\n- ${more.join('\n- ')}\n` + (done ? '已經改過兩次，不用再交。把剩下的告訴大正，請大正在工作台處理。' : '請改好，用同一個 draft_id 整篇再交一次。') : '電腦能查的規範都過了。') + (done ? '\n用兩三句話告訴大正：寫好了、哪幾處要補，請大正打開寫作工作台看。不用把全文再貼一次。' : ''));
}
const name1 = (j) => (j && j.title ? `〈${j.title}〉` : '');
// 交回來的段落和原文幾乎沒有相同的字：多半是拿別篇來改
const pairs = (t) => { t = String(t).replace(/[\s\p{P}\p{S}]/gu, ''); const s = new Set(); for (let i = 0; i < t.length - 1; i++) s.add(t.slice(i, i + 2)); return s; };
function other(j, items) {
  const P = {}; (j.text.split('以下是文章。')[1] || '').split(/\n(?=\[(?:\d+|問\d+)\]\n)|\n(?=常見問題)/).forEach((b) => { const m = b.match(/^\[(\d+)\]\n([\s\S]+)$/); if (m) P[m[1]] = m[2]; });
  const L = items.filter((x) => typeof x.k === 'number').map((x) => [P[x.k], x.text]).filter(([o, t]) => !o || (o.length >= 30 && t.length >= 30)); if (L.length < 2) return false;
  return L.every(([o, t]) => { if (!o) return true; const A = pairs(o), B = pairs(t); let n = 0; B.forEach((x) => { if (A.has(x)) n++; }); return n / Math.min(A.size, B.size) < 0.12; });
}
async function call(db, who, name, a, site) {
  a = a && typeof a === 'object' ? a : {};
  if (name === 'get_rules') return text(rules(str(a.title, 100), str(a.keyword, 40), await site(), await db.list('mat:')));
  if (name === 'new_draft') return fresh(db, who, a, await site());
  if (name === 'get_task') {
    const last = await db.get('last'), j = last && await db.get('job:' + last.id);
    if (!j || j.reply) return text(j ? '最新那篇已經交回去了。請大正在工作台再交辦一次。' : '現在沒有交辦的文章。要寫新的一篇，用 get_rules 拿規範；要校正，請大正先在寫作工作台按「交給 AI 校正」。');
    const want = str(a.title, 200).replace(/[〈〉\s]/g, ''), is = (j.title || '').replace(/[〈〉\s]/g, ''); if (want && is && want !== is && !is.includes(want) && !want.includes(is)) return text(`沒有給，因為篇名對不上。大正要的是〈${str(a.title, 200)}〉，工作台最新交辦的是${name1(j)}。先不要改，請大正在工作台打開要改的那一篇，再按一次「交給 AI 校正」。`, true);
    if (!j.seen) { j.seen = now(); j.by = who; await db.put('job:' + last.id, j, DAY); }
    return text(`${j.title ? `這次交辦的是${name1(j)}。只處理這一篇，對話裡之前讀過的文章都不要用。大正說的篇名如果不是這一篇，先停下來問大正。\n` : ''}交辦編號：${last.id}\n做完用 ${j.kind === 'polish' ? 'send_edits' : 'send_draft'} 交回工作台，task_id 填上面的編號。交回後，用一兩句話告訴大正改了什麼，不用把全文再貼一次。\n\n${j.text}`);
  }
  if (!TOOLS.some((x) => x.name === name)) return null;
  const id = str(a.task_id, 80), j = id && await db.get('job:' + id); if (!j) return text('找不到這個編號，可能已經過期。請大正在工作台再交辦一次。', true);
  const last = await db.get('last'), next = last && last.id !== id ? await db.get('job:' + last.id) : null, more = next && !next.reply ? `大正最新交辦的是${name1(next) || '另一份'}，還沒處理，編號不一樣。請重新用 get_task 讀那一篇，再交一次。` : '';
  if (j.reply) return text(`${name1(j) || '這份'}已經交回過了，工作台收的是第一次交的。` + (more || '不用再交，直接告訴大正回工作台看。'), !!more);
  let r;
  if (name === 'send_edits') {
    if (j.kind !== 'polish') return text('這次交辦的是寫草稿，請用 send_draft。', true);
    r = { items: [], tips: tidy(a.notes) };
    [['title', 300], ['description', 1000], ['slug', 80]].forEach(([k, n]) => { const t = str(a[k], n); if (t) r.items.push({ k, text: t, why: '' }); });
    const seen = {}; (Array.isArray(a.paragraphs) ? a.paragraphs : []).slice(0, 300).forEach((p) => { const n = Number(p && p.number), t = str(p && p.text, 20000); if (Number.isInteger(n) && n > 0 && t && !seen[n]) { seen[n] = 1; r.items.push({ k: n, text: t, why: str(p.why, 300) }); } });
    (Array.isArray(a.faq) ? a.faq : []).slice(0, 10).forEach((p) => { const n = Number(p && p.number); if (Number.isInteger(n) && n > 0) ['q', 'a'].forEach((k) => { const t = str(p[k], 5000); if (t && !seen[k + n]) { seen[k + n] = 1; r.items.push({ k: k + n, text: t, why: str(p.why, 300) }); } }); });
    if (!j.far && other(j, r.items)) { j.far = 1; await db.put('job:' + id, j, DAY); return text(`還沒收。這些段落和${name1(j) || '這次交辦的文章'}的原文幾乎都不一樣，可能拿成別篇了。請重新用 get_task 讀一次，照那一篇的段落編號再交。`, true); }
    // 讀者的眼光：寫在 notes 的「像廣告：原句｜原因」也算
    if (j.reader) {
      const s = (x, n) => str(x, n).replace(/[｜|]/g, '，').replace(/\s*\n\s*/g, ' '); r.look = [];
      (Array.isArray(a.reader) ? a.reader : []).slice(0, 12).forEach((x) => { const y = x && C.lookLine(`${s(x.kind, 10)}：${s(x.text, 500)}｜${s(x.why, 300)}`); if (y && y.t !== 'q') r.look.push(y); });
      (Array.isArray(a.questions) ? a.questions : []).slice(0, 10).forEach((x) => { if (!x) return; const y = C.lookLine(`小問題：${s(x.question, 200)}｜${s(x.state, 10)}｜${Number(x.paragraph) || 0}`); if (y && y.t === 'q') r.look.push({ ...y, add: str(x.add, 1000), ask: str(x.ask, 300) }); });
      r.tips = r.tips.filter((t) => { const y = C.lookLine(t); if (y) r.look.push(y); return !y; });
    }
    // 7 條逐條回報。寫在 notes 的「第 1 條：有做到」也算；少了就退回一次，請 AI 補齊
    if (j.full) {
      const got = {}; (Array.isArray(a.rules) ? a.rules : []).forEach((x) => { const y = x && C.ruleLine(`${Number(x.number)}. ${str(x.result, 20)}：${str(x.note, 600)}`); if (y && !got[y.n]) got[y.n] = y; }); r.tips = r.tips.filter((t) => { const y = C.ruleLine(t); if (y && !got[y.n]) got[y.n] = y; return !y; }); r.rules = Object.values(got);
      const miss = C.RULES.map((x, i) => i + 1).filter((n) => !got[n]); const noQ = j.reader && !r.look.some((x) => x.t === 'q'); if ((miss.length || noQ) && !j.nag) { j.nag = 1; await db.put('job:' + id, j, DAY); return text('還沒收。' + (miss.length ? `7 條規則裡，第 ${miss.join('、')} 條沒有回報。每一條填：有做到、要改，或要我確認。如果工具沒有 rules 欄位，就寫在 notes，例如「第 1 條：有做到」。` : '') + (noQ ? '讀者接著會問的小問題沒有回報。請列 8 題左右，放在 questions，有回答的也要列。如果工具沒有 reader、questions 欄位，就寫在 notes，一項一條，例如「像廣告：原句｜原因」「小問題：問題｜沒有｜5｜補：文字」「小問題：問題｜只提到｜5｜問我：要大正回答的問題」。' : '') + '請把全部內容連同這些再交一次。', true); }
    }
  } else if (name === 'send_draft') {
    if (j.kind !== 'write') return text('這次交辦的是校正，請用 send_edits。', true);
    r = { markdown: str(a.markdown, MAX) }; if (!r.markdown) return text('草稿是空的，請把全文放在 markdown。', true);
  } else return null;
  j.reply = r; j.done = now(); j.by = who; await db.put('job:' + id, j, DAY);
  return text(`${name1(j)}已經交回工作台。請大正回到工作台看，勾選要用的才會套用。` + more);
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
  if (m.method === 'initialize') return ok({ protocolVersion: VER.includes(p.protocolVersion) ? p.protocolVersion : VER[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'dazhen-writing-desk', title: '寫作工作台', version: '1.1.0' }, instructions: '這是大正的寫作工作台。大正請你寫一篇新的部落格文章：先用 get_rules 拿規範，寫好用 new_draft 放進工作台，沒過的改好再交，中間不用停下來問。大正請你處理剛交辦的那一篇：用 get_task 讀，再用 send_edits 或 send_draft 交回。不要替大正編造經驗、案例、數字或出處。' });
  if (m.method === 'ping') return ok({});
  if (m.method === 'tools/list') return ok({ tools: TOOLS });
  if (m.method === 'tools/call') { try { const r = await call(db, who.app, p.name, p.arguments, () => facts(env, u.origin)); return r ? ok(r) : err(m.id, -32602, 'Unknown tool'); } catch (e) { return ok(text('工作台暫時連不上，請等一下再試。', true)); } }
  return err(m.id, -32601, 'Method not found', request.headers.get('MCP-Protocol-Version') > '2026' ? 400 : 200);
}
