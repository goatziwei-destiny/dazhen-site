// 「預約服務諮詢」的拉門（2026-12-22）：羊蹄抓著門邊，往左拉＝文字版諮詢、往右推＝語音諮詢。
// 可以拖羊蹄、拖門板、點直條，也可以用鍵盤（Enter、左右鍵）。後台改了字會重畫，所以開或關的狀態記在外面。
(function () {
  var open = false, touched = false, hinted = false, cur = null;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  function mount() {
    if (cur) cur.stop();
    var root = document.querySelector('.pull'); if (!root) { cur = null; return; }
    var q = function (s) { return root.querySelector(s); };
    var door = q('.pull-door'), pt = q('.pull-t'), h = q('.pull-h'), img = q('.pull-h img'), hint = q('.pull-hint'), cv = q('.pull-v .pull-c'), ct = q('.pull-t .pull-c');
    var S = 0, A = 0, B = 0, x = 0, v = 0, target = 0, raf = 0, last = 0, d = null, skip = false, dead = false, io = null;
    function put() {
      pt.style.transform = 'translateX(' + x + 'px)'; h.style.transform = 'translateX(' + (x + S / 2) + 'px)';
      img.style.transform = 'rotate(' + Math.max(-10, Math.min(10, v * .009)) + 'deg)';
    }
    function size() {
      var W = door.clientWidth; if (!W) return;
      S = parseFloat(getComputedStyle(root).getPropertyValue('--sp')); A = W - S; B = S;
      root.style.setProperty('--w', W + 'px');
      // 後台的字變多時，門跟著變高（兩邊取高的那個）
      door.style.height = ''; cv.style.bottom = ct.style.bottom = 'auto';
      var tall = Math.max(cv.offsetHeight, ct.offsetHeight); cv.style.bottom = ct.style.bottom = '';
      door.style.height = Math.max(door.offsetHeight, tall) + 'px';
      cancelAnimationFrame(raf); raf = 0; x = target = open ? B : A; v = 0; put();
    }
    function state(o) {
      open = o; h.setAttribute('aria-checked', o ? 'true' : 'false'); cv.inert = o; ct.inert = !o;
      hint.classList.toggle('is-t', o); hint.textContent = hint.getAttribute(o ? 'data-back' : 'data-pull') || '';
    }
    function run(t) {
      var dt = Math.min(.032, (t - last) / 1000 || .016); last = t;
      for (var i = 0; i < 4; i++) { v += ((target - x) * 190 - v * 25) * dt / 4; x += v * dt / 4; }
      if (Math.abs(target - x) < .4 && Math.abs(v) < 4) { x = target; v = 0; raf = 0; put(); return; }
      put(); raf = requestAnimationFrame(run);
    }
    function kick() { last = performance.now(); if (!raf) raf = requestAnimationFrame(run); }
    function go(o) { touched = true; state(o); target = o ? B : A; if (calm) { x = target; v = 0; put(); } else kick(); }
    function down(e) {
      if (e.button || (e.target.closest && e.target.closest('.btn'))) return;
      touched = true; d = { id: e.pointerId, sx: e.clientX, lx: e.clientX, x: x, t: e.timeStamp, moved: false, on: e.currentTarget, tap: !!e.target.closest('.pull-h,.pull-tab') };
    }
    function move(e) {
      if (!d || e.pointerId !== d.id) return;
      if (!d.moved) { if (Math.abs(e.clientX - d.sx) < 6) return; d.moved = true; cancelAnimationFrame(raf); raf = 0; d.x = x; d.sx = e.clientX; try { d.on.setPointerCapture(d.id); } catch (err) {} }
      var n = d.x + e.clientX - d.sx; if (n > A) n = A + (n - A) * .2; if (n < B) n = B + (n - B) * .2;
      v = v * .6 + .4 * (e.clientX - d.lx) / Math.max(1, e.timeStamp - d.t) * 1000; d.t = e.timeStamp; d.lx = e.clientX; x = n; put();
    }
    function up(e) {
      if (!d || e.pointerId !== d.id) return;
      var k = d; d = null;
      if (k.moved) { if (e.timeStamp - k.t > 90) v = 0; go(Math.abs(v) > 350 ? v < 0 : x < (A + B) / 2); }
      else if (k.tap && e.type === 'pointerup') go(!open); else return;
      skip = true; setTimeout(function () { skip = false; }, 80);
    }
    [door, h].forEach(function (el) { el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); });
    h.addEventListener('click', function () { if (!skip) go(!open); });   // 鍵盤 Enter／空白鍵、螢幕報讀
    h.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { e.preventDefault(); go(true); } if (e.key === 'ArrowRight') { e.preventDefault(); go(false); } });
    // 第一次看到時，羊自己輕輕拉兩下，讓人知道可以拉
    function tug() { if (dead || touched) return; v = -620; kick(); }
    if (!calm && !hinted && !touched && window.IntersectionObserver) {
      io = new IntersectionObserver(function (en) { if (!en[0].isIntersecting) return; io.disconnect(); setTimeout(function () { if (!dead) hinted = true; tug(); }, 700); setTimeout(tug, 1900); }, { threshold: .5 });
      io.observe(h);
    }
    size(); state(open);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!dead && !d) size(); });
    var w0 = innerWidth;
    cur = { size: function () { if (innerWidth !== w0) { w0 = innerWidth; size(); } }, go: go, stop: function () { dead = true; cancelAnimationFrame(raf); if (io) io.disconnect(); } };
  }
  addEventListener('resize', function () { if (cur) cur.size(); });
  window.DZPull = { mount: mount, show: function (o) { if (cur && o !== open) cur.go(o); } };
})();
