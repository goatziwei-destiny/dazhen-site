/* 工作台的圖表：折線圖、圓餅圖、名次尺、小走勢。自己畫，不用外部服務。
   滑鼠移過去、手指點、鍵盤左右鍵都看得到數字；字用網頁的字，不會跟著圖縮小 */
(function (root) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function svg(t, a) { var e = document.createElementNS(NS, t); Object.keys(a || {}).forEach(function (k) { e.setAttribute(k, a[k]); }); for (var i = 2; i < arguments.length; i++) if (arguments[i]) e.appendChild(arguments[i]); return e; }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function runs(pts) { var out = [], r = null; pts.forEach(function (p, i) { if (p.v == null) { r = null; return; } if (!r) out.push(r = []); r.push(i); }); return out; }   // 沒有數字的地方線要斷開，不能連過去

  // o: { pts:[{x,v,tip}], min, max, ticks:[[值,字]], flip（名次：上面是第 1 名）, area, label, empty }
  function line(o) {
    var n = o.pts.length, X = function (i) { return n > 1 ? i / (n - 1) * 100 : 50; }, Y = function (v) { var t = (v - o.min) / ((o.max - o.min) || 1); return (o.flip ? t : 1 - t) * 100; };
    var box = el('div', 'ch-line' + (o.small ? ' small' : '')), plot = el('div', 'ch-plot'), s = svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), has = o.pts.some(function (p) { return p.v != null; });
    (o.ticks || []).forEach(function (t) { s.appendChild(svg('line', { x1: 0, x2: 100, y1: Y(t[0]), y2: Y(t[0]), 'class': 'ch-grid' })); var b = el('span', 'ch-y', t[1]); b.style.top = Y(t[0]) + '%'; plot.appendChild(b); });
    runs(o.pts).forEach(function (r) {
      var d = r.map(function (i, k) { return (k ? 'L' : 'M') + X(i) + ' ' + Y(o.pts[i].v); }).join(''); if (r.length < 2) return;
      if (o.area) s.appendChild(svg('path', { d: d + 'L' + X(r[r.length - 1]) + ' 100L' + X(r[0]) + ' 100Z', 'class': 'ch-area' })); s.appendChild(svg('path', { d: d, 'class': 'ch-path' }));
    });
    plot.appendChild(s);
    var last = -1; o.pts.forEach(function (p, i) { if (p.v != null) last = i; });
    o.pts.forEach(function (p, i) { if (p.v == null || (n > 14 && i !== last)) return; var d = el('i', 'ch-dot'); d.style.left = X(i) + '%'; d.style.top = Y(p.v) + '%'; plot.appendChild(d); });
    if (!has) plot.appendChild(el('p', 'ch-none', o.empty || '還沒有數字'));
    var tip = el('div', 'ch-tip'), cur = el('i', 'ch-cur'), at = last; tip.hidden = cur.hidden = true; tip.setAttribute('role', 'status'); plot.appendChild(cur); plot.appendChild(tip);
    var show = function (i) { at = Math.max(0, Math.min(n - 1, i)); var p = o.pts[at], x = X(at); cur.hidden = tip.hidden = false; cur.style.left = x + '%'; tip.textContent = p.tip; tip.style.left = x + '%'; tip.style.transform = 'translateX(' + (x < 25 ? '0' : x > 75 ? '-100%' : '-50%') + ')'; }, hide = function () { cur.hidden = tip.hidden = true; };
    if (has) {
      plot.tabIndex = 0; plot.setAttribute('role', 'group'); plot.setAttribute('aria-label', o.label + '。按左右鍵看每一點。');
      plot.addEventListener('pointermove', function (e) { var r = plot.getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * (n - 1))); }); plot.addEventListener('pointerdown', function (e) { var r = plot.getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * (n - 1))); }); plot.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); }); plot.addEventListener('blur', hide); plot.addEventListener('focus', function () { if (plot.matches(':focus-visible')) show(at < 0 ? n - 1 : at); });
      plot.addEventListener('keydown', function (e) { var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(at + d); } else if (e.key === 'Escape') hide(); });
    }
    box.appendChild(plot); var xs = el('div', 'ch-x'); xs.appendChild(el('span', '', o.pts[0].x)); xs.appendChild(el('span', '', o.end || o.pts[n - 1].x)); box.appendChild(xs); return box;
  }

  // 圓餅圖：parts [[名稱, 數量, 樣式]]；旁邊一定有名稱和數字，不只靠顏色
  function donut(parts, mid, label) {
    var sum = parts.reduce(function (a, p) { return a + p[1]; }, 0), box = el('div', 'ch-pie'), ring = el('div', 'ch-ring'), s = svg('svg', { viewBox: '0 0 42 42', role: 'img', 'aria-label': label }), at = 0, live = parts.filter(function (p) { return p[1]; }), gap = live.length > 1 ? 0.9 : 0;
    live.forEach(function (p) { var w = p[1] / sum * 100, c = svg('circle', { cx: 21, cy: 21, r: 15.9155, 'class': 'ch-arc g-' + p[2], 'stroke-dasharray': Math.max(0.4, w - gap) + ' ' + (100 - Math.max(0.4, w - gap)), 'stroke-dashoffset': 25 - at }), t = svg('title'); t.textContent = p[0] + '：' + p[1] + ' 個'; c.appendChild(t); s.appendChild(c); at += w; });
    ring.appendChild(s); var m = el('div', 'ch-mid'); m.appendChild(el('b', '', sum)); m.appendChild(el('span', '', mid)); ring.appendChild(m); box.appendChild(ring);
    var L = el('ul', 'ch-key'); parts.forEach(function (p) { var li = el('li', p[1] ? '' : 'zero'); li.appendChild(el('i', 'g-' + p[2])); li.appendChild(el('span', '', p[0])); li.appendChild(el('b', '', p[1])); L.appendChild(li); }); box.appendChild(L); return box;
  }

  // 名次尺：越靠左越前面。前 10 名佔一半寬，因為差別主要在那裡
  var spot = function (p) { p = Math.max(1, Math.min(50, p)); return p <= 10 ? (p - 1) / 9 * 50 : 50 + (p - 10) / 40 * 50; };
  function ruler(p, cls, was) {
    var b = el('span', 'ch-rule'); b.setAttribute('aria-hidden', 'true'); if (was) { var g = el('i', 'was'), l = el('i', 'mv'), a = spot(was), z = spot(p); g.style.left = a + '%'; l.style.left = Math.min(a, z) + '%'; l.style.width = Math.abs(a - z) + '%'; b.appendChild(l); b.appendChild(g); }
    var d = el('i', 'pt g-' + cls); d.style.left = spot(p) + '%'; b.appendChild(d); return b;
  }
  function spark(vals) {   // 一列一條的小走勢，數字寫在旁邊
    var n = vals.length, max = Math.max.apply(null, vals.concat(1)), s = svg('svg', { viewBox: '0 0 100 30', preserveAspectRatio: 'none', 'class': 'ch-spark', 'aria-hidden': 'true' }); s.appendChild(svg('path', { d: vals.map(function (v, i) { return (i ? 'L' : 'M') + (n > 1 ? i / (n - 1) * 100 : 50) + ' ' + (28 - v / max * 26); }).join(''), 'class': 'ch-path' })); return s;
  }
  function bar(v, max) { var b = el('span', 'ch-bar'), i = el('i'); i.style.width = (v ? Math.max(1.5, v / max * 100) : 0) + '%'; b.setAttribute('aria-hidden', 'true'); b.appendChild(i); return b; }
  root.WritingCharts = { line: line, donut: donut, ruler: ruler, spark: spark, bar: bar };
})(window);
