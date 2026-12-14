// 網站 /gua/ 紫卦客人頁（12/14 A10，大正）：卜完一卦停在「大正正在準備下一題」，新題一到顯示「下一卦準備好了」再自動回到月亮呼吸，不用重新整理；
// 題目上方「第 N／M 題」；連結結束要有說法；剛答完的題就算伺服器暫存還沒更新也不會再出一次。
// 要先在 8768 開靜態伺服器（hugo -d 的輸出，或直接 static/ 資料夾）：python3 -m http.server 8768 -d static
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
let fails = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fails++; };
const V = '0123456789abcdef01234567';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(devices['iPhone 13']); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  // 假的預約系統：rows 是這條連結的題目；stale＝暫存還沒更新（剛答完的題仍回傳成待答）
  const S = { rows: [{ n: 1, q: '今年適合換工作嗎？', type: 'single', labels: [], status: '待答', ans: null }], closed: false, stale: null, asked: [] };
  const view = () => {
    if (S.closed) return { ok: false, code: 'closed' };
    const live = S.rows.filter(x => x.status !== '已取消'), pub = x => ({ n: x.n, q: x.q, type: x.type, labels: x.labels, status: x.status, ans: x.ans, pos: live.indexOf(x) + 1, total: live.length });
    const cur = S.stale || live.find(x => x.status === '待答');
    return { ok: true, name: '測試羊', cur: cur ? pub(cur) : null, hist: live.filter(x => x.status === '已答').map(pub) };
  };
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://localhost:8768')) return r.continue();
    if (/script\.google\.com/.test(u)) {
      const q = new URL(u).searchParams, page = q.get('page'), cb = q.get('callback'); S.asked.push(page);
      let out = view();
      if (page === 'guaAnswer') { const x = S.rows.find(y => y.n === Number(q.get('n'))); x.status = '已答'; x.ans = JSON.parse(q.get('a')); out = { ok: true }; }
      return r.fulfill({ contentType: 'application/javascript', body: cb + '(' + JSON.stringify(out) + ')' });
    }
    return r.abort();
  });
  await p.goto('http://localhost:8768/gua/?v=' + V); await p.waitForTimeout(1500);
  const E = f => p.evaluate(f);
  ok(/測試羊 你好/.test(await p.textContent('#s')), '打開：顯示客人名字與「開始起卦」');
  // 只有一題時不顯示「第 1／1 題」
  await E(() => go('ask')); await p.waitForTimeout(400);
  ok(!/第 1／1 題/.test(await p.textContent('#s')), '只有一題：不顯示第幾題');
  // 大正再排兩題 → 第 1／3 題
  S.rows.push({ n: 2, q: '要不要搬家？', type: 'single', labels: [], status: '待答', ans: null }, { n: 3, q: '哪個城市？', type: 'multi', labels: ['台北', '高雄'], status: '待答', ans: null });
  await E(() => location.reload()); await p.waitForTimeout(1500); await E(() => go('ask')); await p.waitForTimeout(400);
  ok(/第 1／3 題/.test(await p.textContent('#s')), '排了三題：題目上方顯示「第 1／3 題」');
  // 答第 1 題（直接用頁面的送出流程），再停在卜卦完成
  await E(() => submit({ z: '馬' }, document.createElement('button'))); await p.waitForTimeout(300);
  // 暫存還沒更新：伺服器仍回第 1 題是待答 → 不能再出一次
  S.stale = S.rows[0];
  await E(() => { cur = null; go('fin'); }); await p.waitForTimeout(400);
  ok(/大正正在準備下一題/.test(await p.textContent('#nx')), '卜卦完成後：顯示「大正正在準備下一題」');
  await p.waitForTimeout(4000);
  ok(await E(() => screen) === 'fin' && /準備下一題/.test(await p.textContent('#nx')), '剛答完的題（伺服器暫存還沒更新）不會被當成新題再出一次');
  S.stale = null;
  await p.waitForFunction(() => /下一卦準備好了/.test((document.querySelector('#nx') || {}).textContent || ''), null, { timeout: 5000 }).then(() => ok(true, '新題到了：顯示「下一卦準備好了」'), () => ok(false, '新題到了：顯示「下一卦準備好了」'));
  ok(await E(() => screen) === 'fin', '「下一卦準備好了」先停一下，不是立刻跳走');
  // Codex #77 P1：「下一卦準備好了」那一下剛好按「看之前的題目」，回來後要接著進第 2 題，不能卡在等待
  await E(() => go('history')); await p.waitForTimeout(3500);
  await E(() => go('fin')); 
  await p.waitForFunction(() => screen === 'hold' && cur && cur.n === 2, null, { timeout: 8000 }).then(() => ok(true, '準備好時去看之前的題目再回來：照樣自動接第 2 題'), () => ok(false, '準備好時去看之前的題目再回來：照樣自動接第 2 題'));
  ok(/先靜下心來/.test(await p.textContent('#s')) && await E(() => cur && cur.n) === 2, '自動接的是第 2 題');
  await E(() => go('ask')); await p.waitForTimeout(400);
  ok(/第 2／3 題/.test(await p.textContent('#s')), '第 2／3 題');
  // 答第 2 題；大正把第 3 題取消
  await E(() => submit({ z: '牛' }, document.createElement('button'))); await E(() => { cur = null; go('fin'); });
  S.rows[2].status = '已取消';   // 大正取消了第 3 題
  await p.waitForTimeout(3500);
  ok(await E(() => screen) === 'fin', '下一題被大正取消：不會跳去那一題，繼續等');
  // 連結結束
  S.closed = true; await p.waitForTimeout(3500);
  ok(/這條連結已結束/.test(await p.textContent('#nx')), '連結結束或關閉：改成「這條連結已結束，不會再有新的題目」');
  const n0 = S.asked.length; await p.waitForTimeout(6500);
  ok(S.asked.length === n0, '連結結束後就不再一直問');
  // 一打開就沒有待答的題：等待畫面也是同一套說法，新題到了直接接著起卦
  S.closed = false; S.rows.push({ n: 4, q: '第四題', type: 'single', labels: [], status: '已答', ans: { z: '虎' } });
  S.rows.forEach(x => { if (x.status === '待答') x.status = '已答'; });
  await E(() => location.reload()); await p.waitForTimeout(1500);
  ok(/大正正在準備下一題/.test(await p.textContent('#s')) && /自動接著起卦/.test(await p.textContent('#s')), '打開時沒有新題：顯示「大正正在準備下一題」');
  S.rows.push({ n: 5, q: '第五題', type: 'single', labels: [], status: '待答', ans: null });
  await p.waitForFunction(() => screen === 'hold', null, { timeout: 8000 }).then(() => ok(true, '等待畫面：新題到了自動接著起卦'), () => ok(false, '等待畫面：新題到了自動接著起卦'));
  ok(!errs.length, '沒有頁面錯誤 ' + errs.join(';'));
  await b.close(); console.log(fails ? '失敗 ' + fails : '全部通過'); process.exit(fails ? 1 : 0);
})();
