// LINE 選單「官方網站」：自動傳「官方網站」再打開官網；任何一步失敗都要打開官網
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const PAGE = fs.readFileSync(path.join(__dirname, '..', 'static', 'line', 'site', 'index.html'), 'utf8'); let bad = 0; const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) bad++; };
const ID = '1234567890-AbCdEfGh', liffJs = o => `window.liff={init:x=>{if(x.liffId!=='${ID}')throw 1;return ${o.init || 'Promise.resolve()'}},isInClient:()=>${o.client !== false},sendMessages:m=>{window.__say(JSON.stringify(m));return ${o.send || 'Promise.resolve()'}}}`;
(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const run = async (o, again) => { const x = await b.newContext(), p = await x.newPage(), said = []; await p.exposeFunction('__say', m => said.push(m));
    await p.route('**/*', r => { const u = r.request().url(); if (/\/line\/site\//.test(u)) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE.replace("var LIFF_ID = ''", "var LIFF_ID = '" + (o.id === undefined ? ID : o.id) + "'") });
      if (u === 'https://starrygoat.com/') return r.fulfill({ contentType: 'text/html', body: 'HOME' }); if (/sdk\.js/.test(u)) return o.sdk === 'fail' ? r.abort() : o.sdk === 'hang' ? undefined : r.fulfill({ contentType: 'application/javascript', body: liffJs(o) }); return r.abort(); });
    const t = Date.now(); let home = true; for (let i = 0; i < (again ? 2 : 1); i++) { await p.goto('https://starrygoat.com/line/site/', { waitUntil: 'commit' }).catch(() => {}); await p.waitForURL('https://starrygoat.com/', { timeout: 9000 }).catch(() => { home = false; }); }
    const s = (Date.now() - t) / 1000; await x.close(); return { said, home, s }; };
  const [a, a2, deny, out, init, sdk, hang, slow, none] = await Promise.all([run({}), run({}, true), run({ send: "Promise.reject({code:'403'})" }), run({ client: false }), run({ init: "Promise.reject({code:'INIT_FAILED'})" }), run({ sdk: 'fail' }), run({ sdk: 'hang' }), run({ send: 'new Promise(()=>{})' }), run({ id: '' })]);
  ok(a.home && a.said.length === 1 && a.said[0] === '[{"type":"text","text":"官方網站"}]' && a.s < 3, '從聊天室打開：傳出「官方網站」，接著直接到官網');
  ok(a2.home && a2.said.length === 1, '一分鐘內再打開：不重複傳'); ok(deny.home && deny.said.length === 1, '客人沒按允許：傳不了，照樣打開官網');
  ok(out.home && !out.said.length, '電腦版或一般瀏覽器：直接到官網'); ok(init.home && sdk.home, 'LINE 出錯、載不到：照樣打開官網');
  ok(hang.home && hang.s < 8 && slow.home && slow.s < 6, 'LINE 沒回應：幾秒內也會打開官網（' + hang.s.toFixed(1) + '、' + slow.s.toFixed(1) + ' 秒）'); ok(none.home && !none.said.length, '還沒設定 LIFF：直接到官網');
  await b.close(); console.log(bad ? '有 ' + bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
