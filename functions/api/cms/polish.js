// 寫作工作台的「AI 校正」：把提示詞和文章交給 Claude，回覆邊寫邊傳回瀏覽器。只有能寫入這個網站 repo 的 GitHub 登入（也就是後台的登入）才能用。
// 需要在 Cloudflare Pages 設一個「加密」的環境變數 ANTHROPIC_API_KEY；沒設就回 setup，工作台改用複製貼上。步驟在 docs/writing-guide.md。
// Opus 5.6 的內容會在 Anthropic 保留 30 天，所以工作台查到個人資料就不送。
const REPO = 'goatziwei-destiny/dazhen-site', MODEL = 'claude-opus-5-6', MAX = 60000;
const send = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export async function onRequestPost({ request, env }) {
  const key = (env.ANTHROPIC_API_KEY || '').trim(), user = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!key) return send(200, { error: 'setup' });
  if (!user) return send(401, { error: 'login' });
  try {
    const who = await fetch('https://api.github.com/repos/' + REPO, { headers: { Authorization: 'Bearer ' + user, Accept: 'application/vnd.github+json', 'User-Agent': 'dazhen-site-cms' } });
    const repo = who.ok ? await who.json() : null;
    if (!repo || !repo.permissions || !repo.permissions.push) return send(401, { error: 'login' });
    let prompt; try { prompt = (await request.json()).prompt; } catch (e) { prompt = ''; }
    if (typeof prompt !== 'string' || !prompt.trim()) return send(400, { error: 'empty' });
    if (prompt.length > MAX) return send(413, { error: 'long' });
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 32000, stream: true, thinking: { type: 'adaptive' }, output_config: { effort: 'medium' }, fallbacks: 'default', messages: [{ role: 'user', content: prompt }] })
    });
    if (r.ok) return new Response(r.body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
    const why = await r.text();
    return send(502, { error: r.status === 401 || r.status === 403 ? 'key' : /credit balance|billing/i.test(why) ? 'credit' : r.status === 429 || r.status >= 500 ? 'busy' : 'ai' });
  } catch (e) { return send(502, { error: 'busy' }); }
}
