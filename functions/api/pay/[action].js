// 統一金流（PAYUNi）線上付款的中間站，只在 Cloudflare Pages 上執行。
//   POST /api/pay/start   客人在 /pay/ 按「前往付款」→ 跟預約系統要這張單的金額 → 加密 → 把客人帶到統一金流的付款頁
//   POST /api/pay/notify  統一金流通知付款結果 → 驗章、解密 → 轉給預約系統自動確認收款
//   POST /api/pay/return  客人付完款回到網站 → 導回 /pay/（結果以 notify 為準，這裡不改訂單）
//   POST /api/pay/query   預約系統來問某一筆的狀態和實際手續費（補漏接的通知）
// Cloudflare 的環境變數（全部由大正自己輸入，後四個設成「加密」）：
//   PAYUNI_MODE＝live 才是正式收錢，其他值一律走測試區
//   PAYUNI_MER_ID、PAYUNI_HASH_KEY、PAYUNI_HASH_IV：統一金流後台「商店串接資訊」
//   PAY_RELAY_SECRET：後台「線上付款」那一項顯示的連線密碼，跟預約系統互相認人用
// 規格：https://docs.payuni.com.tw/web/#/7/34（付款頁 2.0）、#/7/164（交易查詢 2.0）
const GAS = 'https://script.google.com/macros/s/AKfycbx3aDlFDBayTKgvGtQMrWrpDMx3WuU5Yd3Uh4c6BJK5kmKpZnBsXH7fK97yrkQkgx9fkQ/exec';
const METHOD = { credit: 'Credit', apple: 'ApplePay', google: 'GooglePay', samsung: 'SamsungPay', line: 'LinePay', bank: 'ATM' };
const BANKS = ['822', '013', '004'];   // 統一金流虛擬帳號只有這三家（docs.payuni.com.tw/web/#/7/50）
const enc = new TextEncoder(), dec = new TextDecoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = s => { if (!/^([0-9a-f]{2})+$/i.test(s)) throw new Error('hex'); return Uint8Array.from(s.match(/../g), x => parseInt(x, 16)); };
const b64 = u => btoa(String.fromCharCode(...u)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const same = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const val = (env, k) => String(env[k] || '').trim();
const ready = env => ['PAYUNI_MER_ID', 'PAYUNI_HASH_KEY', 'PAYUNI_HASH_IV', 'PAY_RELAY_SECRET'].every(k => val(env, k));
const live = env => val(env, 'PAYUNI_MODE') === 'live';
const api = env => (live(env) ? 'https://api.payuni.com.tw/api/' : 'https://sandbox-api.payuni.com.tw/api/');

// 跟官方 PHP SDK 同一套：AES-256-GCM，「密文 base64 ::: 驗證碼 base64」再轉 16 進位
const aes = (env, use) => crypto.subtle.importKey('raw', enc.encode(val(env, 'PAYUNI_HASH_KEY')), 'AES-GCM', false, [use]);
export async function seal(env, obj) {
  const out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: enc.encode(val(env, 'PAYUNI_HASH_IV')), tagLength: 128 }, await aes(env, 'encrypt'), enc.encode(new URLSearchParams(obj).toString())));
  return hex(enc.encode(b64(out.slice(0, -16)) + ':::' + b64(out.slice(-16))));
}
export async function hashOf(env, info) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(val(env, 'PAYUNI_HASH_KEY') + info + val(env, 'PAYUNI_HASH_IV')))).toUpperCase(); }
export async function open(env, info, hash) {
  if (!info || !same(await hashOf(env, info), String(hash || '').toUpperCase())) return null;   // 章不對：不是統一金流傳的，或被改過
  const [d, t] = dec.decode(unhex(info)).split(':::').map(unb64), all = new Uint8Array(d.length + t.length);
  all.set(d); all.set(t, d.length);
  return Object.fromEntries(new URLSearchParams(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: enc.encode(val(env, 'PAYUNI_HASH_IV')), tagLength: 128 }, await aes(env, 'decrypt'), all))));
}
export async function sign(env, ts, body) {
  const k = await crypto.subtle.importKey('raw', enc.encode(val(env, 'PAY_RELAY_SECRET')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(ts + '.' + body)));
}
async function gas(env, data) {
  const body = JSON.stringify(data), ts = String(Date.now());
  const r = await fetch((val(env, 'PAY_GAS_URL') || GAS) + '?page=payRelay&ts=' + ts + '&sig=' + await sign(env, ts, body), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow' });
  try { return JSON.parse(await r.text()); } catch (e) { return { ok: false, message: '系統暫時忙碌，請稍後再試一次。' }; }
}
// 只留對帳要用的欄位；卡號（前六後四也一樣）、付款人資料都不往後傳
export function pick(env, d) {
  const g = k => String(d[k] ?? '');
  return { sandbox: !live(env), no: g('MerTradeNo'), uni: g('TradeNo'), amt: Number(g('TradeAmt')) || 0, st: g('TradeStatus'), type: g('PaymentType'), auth: g('AuthType'), foreign: g('CardBank') === '-',
    at: g('PaymentDay') || g('PayTime') || (/^\d{8}$/.test(g('AuthDay')) ? g('AuthDay').replace(/(....)(..)(..)/, '$1-$2-$3') + ' ' + g('AuthTime').replace(/(..)(..)(..)/, '$1:$2:$3') : ''),
    ...(g('PaymentType') === '2' && /^\d{6,20}$/.test(g('PayNo')) ? { va: { bank: g('BankType').replace(/\D/g, ''), no: g('PayNo'), exp: g('ExpireDate').replace(/[^\d: -]/g, '') } } : {}),   // 虛擬帳號
    fee: g('DataSource') === 'A' && g('TradeStatus') === '1' && /^\d+(\.\d+)?$/.test(g('TradeFee')) ? Number(g('TradeFee')) : null };
}
const text = (s, status = 200) => new Response(s, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const back = (origin, o, t, extra, more) => new Response(null, { status: 303, headers: { Location: origin + '/pay/?' + new URLSearchParams({ o, t, ...extra }), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...more } });
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

async function start(request, env, origin) {
  const f = await request.formData(), o = String(f.get('o') || '').toUpperCase(), t = String(f.get('t') || ''), m = String(f.get('m') || '');
  if (!/^GRW?\d{8}-\d{2}$/.test(o) || !/^[0-9a-f]{24}$/.test(t) || !METHOD[m]) return back(origin, o, t, { err: '1' });
  if (!ready(env)) return back(origin, o, t, { err: '1' });
  const r = await gas(env, { a: 'start', o, t, m, sandbox: !live(env) });
  if (r.code === 'haveVa') return back(origin, o, t, { have: '1' });   // 這張單已經有一組還能用的匯款帳號：回付款頁直接顯示那組（預約 #196）
  if (r.code === 'vaBusy') return back(origin, o, t, { wait: '1' });   // 剛才的匯款帳號還在產生中：請客人稍等
  if (!r.ok || !(r.amount > 0)) return back(origin, o, t, { err: '1' });   // 已付清、已取消…：回到付款頁，那一頁會顯示訂單目前的狀況
  const q = new URLSearchParams({ o, t }).toString();
  const info = await seal(env, { MerID: val(env, 'PAYUNI_MER_ID'), MerTradeNo: r.no, TradeAmt: r.amount, Timestamp: Math.floor(Date.now() / 1000), ProdDesc: r.desc, ...(r.email ? { UsrMail: r.email } : {}),
    ReturnURL: origin + '/api/pay/return?' + q, NotifyURL: origin + '/api/pay/notify', BackURL: origin + '/pay/?' + q, ...(m === 'bank' ? { ExpireDate: r.expire, AtmBankType: BANKS.includes(f.get('b')) ? f.get('b') : '013' } : {}), [METHOD[m]]: 1 });
  const fields = { MerID: val(env, 'PAYUNI_MER_ID'), Version: '2.0', EncryptInfo: info, HashInfo: await hashOf(env, info) };
  return new Response('<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>前往付款｜大正命理諮詢</title>' +
    '<body style="font-family:sans-serif;text-align:center;padding:22vh 20px;color:#1b2845;background:#fbf8f3"><p>正在前往統一金流的付款頁…</p><form method="post" action="' + api(env) + 'upp">' +
    Object.entries(fields).map(([k, v]) => '<input type="hidden" name="' + k + '" value="' + esc(v) + '">').join('') +
    '<button style="font-size:16px;padding:12px 24px;border:0;border-radius:12px;background:#c99a3f;color:#1b2845">沒有自動跳轉？按這裡</button></form><script>document.forms[0].submit()</script></body></html>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
async function notify(request, env) {
  if (!ready(env)) return text('not ready', 503);
  const f = await request.formData(); let d = null;
  try { d = await open(env, String(f.get('EncryptInfo') || ''), f.get('HashInfo')); } catch (e) { d = null; }
  if (!d) return text('bad hash', 400);
  if (d.MerID && d.MerID !== val(env, 'PAYUNI_MER_ID')) return text('bad shop', 400);
  const r = await gas(env, { a: 'notify', d: pick(env, d) });
  return r.ok ? text('OK') : text('retry', 503);   // 沒處理好就不回成功；預約系統的排程也會再主動查一次
}
async function query(request, env) {
  if (!ready(env)) return json({ ok: false, message: 'Cloudflare 還沒設定統一金流的金鑰' }, 503);
  const body = await request.text(), ts = request.headers.get('x-ts') || '';
  if (Math.abs(Date.now() - Number(ts)) > 600000 || !same(await sign(env, ts, body), request.headers.get('x-sig') || '')) return json({ ok: false, message: '連線密碼不一樣' }, 401);
  const q = JSON.parse(body);
  if (q.ping) return json({ ok: true, live: live(env) });
  const info = await seal(env, { MerID: val(env, 'PAYUNI_MER_ID'), MerTradeNo: String(q.no || ''), Timestamp: Math.floor(Date.now() / 1000) });
  const r = await fetch(api(env) + 'trade/query', { method: 'POST', headers: { 'User-Agent': 'payuni' }, body: new URLSearchParams({ MerID: val(env, 'PAYUNI_MER_ID'), Version: '2.0', EncryptInfo: info, HashInfo: await hashOf(env, info) }) });
  let j, d; try { j = await r.json(); d = await open(env, j.EncryptInfo, j.HashInfo); } catch (e) { d = null; }
  if (!d) return json({ ok: false, message: '統一金流沒有回應或查不到（' + String((j && j.Status) || r.status).slice(0, 40) + '）' });
  // 同一個付款編號可能有好幾筆紀錄：有付成功的就用那筆，沒有就用第一筆
  const rows = []; for (let i = 0; i < 20 && ('Result[' + i + '][TradeStatus]') in d; i++) rows.push(pick(env, Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith('Result[' + i + '][')).map(([k, v]) => [k.slice(('Result[' + i + '][').length, -1), v]))));
  const hit = rows.filter(x => x.no === q.no);
  return json({ ok: true, d: hit.find(x => x.st === '1') || hit[0] || null });
}
export async function onRequest({ request, env, params }) {
  const url = new URL(request.url), a = String(params.action || '');
  if (a === 'return') {   // 選匯款的：把剛拿到的虛擬帳號一起帶回付款頁，馬上看得到（大正 12/23：以前沒接，客人只看到「等待確認」）
    let va; try { const f = await request.formData(), d = ready(env) && await open(env, String(f.get('EncryptInfo') || ''), f.get('HashInfo')); va = d && d.TradeStatus !== '1' && pick(env, d).va; } catch (e) { va = null; }
    const o = url.searchParams.get('o') || '';   // 帳號放 cookie、不放網址：放網址的話，別人可以做一個假連結把帳號換掉
    return back(url.origin, o, url.searchParams.get('t') || '', { back: '1' }, va ? { 'Set-Cookie': 'dzva=' + encodeURIComponent([o, va.bank, va.no, va.exp].join('|')) + '; Path=/pay/; Max-Age=600; Secure; SameSite=Lax' } : {});
  }
  if (request.method !== 'POST') return text('Method Not Allowed', 405);
  if (a === 'start') return start(request, env, url.origin);
  if (a === 'notify') return notify(request, env);
  if (a === 'query') return query(request, env);
  return text('Not Found', 404);
}
