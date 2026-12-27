// 線上付款中間站（functions/api/pay/[action].js）離線測試：node tools/pay-relay-test.mjs
// 加解密用另一套寫法（node crypto，照統一金流官方 PHP SDK）互相核對，不是自己跟自己比
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { onRequest } from '../functions/api/pay/[action].js';
const KEY = '12345678901234567890123456789012', IV = '1234567890123456', env = { PAYUNI_MER_ID: 'ABC', PAYUNI_HASH_KEY: KEY, PAYUNI_HASH_IV: IV, PAY_RELAY_SECRET: 'z'.repeat(64) };
const hash = i => crypto.createHash('sha256').update(KEY + i + IV).digest('hex').toUpperCase();
const seal = o => { const c = crypto.createCipheriv('aes-256-gcm', KEY, IV), d = Buffer.concat([c.update(new URLSearchParams(o).toString()), c.final()]); return Buffer.from(d.toString('base64') + ':::' + c.getAuthTag().toString('base64')).toString('hex'); };
const open = h => { const [d, t] = Buffer.from(h, 'hex').toString().split(':::').map(x => Buffer.from(x, 'base64')), c = crypto.createDecipheriv('aes-256-gcm', KEY, IV); c.setAuthTag(t); return Object.fromEntries(new URLSearchParams(Buffer.concat([c.update(d), c.final()]).toString())); };
const O = 'https://starrygoat.com', T = 'a'.repeat(24), ID = 'GR26122200-01'; let sent = [], gasReply = {}, uniReply = {};
globalThis.fetch = async (u, o) => { sent.push([String(u), o]); return new Response(JSON.stringify(/script\.google/.test(u) ? gasReply : uniReply)); };
const post = (a, body, h, e = env) => onRequest({ request: new Request(O + '/api/pay/' + a, { method: 'POST', body, headers: h }), env: e, params: { action: a.split('?')[0] } });
const form = o => new URLSearchParams(o);

gasReply = { ok: true, no: ID + '-ABC', amount: 3600, email: 'a+b@c.d', desc: '一對一語音諮詢', expire: '2026-12-23' };
for (const [m, k] of [['credit', 'Credit'], ['apple', 'ApplePay'], ['google', 'GooglePay'], ['samsung', 'SamsungPay'], ['line', 'LinePay'], ['bank', 'ATM']]) {
  sent = []; const r = await post('start', form({ o: ID, t: T, m })), h = await r.text(), info = /name="EncryptInfo" value="([^"]+)"/.exec(h)[1], d = open(info);
  assert.equal(r.status, 200); assert.match(h, /action="https:\/\/sandbox-api\.payuni\.com\.tw\/api\/upp"/); assert.match(h, new RegExp('HashInfo" value="' + hash(info)));
  assert.equal(d.TradeAmt, '3600'); assert.equal(d.MerTradeNo, ID + '-ABC'); assert.equal(d.UsrMail, 'a+b@c.d'); assert.equal(d.ProdDesc, '一對一語音諮詢'); assert.equal(d.NotifyURL, O + '/api/pay/notify');
  assert.deepEqual(['Credit', 'ApplePay', 'GooglePay', 'SamsungPay', 'LinePay', 'ATM'].filter(x => d[x]), [k]); assert.equal(d.ExpireDate, m === 'bank' ? '2026-12-23' : undefined); assert.equal(d.AtmBankType, m === 'bank' ? '013' : undefined);
  assert.ok(!h.includes(KEY) && !h.includes(env.PAY_RELAY_SECRET));
}
{ const u = new URL(sent[0][0]), b = sent[0][1].body; assert.equal(u.searchParams.get('sig'), crypto.createHmac('sha256', env.PAY_RELAY_SECRET).update(u.searchParams.get('ts') + '.' + b).digest('hex')); assert.equal(JSON.parse(b).sandbox, true); }
assert.match(await (await post('start', form({ o: ID, t: T, m: 'credit' }), {}, { ...env, PAYUNI_MODE: 'live' })).text(), /action="https:\/\/api\.payuni\.com\.tw\/api\/upp"/);
for (const [b, want] of [['822', '822'], ['013', '013'], ['004', '004'], ['999', '013']]) assert.equal(open(/name="EncryptInfo" value="([^"]+)"/.exec(await (await post('start', form({ o: ID, t: T, m: 'bank', b }))).text())[1]).AtmBankType, want);   // 客人選的銀行；亂填的用國泰世華
gasReply = { ok: false }; let r = await post('start', form({ o: ID, t: T, m: 'credit' })); assert.equal(r.status, 303); assert.match(r.headers.get('Location'), /^https:\/\/starrygoat\.com\/pay\/\?.*err=1/);
gasReply = { ok: false, code: 'haveVa' }; r = await post('start', form({ o: ID, t: T, m: 'bank' })); assert.match(r.headers.get('Location'), /have=1/); assert.doesNotMatch(r.headers.get('Location'), /err=1/);   // 已有匯款帳號：回去顯示那組（Codex #106）
gasReply = { ok: false, code: 'vaBusy' }; r = await post('start', form({ o: ID, t: T, m: 'bank' })); assert.match(r.headers.get('Location'), /wait=1/); assert.doesNotMatch(r.headers.get('Location'), /err=1/);   // 帳號產生中：請客人稍等
gasReply = { ok: false, message: '其他原因' }; r = await post('start', form({ o: ID, t: T, m: 'credit' })); assert.match(r.headers.get('Location'), /err=1/);   // 其他失敗照舊顯示錯誤
r = await post('start', form({ o: ID, t: T, m: 'credit' }), {}, {}); assert.equal(r.status, 303);   // 還沒設金鑰
r = await post('start', form({ o: 'x', t: T, m: 'zzz' })); assert.equal(r.status, 303);

const N = { Status: 'SUCCESS', MerID: 'ABC', MerTradeNo: ID + '-ABC', TradeNo: '16614190477810373246', TradeAmt: '3600', TradeStatus: '1', PaymentType: '1', AuthType: '4', CardBank: '-', Card6No: '414763', Card4No: '0001', AuthDay: '20261222', AuthTime: '233015' };
gasReply = { ok: true }; sent = []; let i = seal(N); r = await post('notify', form({ Status: 'SUCCESS', MerID: 'ABC', EncryptInfo: i, HashInfo: hash(i) })); assert.equal(r.status, 200);
let d = JSON.parse(sent[0][1].body).d; assert.deepEqual([d.no, d.uni, d.amt, d.st, d.auth, d.foreign, d.at], [ID + '-ABC', '16614190477810373246', 3600, '1', '4', true, '2026-12-22 23:30:15']); assert.ok(!/414763|0001/.test(sent[0][1].body));   // 卡號不往後傳
sent = []; r = await post('notify', form({ EncryptInfo: i, HashInfo: 'F'.repeat(64) })); assert.equal(r.status, 400); assert.equal(sent.length, 0);   // 假通知
i = seal({ ...N, MerID: 'OTHER' }); r = await post('notify', form({ EncryptInfo: i, HashInfo: hash(i) })); assert.equal(r.status, 400);
gasReply = { ok: false }; i = seal(N); r = await post('notify', form({ EncryptInfo: i, HashInfo: hash(i) })); assert.equal(r.status, 503);   // 預約系統沒處理好：不回成功

const ask = (o, bad) => { const b = JSON.stringify(o), ts = String(Date.now()); return post('query', b, { 'x-ts': ts, 'x-sig': bad ? '0'.repeat(64) : crypto.createHmac('sha256', env.PAY_RELAY_SECRET).update(ts + '.' + b).digest('hex') }); };
assert.equal((await ask({ ping: 1 }, true)).status, 401); assert.deepEqual(await (await ask({ ping: 1 })).json(), { ok: true, live: false });
const R = (k, o) => Object.fromEntries(Object.entries(o).map(([a, b]) => ['Result[' + k + '][' + a + ']', b])), Q = { MerTradeNo: ID + '-ABC', TradeNo: '777', TradeAmt: '3600', PaymentType: '1', AuthType: '1', CardBank: '808', PaymentDay: '2026-12-22 23:30:00' };
i = seal({ Status: 'SUCCESS', ...R(0, { ...Q, TradeStatus: '2', TradeFee: '0', DataSource: 'A' }), ...R(1, { ...Q, TradeStatus: '1', TradeFee: '101', DataSource: 'A' }) }); uniReply = { Status: 'SUCCESS', EncryptInfo: i, HashInfo: hash(i) };
let j = await (await ask({ no: ID + '-ABC' })).json(); assert.equal(j.d.st, '1'); assert.equal(j.d.fee, 101); assert.equal(j.d.foreign, false);
i = seal(R(0, { ...Q, TradeStatus: '1', TradeFee: '0', DataSource: 'B' })); uniReply = { EncryptInfo: i, HashInfo: hash(i) }; j = await (await ask({ no: ID + '-ABC' })).json(); assert.equal(j.d.fee, null);   // 資料還沒齊：手續費先不記
uniReply = { Status: 'TRADE04001' }; j = await (await ask({ no: 'x' })).json(); assert.equal(j.ok, false);
r = await post('return?o=' + ID + '&t=' + T, form({ EncryptInfo: 'x' })); assert.equal(r.status, 303); assert.match(r.headers.get('Location'), /back=1$/);
{ const A = { MerID: 'ABC', MerTradeNo: ID + '-ABC', TradeNo: '1', TradeAmt: '3600', TradeStatus: '0', PaymentType: '2', BankType: '822', PayNo: '0123456789012345', ExpireDate: '2026-12-24 23:59:59' }, e = seal(A);   // 虛擬帳號：帶回付款頁，也轉給預約系統
  r = await post('return?o=' + ID + '&t=' + T, form({ EncryptInfo: e, HashInfo: hash(e) })); assert.equal(decodeURIComponent(r.headers.get('Set-Cookie').split(';')[0]), 'dzva=' + ID + '|822|0123456789012345|2026-12-24 23:59:59'); assert.ok(!r.headers.get('Location').includes('0123'));
  r = await post('return?o=' + ID + '&t=' + T, form({ EncryptInfo: e, HashInfo: 'F'.repeat(64) })); assert.equal(r.headers.get('Set-Cookie'), null);   // 假的帳號不收
  gasReply = { ok: true }; sent = []; await post('notify', form({ EncryptInfo: e, HashInfo: hash(e) })); assert.deepEqual(JSON.parse(sent[0][1].body).d.va, { bank: '822', no: '0123456789012345', exp: '2026-12-24 23:59:59' });
  const c = seal(N); r = await post('return?o=' + ID + '&t=' + T, form({ EncryptInfo: c, HashInfo: hash(c) })); assert.equal(r.headers.get('Set-Cookie'), null); }
console.log('全部通過');
