/* 寫作工作台主畫面。一次開一篇：左邊選文章、中間寫、右邊自動提醒；內容先留在這台電腦，按「存成草稿」才進後台。 */
(function () {
  'use strict';
  var C = window.WritingCore, V = window.WritingView, Doc = window.WritingDoc, S = window.WritingSave, Y = window.jsyaml, h = V.el, $ = function (id) { return document.getElementById(id); };
  var KEY = 'dazhen-desk', YO = { schema: Y.JSON_SCHEMA }, yload = function (t) { return Y.load(t, YO); };
  var index = null, kw = null, remote = [], remoteState = 'load', DB, cur, timer, editSeries = '', rawMode = false;
  var today = function () { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  try { DB = JSON.parse(localStorage.getItem(KEY)); } catch (e) { DB = null; } if (!DB || !DB.docs) DB = { cur: '', docs: {}, series: null };
  (function () { try { var o = JSON.parse(localStorage.getItem('dazhen-writing-draft') || 'null'); if (o && (o.title || o.body)) { var d = blank(); d.title = o.title || ''; d.keyword = o.keyword || ''; d.description = o.description || ''; d.body = o.body || ''; DB.docs[d.id] = d; DB.cur = d.id; } localStorage.removeItem('dazhen-writing-draft'); } catch (e) { /* 沒有舊稿 */ } })();
  function blank() { return { id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: '', keyword: '', description: '', body: '', slug: '', sub: '', tags: [], faq: [], image: '', imageAlt: '', imageData: '', autoSlug: true, autoSub: true, at: 0, remote: null, front: null, dirty: false }; }
  var has = function (d) { return !!(d.title.trim() || d.body.trim() || d.keyword.trim() || d.description.trim()); };
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(DB)); return true; } catch (e) { say('這台電腦的瀏覽器存不下了，請先按「存成草稿」。', true); return false; } }
  function say(t, bad) { var s = $('state'); s.replaceChildren.apply(s, [].concat(t)); s.style.color = bad ? 'var(--must)' : ''; }

  /* ── 文章 ⇄ 檢查用格式 ── */
  function art(d) { return { title: d.title, slug: d.slug, description: d.description, body: d.body, topics: d.sub ? [d.sub.split('-')[0]] : [], subtopics: d.sub ? [d.sub] : [], tags: d.tags, faq: d.faq, image: d.imageData || d.image, imageAlt: d.imageAlt, seo: { keyword: d.keyword } }; }
  function toFile(d) {
    var f = Object.assign({}, d.front || {}), seo = Object.assign({}, f.seo || {});
    var topic = d.sub.split('-')[0], keep = [].concat(f.topics || []);
    f.title = d.title.trim(); f.slug = d.slug; f.date = f.date || today(); f.topics = keep[0] === topic ? keep : topic ? [topic] : []; f.subtopics = d.sub ? [d.sub] : [];
    f.description = d.description.trim(); f.image = d.image; f.imageAlt = d.imageAlt.trim(); f.tags = d.tags; f.faq = d.faq.filter(function (x) { return x.q.trim() || x.a.trim(); });
    if (f.featured === undefined) f.featured = false; if (f.draft === undefined) f.draft = false;
    if (d.keyword.trim()) seo.keyword = d.keyword.trim(); else delete seo.keyword; f.seo = seo;
    ['image', 'imageAlt', 'tags', 'faq', 'seo'].forEach(function (k) { var v = f[k]; if (!v || (typeof v === 'object' && !Object.keys(v).length)) delete f[k]; });
    return '---\n' + Y.dump(f, { schema: Y.JSON_SCHEMA, lineWidth: -1, quotingType: '"' }) + '---\n\n' + d.body.trim() + '\n';
  }
  function fromText(text) { var p = C.parseImport(text, yload), m = text.replace(/\r\n?/g, '\n').match(/^---\n([\s\S]*?)\n---/), front = null; if (m) try { front = yload(m[1]); } catch (e) { front = null; } return { p: p, front: front }; }
  // 後台的草稿：欄位和內文原封不動，不做匯入時的整理
  function fromDraft(text) { var t = text.replace(/\r\n?/g, '\n'), m = t.match(/^---\n([\s\S]*?)\n---(?:\n|$)/), f = {}; if (m) try { f = yload(m[1]) || {}; } catch (e) { return null; } var a = C.normalize(f), d = blank(); return Object.assign(d, { title: a.title, keyword: a.keyword, description: a.description, slug: a.slug, sub: String(a.subtopics[0] || ''), tags: a.tags.map(String), faq: a.faq.map(function (x) { return { q: String(x.q || ''), a: String(x.a || '') }; }), image: String(a.image || ''), imageAlt: a.imageAlt, body: (m ? t.slice(m[0].length) : t).trim(), front: f, autoSlug: false, autoSub: false }); }
  function fill(d, p) { ['title', 'keyword', 'description', 'image', 'imageAlt', 'body'].forEach(function (k) { if (p[k]) d[k] = p[k]; }); if (p.slug) { d.slug = p.slug; d.autoSlug = false; } if (p.subtopics[0]) { d.sub = p.subtopics[0]; d.autoSub = false; } if (p.tags.length) d.tags = p.tags; if (p.faq.length) d.faq = p.faq; return d; }

  /* 比對用清單：已上線＋後台草稿＋這台電腦的其他稿 */
  function all() {
    if (!index) return null; var have = {}; index.posts.forEach(function (p) { have[p.slug] = 1; });
    var other = remote.filter(function (r) { return r.doc && !(cur.remote && cur.remote.branch === r.branch) && !have[r.doc.slug]; }).map(function (r) { return as(r.doc, '草稿'); });
    Object.keys(DB.docs).forEach(function (k) { var d = DB.docs[k]; if (d !== cur && has(d) && !remote.some(function (r) { return d.remote && r.branch === d.remote.branch; })) other.push(as(d, '草稿')); });
    return Object.assign({}, index, { posts: index.posts.concat(other), series: DB.series || index.series });
    function as(d, how) { return { slug: d.slug && d.slug !== cur.slug ? d.slug : 'draft:' + (d.id || d.title), url: '', how: how, title: d.title, keyword: d.keyword, description: d.description, topics: [], subtopics: [], tags: d.tags, faq: d.faq.map(function (x) { return x.q; }), headings: (d.body.match(/^#{2,3}\s.+$/gm) || []), links: [], text: d.body }; }
  }
  var live = function () { return index ? Object.assign({}, index, { series: DB.series || index.series }) : null; };
  var ref = function (o, posts) { var p = posts.filter(function (x) { return x.slug === o.slug; })[0] || {}; return p.how ? h('span', null, '草稿〈' + (o.title || '還沒有標題') + '〉') : h('a', { href: o.url, target: '_blank', rel: 'noopener' }, o.title); };

  /* ── 稿紙 ── */
  var bodyEl = $('body'), rawEl = $('raw');
  function setBody(md) {
    rawMode = !!md && !Doc.safe(md); bodyEl.hidden = rawMode; rawEl.hidden = $('rawnote').hidden = !rawMode; document.querySelector('.bar').classList.toggle('off', rawMode);
    [].forEach.call(document.querySelectorAll('.bar button'), function (b) { b.disabled = rawMode; });
    if (rawMode) rawEl.value = md; else bodyEl.replaceChildren(Doc.toDom(md)); empty();
  }
  function empty() { bodyEl.classList.toggle('empty', !bodyEl.textContent.trim() && !bodyEl.querySelector('img,li,h2,h3,h4,blockquote')); }
  function grow() { var t = $('title'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
  function open(d, focus) {
    cur = d; if (has(d)) DB.docs[d.id] = d; DB.cur = d.id; $('title').value = d.title; $('keyword').value = d.keyword; $('description').value = d.description; $('slug').value = d.slug; $('tags').value = d.tags.join('、'); $('imageAlt').value = d.imageAlt; $('sub').value = d.sub; $('cover').value = '';
    setBody(d.body); faq(); cover(); grow(); auto(); persist(); draw(); status(); document.body.classList.remove('left', 'right'); dock(); document.querySelector('main').scrollTop = 0; if (focus) $(focus).focus();
  }
  function status() { if (cur.remote && !cur.dirty) say([h('span', null, '已存進後台草稿，還沒上線。'), ' ', prev(), ' ', h('a', { href: '/admin/#/workflow', target: '_blank', rel: 'noopener' }, '到後台發布')]); else if (has(cur)) say(cur.remote ? '有新的修改，還沒存進後台。這台電腦已自動保留。' : '已自動留在這台電腦，還沒存進後台。'); else say(''); }
  function prev() { return h('button', { type: 'button', onClick: function (e) { var b = e.currentTarget; b.disabled = true; b.textContent = '找預覽中…'; S.preview(cur.remote.pr).then(function (u) { b.disabled = false; if (!u) { b.textContent = '預覽還在準備，一兩分鐘後再按'; return; } var a = h('a', { className: 'btn', href: u + '/blog/' + cur.slug + '/', target: '_blank', rel: 'noopener' }, '打開預覽'); b.replaceWith(a); a.focus(); }, function (x) { b.disabled = false; b.textContent = '看預覽'; say(x.message, true); }); } }, '看預覽'); }
  function auto() {   // 分類和網址先填好；你改過就不再動
    if (cur.autoSlug && !cur.remote) { cur.slug = cur.title || cur.keyword ? C.suggestSlug(art(Object.assign({}, cur, { slug: '' })), all(), today()) : ''; $('slug').value = cur.slug; }
    if (cur.autoSub) { var se = index ? C.seriesOf(Object.assign(art(cur), { slug: '' }), live())[0] : null; cur.sub = C.guessSub(art(cur), se && se.topic) || ''; $('sub').value = cur.sub; }
    var miss = [cur.description ? '' : '摘要', cur.sub ? '' : '分類', cur.slug ? '' : '網址', cur.imageData || cur.image ? '' : '封面', cur.tags.length ? '' : '標籤', cur.faq.length ? '' : '常見問題'].filter(Boolean); $('metasum').textContent = miss.length ? '還沒填：' + miss.join('、') : '都填好了';
  }
  function changed() {
    cur.title = $('title').value.replace(/\n/g, ''); cur.keyword = $('keyword').value; cur.description = $('description').value; cur.tags = $('tags').value.split(/[、,，]+/).map(function (x) { return x.trim(); }).filter(Boolean); cur.imageAlt = $('imageAlt').value;
    cur.body = rawMode ? rawEl.value : Doc.toMd(bodyEl); cur.at = Date.now(); cur.dirty = true; if (has(cur)) DB.docs[cur.id] = cur; empty(); grow(); auto(); var ok = persist();
    if (ok) status(); clearTimeout(timer); timer = setTimeout(draw, 500);
  }
  function faq() {
    $('faq').replaceChildren.apply($('faq'), cur.faq.map(function (x, i) { var q = h('input', { 'aria-label': '第 ' + (i + 1) + ' 題問題', placeholder: '客人真的會問的問題' }), a = h('textarea', { rows: '2', 'aria-label': '第 ' + (i + 1) + ' 題回答', placeholder: '2～4 句回答' }); q.value = x.q; a.value = x.a; q.addEventListener('input', function () { x.q = q.value; changed(); }); a.addEventListener('input', function () { x.a = a.value; changed(); }); return h('div', { className: 'qa' }, q, a, h('button', { type: 'button', onClick: function () { cur.faq.splice(i, 1); faq(); changed(); } }, '刪掉這題')); }));
  }
  function cover() { var u = cur.imageData || cur.image; $('coverbox').replaceChildren.apply($('coverbox'), u ? [h('img', { src: u, alt: '目前的封面' }), h('button', { type: 'button', onClick: function () { cur.image = cur.imageData = ''; $('cover').value = ''; cover(); changed(); } }, '拿掉封面')] : []); }

  /* ── 左邊 ── */
  var dot = function (k) { return h('span', { className: 'dot ' + k }); };
  function pick(title, keyword) {   // 開始寫一個題目：已經有稿就打開那份
    var k = C.norm(keyword || title), hit = Object.keys(DB.docs).map(function (x) { return DB.docs[x]; }).filter(function (d) { return C.norm(d.keyword || d.title) === k; })[0], r = remote.filter(function (x) { return x.doc && C.norm(x.doc.keyword || x.doc.title) === k; })[0];
    $('found').hidden = true; if (hit) return open(hit, 'title'); if (r) return openRemote(r); var d = blank(); d.title = title; d.keyword = keyword || ''; open(d, 'title');
  }
  function openRemote(r) { var mine = Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (d) { return d.remote && d.remote.branch === r.branch; })[0]; if (mine && (mine.dirty || mine.remote.sha === r.sha)) return open(mine); var d = mine || blank(), id = d.id; d = Object.assign(blank(), r.doc, { id: id, remote: { branch: r.branch, path: r.path, sha: r.sha, pr: r.pr, isNew: r.isNew }, at: Date.now(), dirty: false }); open(d); }
  function left() {
    var L = [h('button', { type: 'button', className: 'new', onClick: function () { open(blank(), 'title'); } }, '寫新的一篇')], act = live(), docs = Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (d) { return has(d) || d === cur && d.remote; }).sort(function (a, b) { return b.at - a.at; });
    var only = remote.filter(function (r) { return r.doc && !docs.some(function (d) { return d.remote && d.remote.branch === r.branch; }); });
    L.push(h('section', null, h('h2', null, '寫到一半'), docs.length || only.length ? h('ul', null, docs.map(function (d) { return h('li', null, h('button', { type: 'button', className: 'item', 'aria-current': String(d === cur), onClick: function () { open(d); } }, dot('draft'), h('span', { className: 't' }, d.title || d.keyword || '還沒有標題', h('small', null, d.remote ? (d.dirty ? '有修改還沒存' : '在後台草稿') : '只在這台電腦')))); }), only.map(function (r) { return h('li', null, h('button', { type: 'button', className: 'item', onClick: function () { openRemote(r); } }, dot('draft'), h('span', { className: 't' }, r.doc.title || '還沒有標題', h('small', null, '在後台草稿')))); })) : h('p', { className: 'sub' }, '目前沒有。'), remoteState === 'fail' ? h('p', { className: 'sub' }, '後台的草稿暫時讀不到，這台電腦的都在。') : null));
    if (act) {
      var dup = C.seriesIssues(all()), busy = docs.concat(only.map(function (r) { return r.doc; }));
      L.push(h('section', null, h('h2', null, '文章系列'), h('div', { className: 'key sub' }, h('span', null, dot('live'), '已上線'), h('span', null, dot('draft'), '草稿'), h('span', null, dot(''), '還沒寫')), h('p', { className: 'sub' }, dup.length ? h('b', { style: { color: 'var(--must)' } }, '有 ' + dup.length + ' 個題目重複，下面用紅字標出來。') : '題目沒有重複。照這個順序寫，讀的人比較好懂。'),
        C.series(act).map(function (s, si) {
          var mine = s.items.some(function (i) { return isCur(i); }), bad = dup.filter(function (d) { return d.s === si; });
          var det = h('details', { open: editSeries === s.name || (s.name in opened ? opened[s.name] : mine || bad.length > 0) }, h('summary', null, s.name + ' ', h('span', { className: 'sub' }, s.done + '／' + s.items.length))); det.firstChild.addEventListener('click', function () { opened[s.name] = !det.open; });
          det.appendChild(editSeries === s.name ? editor(s, si) : h('div', null, h('ul', { className: 'thread' }, s.items.map(function (i, ii) {
            var b = bad.filter(function (d) { return d.i === ii; })[0], dr = !i.post && busy.some(function (d) { return i.keyword && C.norm(d.keyword) === C.norm(i.keyword); }), note = b ? h('small', { className: 'dup' }, b.why) : i.due && !i.post ? h('small', null, '最好 ' + i.due.slice(5).replace('-', '／') + ' 前上線') : null;
            return h('li', null, i.post ? h('a', { className: 'item', href: i.post.url, target: '_blank', rel: 'noopener' }, dot('live'), h('span', { className: 't' }, i.title, note)) : h('button', { type: 'button', className: 'item', 'aria-current': String(isCur(i)), onClick: function () { pick(i.title, i.keyword); } }, dot(dr ? 'draft' : ''), h('span', { className: 't' }, i.title, note)));
          })), h('button', { type: 'button', style: { margin: '4px 0 12px', fontSize: '14px' }, onClick: function () { editSeries = s.name; left(); } }, '調整順序和題目'))); return det;
        }), DB.series && DB.seriesRemote && DB.seriesRemote.text === JSON.stringify(DB.series) ? h('p', { className: 'sub', style: { marginTop: '10px' } }, '系列的修改已存進後台草稿，發布後網站才會更新。') : DB.series ? h('div', { style: { marginTop: '10px' } }, h('p', { className: 'sub' }, '系列改過了，還沒存進後台。'), h('div', { className: 'row' }, h('button', { type: 'button', className: 'go', onClick: saveSeries }, '存系列'), h('button', { type: 'button', onClick: function () { if (confirm('要放棄這次對系列的修改嗎？')) { DB.series = null; persist(); draw(); } } }, '放棄修改'))) : null));
    } else L.push(h('p', { className: 'sub' }, '文章清單讀不到，請重新整理。'));
    var nav = $('left'), at = nav.scrollTop; nav.replaceChildren.apply(nav, L); nav.scrollTop = at;
  }
  var opened = {}, isCur = function (i) { return !!(cur.keyword.trim() && i.keyword && C.norm(i.keyword) === C.norm(cur.keyword)); };
  function editor(s, si) {
    var data = function () { if (!DB.series) DB.series = JSON.parse(JSON.stringify(index.series)); return DB.series[si].items; }, go = function (f) { f(data()); persist(); draw(); }, inp = h('input', { placeholder: '新題目', 'aria-label': '加一個題目' }), k = h('input', { placeholder: '關鍵字', 'aria-label': '新題目的關鍵字' });
    var f = h('form', null, h('div', { className: 'add' }, inp, k), h('button', { type: 'submit' }, '加進系列')); f.addEventListener('submit', function (e) { e.preventDefault(); if (!inp.value.trim()) return inp.focus(); go(function (a) { a.push({ title: inp.value.trim(), keyword: k.value.trim() || inp.value.trim(), slug: '' }); }); });
    return h('div', null, s.items.map(function (i, n) { var mv = function (d) { return function () { go(function (a) { a.splice(n + d, 0, a.splice(n, 1)[0]); }); }; }; return h('div', { className: 'edit' }, h('span', null, i.title), h('button', { type: 'button', 'aria-label': i.title + ' 往上', disabled: !n, onClick: mv(-1) }, '↑'), h('button', { type: 'button', 'aria-label': i.title + ' 往下', disabled: n === s.items.length - 1, onClick: mv(1) }, '↓'), h('button', { type: 'button', 'aria-label': '移除 ' + i.title, onClick: function () { go(function (a) { a.splice(n, 1); }); } }, '移除')); }), f, h('button', { type: 'button', style: { margin: '8px 0 14px' }, onClick: function () { editSeries = ''; left(); } }, '調整好了'));
  }
  // 欄位照原檔順序，免得每次存都像整份改過
  function order(o, ks, more) { var r = {}; ks.concat(Object.keys(o)).forEach(function (k) { if (k in o) r[k] = k in more ? more[k] : o[k]; }); return r; }
  var flat = function (x) { return JSON.stringify(x.map(function (s) { return [s.name, s.items.map(function (i) { return [i.title, i.keyword || '', i.slug || '', i.due || '']; })]; })); };
  function saveSeries(e) {
    var b = e.currentTarget; if (!S.token()) return login(); b.disabled = true; b.textContent = '存檔中…'; var m = DB.seriesRemote || {};
    S.save({ branch: 'cms/writing/series', path: 'data/writing.json', text: JSON.stringify({ series: DB.series.map(function (s) { return order(s, ['name', 'topic', 'goal', 'items'], { items: s.items.map(function (i) { return order(i, ['title', 'keyword', 'slug', 'due'], {}); }) }); }) }, null, 2) + '\n', message: 'Update 文章系列 “series”', sha: m.sha, started: m.started, mayExist: true, onStart: function () { DB.seriesRemote = { started: true }; persist(); } }).then(function (r) { DB.seriesRemote = { sha: r.sha, started: true, text: JSON.stringify(DB.series) }; persist(); left(); say([h('span', null, '系列已存進後台草稿。'), ' ', h('a', { href: '/admin/#/workflow', target: '_blank', rel: 'noopener' }, '到後台發布'), '，網站才會更新。']); b.disabled = false; b.textContent = '存系列'; }, function (x) { b.disabled = false; b.textContent = '存系列'; say(x.message, true); });
  }

  /* ── 還沒開始寫：可以寫什麼 ── */
  function start() {
    var box = $('start'), on = !cur.body.trim() && !cur.title.trim() && !cur.keyword.trim(); box.hidden = !on || !index; bodyEl.style.display = on && index ? 'none' : ''; document.querySelector('.bar').hidden = on && !!index; if (!on || !index) return;
    box.replaceChildren(h('h2', null, '現在適合寫的'), h('ul', null, C.next(all(), kw, today()).slice(0, 5).map(function (x) { return h('li', { className: 'r' }, h('div', null, h('b', null, x.title), h('div', { className: 'sub' }, x.why.filter(function (w) { return !/簡短提過/.test(w); }).slice(0, 2).join('；') || x.series + '系列')), h('button', { type: 'button', onClick: function () { pick(x.title, x.keyword); } }, '寫這篇')); })),
      h('p', { style: { marginTop: '18px' } }, '有自己的想法，就直接在上面打標題。已經寫好的，按'), h('button', { type: 'button', onClick: importBox }, '匯入文章'));
  }

  /* ── 右邊 ── */
  var FIELD = { title: 'title', 'title-unique': 'title', 'title-len': 'title', 'title-hype': 'title', 'kw-title': 'title', keyword: 'keyword', slug: 'slug', topic: 'sub', description: 'description', 'description-len': 'description', cover: 'cover', 'cover-alt': 'imageAlt', faq: 'addfaq', 'faq-full': 'addfaq', 'faq-dup': 'addfaq', tags: 'tags' };
  function goto(id) {
    document.body.classList.remove('right'); dock(); var f = FIELD[id] || 'body', el = $(f); if (f !== 'body' && $('meta').contains(el)) $('meta').open = true; if (f === 'body' && rawMode) el = rawEl;
    el.scrollIntoView({ block: f === 'body' ? 'start' : 'center' }); el.focus({ preventScroll: true });
    var pat = { hole: /【[^】]*(補|待)[^】]*】/, caiku: /財庫/, words: /注定|一定會|開運|改運/, pii: /09\d{2}[-\s]?\d{3}[-\s]?\d{3}|[\w.+-]+@[\w-]+\.[\w.]+/ }[id]; if (!pat || rawMode) return;
    var w = document.createTreeWalker(bodyEl, 4), n, m; while ((n = w.nextNode())) if ((m = n.nodeValue.match(pat))) { var r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); var s = getSelection(); s.removeAllRanges(); s.addRange(r); n.parentElement.scrollIntoView({ block: 'center' }); break; }
  }
  var keep = {}, fold = function (id, title, kids, on) { var d = h('details', { open: id in keep ? keep[id] : !!on }, h('summary', null, title), h('div', null, kids)); d.firstChild.addEventListener('click', function () { keep[id] = !d.open; }); return d; };
  function hotBox(open) {
    var R = kw && kw.recent, se = C.season(today()), rows = R ? R.words.filter(function (x) { return !x.tool; }).filter(function (x, i, a) { return a.findIndex(function (y) { return C.norm(y.w.replace(/紫微斗數/g, '')) === C.norm(x.w.replace(/紫微斗數/g, '')); }) === i; }).map(function (x) { var c = C.covered(x.w, all()); return { w: x.w.replace(/^紫微斗數 (?=流年)/, ''), c: c }; }).slice(0, 7) : [];
    var chart = h('details', null, h('summary', null, '看 Google 現在的排行')); chart.addEventListener('toggle', function () { if (!chart.open || chart.childNodes.length > 1) return; var q = { comparisonItem: [{ keyword: '紫微斗數', geo: 'TW', time: 'today 3-m' }], category: 0, property: '' }; chart.appendChild(h('iframe', { className: 'wd-chart', title: '近 90 天和紫微斗數一起被搜的字', sandbox: 'allow-scripts allow-same-origin allow-popups', referrerpolicy: 'no-referrer', src: 'https://trends.google.com/trends/embed/explore/RELATED_QUERIES?req=' + encodeURIComponent(JSON.stringify(q)) + '&tz=-480&hl=zh-TW' })); });
    return [fold('hot', '最近大家在搜', [h('ul', null, rows.map(function (x) { return h('li', { className: 'r' }, h('div', null, h('b', null, x.w), h('div', { className: 'sub' }, how(x.c) || '還沒寫')), x.c && x.c.how === '寫過' ? null : h('button', { type: 'button', onClick: function () { start2(x.w); } }, '寫這個')); })), chart, R ? h('p', { className: 'sub' }, '近 90 天和「紫微斗數」一起被搜的字，' + R.date + ' 整理。') : null], open),
      se.length ? fold('season', '快到的日子', h('ul', null, se.map(function (d) { return h('li', { className: 'r' }, h('div', null, h('b', null, d.name), '，還有 ' + d.days + ' 天', h('div', { className: 'sub' }, '適合寫：' + d.about + '。最好提早幾週上線，Google 才來得及找到。'))); })), open) : null];
  }
  function start2(w) { if (!index) return pick('', w); var i = [].concat.apply([], C.series(live()).map(function (s) { return s.items; })).filter(function (x) { return !x.post && x.keyword && C.terms(x.keyword).join() === C.terms(w).join(); })[0]; pick(i ? i.title : '', i ? i.keyword : w); }
  function right() {
    var box = $('right'), at = box.scrollTop, on = has(cur), out = [], n = 0;
    if (!on) { out = hotBox(true); }
    else {
      var a = art(cur), ix = all(), idea = !cur.body.trim(), list = C.check(a, ix), miss = list.filter(function (x) { return !x.ok && !(idea && !/^(title|keyword|kw-title)/.test(x.id)); }), must = miss.filter(function (x) { return x.level === 'must'; }), should = miss.filter(function (x) { return x.level === 'should'; }), ok = list.filter(function (x) { return x.ok; });
      n = must.length; var row = function (x) { return h('li', { className: 'r' }, h('div', null, x.text, ' ', h('span', { className: 'sub' }, x.src)), x.ok ? null : h('button', { type: 'button', 'aria-label': '去補：' + x.text, onClick: function () { goto(x.id); } }, '去補')); };
      var ov = ix ? C.overlap(a, ix).filter(function (o) { return o.level !== 'low'; }).slice(0, 3) : [];
      out.push(h('section', null, h('p', { className: 'sum', role: 'status' }, idea ? '先看題目' : must.length ? '還有 ' + must.length + ' 項要修' : '該有的都有了'), h('p', { className: 'sub' }, idea ? '寫了內文，就會自動檢查整篇。' : '邊寫會自動更新。'), must.length ? h('ul', null, must.map(row)) : null));
      var T = [], ht = C.heat(cur.keyword, kw), rc = C.recent(cur.keyword, kw), sh = C.shorter(cur.keyword, kw);
      if (cur.keyword.trim()) T.push(h('div', { className: 'r' }, rc ? h('span', { className: 'wd-tag hot' }, '近期熱門') : V.heatTag(ht) || h('span', { className: 'wd-tag' }, '熱度'), h('div', null, rc ? '「' + cur.keyword.trim() + '」最近 90 天常被搜。' : ht ? '「' + cur.keyword.trim() + '」' + { hot: '很多人搜。', warm: '有人在搜。', cold: '很少人搜。' }[ht.level] : '「' + cur.keyword.trim() + '」還沒量過，打開下面的圖就知道。', sh && !rc ? h('div', { className: 'sub' }, '單打「' + sh.word + '」的人多很多，標題可以把這個字寫清楚。') : null)), heatNode(cur.keyword.trim()));
      if (!ix) T.push(h('p', { className: 'sub' }, '文章清單讀不到，先不能比對重複。')); else if (ov.length) T.push(h('ul', null, ov.map(function (o) { return h('li', { className: 'r' }, h('span', { className: 'wd-tag ' + (o.level === 'high' ? 'must' : 'should') }, o.level === 'high' ? '重複' : '有點像'), h('div', null, ref(o, ix.posts), h('div', { className: 'sub' }, o.why))); })), h('p', { className: 'sub' }, '回答同一個問題的話，補進那篇通常比另開一篇好。')); else if (cur.title.trim() || cur.keyword.trim()) T.push(h('div', { className: 'r' }, h('span', { className: 'wd-tag ok' }, '沒重複'), h('div', null, '和已上線的文章、草稿都不一樣。')));
      out.push(fold('topic', '題目', T, true));
      if (should.length) out.push(fold('should', '建議 ' + should.length + ' 項', h('ul', null, should.map(row)), !must.length));
      if (ix) { var li = C.linkIdeas(a, live()).out; if (li.length) out.push(fold('link', '可以連的文章', h('ul', null, li.map(function (l) { return h('li', { className: 'r' }, h('div', null, l.title, h('div', { className: 'sub' }, l.tag)), h('button', { type: 'button', onMouseDown: null, onClick: function () { putLink(l); } }, '插入')); })), !idea && !must.length)); }
      if (!idea) { out.push(fold('ask', '發布前問自己', h('ul', null, C.ASK.map(function (q) { return h('li', { className: 'r' }, h('div', null, q[0], ' ', h('span', { className: 'sub' }, q[1]))); })))); out.push(fold('ok', '已經做到的 ' + ok.length + ' 項', h('ul', null, ok.map(row)))); }
      out.push(fold('muse', '請 Muse 先寫草稿', [h('p', null, '指示會要它只用你發過的貼文，缺的地方留【大正補】。寫好後按「匯入文章」貼回來。'), h('button', { type: 'button', onClick: function (e) { V.copy(C.brief(a, ix && live()), e, '已複製，貼給 Muse'); } }, '複製給 Muse 的指示')]));
      out = out.concat(hotBox(false));
      if (has(cur)) out.push(h('p', { style: { marginTop: '18px' } }, h('button', { type: 'button', onClick: remove }, cur.remote ? '從這台電腦移除' : '刪掉這份稿')));
    }
    box.replaceChildren.apply(box, out.filter(Boolean)); box.scrollTop = at; $('dockr').textContent = !on ? '最近熱門' : n ? '提醒（要修 ' + n + '）' : '提醒';
    $('kwheat').replaceChildren.apply($('kwheat'), cur.keyword.trim() ? [C.recent(cur.keyword, kw) ? h('span', { className: 'wd-tag hot' }, '近期熱門') : V.heatTag(C.heat(cur.keyword, kw))].filter(Boolean) : []);
  }
  var charts = {}; function heatNode(k) { return charts[k] || (charts = {}, charts[k] = V.heatChart(k)); }   // 重畫時留著同一張圖，不重新載入
  function remove() { if (!confirm(cur.remote ? '只會從這台電腦移除，後台那份草稿還在。要移除嗎？' : '這份稿只在這台電腦，刪掉就找不回來。要刪嗎？')) return; delete DB.docs[cur.id]; open(blank()); }
  var sel = null; document.addEventListener('selectionchange', function () { var s = getSelection(); if (s.rangeCount && bodyEl.contains(s.anchorNode)) sel = s.getRangeAt(0).cloneRange(); });
  function caret() { var s = getSelection(); if (document.activeElement === bodyEl && s.rangeCount && bodyEl.contains(s.anchorNode)) return; bodyEl.focus(); s = getSelection(); if (sel && bodyEl.contains(sel.startContainer)) { s.removeAllRanges(); s.addRange(sel); } else { s.selectAllChildren(bodyEl); s.collapseToEnd(); } }
  // 換成列點或標題後，瀏覽器有時會把游標丟回行首；照字數放回原位
  function hold(run) {
    var s = getSelection(), n = s.focusNode, el = n && (n.nodeType === 1 ? n : n.parentElement), blk = el && el.closest('#body p,#body li,#body h2,#body h3,#body h4,#body div'), len = function (root) { var r = document.createRange(); r.selectNodeContents(root); r.setEnd(s.focusNode, s.focusOffset); return r.toString().length; };
    var back = s.isCollapsed && blk && len(blk) > 0 ? len(bodyEl) : -1; run(); if (back < 0) return;
    var w = document.createTreeWalker(bodyEl, 4), t, sum = 0; while ((t = w.nextNode())) { if (sum + t.length >= back) { s.collapse(t, back - sum); return; } sum += t.length; }
  }
  function html(md) { var d = document.createElement('div'); d.appendChild(Doc.toDom(md)); return d; }
  function putLink(l) { var md = '[' + l.title.replace(/([\[\]])/g, '\\$1') + '](' + l.url + ')'; if (rawMode) { rawEl.setRangeText(md, rawEl.selectionStart, rawEl.selectionEnd, 'end'); return changed(); } caret(); document.execCommand('insertHTML', false, html(md).firstChild.innerHTML); changed(); document.body.classList.remove('right'); dock(); }
  function draw() { left(); start(); right(); $('count').textContent = cur.body ? Array.from(cur.body.replace(/\]\([^)]*\)/g, '').replace(/[\s#*>\[\]\-]/g, '')).length.toLocaleString() + ' 字' : ''; }

  /* ── 查詢 ── */
  function drafted(k) { var n = C.norm(k); return !!n && (Object.keys(DB.docs).some(function (x) { return C.norm(DB.docs[x].keyword) === n; }) || remote.some(function (x) { return x.doc && C.norm(x.doc.keyword) === n; })); }
  function find() {
    var q = $('q').value.trim(), box = $('found'); if (!q) { box.hidden = true; return; } box.hidden = false;
    var ts = C.terms(q), posts = index ? index.posts.filter(function (p) { var t = C.norm([p.title, p.keyword].concat(p.headings || []).join(' ')); return ts.every(function (x) { return t.indexOf(x) >= 0; }); }).slice(0, 4) : [], plan = index ? [].concat.apply([], C.series(live()).map(function (s) { return s.items.filter(function (i) { return !i.post && ts.every(function (x) { return C.norm(i.title + i.keyword).indexOf(x) >= 0; }); }).map(function (i) { return Object.assign({ s: s.name }, i); }); })).slice(0, 3) : [];
    var t = C.heat(q, kw), rc = C.recent(q, kw), c = index ? C.covered(q, all()) : null, more = h('div', null, h('button', { type: 'button', onClick: function () { sug(q, more); } }, '看大家接著搜什麼'));
    box.replaceChildren.apply(box, [h('div', { className: 'r', style: { borderTop: '0' } }, rc ? h('span', { className: 'wd-tag hot' }, '近期熱門') : V.heatTag(t), h('div', null, h('b', null, q), h('div', { className: 'sub' }, how(c) || '還沒寫過')), h('button', { type: 'button', onClick: function () { start2(q); } }, '寫這個')),
      posts.length ? h('ul', null, posts.map(function (p) { return h('li', { className: 'r' }, h('span', { className: 'wd-tag' }, '已上線'), h('div', null, h('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.title))); })) : null, plan.length ? h('ul', null, plan.map(function (i) { return h('li', { className: 'r' }, h('span', { className: 'wd-tag' }, drafted(i.keyword) ? '草稿' : '還沒寫'), h('div', null, i.title, h('div', { className: 'sub' }, i.s + '系列')), h('button', { type: 'button', onClick: function () { pick(i.title, i.keyword); } }, '寫這篇')); })) : null, V.heatChart(q), more].filter(Boolean));
  }
  function how(c) { return !c ? '' : c.post.how ? '有草稿了' : c.how === '寫過' ? '寫過了' : '其他文章提過'; }
  function sug(q, box) { box.replaceChildren(h('p', { className: 'sub' }, '查詢中…')); V.ask(q).then(function (ws) { ws = ws.filter(function (w) { return C.norm(w) !== C.norm(q); }); box.replaceChildren(ws.length ? V.more(ws.map(function (w) { var c = index ? C.covered(w, all()) : null; return h('li', { className: 'r' }, V.heatTag(C.heat(w, kw)), h('div', null, w, c ? h('div', { className: 'sub' }, how(c)) : null), h('button', { type: 'button', onClick: function () { start2(w); } }, '寫這個')); }), 6) : h('p', { className: 'sub' }, 'Google 沒有相關的建議，換短一點的字試試。')); }, function () { box.replaceChildren(h('p', { className: 'sub' }, '現在問不到 Google 的建議，', h('a', { href: 'https://www.google.com/search?hl=zh-TW&gl=tw&q=' + encodeURIComponent(q), target: '_blank', rel: 'noopener noreferrer' }, '直接去 Google 看'), '。')); }); }

  /* ── 匯入 ── */
  function importBox() { $('paste').replaceChildren(); $('file').value = ''; $('box').showModal(); $('paste').focus(); }
  function bring(text) {
    if (!text.trim()) { $('paste').focus(); return; } var x = fromText(text), d = has(cur) ? blank() : cur; fill(d, x.p); d.front = null; if (d.slug && index && index.posts.some(function (p) { return p.slug === d.slug; })) { d.slug = ''; d.autoSlug = true; }
    d.at = Date.now(); d.dirty = true; if ($('box').open) $('box').close(); open(d); say('匯入好了，右邊是檢查結果。'); if (window.innerWidth <= 860) { document.body.classList.add('right'); dock(); }
  }
  var clip = function (e) { var t = e.clipboardData, ht = t.getData('text/html'), tx = t.getData('text/plain'); if (/^\s*(---\n|```)/.test(tx) || (/^#{1,3}\s/m.test(tx) && !/<h[1-6]/i.test(ht))) return tx; return ht ? Doc.fromHtml(ht) : tx; };   // 本來就是 Markdown 就照原文

  /* ── 存檔 ── */
  function login() { say([h('span', null, '要先登入後台才能存。'), ' ', h('a', { href: '/admin/', target: '_blank', rel: 'noopener' }, '開後台登入'), '，登入後回到這裡再按一次。內容都還在。'], true); }
  function store() {
    if (!has(cur)) { $('title').focus(); return say('還沒有內容可以存。', true); }
    var a = art(cur), stop = C.check(a, index).filter(function (x) { return !x.ok && /^(title|slug|pii|hidden)$/.test(x.id); })[0];
    if (stop) { say('先處理這一項才能存：' + stop.text, true); goto(stop.id); return; } if (!S.token()) return login();
    var d = cur, was = JSON.stringify([d.body, d.title]), im = [], B = [$('save'), $('save2')]; B.forEach(function (b) { b.disabled = true; b.textContent = '存檔中…'; });
    if (d.imageData) { if (!d.image || !d.remote || d.coverNew) { d.image = '/images/uploads/' + d.slug + '-cover-' + Date.now().toString(36) + '.jpg'; d.coverNew = false; } im.push({ path: 'static' + d.image, b64: d.imageData.split(',')[1] }); }
    var R = d.remote || { branch: 'cms/blog/' + d.slug, path: 'content/blog/' + d.slug + '.md' };
    S.save({ branch: R.branch, path: R.path, sha: R.sha, started: d.started === R.branch, mayExist: R.isNew === false, images: im, text: toFile(d), message: (R.pr ? 'Update' : 'Create') + ' 部落格文章 “' + d.slug + '”', onStart: function () { d.started = R.branch; persist(); } }).then(function (r) {
      d.remote = { branch: r.branch, path: r.path, sha: r.sha, pr: r.pr, isNew: R.isNew }; d.dirty = was !== JSON.stringify([d.body, d.title]); d.autoSlug = false; persist(); if (d === cur) status(); draw();
    }, function (x) { if (x.code === 'login') login(); else if (x.code === 'newer') clash(d); else say(x.message, true); }).then(function () { B.forEach(function (b) { b.disabled = false; b.textContent = '存成草稿'; }); });
  }
  // 後台那份比較新：兩份都留著，你自己對照
  function clash(d) { say([h('span', null, '後台那份比較新，所以沒有存。'), ' ', h('button', { type: 'button', onClick: function (e) { e.currentTarget.disabled = true; readDrafts().then(function () { var r = remote.filter(function (x) { return d.remote && x.branch === d.remote.branch; })[0]; if (!r) return say('後台找不到這份草稿了，可能已經發布或刪除。這台電腦的還在。', true); d.remote = null; d.front = null; d.title += '（這台電腦的版本）'; d.dirty = true; persist(); openRemote(r); say('已打開後台那份。你剛剛改的那份也留著，在左邊「寫到一半」。'); }, function (x) { say(x.message, true); }); } }, '打開後台那份來對照')], true); }
  function readDrafts() { return S.drafts().then(function (rs) { remote = rs.map(function (x) { return Object.assign(x, { doc: fromDraft(x.text) }); }); remoteState = 'ok'; }); }
  function dock() { [].forEach.call(document.querySelectorAll('.dock [data-side]'), function (b) { b.setAttribute('aria-expanded', String(document.body.classList.contains(b.dataset.side))); }); }

  /* ── 接上按鈕 ── */
  var subs = $('sub'); subs.appendChild(h('option', { value: '' }, '選一個分類'));
  $('import').addEventListener('click', importBox); $('cancel').addEventListener('click', function () { $('box').close(); }); $('doimport').addEventListener('click', function () { bring($('paste').dataset.md || Doc.toMd($('paste')) || ''); });
  $('paste').addEventListener('paste', function (e) { e.preventDefault(); var md = clip(e); this.dataset.md = md; this.textContent = md; this.style.whiteSpace = 'pre-wrap'; }); $('paste').addEventListener('input', function () { delete this.dataset.md; var s = this.innerText; if (s.trim()) this.dataset.md = s; });
  $('file').addEventListener('change', function () { var f = this.files[0]; if (f) f.text().then(bring); });
  ['title', 'keyword', 'description', 'tags', 'imageAlt', 'raw'].forEach(function (id) { $(id).addEventListener('input', changed); }); bodyEl.addEventListener('input', function (e) { if (e.inputType === 'insertParagraph' && document.queryCommandState('bold') && !/^H/.test(String(getSelection().anchorNode.parentElement.nodeName))) document.execCommand('bold'); changed(); });   // 換行後不要一直粗體
  $('title').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('keyword').focus(); } });
  $('slug').addEventListener('input', function () { cur.slug = this.value.trim(); cur.autoSlug = false; changed(); }); subs.addEventListener('change', function () { cur.sub = this.value; cur.autoSub = false; changed(); });
  $('addfaq').addEventListener('click', function () { cur.faq.push({ q: '', a: '' }); faq(); changed(); $('faq').lastChild.querySelector('input').focus(); });
  $('cover').addEventListener('change', function () { var f = this.files[0]; if (!f) return; createImageBitmap(f).then(function (b) { var k = Math.min(1, 1600 / b.width), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); cur.imageData = c.toDataURL('image/jpeg', 0.84); cur.coverNew = true; cover(); changed(); }, function () { say('這張圖讀不到，請換 JPG 或 PNG。', true); }); });
  bodyEl.addEventListener('paste', function (e) { e.preventDefault(); var md = clip(e); if (!md) return; if (!cur.body.trim() && Array.from(md).length > 200) { var keepT = cur.title, x = fromText(md); fill(cur, x.p); if (keepT.trim()) cur.title = keepT; cur.dirty = true; return open(cur); } if (!/\n/.test(md.trim())) return document.execCommand('insertHTML', false, (html(md.trim()).firstChild || document.createElement('p')).innerHTML); document.execCommand('insertHTML', false, html(md).innerHTML); });
  bodyEl.addEventListener('drop', function (e) { e.preventDefault(); });
  document.execCommand('defaultParagraphSeparator', false, 'p');
  [].forEach.call(document.querySelectorAll('.bar button'), function (b) { b.addEventListener('mousedown', function (e) { e.preventDefault(); }); b.addEventListener('click', function () {
    caret(); var c = b.dataset.c, now = String(document.queryCommandValue('formatBlock')).toLowerCase(), X = function (x, v) { document.execCommand(x, false, v); };
    if (c === 'b') X('bold'); else hold(function () { if (c === 'h2' || c === 'h3') X('formatBlock', now === c ? 'p' : c); else if (c === 'q') X(now === 'blockquote' || (getSelection().anchorNode.parentElement.closest('#body blockquote')) ? 'outdent' : 'formatBlock', 'blockquote'); else if (c === 'ul') X('insertUnorderedList'); });
    if (c === 'a') { var s = getSelection().toString(), u = prompt('要連到哪裡？貼上網址，自己的文章用 /blog/ 開頭。', ''); if (!u) return; u = u.trim().replace(/^https?:\/\/(www\.)?starrygoat\.com(?=\/)/, ''); if (!/^(https?:\/\/|\/)/.test(u)) return say('網址要用 https:// 或 / 開頭。', true); if (s) X('createLink', u); else { var a = document.createElement('a'); a.href = u; a.setAttribute('href', u); a.textContent = u; X('insertHTML', a.outerHTML); } }
    changed(); }); });
  $('q').addEventListener('input', function () { clearTimeout(this._t); this._t = setTimeout(find, 200); }); $('q').addEventListener('focus', find); $('find').addEventListener('submit', function (e) { e.preventDefault(); find(); });
  document.addEventListener('pointerdown', function (e) { if (!$('find').contains(e.target)) $('found').hidden = true; if (window.innerWidth <= 1180 && e.target.closest('main')) { document.body.classList.remove('left', 'right'); dock(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { $('found').hidden = true; document.body.classList.remove('left', 'right'); dock(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); store(); } });
  $('save').addEventListener('click', store); $('save2').addEventListener('click', store);
  [].forEach.call(document.querySelectorAll('.dock [data-side]'), function (b) { b.addEventListener('click', function () { var s = b.dataset.side, on = document.body.classList.contains(s); document.body.classList.remove('left', 'right'); if (!on) document.body.classList.add(s); dock(); }); });
  window.addEventListener('storage', function (e) { if (e.key === KEY && e.newValue) say('你在另一個分頁也開著工作台，請只用一個，免得互相蓋掉。', true); });

  cur = (DB.cur && DB.docs[DB.cur]) || blank();
  Promise.all([V.load().catch(function () { return null; }), V.loadKw()]).then(function (r) {
    index = r[0]; kw = r[1]; if (index) Object.keys(C.TOPIC).forEach(function (t) { subs.appendChild(h('optgroup', { label: C.TOPIC[t] }, index.subtopics.filter(function (s) { return s.topic === t; }).map(function (s) { return h('option', { value: s.slug }, s.title); }))); });
    if (index && DB.series && flat(DB.series) === flat(index.series)) { DB.series = null; DB.seriesRemote = null; }   // 已經發布了
    open(cur);
    return readDrafts().then(draw, function () { remoteState = 'fail'; draw(); });
  });
})();
