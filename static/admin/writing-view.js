/* 寫作工作台的面板：後台編輯畫面和 /admin/desk/ 共用同一個，平常收在右下角。文字一律當文字放，不組 HTML 字串。 */
(function () {
  'use strict';
  var C = window.WritingCore;
  var CSS = '.wd{font-family:"Noto Sans TC",system-ui,-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif;color:#234149;line-height:1.7;font-size:15px;text-align:left}.wd *{box-sizing:border-box}' +
    '.wd p{margin:0 0 8px}.wd a{color:#1f4b66}.wd ul{list-style:none;margin:0;padding:0}.wd-row{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid #e4dcc6}.wd ul>.wd-row:first-child{border-top:0}.wd-row>div{flex:1;min-width:0;overflow-wrap:anywhere}' +
    '.wd-tag{flex:none;font-size:12.5px;line-height:1.5;padding:1px 10px;border-radius:999px;background:#dbe7ee;color:#1f4b66;font-weight:700}.wd-tag.must{background:#b3412f;color:#fff}.wd-tag.should{background:#f6e3c4;color:#7a4a0c}'+
    '.wd-tag.hot{background:#234149;color:#fff}.wd-tag.ok{background:#e3efe6;color:#245b3a}' +
    '.wd-sub{font-size:13px;color:#6b6657}.wd-sum{font-weight:700;font-size:17px;margin:14px 0 4px}' +
    '.wd button,.wd .wd-btn{font:inherit;font-size:14px;min-height:36px;padding:4px 12px;border:1px solid #e4dcc6;border-radius:999px;background:#fffdf6;color:#234149;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;flex:none}.wd button:hover,.wd .wd-btn:hover{border-color:#c9a14a}.wd button.main{background:#234149;color:#fff;font-weight:700;min-height:44px;font-size:16px}.wd button.main:hover{background:#2f5660}' +
    '.wd button:focus-visible,.wd a:focus-visible,.wd summary:focus-visible,.wd input:focus-visible,.wd select:focus-visible,.wd textarea:focus-visible{outline:2px solid #c9a14a;outline-offset:2px}' +
    '.wd details{border-top:1px solid #e4dcc6}.wd summary{cursor:pointer;padding:10px 0;font-weight:700}.wd details>:last-child{margin-bottom:10px}.wd-bar{height:6px;border-radius:3px;background:#e4dcc6;overflow:hidden;margin:2px 0 8px}.wd-bar i{display:block;height:100%;background:#c9a14a}' +
    '.wd input,.wd select{font:inherit;font-size:16px;min-height:42px;padding:6px 10px;border:1px solid #a89f86;border-radius:10px;background:#fffdf6;color:#234149;min-width:0}' +
    '.wd-find{display:flex;gap:8px;margin:0 0 10px}.wd-find input,.wd-find select{flex:1;width:100%}.wd-find button{min-height:42px}.wd iframe.wd-chart{width:100%;height:330px;border:1px solid #e4dcc6;border-radius:8px;background:#fff}' +
    '.wd-open.wd-open{position:fixed;right:16px;bottom:16px;z-index:9998;background:#234149;color:#fff;font-weight:700;font-size:15px;min-height:46px;padding:8px 18px;box-shadow:0 2px 10px rgba(20,23,31,.28)}.wd-open.wd-open:hover{background:#2f5660}.wd-open.warn{background:#b3412f}' +
    '.wd-panel{position:fixed;right:16px;bottom:16px;z-index:9999;width:390px;max-width:calc(100vw - 20px);max-height:min(76vh,720px);display:flex;flex-direction:column;background:#fffdf6;border:1px solid #e4dcc6;border-radius:16px;box-shadow:0 8px 30px rgba(20,23,31,.22);overflow:hidden}.wd-panel .wd-head button{background:transparent;color:#f4ecd6;border-color:rgba(255,255,255,.32)}.wd-panel[hidden],.wd-open[hidden]{display:none!important}' +
    '.wd-head{display:flex;gap:8px;padding:10px 12px;background:#234149;border-bottom:1px solid #1a3238}.wd-head select{flex:1;font-weight:700}.wd-head button{min-height:42px}.wd-body{padding:12px 16px 16px;overflow-y:auto;overscroll-behavior:contain}' +
    '@media(max-width:560px){.wd-panel{right:10px;bottom:10px;max-height:72vh}.wd-open.wd-open{right:10px;bottom:10px}}';
  function el(tag, props) {
    var n = document.createElement(tag), kids = [].slice.call(arguments, 2);
    Object.keys(props || {}).forEach(function (k) { var v = props[k]; if (v == null || v === false) return; if (k === 'className') n.className = v; else if (k === 'onClick') n.addEventListener('click', v); else if (k === 'style') Object.assign(n.style, v); else n.setAttribute(k, v === true ? '' : v); });
    (function put(a) { a.forEach(function (c) { if (Array.isArray(c)) put(c); else if (c != null && c !== false) n.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c))); }); })(kids);
    return n;
  }
  var h = el;
  function copy(text, e, done) {
    var b = e.currentTarget, old = b.textContent, say = function (t) { b.textContent = t; setTimeout(function () { b.textContent = old; }, 1800); };
    navigator.clipboard.writeText(text).then(function () { say(done || '已複製'); }, function () { window.prompt('請手動複製', text); });
  }
  var cache = null, kwCache = null;
  function load() { return cache || (cache = fetch('/blog/writing-index.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { cache = null; throw e; })); }
  function loadKw() { return kwCache || (kwCache = fetch('/admin/keywords.json').then(function (r) { return r.json(); }).catch(function () { kwCache = null; return null; })); }

  // 查字：由你的瀏覽器直接問 Google 搜尋建議（Google 不讓機房代問）。
  // 外部程式關在 sandbox 小框裡跑，沒有 allow-same-origin，所以讀不到後台的登入資料；回來的東西只當文字用。
  function ask(q) {
    return new Promise(function (ok, no) {
      var f = document.createElement('iframe'), t, end = function (fn, v) { clearTimeout(t); window.removeEventListener('message', on); f.remove(); fn(v); };
      var on = function (e) { if (e.source !== f.contentWindow) return; var w = e.data && e.data.words; if (!Array.isArray(w)) return end(no); end(ok, w.filter(function (x) { return typeof x === 'string' && !/^https?:/.test(x); }).map(function (x) { return x.slice(0, 60); }).slice(0, 15)); };
      window.addEventListener('message', on); t = setTimeout(function () { end(no); }, 8000);
      f.setAttribute('sandbox', 'allow-scripts'); f.hidden = true; f.title = '查詢用';
      f.srcdoc = '<meta name="referrer" content="no-referrer"><script>function cb(d){parent.postMessage({words:d&&d[1]},"*")}<\/script><script src="https://suggestqueries.google.com/complete/search?client=chrome&amp;hl=zh-TW&amp;gl=tw&amp;callback=cb&amp;q=' + encodeURIComponent(q).replace(/'/g, '%27') + '" onerror="parent.postMessage({},\'*\')"><\/script>';
      document.body.appendChild(f);
    });
  }
  // Google 搜尋趨勢的圖：不同網域的小框，只在你按下去時才載入
  function trends(q) {
    var ks = C.norm(q) === C.norm('夫妻宮') ? [q] : [q, '夫妻宮'], req = { comparisonItem: ks.map(function (k) { return { keyword: k, geo: 'TW', time: 'today 1-m' }; }), category: 0, property: '' };
    return { embed: 'https://trends.google.com/trends/embed/explore/TIMESERIES?req=' + encodeURIComponent(JSON.stringify(req)) + '&tz=-480&hl=zh-TW', page: 'https://trends.google.com/trends/explore?date=today%201-m&geo=TW&hl=zh-TW&q=' + ks.map(encodeURIComponent).join(',') };
  }
  function heatTag(x) { return x ? h('span', { className: 'wd-tag ' + ({ hot: 'hot', warm: 'should' }[x.level] || '') }, x.text) : null; }
  function heatChart(q) {
    var t = trends(q), d = h('details', null, h('summary', null, '看「' + q + '」熱不熱門'));
    d.addEventListener('toggle', function () {
      if (!d.open || d.childNodes.length > 1) return;
      d.appendChild(h('div', null, h('iframe', { className: 'wd-chart', src: t.embed, title: q + ' 的搜尋熱度', sandbox: 'allow-scripts allow-same-origin allow-popups', referrerpolicy: 'no-referrer' }),
        h('p', { className: 'wd-sub' }, '最近 30 天，和「夫妻宮」比：線在上面就是比夫妻宮多人搜，貼近 0 代表很少人搜。圖沒出來就', h('a', { href: t.page, target: '_blank', rel: 'noopener noreferrer' }, '到 Google 看'), '。')));
    }); return d;
  }
  function more(rows, n) {   // 先給前幾個，要看再按
    var ul = h('ul', null, rows.slice(0, n)), box = h('div', null, ul), at = n;
    if (rows.length > n) { var b = h('button', { type: 'button', onClick: function () { rows.slice(at, at + 10).forEach(function (r) { ul.appendChild(r); }); at += 10; if (at >= rows.length) b.remove(); else b.textContent = '再看 10 個（還有 ' + (rows.length - at) + ' 個）'; } }, '看更多（還有 ' + (rows.length - n) + ' 個）'); box.appendChild(b); }
    return box;
  }
  var fold = function (title, kids, open) { return h('details', { open: !!open }, h('summary', null, title), h('div', null, kids)); };
  var FIELD = { title: 'title', slug: 'slug', topic: 'topics', description: 'description', 'description-len': 'description', keyword: 'keyword', 'title-unique': 'title', 'title-len': 'title', 'title-hype': 'title', 'title-year': 'title', 'title-stuff': 'title', 'description-unique': 'description', 'kw-title': 'title', cover: 'image', 'cover-alt': 'imageAlt', faq: 'faq', 'faq-full': 'faq', 'faq-dup': 'faq', tags: 'tags' };

  /* 題目本身：熱不熱門、有沒有撞題（只有標題也能看） */
  function topicView(a, index, kw) {
    var k = (a.seo || {}).keyword || '', out = [], ht = C.heat(k, kw), sh = C.shorter(k, kw);
    if (k) out.push(h('div', { className: 'wd-row' }, heatTag(ht) || h('span', { className: 'wd-tag' }, '熱度'), h('div', null, ht ? '關鍵字「' + k + '」' + { hot: '很多人搜', warm: '有人在搜', cold: '很少人搜' }[ht.level] : '「' + k + '」還沒量過，可以打開下面的圖看', ht && ht.mix ? h('div', { className: 'wd-sub' }, '這個字也有別的意思，實際會比看起來少。') : null, sh ? h('div', { className: 'wd-sub' }, '單打「' + sh.word + '」的人多很多，標題可以把這個字寫清楚。') : null)), heatChart(k));
    if (!index) return out.concat(h('p', { className: 'wd-sub' }, '文章清單還沒讀到，所以先不能比對撞題。'));
    var ov = C.overlap(a, index).filter(function (o) { return o.level !== 'low'; }).slice(0, 3);
    if (ov.length) out.push(h('ul', null, ov.map(function (o) { return h('li', { className: 'wd-row' }, h('span', { className: 'wd-tag ' + (o.level === 'high' ? 'must' : 'should') }, o.level === 'high' ? '撞題' : '有點像'), h('div', null, h('a', { href: o.url, target: '_blank', rel: 'noopener' }, o.title), h('div', { className: 'wd-sub' }, o.why))); })), h('p', { className: 'wd-sub' }, '回答同一個問題的話，補進舊文章通常比另開一篇好。'));
    else if (a.title || k) out.push(h('div', { className: 'wd-row' }, h('span', { className: 'wd-tag ok' }, '沒撞題'), h('div', null, '沒有看到會互搶的文章。')));
    return out;
  }
  /* 一篇文章的完整報告：要修的直接列出，其他收起來 */
  function report(a, index, kw, o) {
    var skip = (o.skip || []).concat(String(a.body || '').trim() ? [] : ['kw-open']), list = C.check(a, index).filter(function (x) { return skip.indexOf(x.id) < 0; }), of = function (ok, lv) { return list.filter(function (x) { return x.ok === ok && (!lv || x.level === lv); }); };
    var must = of(false, 'must'), should = of(false, 'should'), ok = of(true), pre = index ? C.overlap(a, index).some(function (x) { return x.level === 'high'; }) : false;
    var row = function (x) { return h('li', { className: 'wd-row' }, h('div', null, x.text, h('span', { className: 'wd-sub' }, '　' + x.src)), x.ok || !o.go ? null : h('button', { type: 'button', 'aria-label': '去補：' + x.text, onClick: function () { o.go(FIELD[x.id] || 'body', x); } }, '去補')); };
    var out = [h('p', { className: 'wd-sum' }, must.length ? '還有 ' + must.length + ' 項要修' : pre ? '格式沒問題，但題目可能撞題' : '沒有一定要修的'), must.length ? h('ul', null, must.map(row)) : null];
    out.push(fold('題目：熱不熱門、有沒有撞題', topicView(a, index, kw), true));
    if (should.length) out.push(fold('建議 ' + should.length + ' 項', h('ul', null, should.map(row)), !must.length));
    if (index) {
      var li = C.linkIdeas(a, index);
      if (li.out.length) out.push(fold('可以連過去的文章', h('ul', null, li.out.map(function (l) { return h('li', { className: 'wd-row' }, h('div', null, l.title, h('div', { className: 'wd-sub' }, l.tag)), h('button', { type: 'button', onClick: function (e) { copy('[' + l.title + '](' + l.url + ')', e); } }, '複製連結')); }))));
      C.seriesOf(a, index).forEach(function (s) { out.push(fold('系列：' + s.name + '（' + s.done + '／' + s.items.length + '）', seriesList(s))); });
    }
    out.push(fold('寫作規則 ' + C.RULES.length + ' 條', h('ul', null, C.RULES.map(function (q) { return h('li', { className: 'wd-row' }, h('div', null, q[1])); }))));
    out.push(h('p', { className: 'wd-sub', style: { marginTop: '10px' } }, '發布後記得到 Search Console 按「要求建立索引」。寫作工作台會幫你複製網址。'));
    if (ok.length) out.push(fold('已經做到的 ' + ok.length + ' 項', h('ul', null, ok.map(row))));
    return out;
  }
  var start = function (t, k, o) { return o.pick ? h('button', { type: 'button', onClick: function () { o.pick(t, k); } }, '寫這篇') : h('a', { className: 'wd-btn', href: C.newUrl(t, k) }, '寫這篇'); };
  function seriesList(s, o) {
    return h('div', null, h('div', { className: 'wd-bar' }, h('i', { style: { width: Math.round(s.done / Math.max(s.items.length, 1) * 100) + '%' } })),
      h('ul', null, s.items.map(function (i) { return h('li', { className: 'wd-row' }, h('span', { className: 'wd-tag ' + (i.post ? 'ok' : '') }, i.post ? '已上線' : '還沒寫'), h('div', null, i.post ? h('a', { href: i.post.url, target: '_blank', rel: 'noopener' }, i.post.title) : i.title, i.due && !i.post ? h('div', { className: 'wd-sub' }, '最好在 ' + i.due + ' 前上線') : null), i.post || !o ? null : start(i.title, i.keyword, o)); })));
  }

  var TABS = [['check', '檢查文章'], ['kw', '找關鍵字'], ['next', '接下來寫什麼'], ['series', '系列進度']];
  /* 面板。o.get() 回傳目前文章（沒有就 null）；o.go(欄位) 帶去補；o.pick(標題, 關鍵字) 開始寫 */
  function panel(o) {
    var index = null, kw = null, tab = o.tab || 'check', checked = '', st = document.createElement('style'); st.textContent = CSS; document.head.insertBefore(st, document.head.firstChild);
    var sel = h('select', { 'aria-label': '工作台功能' }, TABS.map(function (t) { return h('option', { value: t[0] }, t[1]); })), body = h('div', { className: 'wd-body' });
    var close = h('button', { type: 'button', onClick: function () { show(false); btn.focus(); } }, '收起'), box = h('aside', { className: 'wd wd-panel', 'aria-label': '寫作工作台', hidden: true }, h('div', { className: 'wd-head' }, sel, close), body);
    var btn = h('button', { type: 'button', className: 'wd-open', onClick: function () { if (o.home && o.home()) { location.href = '/admin/desk/'; return; } show(true); sel.focus(); } }, '寫作工作台'), wrap = h('div', { className: 'wd' }, btn);
    document.body.appendChild(wrap); document.body.appendChild(box);
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { show(false); btn.focus(); } });
    var put = function () { body.replaceChildren.apply(body, [].concat.apply([], arguments).filter(Boolean)); body.scrollTop = 0; };
    var stale = h('p', { className: 'wd-sub', role: 'status' });
    var V = {
      check: function () {
        var a = o.get(), out = h('div', { role: 'status' });
        if (!a) return [h('p', null, o.none || '打開一篇文章，就可以在這裡檢查。')];
        var run = function () { var x = o.get(); if (!x) return; checked = JSON.stringify(x); stale.textContent = ''; if (!x.title && !x.body && !(x.seo || {}).keyword) { out.replaceChildren(h('p', null, '還沒有內容。先寫標題或關鍵字，就能看熱不熱門、有沒有撞題。')); return; }
          try { out.replaceChildren.apply(out, report(x, index, kw, o).filter(Boolean)); } catch (e) { out.replaceChildren(h('p', null, '檢查暫時不能用，可以照常寫和儲存。')); if (window.console) console.warn('[寫作檢查]', e); } };
        V.run = run; if (checked) run();
        return [h('button', { type: 'button', className: 'main', style: { width: '100%' }, onClick: run }, '一鍵檢查'), stale, out];
      },
      kw: function () {
        var res = h('div', { role: 'status' }), inp = h('input', { type: 'search', maxlength: '40', placeholder: '例如：夫妻宮', 'aria-label': '要查的字', autocomplete: 'off' }), list = h('div');
        var row = function (w) { var c = C.covered(w, index), t = C.heat(w, kw); return h('li', { className: 'wd-row' }, heatTag(t), h('div', null, w, c ? h('div', { className: 'wd-sub' }, c.how + '：', h('a', { href: c.post.url, target: '_blank', rel: 'noopener' }, c.post.title)) : t && t.mix ? h('div', { className: 'wd-sub' }, '這個字也有別的意思') : null), c && c.how === '寫過' ? null : start(w, w, o)); };
        var look = function (e) {
          e.preventDefault(); var q = inp.value.trim(); if (!q) { inp.focus(); return; }
          var t = C.heat(q, kw), s = C.shorter(q, kw), top = h('div', null, h('ul', null, row(q)), s ? h('p', { className: 'wd-sub' }, '單打「' + s.word + '」的人多很多。') : null, heatChart(q)), sug = h('div', null, h('p', { className: 'wd-sub' }, '查詢中…'));
          res.replaceChildren(top, sug);
          ask(q).then(function (ws) { ws = ws.filter(function (w) { return C.norm(w) !== C.norm(q); }); sug.replaceChildren(ws.length ? fold('大家接著搜的 ' + ws.length + ' 個', more(ws.map(row), 6), true) : h('p', { className: 'wd-sub' }, 'Google 沒有相關的建議，換短一點的字試試。')); },
            function () { sug.replaceChildren(h('p', { className: 'wd-sub' }, '現在問不到 Google 的建議，', h('a', { href: 'https://www.google.com/search?hl=zh-TW&gl=tw&q=' + encodeURIComponent(q), target: '_blank', rel: 'noopener noreferrer' }, '直接去 Google 看'), '。')); });
        };
        var f = h('form', { className: 'wd-find' }, inp, h('button', { type: 'submit' }, '查')); f.addEventListener('submit', look);
        if (!kw) return [f, res, h('p', { className: 'wd-sub' }, '常見搜尋的清單沒有讀到，請重新整理。')];
        var pick = h('select', { 'aria-label': '看哪一類' }, h('option', { value: '' }, '最多人搜的'), Object.keys(C.TOPIC).map(function (k) { return h('option', { value: k }, C.TOPIC[k]); }));
        var draw = function () {
          var ws = pick.value ? [].concat.apply([], kw.groups.filter(function (g) { return g.topic === pick.value; }).map(function (g) { return g.words; })) : Object.keys(kw.heat.words).filter(function (w) { return kw.heat.words[w] >= 0.1 && kw.heat.mix.indexOf(w) < 0; });
          var seen = {}; ws = ws.filter(function (w) { var n = C.norm(w); if (seen[n]) return false; return (seen[n] = 1); });
          ws = ws.map(function (w, i) { var t = C.heat(w, kw); return { w: w, i: i, v: t ? t.v : -1 }; }).sort(function (x, y) { return y.v - x.v || x.i - y.i; }).map(function (x) { return x.w; });
          list.replaceChildren(more(ws.map(row), 6));
        };
        pick.addEventListener('change', draw); draw();
        return [f, res, h('div', { className: 'wd-find' }, pick), list, fold('熱門度怎麼看', h('p', { className: 'wd-sub' }, '用「' + kw.heat.base + '」當基準：和它差不多或更多人搜是「熱門」，十分之一以上是「有人搜」，再少就是「很少人搜」。沒有標示的還沒量過，查那個字就能看圖。資料來自' + kw.heat.source + '，' + kw.heat.date + ' 整理。這是互相比較，不是搜尋次數。'))];
      },
      next: function () {
        var g = C.gaps(index), fix = [];
        g.orphans.forEach(function (p) { fix.push(h('li', { className: 'wd-row' }, h('div', null, h('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.title), h('div', { className: 'wd-sub' }, '沒有其他文章連過來。可以從' + C.linkIdeas(Object.assign({}, p, { body: '' }), index).back.slice(0, 1).map(function (l) { return '〈' + l.title + '〉'; }).join('') + '加連結')), h('button', { type: 'button', onClick: function (e) { copy('[' + p.title + '](' + p.url + ')', e); } }, '複製連結'))); });
        g.noSub.forEach(function (p) { fix.push(h('li', { className: 'wd-row' }, h('div', null, p.title, h('div', { className: 'wd-sub' }, '還沒有選小類')))); });
        g.dead.forEach(function (d) { fix.push(h('li', { className: 'wd-row' }, h('div', null, d.from.title, h('div', { className: 'wd-sub' }, '連到不存在的文章：' + d.slug)))); });
        return [more(C.next(index, kw).map(function (x) { return h('li', { className: 'wd-row' }, h('div', null, h('b', null, x.title), h('div', { className: 'wd-sub' }, x.why[0] || x.series + '系列')), start(x.title, x.keyword, o)); }), 5),
          fold('每個主題寫了幾篇', h('ul', null, g.topics.map(function (t) { return h('li', { className: 'wd-row' }, h('div', null, t.title, t.pillar || t.slug === 'notes' ? null : h('div', { className: 'wd-sub' }, '還沒有總整理文章')), t.count + ' 篇'); }))),
          g.empty.length ? fold('還沒有文章的小類 ' + g.empty.length + ' 個', h('p', null, g.empty.map(function (s) { return s.title; }).join('、'))) : null,
          fix.length ? fold('舊文章可以補的 ' + fix.length + ' 個地方', h('ul', null, fix)) : null];
      },
      series: function () { return C.series(index).map(function (s) { return fold(s.name + '（' + s.done + '／' + s.items.length + '）', seriesList(s, o)); }).concat(h('p', { className: 'wd-sub', style: { marginTop: '10px' } }, '題目可以在後台的「文章系列」增加或修改。')); }
    };
    function draw() { sel.value = tab; if (!index && tab !== 'check') { put(h('p', null, '文章清單讀取中，讀不到的話請重新整理。')); return; } put(V[tab]()); }
    function show(on, t, run) { if (t) tab = t; box.hidden = !on; btn.hidden = !!on; if (on) { draw(); if (run && V.run) V.run(); } if (o.onShow) o.onShow(!!on); }
    sel.addEventListener('change', function () { tab = sel.value; draw(); });
    Promise.all([load().catch(function () { return null; }), loadKw()]).then(function (r) { index = r[0]; kw = r[1]; if (!box.hidden) draw(); });
    return {
      show: show, index: function () { return index; }, box: box,
      label: function (t) { btn.textContent = t; },
      reset: function (t) { checked = ''; if (t) tab = t; btn.classList.remove('warn'); if (!box.hidden) draw(); },
      // 內容變了：提醒再按一次；看到個資馬上變色提醒（草稿別人也看得到）
      touch: function (a) {
        if (checked && JSON.stringify(a) !== checked) stale.textContent = '文章改過了，再按一次看最新結果。';
        var p = C.check(a, null).filter(function (x) { return x.id === 'pii' && !x.ok; })[0]; btn.classList.toggle('warn', !!p); btn.textContent = p ? '有個人資料，先別儲存' : (o.label || '檢查文章'); if (p && !box.hidden) stale.textContent = p.text;
      }
    };
  }
  window.WritingView = { CSS: CSS, el: el, panel: panel, copy: copy, load: load, loadKw: loadKw, ask: ask, trends: trends, heatTag: heatTag, heatChart: heatChart, more: more };
})();
