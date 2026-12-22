/*
 * 網站文字（後台可改）畫面測試：不用瀏覽器，用 jsdom 跑首頁／服務頁／語音頁／文字版頁的程式，檢查
 *  1. 沒有後台資料時（預設字）畫出來跟 main 分支一樣（只比字，不比標記）
 *  2. 舊版後台資料（沒有 _blank）：空白的格子照舊用預設字
 *  3. 新版後台資料（有 _blank）：空白＝不顯示、清單張數不固定、可換行
 * 用法：NODE_PATH=<裝了 jsdom 的 node_modules> node tools/site-text-render-test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const SALES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sales.json'), 'utf8'));
let fails = 0;
const ok = (c, m) => { if (c) console.log('  ok  ' + m); else { fails++; console.log('  FAIL ' + m); } };

function defsOf(kind) { const d = {}; (SALES[kind] || []).forEach((r) => { d[r[0]] = r[3]; }); return d; }
function appScript(src, page) {
  const a = src.indexOf('<script>\n', src.indexOf('/line-qr.js')), b = src.lastIndexOf('</script>');
  return src.slice(a + 9, b)
    .replace(/const LATEST_POSTS = \[[\s\S]*?\];\n/, 'const LATEST_POSTS = [];\n')
    .replace(/const TESTIMONIALS_URL = [^\n]*\n/, 'const TESTIMONIALS_URL = "/testimonials/";\n')
    .replace(/(const|let) GO_BOOK = [^;]*;/, 'let GO_BOOK = "/services/";')
    .replace(/const PAGE = [^;]*;/, 'const PAGE = ' + JSON.stringify(page) + ';')
    .replace(/const SHOW_TEXT_SERVICE = [^;]*;/, 'const SHOW_TEXT_SERVICE = true;');
}
function boot(html, mobile) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://dazhen.example/' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: !!mobile, addEventListener() {}, addListener() {} });
  w.IntersectionObserver = w.ResizeObserver = function () { return { observe() {}, disconnect() {}, unobserve() {} }; };
  w.requestAnimationFrame = () => 0;
  w.scrollTo = () => {};
  return w;
}
function home(src, page, salesSrc, data) {
  const w = boot('<!doctype html><html><head><meta name="description" content=""><link rel="canonical" href=""></head><body><div id="app"></div></body></html>');
  if (page === 'home') { w.SALES = { mode: 'home', kind: 'voice', defaults: defsOf('home'), fee: 3600, lineUrl: 'https://lin.ee/x', lineId: '@x', bookUrl: '/booking/' }; w.eval(salesSrc); }
  w.eval(appScript(src, page));
  if (data) w._siteConfigCb(data);
  return w;
}
function sales(salesSrc, kind, mobile, data) {
  const w = boot('<!doctype html><html><body><div class="sp" id="sp"></div><div class="sbar" id="sbar"></div></body></html>', mobile);
  w.SALES = { kind, defaults: defsOf(kind), fee: kind === 'text' ? 990 : 3600, lineUrl: 'https://lin.ee/x', lineId: '@dazhen', api: 'https://api.invalid/exec', rules: SALES.rules, bookUrl: '/booking/' };
  w.eval(salesSrc);
  if (data) w._salesCfgCb(data);
  return w;
}
const txt = (w) => w.document.getElementById('app').textContent.replace(/\s+/g, ' ').trim();
const q = (w, s) => w.document.querySelector(s), qa = (w, s) => [...w.document.querySelectorAll(s)];

const cur = fs.readFileSync(path.join(ROOT, 'layouts/partials/site-app.html'), 'utf8');
const curSales = fs.readFileSync(path.join(ROOT, 'static/js/sales.js'), 'utf8');
let old = null, oldSales = null;
try { old = cp.execSync('git show main:layouts/partials/site-app.html', { cwd: ROOT, encoding: 'utf8' }); oldSales = cp.execSync('git show main:static/js/sales.js', { cwd: ROOT, encoding: 'utf8' }); } catch (e) {}

console.log('1. 預設字跟 main 一樣');
if (old) {
  ['home', 'services'].forEach((pg) => ok(txt(home(old, pg, oldSales)) === txt(home(cur, pg, curSales)), pg + '：沒有後台資料時，字一樣'));
  const spTxt = (w) => w.document.getElementById('sp').textContent.replace(/\s+/g, ' ').trim();
  [['voice', true], ['voice', false], ['text', true], ['text', false]].forEach(([k, m]) => ok(spTxt(sales(oldSales, k, m)) === spTxt(sales(curSales, k, m)), k + (m ? ' 手機' : ' 電腦') + '：字一樣'));
} else console.log('  （沒有 main 分支，略過）');

console.log('2. 舊版後台資料（沒有 _blank）');
{
  const w = home(cur, 'home', curSales, { navBlog: '', heroLineBtn: '', aboutKicker: '', faq1Q: '新問題？', faq1A: '答案', footerPrivacy: '' });
  ok(qa(w, '.nav-links a').map((a) => a.textContent).join('/') === '關於大正/命理文章/會員中心/顧客好評', '空白的選單用預設字');
  ok(q(w, '.hero .btn').textContent === '先加入 LINE 聊聊', '空白的開場 LINE 按鈕用預設字');
  ok(qa(w, '.faq-item').length === 1 && q(w, '.faq-q').textContent === '新問題？', '常見問題用後台那一題');
  ok(/隱私權政策/.test(q(w, 'footer').textContent), '頁尾隱私權政策還在');
}

console.log('3. 新版後台資料（_blank）');
{
  const d = { _blank: 1, siteTitle: '', navBlog: '', navCta: '馬上預約', heroLineBtn: '', heroMeLine: '我是大正', aboutKicker: '關於\n大正', aboutDoTitle: '', aboutMore: '', fitYes: '甲\n乙', fitNo: '', faqKicker: '', faqTitle: '問與答', footerPrivacy: '', stickyBtn: '約', stickyWhen: '', stickyWait: '等一下',
    stuckTitle: '卡住了嗎', stuckLine: '' };
  for (let i = 1; i <= 10; i++) { d['faq' + i + 'Q'] = '問題' + i; d['faq' + i + 'A'] = '答' + i; }
  for (let i = 1; i <= 6; i++) d['aboutDo' + i] = '會做' + i;
  for (let i = 1; i <= 7; i++) { d['stuck' + i + 'Q'] = '卡' + i; d['stuck' + i + 'A'] = ''; }
  for (let i = 1; i <= 4; i++) { d['heroCard' + i + 'Label'] = '標' + i; d['heroCard' + i + 'Value'] = i === 4 ? '' : '值' + i; }
  const w = home(cur, 'home', curSales, d);
  ok(w.document.title === '大正命理諮詢｜紫微斗數線上諮詢・本命盤・流年運勢', '網頁標題清空時保留預設（搜尋用）');
  ok(qa(w, '.nav-links a').map((a) => a.textContent).join('/') === '關於大正/會員中心/顧客好評', '清空的選單（命理文章）不顯示');
  ok(q(w, '.nav-cta').textContent === '馬上預約', '金色按鈕用後台的字');
  ok(!q(w, '.hero .btns'), '開場 LINE 按鈕清空就不顯示');
  ok(q(w, '.hero-me span').textContent === '我是大正', '頭像旁邊那行用後台的字');
  ok(q(w, '#about .eyebrow').innerHTML === '關於<br>大正', '按 Enter 換行，網頁上也換行');
  ok(!q(w, '#about .do h4') && qa(w, '#about .do li').length === 6, '小標清空不顯示，清單 6 項都在');
  ok(!q(w, '#about .more'), '「更多關於大正」清空不顯示');
  ok(qa(w, '#about .fit > div').length === 1, '可能不適合的人清空，那一欄不顯示');
  ok(!q(w, '#faq .eyebrow') && q(w, '#faq h2').textContent === '問與答' && qa(w, '.faq-item').length === 10, '常見問題 10 題（超過以前的 8 題）都在');
  ok(qa(w, '.pain').length === 7 && !q(w, '.stuck-line'), '卡住的事 7 張都在，最後一句清空不顯示');
  ok(qa(w, '.stats-row .st').length === 4, '數字卡 4 張（一格有字就顯示）');
  ok(!/隱私權政策/.test(q(w, 'footer').textContent) && !/·/.test(q(w, 'footer').textContent), '隱私權政策清空：連中間的點也不顯示');
  ok(q(w, '#stickyCta .btn').textContent === '約' && !q(w, '#ctaWhen span') && q(w, '#ctaWhen b').textContent === '等一下', '底部預約列用後台的字，小字清空不顯示');
  const w2 = home(cur, 'home', curSales, Object.assign({}, d, { stickyBtn: '' }));
  ok(!q(w2, '#stickyCta'), '底部預約列的按鈕清空：整條不顯示');
  const w3 = home(cur, 'home', curSales, { _blank: 1 });
  ok(qa(w3, '.faq-item').length === 0 && !q(w3, '#faq') && qa(w3, '.stats-row .st').length === 0, '清單全部刪掉：那一段不顯示');
}
{
  const w = home(cur, 'services', curSales, { _blank: 1, chTitle: '', chLead: '先看看', chVoiceBtn: '看語音', chTextBtn: '', cmpColAi: '別人家', cmpColAiSub: '', compareRows: '甲｜乙｜丙｜丁', textServiceLabel: '文字版', textServicePrice: 'NT$990', ctaLineBtn: '', ctaTitle: '還在猶豫' });
  ok(!q(w, '#choose h1') && q(w, '.ch-lead').textContent === '先看看', '服務頁標題清空不顯示、說明用後台的字');
  const go = qa(w, '.ch-go, .pull-c .btn').map((a) => a.textContent);
  ok(go.length === 1 && go[0] === '看語音', '語音卡按鈕用後台的字、文字版按鈕清空不顯示');
  ok(qa(w, '.cp-head b').map((b) => b.textContent).pop() === '別人家' && !q(w, '.cp-head .cp-ai small'), '比較表欄名用後台的字，小字清空不顯示');
  ok(!q(w, '.cta .btns'), '最下面 LINE 按鈕清空不顯示');
}

console.log('4. 語音頁／文字版頁');
{
  const d = { _blank: 1, svScrollHint: '慢慢滑', svCh1Tab: '得到', svCh1T: '一起看', svCh1S: '', svPricePer: '／一小時', svFaqLink: '', svQrNote: '掃我', svLineIdLabel: '' };
  for (let i = 1; i <= 8; i++) { d['note' + i + 'Title'] = '規則' + i; d['note' + i + 'Desc'] = '說明' + i; }
  const m = sales(curSales, 'voice', true, d);
  ok(q(m, '.hint b').textContent === '慢慢滑' && q(m, '.chips li').textContent === '1得到', '手機提示和第一段名稱用後台的字');
  ok(q(m, '.sm[data-ch="0"] h2').textContent === '一起看' && !q(m, '.sm[data-ch="0"] .sh'), '第一段標題改了、一句話清空不顯示');
  ok(/／一小時/.test(q(m, '.sm[data-ch="4"] .sh').textContent), '「／60 分鐘」可以改');
  ok(qa(m, '.rules li').length === 8 && !q(m, '.srules .more'), '預約須知 8 條都在、常見問題連結清空不顯示');
  ok(qa(m, '.qr small').map((x) => x.textContent).join('/') === '掃我', 'QR 小字用後台的字，LINE ID 標籤清空不顯示');
  const t = sales(curSales, 'text', false, { _blank: 1, txPg1T: '第一頁', txPg1D: '', txPg2N: '' });
  ok(q(t, '.tp[data-pg="A"] h2').textContent === '第一頁' && !q(t, '.tp[data-pg="A"] .tx p'), '翻頁第一頁標題改了、說明清空不顯示');
  ok(!q(t, '.tp[data-pg="B"] .nxt') && /下面是完整說明/.test(q(t, '.tp[data-pg="C"] .nxt').textContent), '「下一頁」清空不顯示，其他頁照舊');
  const o = sales(curSales, 'voice', false, { svFaqLink: '', svCh1T: '' });
  ok(/看常見問題/.test(q(o, '.srules .more').textContent), '舊版資料：空白照舊用預設字');
}

console.log('5. 其他頁的上方選單和頁尾（文章頁等）');
{
  const base = fs.readFileSync(path.join(ROOT, 'layouts/_default/baseof.html'), 'utf8');
  const nav = base.slice(base.indexOf('<nav class="site-nav">'), base.indexOf('</nav>') + 6).replace(/\{\{ with site\.GetPage[^\n]*\{\{ end \}\}\{\{ end \}\}/, '<a href="/testimonials/" data-ck="navReviews">顧客好評</a>');
  const foot = base.match(/<p><span data-ck="footerText">[^\n]*<\/p>/)[0].replace('{{ now.Year }}', '2026');
  const scr = base.match(/<script>\n\/\* 上方選單和頁尾的字[\s\S]*?<\/script>/)[0].replace('{{ site.Params.bookingFormUrl }}', '"https://api.invalid/exec"').replace(/^<script>|<\/script>$/g, '');
  const page = (data) => { const w = boot('<!doctype html><html><body>' + nav + '<footer class="site-footer">' + foot + '</footer></body></html>'); w.eval(scr); if (data) w._dzChromeCb(data); return w; };
  const vis = (w, s) => qa(w, s).filter((e) => !e.hidden).map((e) => e.textContent).join('/');
  ok(vis(page({ navBlog: '', navCta: '' }), '.site-nav-links a') === '關於大正/命理文章/會員中心/顧客好評', '舊版資料：選單照頁面上的字');
  const w = page({ _blank: 1, navAbout: '認識大正', navBlog: '', navMember: '會員中心', navReviews: '好評', navCta: '預約', footerText: '© 大正', footerPrivacy: '' });
  ok(vis(w, '.site-nav-links a') === '認識大正/會員中心/好評' && q(w, '.site-nav-cta').textContent === '預約', '新版資料：改字、清空的不顯示');
  ok(q(w, '[data-ck="footerPrivacy"]').hidden && q(w, '.ck-sep').hidden && q(w, '[data-ck="footerText"]').textContent === '© 大正', '頁尾：隱私權政策清空，中間的點也藏起來');
  ok(/"navAbout":"認識大正"/.test(w.sessionStorage.getItem('dzChrome1') || ''), '記在這次瀏覽，換頁不會閃');
  const w2 = page(); ok(vis(w2, '.site-nav-links a') === '關於大正/命理文章/會員中心/顧客好評', '沒資料：照頁面上的字');
}

console.log(fails ? '\n' + fails + ' 項沒過' : '\n全部通過');
process.exit(fails ? 1 : 0);
