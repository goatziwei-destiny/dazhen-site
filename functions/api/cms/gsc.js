// 寫作工作台讀 Search Console 的數字（只讀）。只有能寫入這個網站 repo 的 GitHub 登入（也就是後台的登入）才拿得到。
// 需要在 Cloudflare Pages 設一個「加密」的環境變數 GSC_SERVICE_ACCOUNT：Google 服務帳戶的 JSON 金鑰全文。設定步驟在 docs/writing-guide.md。
const REPO = 'goatziwei-destiny/dazhen-site', DOMAIN = 'starrygoat.com', SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const send = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
const url64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text64 = (s) => url64(new TextEncoder().encode(s));
class Stop extends Error { constructor(code) { super(code); this.code = code; } }

async function googleToken(key) {
  const now = Math.floor(Date.now() / 1000), aud = 'https://oauth2.googleapis.com/token';
  const head = text64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + text64(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud, iat: now, exp: now + 600 }));
  let signed;
  try {
    const der = Uint8Array.from(atob(key.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    signed = head + '.' + url64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(head)));
  } catch (e) { throw new Stop('key'); }
  const r = await fetch(aud, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signed }) });
  if (!r.ok) throw new Stop('key');
  return (await r.json()).access_token;
}

export async function onRequestGet({ request, env }) {
  const raw = (env.GSC_SERVICE_ACCOUNT || '').trim(), user = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!raw) return send(200, { error: 'setup' });
  if (!user) return send(401, { error: 'login' });
  try {
    const who = await fetch('https://api.github.com/repos/' + REPO, { headers: { Authorization: 'Bearer ' + user, Accept: 'application/vnd.github+json', 'User-Agent': 'dazhen-site-cms' } });
    const repo = who.ok ? await who.json() : null;
    if (!repo || !repo.permissions || !repo.permissions.push) return send(401, { error: 'login' });
    let key; try { key = JSON.parse(raw); } catch (e) { throw new Stop('key'); }
    if (!key.client_email || !key.private_key) throw new Stop('key');
    const token = await googleToken(key), api = 'https://searchconsole.googleapis.com/webmasters/v3/sites';
    const call = async (path, body) => {
      const r = await fetch(api + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      if (r.status === 403) throw new Stop(/has not been used|disabled|SERVICE_DISABLED/i.test(await r.text()) ? 'api' : 'access');
      if (!r.ok) throw new Stop('google');
      return r.json();
    };
    const mine = ((await call('')).siteEntry || []).filter((s) => s.permissionLevel !== 'siteUnverifiedUser').map((s) => s.siteUrl);
    const site = ['sc-domain:' + DOMAIN, 'https://' + DOMAIN + '/', 'https://www.' + DOMAIN + '/'].find((s) => mine.includes(s));
    if (!site) throw new Stop('access');
    // 最近兩三天的數字還會變，所以只看到 3 天前；和再前面的 28 天比
    const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), now = { startDate: day(30), endDate: day(3) }, before = { startDate: day(58), endDate: day(31) };
    const ask = (range, dimensions, rowLimit, scope) => call('/' + encodeURIComponent(site) + '/searchAnalytics/query', { ...range, dimensions, rowLimit, type: 'web', dataState: 'final', ...(scope ? { scope } : {}) }).then((d) => d.rows || []);
    // Google 的 AI 回答（AI 摘要、AI 模式）：只有出現次數和點擊，沒有名次，也沒有大家問了什麼。讀不到不影響其他數字
    const cut = (r) => ({ key: r.keys ? r.keys[0] : '', clicks: r.clicks, impressions: r.impressions }), askAi = (range, dimensions, rowLimit) => ask(range, dimensions, rowLimit, 'generativeAi').then((rows) => rows.map(cut));
    const ai = Promise.all([askAi(now, [], 1), askAi(before, [], 1), askAi(now, ['page'], 500), askAi(before, ['page'], 500), askAi(now, ['date'], 31), askAi(now, ['country'], 10), askAi(now, ['device'], 3)])
      .then(([t, p, pages, prev, days, countries, devices]) => ({ total: t[0] || { clicks: 0, impressions: 0 }, before: p[0] || { clicks: 0, impressions: 0 }, pages, prev, days, countries, devices }), () => null);
    const [total, pages, prev, queries, was, days] = await Promise.all([ask(now, [], 1), ask(now, ['page'], 500), ask(before, ['page'], 500), ask(now, ['page', 'query'], 2000), ask(before, [], 1), ask(now, ['date'], 31)]);
    // 近 2、3 個月，和 12 週的走勢（名次用出現次數加權）。讀不到不影響其他數字
    const all = { startDate: day(86), endDate: day(3) }, two = { startDate: day(58), endDate: day(3) }, first = Date.parse(all.startDate);
    const weekly = (rows) => { const m = new Map(); for (const r of rows) { const w = Math.floor((Date.parse(r.keys[0]) - first) / 6048e5), k = r.keys[1] || '', id = w + ' ' + k, x = m.get(id) || { k, w, i: 0, c: 0, s: 0 }; x.i += r.impressions; x.c += r.clicks; x.s += r.position * r.impressions; m.set(id, x); } return [...m.values()].map(({ s, ...x }) => ({ ...x, p: x.i ? Math.round(s / x.i * 10) / 10 : 0 })); };
    const long = Promise.all([ask(two, ['page'], 500), ask(two, ['page', 'query'], 5000), ask(all, ['page'], 500), ask(all, ['page', 'query'], 5000), ask(all, ['date'], 90), ask(all, ['date', 'page'], 25000), ask(all, ['date', 'query'], 25000)])
      .then(([p2, q2, p3, q3, t, tp, tq]) => ({ spans: { 2: { range: two, pages: p2.map(page), queries: q2.map(query) }, 3: { range: all, pages: p3.map(page), queries: q3.map(query) } }, trend: { start: all.startDate, all: weekly(t), pages: weekly(tp), queries: weekly(tq) } }), () => ({ spans: null, trend: null }));
    const num = (r) => ({ clicks: r.clicks, impressions: r.impressions, position: Math.round(r.position * 10) / 10 }), page = (r) => ({ page: r.keys[0], ...num(r) }), query = (r) => ({ page: r.keys[0], query: r.keys[1], ...num(r) });
    return send(200, { site, range: now, total: total[0] ? num(total[0]) : { clicks: 0, impressions: 0, position: 0 }, before: was[0] ? num(was[0]) : { clicks: 0, impressions: 0, position: 0 }, days: days.map((r) => ({ key: r.keys[0], clicks: r.clicks, impressions: r.impressions })), pages: pages.map(page), prev: prev.map(page), queries: queries.map(query), ai: await ai, ...(await long) });
  } catch (e) {
    return send(502, { error: e instanceof Stop ? e.code : 'google' });
  }
}
