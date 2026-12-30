/* 稿紙：網站存的是 Markdown，寫的時候看到的是排好的樣子。只認得標題、粗體、斜體、連結、圖片、列點、引言、分隔線；認不得的就改用純文字框，不會弄丟內容。 */
(function () {
  'use strict';
  var okUrl = function (u) { return /^(https?:\/\/|\/(?!\/)|mailto:|#)/.test(u); }, D = document;
  var N = function (tag, kids) { var n = D.createElement(tag); (kids || []).forEach(function (k) { n.appendChild(k); }); return n; }, T = function (s) { return D.createTextNode(s); };
  function inline(s) {
    var out = [], re = /\\([\\`*_\[\]<>#-])|!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\[((?:[^\[\]]|\\.)+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\*\*([^\n]+?)\*\*|\*([^*\s][^*\n]*?)\*|(?: {2,}|\\)?\n/g, at = 0, m, buf = '';
    var flush = function () { if (buf) out.push(T(buf)); buf = ''; };
    while ((m = re.exec(s))) {
      buf += s.slice(at, m.index); at = re.lastIndex;
      if (m[1]) { buf += m[1]; continue; }
      if (m[3] && okUrl(m[3])) { flush(); var im = N('img'); im.setAttribute('src', m[3]); im.setAttribute('alt', m[2]); out.push(im); }
      else if (m[5] && okUrl(m[5])) { flush(); var a = N('a', inline(m[4])); a.setAttribute('href', m[5]); out.push(a); }
      else if (m[6]) { flush(); out.push(N('strong', inline(m[6]))); }
      else if (m[7]) { flush(); out.push(N('em', inline(m[7]))); }
      else if (/\n$/.test(m[0])) { flush(); out.push(N('br')); }
      else buf += m[0];
    }
    buf += s.slice(at); flush(); return out;
  }
  function toDom(md) {
    var f = D.createDocumentFragment();
    String(md || '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/).forEach(function (b) {
      b = b.replace(/^\n+|\s+$/g, ''); if (!b.trim()) return; var L = b.split('\n'), m;
      // 標題後面沒空行也拆開
      while (L.length && (m = L[0].match(/^(#{1,6})\s+(.*?)\s*#*$/))) { f.appendChild(N('h' + m[1].length, inline(m[2]))); L.shift(); }
      if (!L.length) return; b = L.join('\n');
      if (/^(-{3,}|\*{3,})$/.test(b.trim())) return void f.appendChild(N('hr'));
      var ul = L.every(function (x) { return /^[-*+]\s+/.test(x); }), ol = !ul && L.every(function (x) { return /^\d+[.)]\s+/.test(x); });
      if (ul || ol) { var li = L.map(function (x) { return N('li', inline(x.replace(/^([-*+]|\d+[.)])\s+/, ''))); }), last = f.lastChild; if (last && last.nodeName === (ul ? 'UL' : 'OL')) li.forEach(function (x) { last.appendChild(x); }); else f.appendChild(N(ul ? 'ul' : 'ol', li)); return; }
      if (L.every(function (x) { return /^>/.test(x); })) return void f.appendChild(N('blockquote', L.map(function (x) { return x.replace(/^>\s?/, ''); }).join('\n').split(/\n\s*\n/).map(function (x) { return N('p', inline(x)); })));
      f.appendChild(N('p', inline(b)));
    });
    return f;
  }
  // 粗體先用記號標起來，整段組好後再換成星號：緊鄰文字又以標點開頭或結尾時，標點移到外面，不然網站會直接印出星號
  var P = '\\s「『（《〈【“」』）》〉】”。，、！？：；…,.!?:;()', PR = new RegExp('^[' + P + ']$');
  function wrap(s, k) { var a = k === '**' ? '\ue000' : '\ue002', b = k === '**' ? '\ue001' : '\ue003', m = s.match(/^(\s*)([\s\S]*?)(\s*)$/); return m[2] ? m[1] + a + m[2] + b + m[3] : s; }
  function stars(s) {
    [['\ue000', '\ue001', '**'], ['\ue002', '\ue003', '*']].forEach(function (k) {
      s = s.split(k[1] + k[0]).join('');
      s = s.replace(new RegExp(k[0] + '([^' + k[1] + ']*)' + k[1], 'g'), function (m, t, at, all) {
        var pre = all.charAt(at - 1), nxt = all.charAt(at + m.length), a = '', b = '', x;
        if (pre && !PR.test(pre) && (x = t.match(new RegExp('^[' + P + ']+')))) { a = x[0]; t = t.slice(a.length); }
        if (nxt && !PR.test(nxt) && (x = t.match(new RegExp('[' + P + ']+$')))) { b = x[0]; t = t.slice(0, t.length - b.length); }
        return a + (t ? k[2] + t + k[2] : '') + b;
      });
    });
    return s;
  }
  function out(n, inBold) {
    if (n.nodeType === 3) return n.nodeValue.replace(/\u200b/g, '').replace(/[\u00a0\n\t]+/g, ' ').replace(/([\\*`<])/g, '\\$1');
    if (n.nodeType !== 1) return ''; var t = n.nodeName, st = n.getAttribute('style') || '';
    if (/^(STYLE|SCRIPT|META|TITLE|HEAD|BUTTON|INPUT|SVG|svg)$/.test(t)) return ''; if (t === 'BR') return '  \n';
    if (t === 'IMG') { var u = n.getAttribute('src') || ''; return okUrl(u) ? '![' + (n.getAttribute('alt') || '').replace(/[\[\]\n]/g, '') + '](' + u.replace(/\s/g, '%20').replace(/\)/g, '%29') + ')' : ''; }
    var b = (/^(B|STRONG)$/.test(t) && !/font-weight:\s*(normal|[1-4]00)/.test(st)) || /font-weight:\s*(bold|[6-9]00)/.test(st), s = [].map.call(n.childNodes, function (c) { return out(c, inBold || b); }).join('');
    if (t === 'A') { var h = n.getAttribute('href') || ''; return s.trim() && okUrl(h) ? '[' + s.trim().replace(/([\[\]])/g, '\\$1') + '](' + h.replace(/\s/g, '%20').replace(/\)/g, '%29') + ')' : s; }
    if (!s.trim()) return s; if (b && !inBold) return wrap(s, '**'); if (/^(EM|I)$/.test(t) || /font-style:\s*italic/.test(st)) return wrap(s, '*'); return s;
  }
  var BLOCK = /^(P|DIV|H[1-6]|UL|OL|LI|BLOCKQUOTE|HR|SECTION|ARTICLE|TABLE|TBODY|THEAD|TR|TD|TH|PRE|FIGURE|MAIN|BODY)$/;
  function toMd(root) {
    var B = [], buf = '', flush = function () { var s = stars(buf.replace(/^(\s|  \n)+|(\s|  \n)+$/g, '')); if (s) B.push(s); buf = ''; };
    (function walk(p) {
      [].forEach.call(p.childNodes, function (n) {
        var t = n.nodeName, s; if (!(n.nodeType === 1 && (BLOCK.test(t) || n.querySelector('p,h1,h2,h3,h4,ul,ol,blockquote')))) { buf += out(n); return; }
        flush();
        if (/^H[1-6]$/.test(t)) [].map.call(n.childNodes, function (c) { return out(c, true); }).join('').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x, i) { B.push((i ? '' : '#'.repeat(+t[1]) + ' ') + stars(x)); });   // 標題只有第一行，換行後面的是內文
        else if (t === 'HR') B.push('---');
        else if (t === 'UL' || t === 'OL') { var i = 0, r = []; (function list(u) { [].forEach.call(u.children, function (li) { if (/^(UL|OL)$/.test(li.nodeName)) return list(li); var c = li.cloneNode(true); [].forEach.call(c.querySelectorAll('ul,ol'), function (x) { x.remove(); }); var s = [].map.call(c.childNodes, function (x) { return out(x); }).join('').replace(/\s*\n\s*/g, ' ').trim(); if (s) r.push((t === 'OL' ? ++i + '. ' : '- ') + stars(s)); [].forEach.call(li.children, function (x) { if (/^(UL|OL)$/.test(x.nodeName)) list(x); }); }); })(n); if (r.length) B.push(r.join('\n')); }
        else if (t === 'BLOCKQUOTE') { s = toMd(n); if (s) B.push(s.split('\n').map(function (x) { return x ? '> ' + x : '>'; }).join('\n')); }
        else { walk(n); flush(); }
      });
    })(root);
    flush(); return B.join('\n\n');
  }
  var same = function (s) { return String(s || '').replace(/\r\n?/g, '\n').replace(/\\([\\`*_\[\]<>#-])/g, '$1').replace(/[ \t]+$/gm, '').replace(/^(#{1,6} .*)\n(?!\n)/gm, '$1\n\n').replace(/^[*+]\s+/gm, '- ').replace(/\u00a0/g, ' ').replace(/\n{2,}/g, '\n\n').replace(/[*]/g, '').trim(); };
  // 來回一趟內容有沒有變；變了就不要用稿紙模式
  function safe(md) { var d = D.createElement('div'); d.appendChild(toDom(md)); return same(toMd(d)) === same(md); }
  function fromHtml(html) { return toMd(new DOMParser().parseFromString(html, 'text/html').body); }
  window.WritingDoc = { toDom: toDom, toMd: toMd, safe: safe, fromHtml: fromHtml, same: same };
})();
