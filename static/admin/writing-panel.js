/* 把寫作檢查放進後台編輯畫面：右邊預覽區最上面。這裡出任何錯都只顯示一行字，不影響寫文章和存檔。 */
(function () {
  'use strict';
  if (!window.CMS || !window.createClass || !window.h || !window.WritingView) return;
  var V = window.WritingView, h = window.h;
  CMS.registerPreviewStyle(V.CSS + 'body{margin:0;padding:18px;background:#f5f3ef}.wp-art{max-width:680px;margin:26px 0 0;padding:20px 0 0;border-top:3px solid #1b2845;font-family:"PingFang TC","Microsoft JhengHei",sans-serif;line-height:1.9;color:#2b2b2b}.wp-art h1{font-size:28px;line-height:1.4}.wp-art img{max-width:100%;height:auto}', { raw: true });
  CMS.registerPreviewTemplate('blog', window.createClass({
    getInitialState: function () { return { index: null }; },
    componentDidMount: function () { var me = this; me.on = true; V.load().then(function (d) { if (me.on) me.setState({ index: d }); }, function () { /* 沒讀到：報告裡會說明 */ }); },
    componentWillUnmount: function () { this.on = false; },
    render: function () {
      var d = this.props.entry.get('data'), a = d && d.toJS ? d.toJS() : {}, rep;
      try { rep = V.report(h, a, this.state.index); } catch (e) { rep = h('div', { className: 'wd' }, '檢查暫時不能用，可以照常寫和儲存。'); if (window.console) console.warn('[寫作檢查]', e); }
      return h('div', null, h('p', { className: 'wd' }, h('a', { href: '/admin/desk/', target: '_blank', rel: 'noopener' }, '開寫作工作台：找題目、看系列、查關鍵字')), rep, h('div', { className: 'wp-art' }, h('h1', null, a.title || ''), this.props.widgetFor('image'), this.props.widgetFor('body')));
    }
  }));
  // 左下角：去工作台（找題目、看系列、查關鍵字）
  var a = document.createElement('a'); a.href = '/admin/desk/'; a.textContent = '寫作工作台';
  a.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9;background:#1b2845;color:#fff;padding:10px 16px;border-radius:8px;font:700 15px/1.5 "PingFang TC","Microsoft JhengHei",sans-serif;text-decoration:none';
  document.body.appendChild(a);
  // 正在編輯時收起來，免得蓋到欄位（右邊檢查區最上面有同樣的連結）
  var sync = function () { a.hidden = /\/(new|entries\/)/.test(location.hash); a.style.display = a.hidden ? 'none' : ''; };
  window.addEventListener('hashchange', sync); sync();
})();
