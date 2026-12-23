/* 比較表（/services/ 和 /voice/ 共用，2026-12-23 從 partials/site-app.html 搬出來）
 * 字讀後台「設定 → 網站 → 預約服務諮詢」那幾格，預設字在 data/compare.json。
 * compareRows 一行一列，用「｜」分成：項目｜一對一語音｜文字版｜AI 算命；文字版沒開放時（withText = false）那一欄不顯示。
 */
(function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var tx = function (t) { return String(t == null ? '' : t).split(/\r?\n/).map(esc).join('<br>'); };
  var on = function (t) { return t != null && String(t).trim() !== ''; };
  var dk = function (k) { return k ? ' data-k="' + k + '"' : ''; };
  // 「三種方式」跟著實際顯示的欄數走：文字版沒開是兩種，開了是三種（後台存的字不用改）
  function words(t, withText) { return String(t == null ? '' : t).replace(/[兩二三2３3２]\s*種/g, withText ? '三種' : '兩種'); }
  function html(S, withText, noTitle) {
    // 「7–10 個」「2 個問題」「500+ 張」這種數字＋單位不要從中間斷行
    var rows = String(S.compareRows || '').replace(/(\d)\s*–\s*(\d)/g, '$1\u2060–\u2060$2').replace(/(\d\+?) (?=[張個]|分鐘)/g, '$1\u00a0').split(/\n|<br\s*\/?>/i)
      .map(function (l) { return l.split(/[｜|]/).map(function (x) { return x.trim(); }); }).filter(function (r) { return r.length >= 4 && r[0]; });
    if (!rows.length) return '';
    var cols = [{ i: 1, name: S.cmpColVoice || '', nk: 'cmpColVoice', sub: S.servicePrice || '' }];
    if (withText) cols.push({ i: 2, name: S.cmpColText || '', nk: 'cmpColText', sub: S.textServicePrice || '' });
    cols.push({ i: 3, name: S.cmpColAi || '', nk: 'cmpColAi', sub: S.cmpColAiSub || '', sk: 'cmpColAiSub', ai: true });
    var head = '<div class="cp-row cp-head"><div class="cp-k"></div>' + cols.map(function (c) { return '<div class="cp-c' + (c.ai ? ' cp-ai' : '') + '"><b' + dk(c.nk) + '>' + tx(c.name) + '</b>' + (on(c.sub) ? '<small' + dk(c.sk) + '>' + tx(c.sub) + '</small>' : '') + '</div>'; }).join('') + '</div>';
    var body = rows.map(function (r) {
      return '<div class="cp-row"><div class="cp-k">' + esc(r[0]) + '</div>' + cols.map(function (c) { return '<div class="cp-c' + (c.ai ? ' cp-ai' : '') + '"><em>' + esc(c.name) + '</em>' + esc(r[c.i] || '—') + '</div>'; }).join('') + '</div>';
    }).join('');
    return '<div class="cp"' + dk('compareRows') + '>' + (!noTitle && on(S.compareTitle) ? '<h2 class="cp-title"' + dk('compareTitle') + '>' + tx(words(S.compareTitle, withText)) + '</h2>' : '') + '<div class="cp-tbl cp-n' + cols.length + '">' + head + body + '</div></div>';
  }
  window.DZCompare = { words: words, html: html };
})();
