// 寫作工作台的關鍵字查詢：代替瀏覽器去問 Google 搜尋建議（瀏覽器不能直接問）。只在 Cloudflare Pages 上執行。
//   GET /api/seo/suggest?q=紫微斗數 夫妻宮  →  { ok:true, words:[…] }
// 只給自己網站的頁面用、只收 40 字以內的字，不碰任何金鑰或客人資料。這不是 Google 的正式服務，哪天不能用時工作台會改看存好的清單。
const json = (o, status, extra) => new Response(JSON.stringify(o), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'X-Robots-Tag': 'noindex' }, extra || { 'Cache-Control': 'no-store' }) });

export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url);
  let ref = ''; try { ref = new URL(request.headers.get('Referer') || '').host; } catch (e) { /* 沒有來源 */ }
  if (request.headers.get('Sec-Fetch-Site') !== 'same-origin' && ref !== url.host) return json({ ok: false, error: '只能從後台使用' }, 403);
  const q = (url.searchParams.get('q') || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!q || [...q].length > 40) return json({ ok: false, error: '請輸入 1～40 個字' }, 400);
  const key = new Request(url.origin + '/api/seo/suggest?q=' + encodeURIComponent(q)), cache = typeof caches !== 'undefined' && caches.default;
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  try {
    const r = await fetch('https://suggestqueries.google.com/complete/search?client=firefox&hl=zh-TW&gl=tw&ie=utf-8&oe=utf-8&q=' + encodeURIComponent(q), { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('http ' + r.status);
    const d = JSON.parse(await r.text()), words = (Array.isArray(d && d[1]) ? d[1] : []).filter((x) => typeof x === 'string').map((x) => x.slice(0, 60)).slice(0, 10);
    const res = json({ ok: true, words }, 200, { 'Cache-Control': 'public, max-age=86400' });
    if (cache) waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) { return json({ ok: false, error: 'Google 現在沒有回應，請稍後再試', reason: String(e && e.message).slice(0, 80) }, 502); }
}
