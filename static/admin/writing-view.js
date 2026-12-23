/* 寫作工作台的畫面零件：編輯器（React 的 h）和 /admin/desk/（自己的 h）共用。文字一律當文字放，不組 HTML 字串。 */
(function () {
  'use strict';
  var C = window.WritingCore;
  var CSS = '.wd{font-family:"PingFang TC","Microsoft JhengHei",system-ui,sans-serif;color:#1b2845;line-height:1.7;font-size:15px}.wd *{box-sizing:border-box}' +
    '.wd h2{font-size:19px;line-height:1.5;margin:0 0 8px}.wd h3{font-size:16px;line-height:1.5;margin:22px 0 8px}.wd p{margin:0 0 8px}.wd a{color:#2f6c8c}' +
    '.wd ul{list-style:none;margin:0;padding:0}.wd-row{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid #e5e1da}.wd-row>div{flex:1;min-width:0;overflow-wrap:anywhere}' +
    '.wd-tag{flex:none;font-size:12.5px;line-height:1.5;padding:2px 8px;border-radius:6px;background:#ece8e0;color:#4b4a45;font-weight:700}.wd-tag.must{background:#8f3a4a;color:#fff}.wd-tag.should{background:#f3dfc9;color:#6f3f12}.wd-tag.ok{background:#dcebe1;color:#1f5a38}' +
    '.wd-sub{font-size:13px;color:#5d6470}.wd-sum{padding:12px 14px;border-radius:10px;background:#fff;border:1px solid #ddd7cc;margin:0 0 6px}' +
    '.wd button,.wd .wd-btn{font:inherit;font-size:14px;min-height:36px;padding:4px 12px;border:1px solid #1b2845;border-radius:8px;background:#fff;color:#1b2845;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}.wd button:hover,.wd .wd-btn:hover{background:#1b2845;color:#fff}.wd button:focus-visible,.wd a:focus-visible,.wd summary:focus-visible,.wd input:focus-visible,.wd textarea:focus-visible{outline:3px solid #cc8854;outline-offset:2px}' +
    '.wd summary{cursor:pointer;padding:8px 0;font-weight:700}.wd-bar{height:8px;border-radius:4px;background:#e5e1da;overflow:hidden;margin:6px 0 4px}.wd-bar i{display:block;height:100%;background:#1f7a4a}';
  function el(tag, props) {
    var n = document.createElement(tag), kids = [].slice.call(arguments, 2);
    Object.keys(props || {}).forEach(function (k) { var v = props[k]; if (k === 'key' || v == null || v === false) return; if (k === 'className') n.className = v; else if (k === 'onClick') n.addEventListener('click', v); else if (k === 'style') Object.assign(n.style, v); else n.setAttribute(k, v === true ? '' : v); });
    (function put(a) { a.forEach(function (c) { if (Array.isArray(c)) put(c); else if (c != null && c !== false) n.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c))); }); })(kids);
    return n;
  }
  function copy(text, e) {
    var b = e.currentTarget, old = b.textContent, say = function (t) { b.textContent = t; setTimeout(function () { b.textContent = old; }, 1600); };
    navigator.clipboard.writeText(text).then(function () { say('已複製'); }, function () { window.prompt('請手動複製', text); });
  }
  var LV = { high: ['很可能搶同一個搜尋', 'must'], mid: ['有點像', 'should'] };
  /* 一篇文章的完整報告 */
  function report(h, a, index, skip) {
    var list = C.check(a, index).filter(function (x) { return !skip || skip.indexOf(x.id) < 0; }), must = list.filter(function (x) { return !x.ok && x.level === 'must'; }), should = list.filter(function (x) { return !x.ok && x.level === 'should'; }), ok = list.filter(function (x) { return x.ok; });
    var row = function (x, tag, cls) { return h('li', { key: x.id, className: 'wd-row' }, h('span', { className: 'wd-tag ' + cls }, tag), h('div', null, x.text, h('span', { className: 'wd-sub' }, '　' + x.src))); };
    var out = [h('div', { key: 'sum', className: 'wd-sum', role: 'status' }, h('b', null, must.length ? '發布前還有 ' + must.length + ' 項要修' : skip ? '貼上的部分沒有一定要修的' : '發布前該有的都有了'), h('div', { className: 'wd-sub' }, '另外有 ' + should.length + ' 項建議，' + ok.length + ' 項已經做到'))];
    if (must.length || should.length) out.push(h('ul', { key: 'todo' }, must.map(function (x) { return row(x, '要修', 'must'); }), should.map(function (x) { return row(x, '建議', 'should'); })));
    out.push(h('details', { key: 'ok' }, h('summary', null, '已經做到的 ' + ok.length + ' 項'), h('ul', null, ok.map(function (x) { return row(x, '做到', 'ok'); }))));
    if (!index) { out.push(h('p', { key: 'noidx', className: 'wd-sub' }, '文章清單還沒讀到，所以先不能比對撞題和系列。')); return h('div', { className: 'wd' }, out); }
    var ov = C.overlap(a, index).filter(function (o) { return o.level !== 'low'; }).slice(0, 4);
    out.push(h('h3', { key: 'oh' }, '有沒有和舊文章撞題'));
    if (!a.title && !(a.seo || {}).keyword) out.push(h('p', { key: 'o0', className: 'wd-sub' }, '先寫標題或主要關鍵字，就會開始比對。'));
    else if (!ov.length) out.push(h('p', { key: 'o1' }, '沒有看到會互搶的文章。'));
    else out.push(h('ul', { key: 'o2' }, ov.map(function (o) { return h('li', { key: o.slug, className: 'wd-row' }, h('span', { className: 'wd-tag ' + LV[o.level][1] }, LV[o.level][0]), h('div', null, h('a', { href: o.url, target: '_blank', rel: 'noopener' }, o.title), h('div', { className: 'wd-sub' }, o.why))); })),
      h('p', { key: 'o3', className: 'wd-sub' }, '如果兩篇回答的是同一個問題，補進舊文章通常比另開一篇好。如果問題不同，就讓標題和關鍵字把差別說清楚，再互相連結。'));
    var se = C.seriesOf(a, index);
    se.forEach(function (s) { out.push(h('h3', { key: 's' + s.name }, '系列：' + s.name), seriesView(h, s, true)); });
    var li = C.linkIdeas(a, index);
    if (li.out.length && (a.title || a.body)) {
      out.push(h('h3', { key: 'lh' }, '可以連過去的文章'), h('ul', { key: 'l1' }, li.out.map(function (l) { return h('li', { key: l.slug, className: 'wd-row' }, h('div', null, l.title, h('div', { className: 'wd-sub' }, l.tag)), h('button', { type: 'button', onClick: function (e) { copy('[' + l.title + '](' + l.url + ')', e); } }, '複製連結')); })), h('p', { key: 'l2', className: 'wd-sub' }, '複製後貼到內文要放的地方。連結的字可以改得更順，但要看得出是哪一篇。'));
      if (li.back.length) out.push(h('p', { key: 'l3' }, '發布後，也可以從這幾篇連回來：' + li.back.map(function (l) { return '〈' + l.title + '〉'; }).join('、') + '。'));
    }
    out.push(h('h3', { key: 'ah' }, '這幾題要你自己回答'), h('ul', { key: 'a1' }, C.ASK.map(function (q, i) { return h('li', { key: i, className: 'wd-row' }, h('div', null, q[0], h('span', { className: 'wd-sub' }, '　' + q[1]))); })));
    return h('div', { className: 'wd' }, out);
  }
  function seriesView(h, s, small) {
    return h('div', { key: 'sv' + s.name }, h('div', { className: 'wd-bar' }, h('i', { style: { width: Math.round(s.done / Math.max(s.items.length, 1) * 100) + '%' } })), h('div', { className: 'wd-sub' }, '已上線 ' + s.done + ' 篇，還差 ' + (s.items.length - s.done) + ' 篇'),
      h('ul', null, s.items.map(function (i, n) { return h('li', { key: n, className: 'wd-row' }, h('span', { className: 'wd-tag ' + (i.post ? 'ok' : '') }, i.post ? '已上線' : '還沒寫'), h('div', null, i.post ? h('a', { href: i.post.url, target: '_blank', rel: 'noopener' }, i.post.title) : i.title, i.due && !i.post ? h('div', { className: 'wd-sub' }, '最好在 ' + i.due + ' 前上線') : null), i.post || small ? null : h('a', { className: 'wd-btn', href: C.newUrl(i.title, i.keyword) }, '開始寫')); })));
  }
  var cache = null;
  function load() { return cache || (cache = fetch('/blog/writing-index.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { cache = null; throw e; })); }
  window.WritingView = { CSS: CSS, el: el, report: report, seriesView: seriesView, load: load, copy: copy };
})();
