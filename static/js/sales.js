/* 銷售頁（/voice/、/text/）
 * 2026-11-26 從對話裡的預覽搬過來（交接：claude/handoff/銷售頁_語音與文字版定案交接_2026-11-26.md）。
 * - 頁面上的字（data-k）預設寫在 data/sales.json，後台「設定 → 網站 → 銷售頁」改過的會蓋掉（?page=siteConfig）。
 * - 動畫裡的示範內容（小安、表單範例、STEP 動畫）固定寫在這裡，不開放後台改（大正 11/26：改了容易跑版）。
 * - 價格讀後台的實際費用（feeVoice／feeText）。
 * - 後台預覽（?dzpreview=1）：用還沒存的草稿畫頁面，點字會跳到那一格（跟首頁同一套做法）。
 * - 新版後台送來的資料帶 _blank：空白的格子＝頁面上不顯示（沒帶的舊資料照舊用預設字）。
 */
(function () {
'use strict';
var CFG = window.SALES || {}, KIND = CFG.kind === 'text' ? 'text' : 'voice';
var V = Object.assign({}, CFG.defaults || {}), FEE = CFG.fee;
var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
var cl = function (x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.max(a, Math.min(b, x)); }, eo = function (x) { return 1 - Math.pow(1 - cl(x), 3); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var br = function (s) { return esc(s).replace(/\r?\n/g, '<br>'); };
/* 後台可改的字：外面包一層 data-k，後台預覽點得到 */
var on = function (k) { return String(V[k] == null ? '' : V[k]).trim() !== ''; };
var T = function (k, tag) { tag = tag || 'span'; return on(k) ? '<' + tag + ' data-k="' + k + '">' + br(V[k]) + '</' + tag + '>' : ''; };
var lines = function (k) { return String(V[k] || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); };
var price = function () { return 'NT$' + Number(FEE || 0).toLocaleString('en-US'); };
var AV = '/images/avatar-goat.webp', QR = '/images/line-qr.png', IM = function (n) { return '/images/mingshu/' + n + '.webp'; };
var LINE = function (cls, k) { if (!on(k)) return ''; return '<a class="' + cls + '" href="' + esc(CFG.lineUrl || '') + '" target="_blank" rel="noopener" data-line>' + T(k) + '</a>'; };
var BOOK = function (cls, k) { if (!on(k)) return ''; return '<a class="' + cls + '" href="' + esc(CFG.bookUrl || '/booking/') + '">' + T(k) + '</a>'; };
var P = KIND === 'text' ? 'tx' : 'sv';
var CHEV = '<svg class="chev" viewBox="0 0 26 28" aria-hidden="true"><path d="M5 5l8 8 8-8"/><path d="M5 14l8 8 8-8"/></svg>';
var ICON = {
 call: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
 chart: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>',
 face: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 14.5c1 1.2 2.1 1.8 3.5 1.8s2.5-.6 3.5-1.8"/></svg>',
 doc: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/></svg>',
 msg: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
 dl: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
 nocal: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M6 4l12 17"/></svg>',
 nophone: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2zM3 3l18 18"/></svg>',
 line: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>'
};
var card = function (icon, kt, kd, cls) { return '<div class="card gcard' + (cls ? ' ' + cls : '') + '"><i>' + ICON[icon] + '</i><div>' + T(kt, 'b') + T(kd) + '</div></div>'; };
var title = function (k) { if (!on(k)) return ''; return '<h2 class="sec-title"><span class="hl">' + T(k) + '</span></h2>'; };
var lead = function (k) { return T(k, 'p').replace('<p ', '<p class="lead" '); };
var steps = function (pre) { return '<ol class="steps hsteps">' + [1, 2, 3, 4].map(function (n) { return '<li><div class="sn"><small>STEP</small><b>' + n + '</b></div><div class="bx">' + T(pre + n + 'T', 'b') + T(pre + n + 'D') + '</div></li>'; }).join('') + '</ol>'; };
var NOTES = (CFG.rules || []).map(function (r, i) { return { t: r[0], d: r[1], n: i + 1 }; });   // 語音頁完整預約規則（後台「預約須知」，張數不固定）
var rules = function () {
 if (!NOTES.length && !on('svFaqLink')) return '';
 var list = NOTES.map(function (r) { return '<li><b data-k="note' + r.n + 'Title">' + esc(r.t) + '</b><span data-k="note' + r.n + 'Desc">' + br(r.d) + '</span></li>'; });
 return '<ul class="rules" style="margin-top:18px;max-width:760px">' + list.join('') + '</ul>' + (on('svFaqLink') ? '<a class="more" href="/#faq" style="display:inline-block;margin-top:16px;font-weight:700;color:var(--clay);border-bottom:2px solid currentColor">' + T('svFaqLink') + '</a>' : '');
};
var memtip = function (kt, kd) { return '<div class="memtip">' + T(kt, 'b') + T(kd) + '</div>'; };
var ctaBand = function () { return '<section class="cta-band"><div class="wrap">' + T(P + 'CtaTitle', 'h2') + (KIND === 'text' ? '<p>' + T('txCtaName') + '　' + price() + '／' + T('txPriceUnit') + '</p>' : '') + '<div class="cta-row">' + BOOK('btn btn-brass', P + 'BookBtn') + '<div class="qr"><img src="' + QR + '" alt="LINE QR Code" width="84" height="84"><div>' + T(P + 'QrNote', 'small') + T(P + 'LineIdLabel', 'small') + '<b>' + esc(CFG.lineId || '') + '</b></div></div></div></div></section>'; };
var ctaBtns = function () { return '<div class="cta-btns">' + BOOK('btn btn-brass', P + 'BookBtn') + LINE('btn btn-navy', P + 'LineBtn') + '</div>'; };

/* ================= 語音版：手機動畫（字固定，不開放後台改） ================= */
var CH_V = [
 { tab: '你會得到', title: '陪你把命盤看清楚', short: '60 分鐘語音，面相不另收費', dur: 9 },
 { tab: '要準備的', title: '出生資料和想問的事', short: '性別、西元生日、出生時間、想問的事', dur: 8 },
 { tab: '怎麼進行', title: '60 分鐘這樣聊', short: '先定盤，確認完才開始計時', dur: 9 },
 { tab: '定盤與退費', title: '無法定盤，全額退費', short: '若無法定盤，即結束論命並全額退費', dur: 6.5 },
 { tab: '預約', title: '想好好聊一次？', dur: 3 }];
/* 四段的分頁名稱、標題、一句話在後台改（svCh1Tab/T/S…）；秒數和動畫固定 */
var syncCH = function () { for (var i = 0; i < 4; i++) { var n = 'svCh' + (i + 1); if (V[n + 'Tab'] != null) CH_V[i].tab = V[n + 'Tab']; if (V[n + 'T'] != null) CH_V[i].title = V[n + 'T']; if (V[n + 'S'] != null) CH_V[i].short = V[n + 'S']; } if (V.svReadyTitle != null) CH_V[4].title = V.svReadyTitle; };
syncCH();
var STEPS_V = [['先定盤', '核對幾件過去的事，確認完才計時'], ['聽你說近況', '最想弄清楚的是什麼'], ['一起看盤', '一問一答，互相討論'], ['整理重點', '今天的結論和下一步']];
/* 2026-12-22 大正：動畫裡的表單照真的預約表單重畫（米色底、金圈 STEP、白卡、深藍按鈕），文字固定不開放後台改 */
var fmTop = function (t) { return '<div class="fmt">' + t + '</div>'; };
var fmHead = function (n, t) { return '<div class="fmh">' + (n ? '<i><small>STEP</small>' + n + '</i>' : '') + '<b>' + t + '</b></div>'; };
var fmGender = function (t) { return '<div class="fl">性別</div><div class="fg"><span>男</span><span data-on="' + (t + .15) + '" data-tap="' + t + '">女</span></div>'; };
var fmSel = function (t, ph, v) { return '<span class="ff sel" data-fill="' + t.toFixed(2) + '" data-v="' + v + '">' + ph + '</span>'; };
var fmBirth = function (t) { return '<div class="fl">出生日期</div><div class="fr">' + fmSel(t, '年', '1990年') + fmSel(t + .35, '月', '5月') + fmSel(t + .7, '日', '12日') + '</div><div class="fl">出生時間（請精確到分鐘）</div><div class="fr">' + fmSel(t + 1.2, '時', '08時') + fmSel(t + 1.55, '分', '30分') + '</div>'; };
/* 月曆用今天往後算，示範日期不會過時：後天起 14 天內可約，示範選第 3 天 */
function fmCal() {
 var D = 864e5, now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), pick = new Date(t0.getTime() + 3 * D + 36e5), y = pick.getFullYear(), m = pick.getMonth(), off = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), h = '';
 for (var k = 0; k < off; k++) h += '<u></u>';
 for (var d = 1; d <= n; d++) { var gap = Math.round((new Date(y, m, d) - t0) / D), ok = gap >= 2 && gap <= 15 && gap % 5 !== 4, me = d === pick.getDate(); h += '<u class="' + (ok || me ? 'av' : '') + '"' + (me ? ' data-tap="1" data-on="1.15"' : '') + '>' + d + '</u>'; }
 return { html: '<div class="fmcal"><div class="cm">' + y + ' 年 ' + (m + 1) + ' 月</div><div class="cg"><em>日</em><em>一</em><em>二</em><em>三</em><em>四</em><em>五</em><em>六</em>' + h + '</div></div>', label: (m + 1) + '/' + pick.getDate() + '（' + '日一二三四五六'.charAt(pick.getDay()) + '）' };
}
function sceneV(i) {
 if (i == 0) return '<div class="sc"><div class="call"><img src="' + AV + '" alt=""><div class="nm">大正命理諮詢</div><div class="st" data-timer>語音通話中　00:00</div><div class="wave">' + Array.from({ length: 15 }, function (_, k) { return '<b data-wv="' + k + '"></b>'; }).join('') + '</div></div>' +
  '<div class="cds"><div class="cd" data-in="0.5"><i>' + ICON.call + '</i><div><b>60 分鐘一對一</b><span>語音通話，不開鏡頭</span></div></div><div class="cd" data-in="1.3"><i>' + ICON.chart + '</i><div><b>一起看你的命盤</b><span>聽不懂隨時問，一問一答</span></div></div><div class="cd" data-in="2.1"><i>' + ICON.face + '</i><div><b>加看面相</b><span>不另收費</span></div></div></div></div>';
 if (i == 1) return '<div class="sc fm">' + fmTop('線上預約') + '<div class="fmv"><div class="fmp">' + fmHead('', '命盤資料') + '<div class="fmc">' +
  fmGender(.7) + fmBirth(1.6) + '</div>' + '<div class="fmc"><div class="fl">想問的事（想不清楚也沒關係）</div><div class="ff ta" data-type="4.0,6.6">最近在考慮換工作，想知道方向對不對。</div></div></div></div></div>';
 if (i == 2) return '<div class="sc"><div class="chip" data-in="0.2">⏱ 60 分鐘</div><div class="tl">' + STEPS_V.map(function (s, k) { return '<div class="st4" data-st="' + (0.6 + k * 1.6) + '"><div class="dot">' + (k + 1) + '</div>' + (k < 3 ? '<div class="ln"></div>' : '') + '<b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('') + '</div></div>';
 if (i == 3) return '<div class="sc"><div class="rf-top" data-in="0.1"><span class="pill">放心預約</span></div>' +
  '<div class="rf-step" data-in="0.5"><div class="dot"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg></div><div><b>先定盤</b><span>核對幾件過去的事</span></div></div>' +
  '<div class="rf-br"><div class="rf-b ok" data-in="1.5"><i>✓</i><div><b>定盤成功</b><span>開始計時，進入 60 分鐘</span></div></div><div class="rf-b no" data-in="2.6"><i>✗</i><div><b>若無法定盤<br>即結束論命<br>並全額退費</b></div></div></div></div>';
 return '<div class="sc cta-sc"><img src="' + AV + '" alt="" data-pop><div class="t" data-in="0.3">想好好聊一次？</div><div class="s" data-in="0.6">一對一語音諮詢</div><a class="b1" href="' + esc(CFG.bookUrl) + '" data-in="0.9">預約一對一語音諮詢</a><a class="b2" href="' + esc(CFG.lineUrl) + '" target="_blank" rel="noopener" data-line data-in="1.3">加 LINE 先問問題</a></div>';
}
function phoneHTML(only, bare, scene, count) { scene = scene || sceneV; var n = only == null ? Array.from({ length: count || 5 }, function (_, k) { return k; }) : [only]; return '<div class="phone' + (bare ? ' bare' : '') + '"><div class="scr"><div class="notch"></div>' + n.map(function (k) { return scene(k); }).join('') + '</div></div>'; }

function Stage(root, o) {
 var self = this; this.root = root; this.o = Object.assign({ advance: true, only: null, autostart: true, pw: 300 }, o || {});
 root.style.setProperty('--pw', this.o.pw + 'px'); this.chs = this.o.chs || CH_V; root.innerHTML = phoneHTML(this.o.only, this.o.bare, this.o.scene, this.chs.length);
 this.scenes = $$('.sc', root).map(function (el, k) {
  return { el: el, ch: self.o.only == null ? k : self.o.only, types: $$('[data-type]', el).map(function (t) { var ab = t.dataset.type.split(','); return { el: t, txt: t.textContent, a: +ab[0], b: +ab[1] }; }), ins: $$('[data-in]', el), oks: $$('[data-ok]', el), ons: $$('[data-on]', el), sts: $$('[data-st]', el), wv: $$('[data-wv]', el), timer: $('[data-timer]', el), pop: $('[data-pop]', el), fills: $$('[data-fill]', el), taps: $$('[data-tap]', el), pan: $('[data-pan]', el) };
 });
 this.cur = -1; this.lt = 0; this.playing = true; this.vis = false; this.listeners = [];
 this.io = new IntersectionObserver(function (e) { var v = e[0].isIntersecting; if (v && !self.vis && self.o.restartOnView && self.cur >= 0) self.go(self.cur); self.vis = v; if (v && self.cur < 0 && self.o.autostart) self.go(self.o.only == null ? 0 : self.o.only); }, { threshold: .35 });
 this.io.observe(root); this.alive = true; this.last = performance.now(); requestAnimationFrame(function (t) { self.tick(t); });
}
Stage.prototype.on = function (fn) { this.listeners.push(fn); };
Stage.prototype.emit = function () { var s = this; this.listeners.forEach(function (f) { f(s.cur); }); };
Stage.prototype.go = function (i) { var s = this; this.cur = i; this.lt = RM ? 99 : 0; this.scenes.forEach(function (x) { x.el.classList.toggle('on', x.ch === i); }); this.render(); this.emit(); };
Stage.prototype.tick = function (now) {
 var s = this; if (!this.alive || !this.root.isConnected) { this.alive = false; this.io.disconnect(); return; }
 var dt = Math.min(.1, (now - this.last) / 1000); this.last = now;
 if (this.cur >= 0 && this.vis && this.playing && !RM && !document.hidden) { var d = this.chs[this.cur].dur; if (this.lt < d + .6) { this.lt += dt; this.render(); } else if (this.o.advance && this.cur < this.chs.length - 1) this.go(this.cur + 1); }
 requestAnimationFrame(function (t) { s.tick(t); });
};
Stage.prototype.render = function () {
 var cur = this.cur, s = this.scenes.filter(function (x) { return x.ch === cur; })[0]; if (!s) return; var lt = this.lt;
 s.ins.forEach(function (el) { var k = eo((lt - (+el.dataset.in)) / .45); el.style.opacity = k; el.style.transform = 'translateY(calc(var(--u) * ' + ((1 - k) * 18) + '))'; });
 s.types.forEach(function (t) { var n = Math.round(cl((lt - t.a) / (t.b - t.a)) * t.txt.length); t.el.textContent = t.txt.slice(0, n) + (lt >= t.a && lt < t.b + .2 && Math.floor(lt * 3) % 2 == 0 ? '｜' : ''); });
 s.oks.forEach(function (e) { e.classList.toggle('ok', lt >= +e.dataset.ok); }); s.ons.forEach(function (e) { e.classList.toggle('on', lt >= +e.dataset.on); }); s.sts.forEach(function (e) { e.classList.toggle('on', lt >= +e.dataset.st); });
 s.wv.forEach(function (b, k) { b.style.height = 'calc(var(--u) * ' + (10 + 46 * Math.abs(Math.sin(lt * 6 + k * .8) * Math.sin(lt * 2.3 + k * .3))) + ')'; });
 if (s.timer) { var x = Math.floor(Math.max(0, lt) + 754); s.timer.textContent = '語音通話中　' + String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); }
 /* 2026-12-22 預約表單動畫：下拉選單到時間換成選好的值、手指點一下的水波、畫面往下捲到下一段 */
 s.fills.forEach(function (e) { var f = lt >= +e.dataset.fill; if (e._f !== f) { e._f = f; if (e._p == null) e._p = e.textContent; e.textContent = f ? e.dataset.v : e._p; e.classList.toggle('has', f); } });
 s.taps.forEach(function (e) { var t = +e.dataset.tap; e.classList.toggle('tapped', lt >= t && lt < t + .55); });
 if (s.pan) {
  var box = s.pan.parentNode, max = Math.max(0, s.pan.scrollHeight - box.clientHeight), y = 0;
  s.pan.dataset.pan.split(',').forEach(function (p) { var a = p.split(':'), t0 = +a[0]; if (lt < t0) return; var el = a[1] === 'end' ? null : $(a[1], s.pan), to = el ? Math.min(max, el.offsetTop) : max; y += (to - y) * eo((lt - t0) / .8); });
  s.pan.style.transform = 'translateY(' + (-y) + 'px)';
 }
 if (s.pop) { var k = eo((lt - .1) / .4); s.pop.style.opacity = k; s.pop.style.transform = 'scale(' + (.6 + .4 * k) + ')'; }
};

/* ================= 語音版：頁面 ================= */
var cmpHTML = function () { return window.DZCompare ? window.DZCompare.html(V, !!CFG.showText, true) : ''; };
var cmpTitle = function () { return on('compareTitle') ? '<span data-k="compareTitle">' + br(window.DZCompare.words(V.compareTitle, !!CFG.showText)) + '</span>' : ''; };
var SV = {
 get: function () { return '<section class="sec"><div class="wrap">' + title('svGetTitle') + lead('svGetLead') + '<div class="stack">' + card('call', 'svGet1T', 'svGet1D') + card('chart', 'svGet2T', 'svGet2D') + card('face', 'svGet3T', 'svGet3D') + '</div></div></section>'; },
 prep: function () { return '<section class="sec paper"><div class="wrap">' + title('svPrepTitle') + lead('svPrepLead') + '<div class="grid2"><div class="card"><ul class="prep" data-k="svPrepList">' + lines('svPrepList').map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><div class="card"><ul class="note" style="list-style:disc" data-k="svPrepNotes">' + lines('svPrepNotes').map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div></div></section>'; },
 call: function () { return '<section class="sec"><div class="wrap">' + title('svCallTitle') + lead('svCallLead') + '<div class="stack">' + card('call', 'svCall1T', 'svCall1D') + card('line', 'svCall2T', 'svCall2D') + '</div></div></section>'; },
 how: function () { return '<section class="sec"><div class="wrap">' + title('svHowTitle') + lead('svHowLead') + '<ol class="steps flow">' + [1, 2, 3, 4, 5].map(function (n) { return V['svFlow' + n + 'T'] ? '<li><div class="sn"><small>STEP</small><b>' + n + '</b></div><div class="bx">' + T('svFlow' + n + 'W', 'small') + T('svFlow' + n + 'T', 'b') + T('svFlow' + n + 'D') + '</div></li>' : ''; }).join('') + '</ol>' + memtip('svFlowTipT', 'svFlowTipD') + '</div></section>'; },
 refund: function () { return '<section class="sec paper"><div class="wrap">' + title('svRefundTitle') + '<div class="refund" style="margin-top:18px">' + T('svRefundBadge', 'div').replace('<div ', '<div class="badge" ') + '<div class="card"><p style="font-size:16.5px;color:var(--body)" data-k="svRefundBody">' + br(V.svRefundBody) + '</p></div></div></div></section>'; },
 /* 2026-12-23 大正：比較表也放這頁（預約規則上面）。字跟 /services/ 讀後台同一份，畫法在 js/compare.js */
 compare: function () { var h = cmpHTML(); return h ? '<section class="sec paper scmp" id="compare"><div class="wrap">' + (cmpTitle() ? '<h2 class="sec-title"><span class="hl">' + cmpTitle() + '</span></h2>' : '') + h + '</div></section>' : ''; },
 rules: function () { return '<section class="sec srules" id="rules"><div class="wrap">' + title('svRulesTitle') + rules() + '</div></section>'; },
 cta: ctaBand
};
/* 大標題上面那行：看得出這頁在賣什麼（2026-12-23）。後台的字沒寫「紫微斗數」就幫它補在前面 */
var eyebrowV = function () { return on('svEyebrow') ? '<div class="eyebrow what">' + (/紫微/.test(V.svEyebrow) ? '' : '紫微斗數') + T('svEyebrow') + '</div>' : ''; };
/* mob：true＝手機、false＝電腦、'both'＝建置時先寫好的版本（兩種都放，css 的 pre-m／pre-d 依寬度只顯示一種） */
var heroV = function (mob) {
 var hint = function () { return '<div class="hint">' + T('svScrollHint', 'b') + '<ol class="chips">' + CH_V.slice(0, 4).map(function (c, i) { return '<li' + (i < 4 ? ' data-k="svCh' + (i + 1) + 'Tab"' : '') + '><span>' + (i + 1) + '</span>' + esc(c.tab) + '</li>'; }).join('') + '</ol>' + CHEV + '</div>'; };
 var buy = function () { return '<div class="cta-mini" style="margin-top:20px"><div class="price">' + price() + '<small>' + T('svPriceUnit') + '</small></div>' + ctaBtns() + '</div>'; };
 return '<section class="hero"><div class="wrap">' + eyebrowV() + '<h1>' + T('svTitle') + '<span class="hl">' + T('svTitleHl') + '</span></h1>' + T('svLead', 'p') +
  (mob === 'both' ? '<div class="pre-m">' + hint() + '</div><div class="pre-d">' + buy() + '</div>' : mob ? hint() : buy()) +
  '</div></section>';
};
/* 2026-12-22 大正：手機版後半的完整說明跟前面的動畫重複、頁面太長 → 收成一排標題，點開才看內容（電腦版不變） */
var FOLD_T = { get: 'svGetTitle', call: 'svCallTitle', prep: 'svPrepTitle', how: 'svHowTitle', refund: 'svRefundTitle', rules: 'svRulesTitle' };
function fold(k) {
 if (k === 'compare') {   // 比較表預設打開，客人不用點就看得到
  var c = cmpHTML(); if (!c) return '';
  return cmpTitle() ? '<details class="fold" data-fold="compare" id="compare" open><summary>' + cmpTitle() + '</summary><div class="fin">' + c + '</div></details>' : '<div class="foldx">' + c + '</div>';
 }
 var h = strip(SV[k]()).replace(/<h2 class="sec-title">[\s\S]*?<\/h2>/, '');
 if (!on(FOLD_T[k])) return '<div class="foldx">' + h + '</div>';   // 標題清空了就沒有東西可點，直接攤開
 return '<details class="fold" data-fold="' + k + '"' + (k === 'rules' ? ' id="rules"' : '') + '><summary>' + T(FOLD_T[k]) + '</summary><div class="fin">' + h + '</div></details>';
}
function renderVM() {
 var D = function (i) { return '<span class="dts">' + [0, 1, 2, 3].map(function (k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</span>'; };
 var panes = [0, 1, 2, 3].map(function (i) { return '<div class="sm pane" data-ch="' + i + '"><div class="phead"><div class="smtop"><span>' + (i + 1) + '／4</span>' + D(i) + '</div>' + T('svCh' + (i + 1) + 'T', 'h2') + T('svCh' + (i + 1) + 'S', 'p').replace('<p ', '<p class="sh" ') + '</div><div class="nxt">繼續往下滑，下一段：' + esc(CH_V[i + 1].tab) + CHEV + '</div></div>'; });
 panes.push('<div class="sm pane" data-ch="4"><div class="phead"><div class="smtop"><span>準備好了</span></div>' + T('svReadyTitle', 'h2') + '<p class="sh">' + price() + T('svPricePer') + '</p></div><div class="nxt">想看完整的文字說明，繼續往下' + CHEV + '</div></div>');
 return heroV(true) + pinHTML('pinvoice', '<div class="mini"></div>', panes) + '<div class="sm-end"></div>' +
  '<div class="folds" id="folds"><div class="wrap"><div class="divider">想看細節，點開來看</div>' + ['get', 'call', 'prep', 'how', 'refund', 'compare', 'rules'].map(fold).join('') + '</div></div>' + SV.cta();
}
var strip = function (h) { return h.replace(/^<section[^>]*>/, '').replace(/<\/section>$/, '').replace('<div class="wrap">', '').replace(/<\/div>$/, ''); };
var SS = function (ch, html, noMini) { return '<div class="ssec" data-ch="' + ch + '">' + (noMini ? '' : '<div class="mini" data-mini="' + ch + '"></div>') + html + '</div>'; };
/* 邊捲邊播的段落（電腦：左邊手機跟著換；手機：每段上面一支小動畫）。首頁「第一次諮詢怎麼進行」也用這一份 */
function storyCols(withReady) {
 return SS(0, strip(SV.get())) + SS(0, strip(SV.call()), true) + SS(1, strip(SV.prep())) + SS(2, strip(SV.how())) + SS(3, strip(SV.refund())) +
  (withReady ? SS(4, '<h2 class="sec-title"><span class="hl">' + T('svReadyTitle') + '</span></h2><p class="lead">' + price() + T('svPricePer') + '</p><div class="cta-mini" style="margin-top:18px"><div class="price">' + price() + '<small>' + T('svPriceUnit') + '</small></div>' + ctaBtns() + '</div>') : '');
}
var storyHTML = function (withReady) { return '<div class="wrap"><div class="story"><div class="stick" id="stC"><div class="ph"></div><div class="cap2"></div></div><div class="col">' + storyCols(withReady) + '</div></div></div>'; };
function renderVD() {
 return heroV(false) + storyHTML(true) + ['compare', 'rules', 'cta'].map(function (k) { return SV[k](); }).join('');
}
var stages = [];
/* ===== 釘住的介紹（2026-12-22 大正：動畫不動，文字跟著滾輪換）=====
   文字版（所有寬度）和語音頁手機版共用；語音頁電腦版本來就是手機釘在左邊、文字往上捲，不變。
   .pinT 是撐高度的外層，.pinV 釘在導覽列下面，.pane 是疊在一起的文字（一次只顯示一段），.pinP 是同一支手機。 */
function pinHTML(cls, phone, panes) {
 return '<section class="pinT ' + cls + '">' + panes.map(function () { return '<i class="psnap"></i>'; }).join('') + '<div class="pinV"><div class="pinX"><div class="pinP">' + phone + '</div><div class="pinS">' + panes.join('') + '</div></div></div></section>';
}
/* o.ratio＝手機的寬÷高；o.max＝手機最高幾 px；o.size(w,h) 套用大小；o.go(i) 換到第 i 段；o.leave() 離開畫面 */
function mountPin(o) {
 var tr = $('.pinT'); if (!tr) return;
 var v = $('.pinV', tr), ph = $('.pinP', tr), pn = $$('.pane', tr), sn = $$('.psnap', tr), seg = 0, nh = 0, cur = -1, raf = 0, W = 0, dead = false;
 var fit = function () {
  var nv = document.querySelector('.site-nav') || document.querySelector('.nav'); nh = nv ? Math.round(nv.getBoundingClientRect().height) : 0;
  tr.style.setProperty('--nh', nh + 'px'); W = innerWidth;
  var H = v.clientHeight, ex = o.extra ? o.extra() : 0, top = 0, bot = 0;
  if (mq.matches) {   // 手機：文字在上、手機在中間、「往下滑」在最下面 → 手機用剩下的高度
   pn.forEach(function (e) { var hd = $('.phead', e), nx = $('.nxt', e); top = Math.max(top, hd ? hd.offsetHeight : 0); bot = Math.max(bot, nx ? nx.offsetHeight : 0); });
   top += 26; bot += 18;
  } else { top = bot = 28; }
  tr.style.setProperty('--ptop', top + 'px');
  var h = Math.max(240, Math.min(o.max(), H - top - bot - ex)), w = h * o.ratio, mw = Math.min(innerWidth - 40, 360); if (w > mw) { w = mw; h = w / o.ratio; }
  o.size(w, h);
  seg = Math.round(Math.max(240, H * (mq.matches ? .62 : .55))); tr.style.height = (H + seg * (pn.length - 1) + Math.round(seg * .45)) + 'px';
  sn.forEach(function (e, i) { e.style.top = seg * i + 'px'; });
 };
 var pick = function () {
  raf = 0; if (dead || !tr.isConnected) return; var b = tr.getBoundingClientRect(), y = nh - b.top, i = Math.max(0, Math.min(pn.length - 1, Math.round(y / seg)));
  var shown = b.top < innerHeight * .55 && b.bottom > innerHeight * .4;
  pn.forEach(function (e, k) { var a = k === i; e.classList.toggle('on', a); e.inert = !a; });
  if (!shown) { if (cur >= 0) { cur = -1; o.leave(); } return; }
  if (cur !== i) { cur = i; o.go(i); }
 };
 var onS = function () { if (!raf) raf = requestAnimationFrame(pick); }, onR = function () { if (innerWidth !== W || !mq.matches) fit(); onS(); };   // 手機捲動時網址列收放只會改高度，不重算才不會跳
 fit(); pick(); addEventListener('scroll', onS, { passive: true }); addEventListener('resize', onR);
 if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!dead) { fit(); onS(); } });
 mountPin.show = function (e) { var i = pn.indexOf(e); if (i >= 0) scrollTo(0, tr.getBoundingClientRect().top + scrollY - nh + seg * i); };
 stages.push({ set alive(x) { if (!x) { dead = true; removeEventListener('scroll', onS); removeEventListener('resize', onR); } } });
}
/* 掛上動畫：scope＝畫面上的那一塊；sm＝銷售頁手機版（一段一個畫面），否則是邊捲邊播的段落 */
function mountV(mob, scope, so) {
 scope = scope || document; so = so || {}; var chs = so.chs || CH_V;
 if (!mob) {
  var root = $('#stC', scope); if (!root) return;
  var st = new Stage($('.ph', root), Object.assign({ pw: 320, advance: false }, so)); stages.push(st);
  st.on(function (ch) { var c = $('.cap2', root); if (c.dataset.cur != ch) { c.dataset.cur = ch; c.innerHTML = '<b>' + esc(chs[ch].title) + '</b>' + (so.stack ? '' : '<div class="pbar pbar2"><div class="pseg">' + chs.map(function (_, i) { return '<i class="' + (i <= ch ? 'on' : '') + '"></i>'; }).join('') + '</div><b class="pnum">' + (ch + 1) + '／' + chs.length + '</b></div><span class="ptip">請捲動滑鼠往下看</span>'); } });   /* 語音頁：動畫標題下面加進度條（11/26 大正） */
  /* 動畫永遠對準「最靠近畫面中間」的那一段字（捲太快也不會錯位；不用 IntersectionObserver 的入場事件） */
  var ss = $$('.ssec', scope), raf = 0;
  /* 首頁預約流程（2026-11-26 大正）：四步像疊積木，一步滑上來定在原本的位置，下一步再疊上去；捲動距離短一點 */
  var trk = so.stack && $('.ptrack', scope), stk = trk && $('.pstick', trk), col = trk && $('.pcol', trk);
  if (trk) {
   /* 2026-12-01 大正：整段（標題＋手機＋四步）一進來就固定在畫面上，四步疊完才繼續往下；固定的高度一開始就留好，不會頓 */
   var seg = 0, fit = function () {
    var nv = document.querySelector('.site-nav') || document.querySelector('.nav'), nh = nv ? Math.round(nv.getBoundingClientRect().height) : 0, sh = stk.offsetHeight;
    /* 12/09（GPT #71 P2）：視窗太矮放不下時，原本整段往上推、標題會被上方導覽列蓋住 → 改成固定在導覽列下面、整段等比例縮小（最小 0.6 倍） */
    stk.style.zoom = ''; sh = stk.offsetHeight;   // 先量原本的高度
    var avail = innerHeight - nh - 10, k = sh > avail ? Math.max(.6, avail / sh) : 1;
    stk.style.zoom = k < 1 ? k.toFixed(3) : ''; stk.style.top = (k < 1 ? Math.round(nh / k) : nh) + 'px'; stk.dataset.top = nh;   // zoom 之後 top 也會跟著縮，要除回來
    seg = Math.round(Math.max(150, innerHeight * .26)); trk.style.height = (sh + seg * 4.2) + 'px';
   };
   fit();
   var pickS = function () {
    raf = 0; if (!st.alive) return; var r = trk.getBoundingClientRect(), top = parseFloat(stk.dataset.top) || 0;
    var y = top - r.top, ch = y < 0 ? 0 : Math.min(ss.length - 1, Math.floor(y / seg)), shown = r.top < innerHeight * .78;
    ss.forEach(function (e, i) { e.classList.toggle('in', shown && i <= ch); e.classList.toggle('act', shown && i === ch); });
    $$('.pseg i', col).forEach(function (e, i) { e.classList.toggle('on', i <= ch); }); var pn = $('.pnum', col); if (pn) pn.textContent = (ch + 1) + '／' + ss.length;
    if (st.cur !== ch) st.go(ch);
   };
   var onS2 = function () { if (!raf) raf = requestAnimationFrame(pickS); }, onR2 = function () { fit(); onS2(); };
   addEventListener('scroll', onS2, { passive: true }); addEventListener('resize', onR2);
   stages.push({ set alive(v) { if (!v) { removeEventListener('scroll', onS2); removeEventListener('resize', onR2); } } }); pickS();
   return;
  }
  var pick = function () {
   raf = 0; if (!st.alive) return; var m = innerHeight * .5, best = null, bd = 1e9;
   ss.forEach(function (e) { var r = e.getBoundingClientRect(), c = (r.top + r.bottom) / 2, d = (r.top <= m && r.bottom >= m) ? 0 : Math.min(Math.abs(r.top - m), Math.abs(r.bottom - m)), dd = d * 1000 + Math.abs(c - m); if (dd < bd) { bd = dd; best = e; } });
   if (!best) return; var ch = +best.dataset.ch; ss.forEach(function (s) { s.classList.toggle('act', s === best); }); if (st.cur !== ch) st.go(ch);
  };
  var onS = function () { if (!raf) raf = requestAnimationFrame(pick); };
  addEventListener('scroll', onS, { passive: true }); addEventListener('resize', onS);
  stages.push({ set alive(v) { if (!v) { removeEventListener('scroll', onS); removeEventListener('resize', onS); } } }); pick();
 } else {
  if ($('.pinvoice', scope)) {   /* 語音頁手機版：同一支手機釘住，五段輪流播 */
   var mi = $('.pinvoice .mini', scope), ps = new Stage(mi, Object.assign({ pw: 290, bare: true, advance: false, autostart: false }, so)); stages.push(ps);
   mountPin({ ratio: .6, max: function () { return 484; }, size: function (w) { mi.style.setProperty('--pw', w + 'px'); }, go: function (i) { ps.go(i); }, leave: function () {} });
  }
  $$('.ssec .mini', scope).forEach(function (m) { stages.push(new Stage(m, Object.assign({ pw: 290, bare: true, advance: false, only: +m.dataset.mini, restartOnView: true }, so))); });
  if (so.stack) {   /* 手機：每一步滑進畫面時往上浮到定位，之後就停在那裡 */
   var ms = $$('.ssec', scope), rr = 0, upd = function () { rr = 0; ms.forEach(function (e) { if (e.getBoundingClientRect().top < innerHeight * .88) e.classList.add('in'); }); };
   var onM = function () { if (!rr) rr = requestAnimationFrame(upd); };
   addEventListener('scroll', onM, { passive: true }); stages.push({ set alive(v) { if (!v) removeEventListener('scroll', onM); } }); upd();
  }
 }
}

/* ================= 文字版：真實閱讀頁的三個動畫（示範內容固定） ================= */
var NM = '小安', DT = '二〇二六年十一月二十六日';
var chH = function (n, sub, t) { return '<div class="ch-h"><div class="ch-n">' + n + '</div><div class="ch-t">' + sub + '<b>' + t + '</b></div></div>'; };
var CH1 = '<section class="ch">' + chH('壹', '你問的第一件事', '換工作的方向') + '<div class="q"><span class="qt">最近在考慮換工作，想知道現在這個方向對不對？</span></div><p>先說結論：方向沒有錯，只是時間還沒到。</p><p>你的命盤官祿宮很穩，適合在原本的領域往上走，不適合大幅轉行。今年上半年的運勢偏收斂，下半年才開始打開。</p></section>';
var CH2 = '<section class="ch">' + chH('貳', '你問的第二件事', '感情的進展') + '<div class="q"><span class="qt">今年感情有機會往前走嗎？</span></div><p>有機會，但要等到下半年。</p><p>你的夫妻宮今年被點亮，會遇到談得來的人，重點是先把工作的事放一放。</p></section>';
var CH3 = '<section class="ch">' + chH('參', '命盤裡的你', '三個重點') + '<ul class="keys"><li class="fade"><b>命宮：</b>做事穩，想清楚才動，缺點是想太久，機會容易從旁邊溜走。</li><li class="fade"><b>官祿宮：</b>適合在原本的領域往上走，有人帶的環境最能發揮。</li><li class="fade"><b>今年流年：</b>下半年工作和感情，都有一個明顯的轉折點。</li></ul></section>';
var CH4 = '<section class="ch fade">' + chH('肆', '帶走一件事', '給你的建議') + '<div class="take"><p>先把手上的案子收尾，年中前不急著遞辭呈。</p><p>下半年再動，成功率比現在高很多。</p></div></section>';
var HEADP = '<div class="run">' + NM + '文字諮詢</div><img class="head" alt="" src="' + IM('emblem2') + '"><h1>紫微斗數文字諮詢</h1><div class="who">' + NM + '　' + DT + '</div><span class="dv" aria-hidden="true"></span><p class="greet">' + NM + ' 你好：<br>謝謝你的耐心等待。你問的事，我都對著你的命盤看過了，下面一題一題跟你說。</p>';
var SIGN = '<div class="sign"><div class="tx"><b>大正</b><span class="dt">' + DT + '</span><img class="seal pre" alt="" src="' + IM('seal-goat') + '"></div></div>';
var TSC = {
 A: function () { return '<div class="rise"><main class="book"><div class="scroll"><div class="page">' + HEADP + CH1 + '<span class="dv small"></span>' + CH2 + '</div></div></main></div>' +
  '<section class="intro"><div class="bw">' + ['closed', 'half', 'open', 't1', 't2', 't3'].map(function (n, i) { return '<img alt="" class="' + (i > 2 ? 'fast ' : '') + (i == 0 ? 'on' : '') + '" src="' + IM('book2-' + n) + '">'; }).join('') + '</div><div class="ttl"><b>' + NM + '<br>紫微斗數文字諮詢</b><span>點一下，翻開</span></div></section><div class="tap"></div>'; },
 B: function () { return '<div class="rise under" style="transition:none"><main class="book"><div class="scroll"><div class="page" style="padding-top:34px">' + CH3 + '<span class="dv small"></span>' + CH4 + SIGN + '</div></div></main></div>'; },
 C: function () { return '<div class="chat" style="opacity:1"><div class="bar"><img src="' + AV + '" alt="" style="width:30px;height:30px;border-radius:50%"> 大正命理諮詢</div><div class="msgs"><div class="wait fade"><small>確認收款後</small><b>7–10 個工作天</b><span>寫好就通知你</span></div><div class="bub fade" style="margin-top:20px"><img src="' + AV + '" alt=""><div class="bb"><b>LINE 通知</b>你的紫微斗數文字諮詢寫好了，點開就能讀。<span class="go">打開你的紫微斗數文字諮詢</span></div></div><div class="mail fade"><div class="mh">✉ Email 也會收到</div><b>你的紫微斗數文字諮詢寫好了</b><span>寄件人：大正命理諮詢</span></div><div class="mnote fade">到 LINE、Email 收信，或打開手機的會員中心</div></div></div>'; }
};
function mountScene(box) {
 var k = box.dataset.sc; box.innerHTML = '<div class="rp">' + TSC[k]() + '</div>'; var rp = $('.rp', box), T2 = [];
 var at = function (ms, fn) { T2.push(setTimeout(fn, ms)); }, sc = $('.scroll', rp);
 var fit = function () { var s = box.clientWidth / 390; rp.style.setProperty('--s', s); rp.style.height = (box.clientHeight / s) + 'px'; };
 new ResizeObserver(fit).observe(box); fit();
 var goY = function (y) { if (sc) sc.style.transform = 'translateY(' + (-y) + 'px)'; };
 var yOf = function (i) { return Math.max(0, $$('.ch', rp)[i].offsetTop - 28); };
 var reset = function () {
  T2.forEach(clearTimeout); T2 = []; if (sc) { sc.style.transition = 'none'; goY(0); void sc.offsetWidth; sc.style.transition = ''; }
  $$('.fade', rp).forEach(function (e) { e.classList.remove('in'); }); var sl = $('.seal', rp); if (sl) { sl.classList.remove('in'); sl.classList.add('pre'); }
  if (k === 'A') { $('.intro', rp).classList.remove('go', 'opened'); $('.rise', rp).classList.remove('under'); $$('.bw img', rp).forEach(function (m, i) { m.classList.toggle('on', i == 0); }); }
 };
 var play = function () {
  reset();
  if (k === 'A') {
   var it = $('.intro', rp), ru = $('.rise', rp), fr = $$('.bw img', rp), show = function (l) { fr.forEach(function (m, i) { m.classList.toggle('on', l.indexOf(i) >= 0); }); };
   at(60, function () { it.classList.add('go'); });
   at(1500, function () { var tp = $('.tap', rp); tp.classList.remove('go'); void rp.offsetWidth; tp.classList.add('go'); });
   at(1700, function () { it.classList.add('opened'); show([1]); at(500, function () { show([2]); }); at(1250, function () { show([2, 3]); }); at(1500, function () { show([2, 4]); }); at(1760, function () { show([2, 5]); }); at(2040, function () { show([2]); }); at(1350, function () { ru.classList.add('under'); }); });
   at(5600, function () { goY(yOf(0)); }); at(9200, function () { goY(yOf(1)); });
  }
  if (k === 'B') { $$('.keys li', rp).forEach(function (e, i) { at(500 + i * 1100, function () { e.classList.add('in'); }); }); at(4300, function () { goY($('.take', rp).closest('.ch').offsetTop - 30); }); at(5000, function () { $('.ch.fade', rp).classList.add('in'); }); at(7000, function () { goY($('.sign', rp).offsetTop - 330); }); at(8300, function () { var sl = $('.seal', rp); sl.classList.remove('pre'); sl.classList.add('in'); }); }
  if (k === 'C') { at(300, function () { $('.wait', rp).classList.add('in'); }); at(1700, function () { $('.bub', rp).classList.add('in'); }); at(3300, function () { $('.mail', rp).classList.add('in'); }); at(4800, function () { $('.mnote', rp).classList.add('in'); }); }
 };
 if (RM) { play(); T2.forEach(clearTimeout); $$('.fade', rp).forEach(function (e) { e.classList.add('in'); }); return { play: function () {}, reset: function () {}, dur: 0 }; }
 return { play: play, reset: reset, dur: { A: 14500, B: 10500, C: 7000 }[k] };
}
var TP = function (n, k) { var q = 'txPg' + n; return '<div class="tp pane" data-pg="' + k + '"><div class="tx phead"><div class="step">' + n + '／3<span class="dts">' + [1, 2, 3].map(function (j) { return '<i class="' + (j === n ? 'on' : '') + '"></i>'; }).join('') + '</span></div>' + T(q + 'T', 'h2') + T(q + 'D', 'p') + '</div>' + (on(q + 'N') ? '<div class="nxt">' + CHEV.replace('class="chev"', 'class="chev" style="width:20px;height:22px"') + T(q + 'N') + '</div>' : '') + '</div>'; };
var TPHONE = function () { return '<div class="tfw">' + ['A', 'B', 'C'].map(function (k) { return '<div class="tfs" data-sc="' + k + '"></div>'; }).join('') + '</div><div class="tpg"><div class="tpb"><i></i></div></div>'; };
var ST = {
 how: function () { return '<section class="sec"><div class="wrap">' + title('txHowTitle') + lead('txHowLead') + steps('txStep') + '</div></section>'; },
 /* 2026-11-26 大正：金框取代「到會員中心回看」標題；LINE 會員那張卡重複拿掉；「預約前先知道」整段拿掉（付款期限併進 STEP 1，保存 3 年在這裡） */
 notes: function () { return '<section class="sec paper tnotes"><div class="wrap"><div class="memtip membox">' + T('txMemTitle', 'b') + T('txMemLead') + '<div class="mrows">' + [['msg', 1], ['dl', 2]].map(function (x) { return '<div class="mrow"><i>' + ICON[x[0]] + '</i><div>' + T('txMem' + x[1] + 'T', 'b') + T('txMem' + x[1] + 'D') + '</div></div>'; }).join('') + '</div></div></div></section>'; },
 refund: function () { return '<section class="sec paper tref"><div class="wrap">' + title('txRefundTitle') + '<div class="refund" style="margin-top:18px">' + [1, 2].map(function (n) { return '<div class="card"><b style="font-size:19px" data-k="txRefund' + n + 'T">' + br(V['txRefund' + n + 'T']) + '</b><p style="font-size:16.5px;color:var(--body);margin-top:6px" data-k="txRefund' + n + 'D">' + br(V['txRefund' + n + 'D']) + '</p></div>'; }).join('') + '</div><p class="lead" style="margin:18px 0 0" data-k="txRefundHow">' + br(V.txRefundHow) + '</p></div></section>'; },
 cta: ctaBand
};
var heroT = function () {
 return '<section class="thero"><div class="wrap">' + T('txEyebrow', 'div').replace('<div ', '<div class="eyebrow" ') +
  '<div class="pr"><b>' + price() + '</b><small data-k="txPriceUnit">' + br(V.txPriceUnit) + '</small>' + (V.txPriceTag ? '<em data-k="txPriceTag">' + br(V.txPriceTag) + '</em>' : '') + '</div><h1>' + T('txTitle') + '<span class="hl">' + T('txTitleHl') + '</span></h1>' +
  '<div class="cta-mini">' + ctaBtns() + '</div>' +
  '<div class="feat">' + card('nocal', 'txFeat1T', 'txFeat1D', 'star') + card('nophone', 'txFeat2T', 'txFeat2D') + card('line', 'txFeat3T', 'txFeat3D') + '</div></div></section>';
};
function renderT() {
 return heroT() +
  pinHTML('pintext', TPHONE(), [TP(1, 'A'), TP(2, 'B'), TP(3, 'C')]) + '<div class="sm-end"></div>' +
  ['how', 'notes', 'refund', 'cta'].map(function (k) { return ST[k](); }).join('');
}
function mountT() {
 var bx = $$('.tfs[data-sc]'), ms = bx.map(mountScene), fw = $('.tfw'), i = $('.tpg i'), now = -1;
 var stop = function () { if (now >= 0) { ms[now].reset(); bx[now].classList.remove('on'); } now = -1; i.style.transition = 'none'; i.style.width = '0'; };
 mountPin({
  ratio: .5132, max: function () { return mq.matches ? 520 : 620; }, extra: function () { return 20; },
  size: function (w, h) { fw.style.height = h + 'px'; fw.style.width = w + 'px'; },
  go: function (n) { stop(); now = n; bx[n].classList.add('on'); ms[n].play(); void i.offsetWidth; i.style.transition = 'width ' + ms[n].dur + 'ms linear'; i.style.width = '100%'; },
  leave: stop
 });
 if (now < 0) bx[0].classList.add('on');
}

/* ================= 畫頁面 ================= */
var KEYS = Object.keys(CFG.defaults || {});
function apply(d) {
 var ch = false;
 var blank = !!d._blank;   // 新版後台：空白＝不顯示
 KEYS.forEach(function (k) { if (typeof d[k] === 'string' && (d[k].trim() || blank) && d[k] !== V[k]) { V[k] = d[k]; ch = true; } });
 syncCH();
 var f = Number(KIND === 'text' ? d.feeText : d.feeVoice); if (f > 0 && f !== FEE) { FEE = f; ch = true; }
 if (KIND === 'voice' && CFG.mode !== 'home') {   // 語音頁的完整預約規則：後台「預約須知」note1~6，標題留空的那格不顯示
  var nl = []; for (var i = 1; i <= 12; i++) { var t = d['note' + i + 'Title']; if (typeof t === 'string' && t.trim()) nl.push({ t: t, d: String(d['note' + i + 'Desc'] || ''), n: i }); }
  if ((nl.length || blank) && JSON.stringify(nl) !== JSON.stringify(NOTES)) { NOTES = nl; ch = true; }
 }
 return ch;
}
var mq = matchMedia('(max-width: 900px)'), lastMob = null;

/* ===== 首頁模式：只畫「第一次諮詢怎麼進行」那一段（首頁的程式畫完首頁後呼叫 DZStory.mount）===== */
/* ===== 首頁模式：「預約流程」四步動畫（2026-11-26 大正：首頁的第一次諮詢拿掉，改成預約流程動畫；字在後台「首頁：預約流程」）===== */
var CH_P = [{ title: '填寫預約表單', dur: 11.2 }, { title: '完成匯款', dur: 6 }, { title: '回報末五碼', dur: 7 }, { title: '準時上線', dur: 6 }];
/* 2026-12-22 大正：四步照真的畫面重畫。第 1 步先選時段再填資料（跟表單順序一樣）；第 4 步拿掉還沒開放的文字版 */
function sceneP(i) {
 if (i == 0) {
  var c = fmCal();
  return '<div class="sc fm">' + fmTop('線上預約') + '<div class="fmv"><div class="fmp" data-pan="3.1:.k2,7.2:end">' +
   fmHead(1, '選擇諮詢時段') + c.html + '<div class="fs" data-in="1.4"><small>' + c.label + ' 可預約時段</small><div class="fr"><span class="sl">14:00</span><span class="sl" data-tap="2.2" data-on="2.35">19:30</span><span class="sl">21:00</span></div></div>' +
   '<div class="k2"></div>' + fmHead(2, '命盤資料') + '<div class="fmc"><div class="fl">姓名</div><div class="ff" data-type="4.0,4.4">小安</div>' + fmGender(4.6) + fmBirth(5.2) + '</div>' +
   fmHead(3, '聯絡方式與問題') + '<div class="fmc"><div class="fl">想問的事（想不清楚也沒關係）</div><div class="ff ta" data-type="7.9,9.2">最近在考慮換工作，想知道方向對不對。</div></div>' +
   '<div class="fmc sum"><p><span>諮詢時段</span><b>' + c.label + ' 19:30</b></p><p><span>費用</span><b>' + price() + '</b></p></div><div class="fbtn" data-tap="10">確認預約</div></div></div></div>';
 }
 if (i == 1) return '<div class="sc fm">' + fmTop('預約資料已送出') + '<div class="fmv"><div class="fmp"><div class="fok" data-in="0.2">✓</div><div class="fmc pay" data-in="0.6"><div class="fl">匯款金額</div><div class="big">' + price() + '</div><div class="fl">匯款帳號</div><div class="acc">●●●● ●●●● ●●●●</div><div class="fbt2" data-tap="1.9">複製帳號</div></div>' +
  '<div class="fch" data-in="1.2">請在 24 小時內完成匯款</div><div class="fdone" data-in="3.6"><i>✓</i>轉帳完成</div></div></div></div>';
 if (i == 2) return '<div class="sc fm">' + fmTop('回報匯款') + '<div class="fmv"><div class="fmp"><div class="fmc" data-in="0.1"><div class="fl">匯款帳號末五碼</div><div class="ff five" data-type="0.6,1.8">81206</div><div class="fbtn" data-tap="2.2">回報匯款</div></div>' +
  '<div class="fdone" data-in="2.9"><i>✓</i>匯款回報已送出</div><div class="fch" data-in="3.8">大正確認收款後</div><div class="fnt" data-in="4.4"><img src="' + AV + '" alt=""><div><b>大正命理諮詢</b><span>收到你的匯款，預約成功！<br>到時候見。</span></div></div></div></div></div>';
 return '<div class="sc"><div class="call"><img src="' + AV + '" alt=""><div class="nm">大正命理諮詢</div><div class="st" data-timer>語音通話中　00:00</div><div class="wave">' + Array.from({ length: 15 }, function (_, k) { return '<b data-wv="' + k + '"></b>'; }).join('') + '</div></div>' +
  '<div class="cds"><div class="cd" data-in="0.5"><i>' + ICON.msg + '</i><div><b>前一天會收到提醒</b><span>Email 或 LINE</span></div></div><div class="cd" data-in="1.2"><i>' + ICON.call + '</i><div><b>時間到，開始通話</b><span>Google Meet 或 LINE 語音</span></div></div>' +
  '<div class="cd" data-in="1.9"><i>' + ICON.doc + '</i><div><b>結束後收到諮詢重點</b><span>會員中心隨時可以回看</span></div></div></div></div>';
}
if (CFG.mode === 'home') {
 var homeMount = function () {
  var el = document.getElementById('dzProcess'); if (!el) return;
  stages.forEach(function (s) { s.alive = false; }); stages = [];
  var mob = mq.matches; lastMob = mob;
  if (mob) {   /* 手機（11/26 大正）：只放一支手機動畫，四步從頭播到尾，不放文字說明卡 */
   el.innerHTML = '<div class="sp sp-home sp-proc"><div class="ptrack"><div class="pstick"><div class="wrap">' + '<h2 class="section-title"><span class="hl">' + T('hpProcTitle') + '</span></h2>' + T('hpProcLead', 'p').replace('<p ', '<p class="lead" ') + '</div>' +
    '<div class="wrap mph"><div class="mphone"></div><div class="mcap"></div></div>' +
    (on('hpProcBtn') ? '<div class="wrap pgo"><a class="btn btn-brass" href="' + esc(CFG.goBook || '/services/') + '">' + T('hpProcBtn') + '</a></div>' : '') + '</div>';
   var mst = new Stage($('.mphone', el), { pw: 270, advance: true, scene: sceneP, chs: CH_P }); stages.push(mst);
   mst.on(function (ch) { $('.mcap', el).innerHTML = '<b>' + CH_P[ch].title + '</b><div class="pbar pbar2"><div class="pseg">' + CH_P.map(function (_, i) { return '<i class="' + (i <= ch ? 'on' : '') + '"></i>'; }).join('') + '</div><b class="pnum">' + (ch + 1) + '／' + CH_P.length + '</b></div>'; });
   return;
  }
  el.innerHTML = '<div class="sp sp-home sp-proc"><div class="ptrack"><div class="pstick"><div class="wrap">' + '<h2 class="section-title"><span class="hl">' + T('hpProcTitle') + '</span></h2>' + T('hpProcLead', 'p').replace('<p ', '<p class="lead" ') + '</div>' +
   '<div class="wrap"><div class="story"><div class="stick" id="stC"><div class="ph"></div><div class="cap2"></div></div><div class="col pcol"><div class="pin">' + (mob ? '' : '<div class="pbar"><span>請捲動滑鼠</span><div class="pseg">' + [0, 1, 2, 3].map(function () { return '<i></i>'; }).join('') + '</div><b class="pnum">1／4</b></div>') +
   [1, 2, 3, 4].map(function (n) { return '<div class="ssec" data-ch="' + (n - 1) + '"><div class="mini" data-mini="' + (n - 1) + '"></div><ol class="steps pstep"><li><div class="sn"><small>STEP</small><b>' + n + '</b></div><div class="bx">' + T('hpStep' + n + 'T', 'b') + T('hpStep' + n + 'D') + '</div></li></ol></div>'; }).join('') +
   '</div></div></div></div></div></div>' +
   (on('hpProcBtn') ? '<div class="wrap pgo"><a class="btn btn-brass" href="' + esc(CFG.goBook || '/services/') + '">' + T('hpProcBtn') + '</a></div>' : '') + '</div>';
  mountV(mob, el, { scene: sceneP, chs: CH_P, stack: true });
 };
 window.DZStory = {
  mount: homeMount,
  /* 首頁拿到後台資料時先呼叫這個，再重畫首頁（首頁畫完會呼叫 mount） */
  apply: function (d) { if (d && typeof d === 'object') apply(d); },
  preview: function (d) { V = Object.assign({}, CFG.defaults); FEE = CFG.fee; syncCH(); if (d && typeof d === 'object') apply(d); }
 };
 var onHomeMq = function () { if (mq.matches !== lastMob) homeMount(); };
 if (mq.addEventListener) mq.addEventListener('change', onHomeMq); else mq.addListener(onHomeMq);
 return;
}

/* 建置時先寫進原始碼的版本（scripts/prerender-home.js，2026-12-23）：不靠動畫、從上到下都讀得到，給搜尋引擎、AI 和關掉程式的人看。
   第一屏跟程式畫的一樣，打開網頁時不會跳；程式一跑起來就換成下面 render() 的動畫版 */
function renderPlain() {
 if (KIND === 'text') return heroT() + '<section class="sec"><div class="wrap">' + [1, 2, 3].map(function (n) { return T('txPg' + n + 'T', 'h2') + lead('txPg' + n + 'D'); }).join('') + '</div></section>' + ['how', 'notes', 'refund', 'cta'].map(function (k) { return ST[k](); }).join('');
 return heroV('both') + ['get', 'call', 'prep', 'how', 'refund'].map(function (k) { return SV[k](); }).join('') +
  '<section class="sec"><div class="wrap">' + title('svReadyTitle') + '<p class="lead">' + price() + T('svPricePer') + '</p>' + ctaBtns() + '</div></section>' + ['compare', 'rules', 'cta'].map(function (k) { return SV[k](); }).join('');
}
if (CFG.prerender) { CFG.prerender = { html: function (d) { if (d) apply(d); return renderPlain(); }, keys: KEYS }; return; }
if (CFG.pre) apply(CFG.pre);   // 建置當時的後台文字：先用這份畫，後台最新資料回來沒有不同就不用重畫

var app = $('#sp'), sbar = $('#sbar');
if (KIND === 'text') document.documentElement.classList.add('pg');   // 文字版：整頁吸附，一頁一頁滑
function render() {
 stages.forEach(function (s) { s.alive = false; }); stages = [];
 var mob = mq.matches; lastMob = mob;
 var folds = $$('details.fold', app).map(function (d) { return [d.dataset.fold, d.open]; });   // 後台資料晚到要重畫：客人點開、關上的都照原樣
 app.innerHTML = KIND === 'text' ? renderT() : (mob ? renderVM() : renderVD());
 folds.forEach(function (f) { var d = $('details.fold[data-fold="' + f[0] + '"]', app); if (d) d.open = f[1]; });
 if (location.hash === '#rules' && !render.hashDone) { var ru = document.getElementById('rules'); if (ru) { if (ru.tagName === 'DETAILS') ru.open = true; setTimeout(function () { var x = document.getElementById('rules'); if (x) x.scrollIntoView(); }, 60); } }   // 從首頁舊連結 /#rules 過來：打開並捲到預約規則
 if (KIND === 'text') mountT(); else mountV(mob);
 /* 底部浮出欄（11/27 大正）：只放「最快可約時間」＋預約鈕，不放價格；文字版不用約時間，所以不放 */
 sbar.innerHTML = KIND === 'text' ? '' : '<div class="p when"><small>最快可約時間</small><b>' + esc(slotLabel()) + '</b></div>' + BOOK('btn btn-brass', P + 'BookBtn');
 if (KIND !== 'text') askSlot();
 onScroll();
}
var NS = null, NSFail = false, NSAsked = false;
function slotLabel() {
 if (NS && NS.ok && typeof NS.label === 'string' && NS.label.length < 40) {
  var t = ''; try { t = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(NS.iso)).replace(/^24/, '00'); } catch (e) {}
  return (String(NS.label).replace(/（農曆.*?）/, '').replace('（週', '（') + ' ' + t).trim();
 }
 return NSFail ? '點右邊看所有空檔' : '查詢中…';
}
function paintSlot() { var b = $('#sbar .when b'); if (b) b.textContent = slotLabel(); }
function askSlot() {
 if (NSAsked || !CFG.api || window.__dzPreview || document.documentElement.classList.contains('dz-preview')) return; NSAsked = true;
 var done = false, give = setTimeout(function () { if (!done) { done = true; NSFail = true; paintSlot(); } }, 8000);
 window._salesNextCb = function (d) { if (done) return; done = true; clearTimeout(give); if (d && d.ok) NS = d; else NSFail = true; paintSlot(); };
 var sc = document.createElement('script'); sc.async = true; sc.src = CFG.api + '?page=nextSlot&callback=_salesNextCb';
 sc.onerror = function () { if (done) return; done = true; clearTimeout(give); NSFail = true; paintSlot(); };
 document.head.appendChild(sc);
}
function onScroll() { if (KIND === 'text') return; var e = $('.sm-end'); sbar.classList.toggle('show', e ? e.getBoundingClientRect().top < innerHeight * .5 : scrollY > 420); }
addEventListener('scroll', onScroll, { passive: true });
var onMq = function () { if (KIND !== 'text' && mq.matches !== lastMob) render(); };
if (mq.addEventListener) mq.addEventListener('change', onMq); else mq.addListener(onMq);

render();

var DZ_PREVIEW = /[?&]dzpreview=1(&|$)/.test(location.search) && window.parent !== window;
if (DZ_PREVIEW) {
 /* 後台預覽：只接受大正預約系統後台的網頁來源（跟首頁同一個）；本機測試另外允許 127.0.0.1／localhost */
 document.documentElement.classList.add('dz-preview');
 var ORIGINS = ['https://n-zsa5kblf6utdjampxzvdtwmrj3x3y4uiblx5uwq-0lu-script.googleusercontent.com'];
 var trusted = function (o) { return ORIGINS.indexOf(o) >= 0 || (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o)); };
 var parentO = null;
 addEventListener('message', function (e) {
  if (e.source !== window.parent || !trusted(e.origin)) return;
  var m = e.data; if (!m || typeof m !== 'object' || m.type !== 'dz-preview') return;
  parentO = e.origin;
  if (m.data && typeof m.data === 'object' && !Array.isArray(m.data)) {
   var d = {}; KEYS.concat(['feeVoice', 'feeText', '_blank'], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].reduce(function (a, i) { return a.concat(['note' + i + 'Title', 'note' + i + 'Desc']); }, [])).forEach(function (k) { var v = m.data[k]; if ((typeof v === 'string' && v.length <= 4000) || typeof v === 'number') d[k] = v; });
   V = Object.assign({}, CFG.defaults); syncCH(); NOTES = (CFG.rules || []).map(function (r, i) { return { t: r[0], d: r[1], n: i + 1 }; }); apply(d); render();
  }
  if (typeof m.lit === 'string') {
   $$('.dz-lit').forEach(function (x) { x.classList.remove('dz-lit'); });
   var t = $('[data-k="' + m.lit.replace(/[^\w]/g, '') + '"]');
   if (t) { var dt = t.closest('details'); if (dt) dt.open = true; t.classList.add('dz-lit'); var pe = t.closest('.pane'); if (pe && mountPin.show) mountPin.show(pe); else if (m.scroll) t.scrollIntoView({ block: 'center' }); }
  }
 });
 document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a'); if (a) e.preventDefault();
  var el = e.target.closest && e.target.closest('[data-k]');
  if (el && parentO) { e.preventDefault(); window.parent.postMessage({ type: 'dz-pick', k: el.getAttribute('data-k') }, parentO); }
 }, true);
 window.parent.postMessage({ type: 'dz-ready' }, '*');
} else if (CFG.api) {
 /* 讀後台存的文字和價格；有不一樣才重畫 */
 var s = document.createElement('script');
 window._salesCfgCb = function (d) { if (d && typeof d === 'object' && apply(d)) render(); render.hashDone = true; };
 s.src = CFG.api + '?page=siteConfig&callback=_salesCfgCb';
 document.body.appendChild(s);
}
})();
