/*
 * 首頁、/services/、/voice/（和文字版開放後的 /text/）預先寫入（建置時在 hugo 之後執行）
 * 首頁原本是瀏覽器打開後才用程式畫出內容，搜尋引擎與 AI 工具讀到的原始 HTML 幾乎是空的。
 * 這支程式在建置時把首頁「先畫好」寫進 public/index.html：
 *   1. 跑首頁裡同一段 renderSite 程式（用簡單的假 document，不需要瀏覽器）
 *   2. 試著抓後台「網站內容」（siteConfig），抓得到就用後台最新文字；抓不到就用頁面內建的預設文字
 *   3. 把畫好的 HTML、標題、描述寫回 index.html
 * 客人打開網頁後，頁面一樣會再抓一次後台最新內容並更新，所以後台改字不用重新部署。
 * 任何一步失敗都只印警告、保留原本的 index.html，不會讓網站建置失敗。
 * 銷售頁（/voice/、/text/，2026-12-23）：動畫版要在瀏覽器裡才畫得出來，所以這裡寫的是 static/js/sales.js 的 renderPlain()
 *   ——同一份字、從上到下都讀得到的版本；瀏覽器裡的程式跑起來後會換成動畫版。設了不收錄的頁（文字版還沒開放）不寫。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PUBLIC = path.join(__dirname, '..', 'public');
// 要預先寫入的頁面：首頁，以及跟首頁共用同一份程式的「預約服務諮詢」頁（/services/）
const TARGETS = [
  { file: path.join(PUBLIC, 'index.html'), pathname: '/', label: '首頁' },
  { file: path.join(PUBLIC, 'services', 'index.html'), pathname: '/services/', label: '預約服務諮詢頁' },
];
// 銷售頁：程式在 static/js/sales.js
const SALES_TARGETS = [
  { file: path.join(PUBLIC, 'voice', 'index.html'), label: '語音介紹頁' },
  { file: path.join(PUBLIC, 'text', 'index.html'), label: '文字版介紹頁' },
];
const readPublic = (p) => fs.readFileSync(path.join(PUBLIC, p), 'utf8');

function escHtml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escAttr(s) { return escHtml(s).replace(/"/g, '&quot;'); }

function makeSandbox(pathname) {
  const app = { innerHTML: '' };
  const metaDesc = { content: '' }, canonical = { href: '' };
  const document = {
    title: '',
    getElementById: (id) => (id === 'app' ? app : null),
    querySelector: (sel) => (/description/.test(sel) ? metaDesc : /canonical/.test(sel) ? canonical : null),
    querySelectorAll: () => [],
    createElement: () => {
      const el = { _t: '' };
      Object.defineProperty(el, 'textContent', { set(v) { el._t = String(v == null ? '' : v); }, get() { return el._t; } });
      Object.defineProperty(el, 'innerHTML', { get() { return escHtml(el._t); } });
      return el;
    },
    body: { appendChild: () => {} },
  };
  const window = { addEventListener: () => {} };
  // 首頁程式會讀 navigator（判斷是不是在 LINE 裡）、location.search、localStorage（看過命運書庫沒）；沒有的話整段會失敗、首頁變成空白給搜尋引擎
  const sandbox = { document, window, console, setTimeout: () => 0, location: { pathname: pathname || '/', search: '' }, navigator: { userAgent: '' }, localStorage: { getItem: () => null, setItem: () => {} } };
  sandbox.window = sandbox;  // 頁面程式把 window._siteConfigCb 掛在 window 上
  sandbox.window.document = document;
  return { sandbox, app, metaDesc };
}

// 後台「網站內容」每次建置只抓一次，幾個頁面共用同一份
let siteConfigOnce = null;
function getSiteConfig(url) { return siteConfigOnce || (siteConfigOnce = fetchSiteConfig(url)); }
async function fetchSiteConfig(url) {
  if (typeof fetch !== 'function') return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch(url + (url.includes('?') ? '&' : '?') + 'page=siteConfig', { signal: ctl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = (await res.text()).trim();
    const json = text.replace(/^[\w$.]+\(([\s\S]*)\);?$/, '$1');  // 萬一回傳的是 JSONP
    return JSON.parse(json);
  } finally { clearTimeout(timer); }
}

async function prerender(target) {
  const FILE = target.file;
  const name = target.label;
  let html;
  try { html = fs.readFileSync(FILE, 'utf8'); } catch (e) { console.warn('[prerender] 找不到 ' + path.relative(PUBLIC, FILE) + '，略過'); return; }
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const code = scripts.find((s) => s.includes('const SITE = {') && s.includes('function renderSite'));
  if (!code) { console.warn('[prerender] 找不到' + name + '程式，略過'); return; }

  const { sandbox, app, metaDesc } = makeSandbox(target.pathname);
  try {
    vm.createContext(sandbox);
    if (html.includes('/js/compare.js')) vm.runInContext(readPublic('js/compare.js'), sandbox, { timeout: 5000 });   // 比較表的畫法
    // const/function 宣告留在 context 裡，最後把 SITE 交出來
    vm.runInContext(code + '\n;this.__SITE = SITE;', sandbox, { timeout: 5000 });
  } catch (e) { console.warn('[prerender] 執行' + name + '程式失敗，保留原檔：' + e.message); return; }

  let source = '預設文字';
  try {
    const url = sandbox.__SITE && sandbox.__SITE.bookingFormUrl;
    if (url && typeof sandbox._siteConfigCb === 'function') {
      const data = await getSiteConfig(url);
      if (data && typeof data === 'object') { sandbox._siteConfigCb(data); source = '後台網站內容'; }
    }
  } catch (e) { console.warn('[prerender] 抓不到後台網站內容，改用預設文字：' + e.message); }

  if (!app.innerHTML || app.innerHTML.length < 500) { console.warn('[prerender] ' + name + '畫出來的內容太少，保留原檔'); return; }

  // 有底部預約列的頁（首頁）：手機選單一開始就畫成一行（html.bar-on），不要等程式跑完才從兩行縮成一行、整頁往上跳。後台預覽（dzpreview）不加
  const early = app.innerHTML.includes('id="stickyCta"') ? "<script>/[?&]dzpreview=1(&|$)/.test(location.search)||document.documentElement.classList.add('bar-on')</script>\n" : '';
  let out = html.replace('<div id="app"></div>', () => early + '<div id="app">' + app.innerHTML + '</div>');
  if (sandbox.document.title) out = out.replace(/<title>[\s\S]*?<\/title>/, () => '<title>' + escHtml(sandbox.document.title) + '</title>');
  if (metaDesc.content) {
    out = out.replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + escAttr(metaDesc.content) + '">');
    out = out.replace(/<meta property="og:description" content="[^"]*">/, () => '<meta property="og:description" content="' + escAttr(metaDesc.content) + '">');
  }
  if (sandbox.document.title) out = out.replace(/<meta property="og:title" content="[^"]*">/, () => '<meta property="og:title" content="' + escAttr(sandbox.document.title) + '">');
  fs.writeFileSync(FILE, out);
  console.log('[prerender] ' + name + '已預先寫入（' + source + '），' + app.innerHTML.length + ' 字元');
}

// 銷售頁：跑頁面裡的設定（window.SALES）＋ sales.js 的 renderPlain()，寫進 <div id="sp">
async function prerenderSales(target) {
  const name = target.label;
  let html;
  try { html = fs.readFileSync(target.file, 'utf8'); } catch (e) { console.warn('[prerender] 找不到' + name + '，略過'); return; }
  if (/<meta name="robots" content="noindex/.test(html)) return;   // 還沒開放的頁
  const cfg = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((x) => x.includes('window.SALES = {'));
  if (!cfg || !html.includes('<div class="sp" id="sp"></div>')) { console.warn('[prerender] 找不到' + name + '的設定，略過'); return; }

  const { sandbox } = makeSandbox('/');
  sandbox.matchMedia = () => ({ matches: false });
  vm.createContext(sandbox);
  vm.runInContext(cfg, sandbox, { timeout: 5000 });
  sandbox.SALES.prerender = true;
  if (html.includes('/js/compare.js')) vm.runInContext(readPublic('js/compare.js'), sandbox, { timeout: 5000 });
  vm.runInContext(readPublic('js/sales.js'), sandbox, { timeout: 5000 });
  const page = sandbox.SALES.prerender;

  let data = null, source = '預設文字';
  try {
    data = await getSiteConfig(sandbox.SALES.api);
    if (data && typeof data === 'object') source = '後台網站內容'; else data = null;
  } catch (e) { console.warn('[prerender] 抓不到後台網站內容，改用預設文字：' + e.message); }

  const body = page.html(data);
  if (!body || body.length < 500) { console.warn('[prerender] ' + name + '畫出來的內容太少，保留原檔'); return; }
  let out = html.replace('<div class="sp" id="sp"></div>', () => '<div class="sp" id="sp">' + body + '</div>')
    .replace(/<noscript>[\s\S]*?<\/noscript>/, '');   // 內容已經在原始碼裡，不用再放一份（也避免兩個大標題）
  if (data) {   // 把這一頁用到的後台文字一起帶著，瀏覽器先用這份畫，不會先閃一下預設字
    const pre = {};
    for (const k of Object.keys(data)) if (page.keys.includes(k) || /^(_blank|feeVoice|feeText|note\d{1,2}(Title|Desc))$/.test(k)) pre[k] = data[k];
    const json = JSON.stringify(pre).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    out = out.replace('<script src="/js/sales.js', () => '<script>window.SALES.pre = ' + json + ';</script>\n<script src="/js/sales.js');
  }
  fs.writeFileSync(target.file, out);
  console.log('[prerender] ' + name + '已預先寫入（' + source + '），' + body.length + ' 字元');
}

(async () => {
  for (const t of TARGETS) {
    try { await prerender(t); } catch (e) { console.warn('[prerender] ' + t.label + '發生未預期的錯誤，保留原檔：' + e.message); }
  }
  for (const t of SALES_TARGETS) {
    try { await prerenderSales(t); } catch (e) { console.warn('[prerender] ' + t.label + '發生未預期的錯誤，保留原檔：' + e.message); }
  }
  await require('./subset-fonts.js')();   // 文章頁的圓體只下載用到的字
})();
