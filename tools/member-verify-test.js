// 會員中心「確認本人」（2026-12-31）：假 LIFF、假 Apps Script。要先 hugo 並在 8768 開靜態伺服器。用法：node tools/member-verify-test.js [截圖檔名]
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const FAKE_LIFF = 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"tok",login(){},logout(){},getFriendship:()=>Promise.resolve({friendFlag:true}),isInClient:()=>true,closeWindow(){}};';
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
const base = { ok: true, member: { name: '王小明', joined: false, kind: 'line' }, rb: '', rules: { payHours: 24, reschedHours: 24 } };
const locked = Object.assign({}, base, { upcoming: { id: 'GR29010404-00', title: '一對一論命（Google Meet）', when: '2029/1/4（四）14:00', amount: 3600, status: '已收款', locked: true, mail: 'm•••@example.com' }, orders: [
  { id: 'GR29010404-00', title: '一對一論命（Google Meet）', when: '2029/1/4（四）14:00', amount: 3600, status: '已收款', locked: true, mail: 'm•••@example.com' },
  { id: 'GR28010404-00', title: '一對一論命（LINE 語音）', when: '2028/1/4（二）14:00', amount: 3600, status: '已完成', locked: true, mail: 'm•••@example.com' },
  { id: 'GR27010404-00', title: '一對一論命（LINE 語音）', when: '2027/1/4（一）14:00', amount: 3600, status: '已取消', locked: true, mail: 'm•••@example.com' }] });
const open = Object.assign({}, base, { upcoming: Object.assign({}, locked.upcoming, { locked: false, meet: 'https://meet.google.com/x', resched: 'https://x.example/r' }), orders: locked.orders.map(o => Object.assign({}, o, { locked: false })) });
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(devices['iPhone 13']), p = await ctx.newPage(), asks = [], errs = []; let data = locked, ans = { ok: false, message: '信暫時寄不出去' };
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', async r => { const u = r.request().url(); if (u.startsWith('http://localhost:8768')) return r.continue();
    if (/liff\/edge\/2\/sdk\.js/.test(u)) return r.fulfill({ contentType: 'application/javascript', body: FAKE_LIFF });
    if (/script\.google\.com/.test(u)) { const q = new URL(u).searchParams; if (q.get('verify')) asks.push(q.get('verify') + '|' + q.get('lt')); return r.fulfill({ contentType: 'application/javascript', body: q.get('callback') + '(' + JSON.stringify(q.get('verify') ? ans : data) + ')' }); }
    return r.abort(); });
  await p.goto('http://localhost:8768/member/'); await p.waitForSelector('[data-verify]');
  const t = await p.innerText('#app');
  ok(/還沒確認是你本人/.test(t) && /m•••@example\.com/.test(t) && /確認是你本人後會出現在這裡/.test(t) && !/改約<|進入 Google Meet/.test(await p.innerHTML('#app .actions')), '下一次諮詢：說明原因、遮住的信箱，沒有 Meet 和改約按鈕');
  ok(await p.locator('[data-verify]').count() === 2, '每筆一顆按鈕：上面那筆不重複、取消的沒有');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '手機沒有橫向捲動');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2], fullPage: true });
  await p.click('#app [data-verify]'); await p.waitForTimeout(500); ok(/寄不出去/.test(await p.innerText('.toast')) && /寄確認信給我/.test(await p.innerText('#app [data-verify]')), '寄不出去：提示，按鈕恢復');
  ans = { ok: true, message: '已寄到 m•••@example.com，請用手機打開信，按「確認是我本人」' }; await p.click('#app [data-verify]'); await p.waitForTimeout(500);
  ok(asks[1] === 'GR29010404-00|tok' && /已寄到/.test(await p.innerText('#app')) && !(await p.locator('#app [data-verify]').count()), '寄出：顯示寄到哪裡，按鈕收起來');
  ans = { ok: true, done: true }; data = open; await p.click('[data-verify]'); await p.waitForTimeout(700);
  ok(await p.locator('[data-verify]').count() === 0 && /進入 Google Meet/.test(await p.innerText('#app')), '已經確認過：重新讀資料，按鈕都出現');
  ok(!errs.length, '沒有頁面錯誤 ' + errs.join('|'));
  await b.close(); console.log(fails ? '有 ' + fails + ' 項沒過' : '全部通過'); if (fails) process.exitCode = 1;
})();
