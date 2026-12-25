/* 把寫作工作台放進後台：右下角一顆按鈕，按了才打開。這裡出任何錯都不影響寫文章和存檔。 */
(function () {
  'use strict';
  if (!window.CMS || !window.createClass || !window.h || !window.WritingView) return;
  var V = window.WritingView, h = window.h, now = null, P, editing = function () { return /\/collections\/blog\/(new|entries\/)/.test(location.hash); };
  // 預覽區只放文章本身；同時把目前內容交給面板
  CMS.registerPreviewStyle('body{margin:0;padding:22px;background:#fff}.wp-art{max-width:680px;font-family:"PingFang TC","Microsoft JhengHei",sans-serif;line-height:1.9;color:#2b2b2b}.wp-art h1{font-size:28px;line-height:1.4}.wp-art img{max-width:100%;height:auto}', { raw: true });
  CMS.registerPreviewTemplate('blog', window.createClass({
    send: function () { try { var d = this.props.entry.get('data'); now = d && d.toJS ? d.toJS() : {}; if (P) P.touch(now); } catch (e) { if (window.console) console.warn('[寫作檢查]', e); } },
    componentDidMount: function () { this.send(); }, componentDidUpdate: function () { this.send(); }, componentWillUnmount: function () { now = null; },
    render: function () { var d = this.props.entry.get('data'); return h('div', { className: 'wp-art' }, h('h1', null, (d && d.get('title')) || ''), this.props.widgetFor('image'), this.props.widgetFor('body')); }
  }));
  // 「去補」：捲到那個欄位
  function go(name) {
    var id = name === 'keyword' ? 'seo' : name, l = document.querySelector('label[for^="' + (name === 'keyword' ? 'keyword' : id) + '-field"]') || document.querySelector('label[for^="' + id + '-field"]'); if (!l) return;
    var i = document.getElementById(l.getAttribute('for')); l.scrollIntoView({ block: 'center' }); if (i && i.focus) i.focus({ preventScroll: true });
    if (window.innerWidth < 900) P.show(false);
  }
  P = V.panel({ tab: 'next', home: function () { return !editing(); }, get: function () { return editing() ? now : null; }, go: go, none: '打開一篇文章，就可以在這裡檢查。如果已經打開了，請按右上角的眼睛圖示，把預覽打開。' });
  var was = null, sync = function () { var on = editing(), key = location.hash.split('?')[0]; P.label(on ? '檢查文章' : '寫作工作台'); if (key !== was) { was = key; P.reset(on ? 'check' : 'next'); P.show(false); } };
  window.addEventListener('hashchange', sync); sync();
})();
