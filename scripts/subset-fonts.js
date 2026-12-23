/*
 * 文章頁的圓體只下載用到的字（建置時由 prerender-home.js 最後呼叫，2026-12-23）
 * 圓體原本按常用字分成 111 包，一篇文章會用到二十幾包、約 0.9 MB，會拖慢封面圖。
 * 這裡替每篇文章裁一個小字型檔（約 0.15 MB），外觀不變：
 *   1. 找出那一頁出現的每個字
 *   2. 從 scripts/fonts/huninn-full.woff2（原本 111 包合起來的完整字型）裁出來，放到 public/fonts/pg/
 *   3. 在那一頁的 <head> 加上 @font-face。後台臨時改的字如果不在裡面，瀏覽器會自動去拿原本的分包
 * 任何一步失敗只印警告，那一頁照原本的方式載入字型，不會讓網站建置失敗。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUBLIC = path.join(__dirname, '..', 'public');
const FULL = path.join(__dirname, 'fonts', 'huninn-full.woff2');
const LINK = /<link rel="stylesheet" href="(\/fonts\/huninn\.css[^"]*)">/;

function decode(s) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', copy: '©', hellip: '…', mdash: '—', ndash: '–', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', middot: '·', rarr: '→', larr: '←' };
  return s.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&([a-z]+);/gi, (m, n) => named[n] || m);
}
// 頁面上看得到的字＋樣式裡用 content:"…" 加上去的字（目錄的「收合／展開」）＋全部英數符號（日期、瀏覽次數會變）
function charsOf(html) {
  const css = [...html.matchAll(/content:\s*"([^"]*)"/g)].map((m) => m[1]).join('');
  const text = decode(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' '));
  const set = new Set(text + css + '次瀏覽熱門');
  for (let i = 0x20; i < 0x7f; i++) set.add(String.fromCharCode(i));
  return [...set].filter((c) => c.codePointAt(0) >= 0x20).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
}
function ranges(cps) {
  const out = [];
  for (const c of cps) { const l = out[out.length - 1]; if (l && c === l[1] + 1) l[1] = c; else out.push([c, c]); }
  return out.map(([a, b]) => 'U+' + a.toString(16) + (b > a ? '-' + b.toString(16) : '')).join(',');
}
// 原本的分包涵蓋哪些字：圓體沒有的字（少見字、表情符號）不要寫進範圍，照舊用系統字
function coverage() {
  const css = fs.readFileSync(path.join(PUBLIC, 'fonts', 'huninn.css'), 'utf8');
  const has = new Set();
  for (const m of css.matchAll(/unicode-range:\s*([^;}]+)/g)) for (const r of m[1].split(',')) {
    const [a, b] = r.trim().slice(2).split('-'); for (let c = parseInt(a, 16); c <= parseInt(b || a, 16); c++) has.add(c);
  }
  return has;
}

async function run() {
  const subsetFont = require('subset-font');
  const full = fs.readFileSync(FULL);
  const has = coverage();
  const blog = path.join(PUBLIC, 'blog'), outDir = path.join(PUBLIC, 'fonts', 'pg');
  const files = fs.readdirSync(blog, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'page').map((d) => path.join(blog, d.name, 'index.html')).filter((f) => fs.existsSync(f));
  fs.mkdirSync(outDir, { recursive: true });
  let done = 0, bytes = 0;
  for (const f of files) {
    try {
      const html = fs.readFileSync(f, 'utf8');
      const link = html.match(LINK);
      if (!link) continue;   // 轉址頁等
      const chars = charsOf(html).filter((c) => has.has(c.codePointAt(0)));
      const font = await subsetFont(full, chars.join(''), { targetFormat: 'woff2' });
      if (font.length < 5000 || font.length > 600000) throw new Error('裁出來的大小不對：' + font.length);
      const name = crypto.createHash('sha256').update(font).digest('hex').slice(0, 16) + '.woff2';
      fs.writeFileSync(path.join(outDir, name), font);
      // 原本那份分包清單改成不擋畫面（只剩備用），這一頁自己的小字型寫在它後面＝優先使用
      const head = '<link rel="stylesheet" href="' + link[1] + '" media="print" onload="this.media=\'all\'"><noscript>' + link[0] + '</noscript>\n' +
        '<style>@font-face{font-family:"Dazhen Round";font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/pg/' + name + ') format("woff2");unicode-range:' + ranges(chars.map((c) => c.codePointAt(0))) + '}</style>';
      fs.writeFileSync(f, html.replace(link[0], () => head));
      done++; bytes += font.length;
    } catch (e) { console.warn('[字型] ' + path.basename(path.dirname(f)) + ' 裁字失敗，照原本的方式載入：' + e.message); }
  }
  console.log('[字型] ' + done + ' 篇文章只下載用到的字，平均 ' + Math.round(bytes / Math.max(done, 1) / 1024) + ' KB');
}

module.exports = () => run().catch((e) => console.warn('[字型] 沒有裁字，文章照原本的方式載入：' + e.message));
