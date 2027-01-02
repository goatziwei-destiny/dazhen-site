/* 寫作工作台主畫面。一次開一篇：左邊選文章、中間寫、右邊自動提醒；內容先留在這台電腦，存成草稿才進後台，按「發布上線」並確認後才會上網站。 */
(function () {
  'use strict';
  var C = window.WritingCore, V = window.WritingView, Doc = window.WritingDoc, S = window.WritingSave, P = window.WritingPlan, X = window.WritingFix, G = window.WritingCharts, Y = window.jsyaml, h = V.el, $ = function (id) { return document.getElementById(id); };
  var KEY = 'dazhen-desk', YO = { schema: Y.JSON_SCHEMA }, yload = function (t) { return Y.load(t, YO); };
  var index = null, kw = null, remote = [], remoteState = 'load', DB, cur, timer, editSeries = '', rawMode = false, writing = false, plan = null, gsc = { state: 'load' };
  var today = function () { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  // 兩個分頁：mine 是這一頁最後讀到或寫進去的樣子，對不上就是別的分頁改過，這一頁停手，不蓋掉
  var mine = null, stale = false, HERE = 'dazhen-desk-here';
  try { mine = localStorage.getItem(KEY); DB = JSON.parse(mine); } catch (e) { DB = null; } if (!DB || !DB.docs) DB = { cur: '', docs: {}, series: null };
  (function () { try { var o = JSON.parse(localStorage.getItem('dazhen-writing-draft') || 'null'); if (o && (o.title || o.body)) { var d = blank(); d.title = o.title || ''; d.keyword = o.keyword || ''; d.description = o.description || ''; d.body = o.body || ''; DB.docs[d.id] = d; DB.cur = d.id; } localStorage.removeItem('dazhen-writing-draft'); } catch (e) { /* 沒有舊稿 */ } })();
  function blank() { return { id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: '', keyword: '', description: '', body: '', slug: '', sub: '', tags: [], faq: [], image: '', imageAlt: '', imageData: '', autoSlug: true, autoSub: true, at: 0, remote: null, front: null, dirty: false }; }
  var has = function (d) { return !!(d.title.trim() || d.body.trim() || d.keyword.trim() || d.description.trim()); };
  function persist() { if (DB.trash) DB.trash = trash(); clearTimeout(syT); if (syOn()) syT = setTimeout(sync, 6000); return local(); }
  function local() { if (behind()) { halt(); return false; } try { var t = JSON.stringify(DB); localStorage.setItem(KEY, t); mine = t; return true; } catch (e) { say('這台電腦的瀏覽器存不下了，請先按「存成草稿」。', true); return false; } }
  // 別的分頁寫過：它改的和我改的不是同一篇，就合在一起；同一篇兩邊都有份，這一頁停手
  function behind() {
    var t, O, N; if (stale) return true; try { t = localStorage.getItem(KEY); if (t === null || t === mine) return false; N = JSON.parse(t); O = JSON.parse(mine) || {}; } catch (e) { return false; } if (!N || !N.docs) return false;
    var j = JSON.stringify, od = O.docs || {}, take = [], all1 = {}; [od, N.docs, DB.docs].forEach(function (D) { Object.keys(D).forEach(function (k) { all1[k] = 1; }); });
    Object.keys(all1).forEach(function (k) { var o = j(od[k]), n = j(N.docs[k]), m = j(DB.docs[k]); if (o === n || n === m) return; if (m !== o || (cur && cur.id === k)) stale = true; else take.push(k); }); if (stale) return true;
    take.forEach(function (k) { if (N.docs[k]) DB.docs[k] = N.docs[k]; else delete DB.docs[k]; }); Object.keys(N).concat(Object.keys(O)).forEach(function (k) { if (k !== 'docs' && k !== 'cur' && j(DB[k]) === j(O[k])) { if (k in N) DB[k] = N[k]; else delete DB[k]; } }); mine = t; return false;
  }
  function halt() {   // 沒開視窗就自己換成最新的；有開視窗（可能貼了東西）先問
    if (document.hidden || $('halt').open) return; if (!document.querySelector('dialog[open]') && !document.hasFocus()) return fresh1(); $('halt').showModal();
  }
  function fresh1() { try { sessionStorage.setItem(HERE, cur ? cur.id : ''); } catch (e) { /* 打開最近那一篇就好 */ } location.reload(); }
  function say(t, bad) { var s = $('state'); s.replaceChildren.apply(s, [].concat(t)); s.style.color = bad ? 'var(--must)' : ''; }

  /* ── 文章 ⇄ 檢查用格式 ── */
  function art(d) { return { title: d.title, slug: d.slug, description: d.description, body: d.body, topics: d.sub ? [d.sub.split('-')[0]] : [], subtopics: d.sub ? [d.sub] : [], tags: d.tags, faq: d.faq, image: d.imageData || d.image, imageAlt: d.imageAlt, seo: { keyword: d.keyword }, passed: d.passed }; }
  function toFile(d) {
    var f = Object.assign({}, d.front || {}), seo = Object.assign({}, f.seo || {});
    var topic = d.sub.split('-')[0], keep = [].concat(f.topics || []);
    f.title = d.title.trim(); f.slug = d.slug; f.date = f.date || today(); f.topics = keep[0] === topic ? keep : topic ? [topic] : []; f.subtopics = [].concat(f.subtopics || [])[0] === d.sub ? f.subtopics : d.sub ? [d.sub] : [];
    f.description = d.description.trim(); f.image = d.image; f.imageAlt = d.imageAlt.trim(); f.tags = d.tags; f.faq = d.faq.filter(function (x) { return x.q.trim() || x.a.trim(); });
    if (f.featured === undefined) f.featured = false; if (f.draft === undefined) f.draft = false;
    if (d.upd) f.lastmod = today(); if (d.keyword.trim()) seo.keyword = d.keyword.trim(); else delete seo.keyword; f.seo = seo;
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
    [].forEach.call(document.querySelectorAll('.bar [data-c]'), function (b) { b.disabled = rawMode; });
    if (rawMode) rawEl.value = md; else bodyEl.replaceChildren(Doc.toDom(md)); empty();
  }
  function empty() { bodyEl.classList.toggle('empty', !bodyEl.textContent.trim() && !bodyEl.querySelector('img,li,h2,h3,h4,blockquote')); }
  // 寫作提醒：標在稿紙上，不會存進文章。「整理一下」這類標題不用
  function tips() { var on = !DB.notips; document.body.classList.toggle('tipson', on); $('tipon').setAttribute('aria-pressed', String(on)); [].forEach.call(bodyEl.children, function (n, i) { n.classList.toggle('t0', i === 0 && /^(P|DIV)$/.test(n.nodeName)); n.classList.toggle('t2', n.nodeName === 'H2' && !C.WRAP.test(n.textContent)); if (!n.className) n.removeAttribute('class'); }); }
  function grow() { var t = $('title'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
  function open(d, focus) {
    var new1 = d.ai && !d.ai.seen; if (new1) d.ai.seen = true; if (d !== cur) fix = null; cur = d; plan = null; writing = has(d); if (has(d) && !(isLive(d) && !d.dirty)) DB.docs[d.id] = d; DB.cur = d.id; $('title').value = d.title; $('keyword').value = d.keyword; $('description').value = d.description; $('slug').value = d.slug; $('tags').value = d.tags.join('、'); $('imageAlt').value = d.imageAlt; $('sub').value = d.sub; $('cover').value = ''; $('slug').readOnly = !!(d.remote && d.remote.isNew === false); $('updbox').hidden = !$('slug').readOnly; $('upd').checked = !!d.upd;
    shown = d; setBody(d.body); tips(); lead(); faq(); cover(); grow(); auto(); persist(); draw(); status(); document.body.classList.remove('left', 'right'); dock(); document.querySelector('main').scrollTop = 0; if (focus) $(focus).focus(); if (new1) fromAi(d);
  }
  var shown = null;
  /* ── 自動備份 ──
   * 還沒存進後台的稿子，自動留一份在大正自己的資料庫（functions/api/cms/link.js 的 docs、put、drop），換電腦、清瀏覽器都還在；AI 交的新稿也從那裡來。
   * 正本是後台草稿（GitHub）。存進後台、發布或刪掉以後，備份就一起清掉。DB.sync 記每份稿上次備份的版本 r 和樣子 s。 */
  var syT, syBusy = false, syBad = '';
  function syOn() { return typeof link !== 'undefined' && link.state === 'ok' && !link.demo && !!S.token() && !S.expired; }
  function flat1(v) { return v && typeof v === 'object' ? Array.isArray(v) ? '[' + v.map(flat1).join() + ']' : '{' + Object.keys(v).sort().filter(function (k) { return v[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + flat1(v[k]); }).join() + '}' : JSON.stringify(v === undefined ? null : v); }
  function sum(d) { var t = flat1(Object.assign({}, d, { at: 0 })), n = 5381; for (var i = 0; i < t.length; i++) n = (n * 33 ^ t.charCodeAt(i)) >>> 0; return n.toString(36) + '.' + t.length; }
  var loose = function (d) { return has(d) && !d.demo && (d.dirty || !d.remote); };   // 還沒存進後台的
  var backed = function (d) { var b = (DB.sync || {})[d.id]; return !!b && syOn() && b.s === sum(d); };
  function sync() {
    clearTimeout(syT); if (syBusy || !syOn() || behind()) return; syBusy = true; var B = DB.sync = DB.sync || {}, have = {}, seen = {}, news = [], drew = false, shut = false, was = syBad; syBad = '';
    Object.keys(B).forEach(function (k) { have[k] = B[k].r; });
    var bad = function (r) { syBad = r.error || 'net'; if (syBad === 'login') link.state = 'login'; };
    S.link({ do: 'docs', have: have }).then(function (r) {
      if (!r.docs) return bad(r); var modal = !!document.querySelector('dialog[open]');
      r.docs.forEach(function (x) {
        seen[x.id] = 1; var L = DB.docs[x.id], b = B[x.id];
        if (x.gone) { if (!b) return; if (L && b.s === sum(L) && loose(L)) { if (L === cur && modal) return; delete DB.docs[x.id]; if (L === cur) shut = true; drew = true; } delete B[x.id]; return; }   // 在別台存進後台或刪掉了；這台有新修改就留著，等下重新備份
        if (!x.doc) return; var d = Object.assign(blank(), x.doc, { id: x.id }), ds = sum(d);
        if (L && sum(L) === ds) { B[x.id] = { r: x.rev, s: ds }; return; }
        if (L && !(b && b.s === sum(L))) {   // 兩台都改過：兩份都留
          var c = Object.assign(d, { id: blank().id, title: d.title + '（另一台的版本）', remote: null, front: null, dirty: true }); DB.docs[c.id] = c; B[x.id] = { r: x.rev, s: '' }; drew = true; say('這篇在另一台也改過，兩份都留著，在左邊「寫到一半」。', true); return;
        }
        if (L === cur && L && modal) return;
        var twin = !L && d.remote && Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (o) { return o.remote && o.remote.branch === d.remote.branch && !loose(o); })[0];   // 同一份草稿，這台是沒改過的舊樣子
        if (twin) { if (twin === cur && modal) return; delete DB.docs[twin.id]; if (twin === cur) cur = d; }
        DB.docs[x.id] = d; B[x.id] = { r: x.rev, s: ds }; drew = true; if (L && L === cur) cur = d; else if (d.ai && !d.ai.seen) news.push(d);
      });
      Object.keys(B).forEach(function (k) { if (!seen[k]) delete B[k]; });
      if (shut) { shut = false; open(blank()); say('這篇在另一台存進後台或刪掉了，所以這裡收起來了。'); } else if (cur !== shown) open(cur);   // 畫面要馬上跟著換，不然接著打字會把舊的寫回去
      var jobs = Object.keys(B).filter(function (k) { return !DB.docs[k] || !loose(DB.docs[k]); }).map(function (k) { return function () { return S.link({ do: 'drop', id: k, rev: B[k].r }).then(function (y) { if (y.ok) delete B[k]; else if (!y.clash) bad(y); }); }; });
      Object.keys(DB.docs).forEach(function (k) { var d = DB.docs[k], s = sum(d); if (!loose(d) || (B[k] && B[k].s === s)) return; jobs.push(function () { return S.link({ do: 'put', id: k, rev: B[k] ? B[k].r : 0, doc: slim(d) }).then(function (y) { if (y.rev) { B[k] = { r: y.rev, s: s }; drew = true; } else if (!y.clash) bad(y); }); }); });
      return jobs.reduce(function (p, j) { return p.then(j); }, Promise.resolve());
    }).catch(function () { syBad = 'net'; }).then(function () {
      syBusy = false; local(); if (drew || was !== syBad) { left(); start(); }
      if (news.length) arrived(news); clearTimeout(syT); if (syOn() && !document.hidden) syT = setTimeout(sync, 30000);
    });
  }
  function slim(d) { return JSON.stringify(d).length > 1400000 ? Object.assign({}, d, { imageData: '' }) : d; }   // 封面太大就只備份文字
  var from1 = '', HELP = '幫我寫';
  function arrived(L) {
    var d = L[0], o = DB.docs[from1], k = o ? C.norm(o.keyword || o.title) : ''; if ($('ai').open && $('aih').textContent === HELP) { aiClose(); if (plan) { plan = null; draw(); } }
    if (k && fresh(o) && !o.description && !o.image && !o.imageData && !o.tags.length && !o.faq.some(function (x) { return x.a.trim() || (!o.skel && x.q.trim()); }) && !(o.lead && Object.keys(o.lead.n || {}).some(function (x) { return o.lead.n[x]; }))) {   // 從空稿紙按的：寫好就換成這篇，不留一張空的
      var m = L.filter(function (x) { return x !== o && C.norm(x.title + x.keyword).indexOf(k) >= 0; })[0]; if (m) { from1 = ''; delete DB.docs[o.id]; if (o === cur) return open(m); persist(); left(); }
    }
    if (!$('start').hidden && !plan) return;   // 首頁上面已經有了
    say([h('span', null, d.ai.by + ' 寫好了〈' + (d.title || '還沒有標題') + '〉。'), ' ', h('button', { type: 'button', className: 'go', onClick: function () { open(d); } }, '打開來看')]);
  }
  // 第一次打開 AI 寫的稿：先說哪裡要自己補
  function fromAi(d) {
    var n = C.holes(art(d)).filter(function (x) { return x.cell.k === 'body' || x.cell.k === 'faq'; }).length, N = d.ai.notes || [];
    aiShow(d.ai.by + ' 寫好的初稿', [d.demo ? h('p', null, h('span', { className: 'wd-tag should demo' }, '示範，不是真的文章')) : null, h('p', null, n ? '寫好了。有 ' + n + ' 個地方要靠你的經驗，AI 整理成 ' + n + ' 題問你。一次答完，它會補進文章，順便校正錯字。' : '沒有留【大正補】，請看看有沒有你沒說過的話。'), N.length ? h('div', { className: 'note' }, h('b', null, '它要你留意的'), h('ul', { className: 'how' }, N.map(function (x) { return h('li', null, x); }))) : null, h('div', { className: 'row foot2' }, n ? h('button', { type: 'button', className: 'go', onClick: fillAll }, '回答這 ' + n + ' 題') : '', h('button', { type: 'button', className: n ? '' : 'go', onClick: aiClose }, n ? '先看稿' : '開始看稿'), h('button', { type: 'button', onClick: function () { aiClose(); review(); } }, '先看檢查結果'))]);
    if (!$('ai').open) $('ai').showModal();
  }
  var isLive = function (d) { return !!(d.remote && d.remote.live && !d.remote.pr); };
  // 把已上線的文章拉出來改：先看後台或這台電腦有沒有改到一半的
  function openLive(p) {
    $('found').hidden = true; var path = 'content/blog/' + p.file, mine = Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (d) { return d.remote && d.remote.path === path; })[0], r = remote.filter(function (x) { return x.path === path; })[0];
    if (mine) return open(mine); if (r) return openRemote(r); say('正在拉出〈' + p.title + '〉…');
    return S.read(path).then(function (x) { var d = fromDraft(x.text); if (!d) return say('這篇的格式比較特別，工作台打不開，請到後台改。', true); d.slug = d.slug || p.slug; d.remote = { branch: 'cms/blog/' + p.file.replace(/\.md$/, ''), path: path, sha: x.sha, pr: 0, isNew: false, live: true }; proofed(d); open(d); }, function (e) { oops(e, function () { openLive(p); }); });
  }
  var bySlug = function (s) { return index ? index.posts.filter(function (p) { return p.slug === s; })[0] : null; };
  var edit = function (s, t) { var p = bySlug(s); return p ? h('button', { type: 'button', 'aria-label': '拉出來改：' + p.title, onClick: function () { openLive(p); } }, t || '拉出來改') : null; };
  function status() { if (isLive(cur) && !cur.dirty) return say([h('span', null, '這是已上線的文章，直接改就好。存成草稿並發布後，網站才會變。'), ' ', h('a', { href: '/blog/' + cur.slug + '/', target: '_blank', rel: 'noopener' }, '看現在的樣子')]); if (cur.remote && !cur.dirty) say([h('span', null, '已存成草稿，還沒上線。'), ' ', prev(), ' ', pubBtn()]); else if (has(cur)) say(isLive(cur) ? '有修改，還沒存進後台。網站上的文章還沒變。' : cur.remote ? '有新的修改，還沒存進後台。' + (syOn() ? '會自動備份。' : '這台電腦已自動保留。') : syOn() ? '會自動備份，還沒存進後台。' : '已自動留在這台電腦，還沒存進後台。'); else say(''); }
  function prev() { return h('button', { type: 'button', onClick: function (e) { var b = e.currentTarget; b.disabled = true; b.textContent = '找預覽中…'; S.preview(cur.remote.pr).then(function (u) { b.disabled = false; if (!u) { b.textContent = '預覽還在準備，一兩分鐘後再按'; return; } var a = h('a', { className: 'btn', href: u + '/blog/' + cur.slug + '/', target: '_blank', rel: 'noopener' }, '打開預覽'); b.replaceWith(a); a.focus(); }, function (x) { b.disabled = false; b.textContent = '看預覽'; oops(x, status); }); } }, '看預覽'); }
  // 發布：就在這裡按，不用再到後台。必修沒改完、有新修改沒存，都不能發布
  function pubBtn() { return h('button', { type: 'button', className: 'go', onClick: function () { review(); } }, '檢查後發布'); }
  // 每次發布都從檢查視窗按：必修要改完，7 條也要一條一條看過
  var unread = function (d) { var k = d.read || {}; return C.read(art(d)).filter(function (x) { return k[x.id] !== x.key; }); };
  /* 錯字校正：同音字、打錯的字要 AI 讀過才找得到。d.proof.seen 記每一格看過的樣子，改到哪一格就只有那一格要再看；d.proof.skip 是大正說這次先跳過時，整篇的樣子 */
  var whole = function (L) { return C.hash(L.map(function (x) { return x.key; }).join()); };
  function unproofed(d) { var L = C.pieces(art(d)), p = d.proof || {}, k = p.seen || {}; return p.skip && p.skip === whole(L) ? [] : L.filter(function (x) { return !k[x.key]; }); }
  function proofed(d, keys) { var was = (d.proof || {}).seen || {}, k = Object.keys(was).length > 600 ? {} : Object.assign({}, was); C.pieces(art(d)).forEach(function (x) { if (!keys || was[x.key]) k[x.key] = 1; }); d.proof = { seen: Object.assign(k, keys) }; }   // keys 沒給就是整篇都看過。以前看過的也留著，按復原才不用重來
  // 網址代稱已經是別篇上線文章的
  var taken = function (d) { var p = bySlug(d.slug); return p && !(d.remote && d.remote.path === 'content/blog/' + p.file) ? p : null; };
  function slugStop(d) { var p = taken(d); if (!p) return false; say('網址代稱「' + d.slug + '」已經是〈' + p.title + '〉在用，請換一個。', true); goto('slug'); return true; }
  function publish(anyway) {
    if (!index) return say('網站的文章清單還沒讀到，檢查不完整，先不要發布。請重新整理再試。', true);
    var d = cur; anyway = anyway === true; if (slugStop(d)) return; if (C.check(art(d), all()).some(function (x) { return !x.ok && x.level === 'must'; }) || !d.body.trim() || unread(d).length || unproofed(d).length || d.dirty) return review();
    if (!S.token()) return login(publish); if (!anyway && !confirm('要發布〈' + d.title + '〉嗎？\n\n發布後所有人都看得到。建議先按「看預覽」看過一次。')) return; say('發布中…');
    S.publish(d.remote, anyway).then(function () {
      mark(d.slug, { live: Date.now(), title: d.title }); remote = remote.filter(function (r) { return r.branch !== d.remote.branch; });
      if (d.dirty) { d.remote = Object.assign({}, d.remote, { pr: 0, isNew: false, live: true }); persist(); } else delete DB.docs[d.id];
      if (d === cur) { open(d.dirty ? d : blank()); top(); } else draw(); say('〈' + d.title + '〉發布了，網站一兩分鐘後會更新。');
    }, function (x) { status(); if (x.code === 'moved') return say([h('span', null, x.message), ' ', h('button', { type: 'button', onClick: function () { if (cur === d) publish(true); } }, '還是要發布')], true); oops(x, publish); });
  }
  var top = function () { document.querySelector('main').scrollTop = 0; window.scrollTo(0, 0); };
  function auto() {   // 分類和網址先填好；你改過就不再動
    if (cur.autoSlug && !cur.remote) { cur.slug = cur.title || cur.keyword ? C.suggestSlug(art(Object.assign({}, cur, { slug: '' })), all(), today()) : ''; $('slug').value = cur.slug; }
    if (cur.autoSub) { var se = index ? C.seriesOf(Object.assign(art(cur), { slug: '' }), live())[0] : null; cur.sub = C.guessSub(art(cur), se && se.topic) || ''; $('sub').value = cur.sub; }
    var sm = !cur.description.trim() && cur.body.trim() ? X.summary(Object.assign(art(cur), { faq: [], image: '' })) : '', ds = $('dsug'); if (Array.from(sm).length < 40) sm = ''; ds.hidden = !sm;   // 還沒寫摘要：先照內文擬一段
    if (sm && ds.dataset.t !== sm) { ds.dataset.t = sm; ds.replaceChildren(h('b', null, '照你的內文先擬了一段'), h('p', null, sm), h('button', { type: 'button', onClick: function () { cur.description = $('description').value = ds.dataset.t; changed(); } }, '用這段'), h('p', { className: 'sub' }, '想要更順，按最上面的「交給 AI 校正」，會一起重寫。')); }
    $('slugnote').textContent = /^post-\d{8}/.test(cur.slug) && !cur.remote ? '這個題目還沒有對應的英文。按「交給 AI 校正」會一起想，或自己填 2～4 個英文字。' : '先幫你填好，發布後不要改。';
    var miss = [cur.description ? '' : sm ? '摘要（擬好了，打開看）' : '摘要', cur.sub ? '' : '分類', cur.slug ? '' : '網址', cur.tags.length ? '' : '標籤', cur.faq.length ? '' : '常見問題'].filter(Boolean); $('metasum').textContent = miss.length ? '還沒填：' + miss.join('、') : '都填好了';
  }
  function changed() {
    cur.title = $('title').value.replace(/\n/g, ''); cur.keyword = $('keyword').value; cur.description = $('description').value; cur.tags = $('tags').value.split(/[、,，]+/).map(function (x) { return x.trim(); }).filter(Boolean); cur.imageAlt = $('imageAlt').value;
    cur.body = rawMode ? rawEl.value : Doc.toMd(bodyEl); cur.at = Date.now(); cur.dirty = true; if (has(cur)) DB.docs[cur.id] = cur; empty(); grow(); tips(); auto(); keys(); var ok = persist();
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
    $('found').hidden = true; if (hit) return open(hit, 'title'); if (r) return openRemote(r); showPlan(title || keyword, keyword);
  }
  function openRemote(r) { var mine = Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (d) { return d.remote && d.remote.branch === r.branch; })[0]; if (mine && (mine.dirty || mine.remote.sha === r.sha)) return open(mine); var d = mine || blank(), id = d.id; d = Object.assign(blank(), r.doc, { id: id, remote: { branch: r.branch, path: r.path, sha: r.sha, pr: r.pr, isNew: r.isNew }, at: Date.now(), dirty: false }); open(d); }
  function left() {
    var L = [h('button', { type: 'button', className: 'new', onClick: function () { open(blank()); if ($('idea')) $('idea').focus(); } }, '寫新的一篇')], act = live(), docs = Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (d) { return has(d) || d === cur && d.remote; }).sort(function (a, b) { return b.at - a.at; });
    var only = remote.filter(function (r) { return r.doc && !docs.some(function (d) { return d.remote && d.remote.branch === r.branch; }); });
    L.push(h('section', null, h('h2', null, '寫到一半'), docs.length || only.length ? h('ul', null, docs.map(function (d) { return h('li', { className: 'mine' }, h('button', { type: 'button', className: 'item', 'aria-current': String(d === cur), onClick: function () { open(d); } }, dot('draft'), h('span', { className: 't' }, d.title || d.keyword || '還沒有標題', h('small', { className: d.ai && !d.ai.seen ? 'new1' : '' }, d.ai && !d.ai.seen ? d.ai.by + ' 剛寫好，還沒看' : d.remote ? (d.dirty ? '有修改還沒存' + (backed(d) ? '，有備份' : '') : '在後台草稿') : backed(d) ? '還沒存進後台，有備份' : '只在這台電腦'))), delBtn(d.title || d.keyword, function () { del(d); })); }), only.map(function (r) { return h('li', { className: 'mine' }, h('button', { type: 'button', className: 'item', onClick: function () { openRemote(r); } }, dot('draft'), h('span', { className: 't' }, r.doc.title || '還沒有標題', h('small', null, '在後台草稿'))), delBtn(r.doc.title, function () { del(Object.assign(blank(), r.doc, { remote: { branch: r.branch, path: r.path, sha: r.sha, pr: r.pr, isNew: r.isNew }, at: Date.now() })); })); })) : h('p', { className: 'sub' }, '目前沒有。'), bin(), remoteState === 'login' ? h('p', { className: 'sub' }, '登入過期了，請重新登入，才看得到後台的草稿。這台電腦的都在。') : remoteState === 'fail' ? h('p', { className: 'sub' }, '後台的草稿暫時讀不到，這台電腦的都在。') : null));
    if (act) {
      var dup = C.seriesIssues(all()), busy = docs.concat(only.map(function (r) { return r.doc; }));
      L.push(h('section', null, h('h2', null, '文章系列'), h('div', { className: 'key sub' }, h('span', null, dot('live'), '已上線'), h('span', null, dot('draft'), '草稿'), h('span', null, dot(''), '還沒寫')), h('p', { className: 'sub' }, dup.length ? h('b', { style: { color: 'var(--must)' } }, '有 ' + dup.length + ' 個題目重複，下面用紅字標出來。') : '題目沒有重複。照這個順序寫，讀的人比較好懂。'),
        C.series(act).map(function (s, si) {
          var mine = s.items.some(function (i) { return isCur(i); }), bad = dup.filter(function (d) { return d.s === si; });
          var det = h('details', { open: editSeries === s.name || (s.name in opened ? opened[s.name] : mine || bad.length > 0) }, h('summary', null, s.name + ' ', h('span', { className: 'sub' }, s.done + '／' + s.items.length))); det.firstChild.addEventListener('click', function () { opened[s.name] = !det.open; });
          det.appendChild(editSeries === s.name ? editor(s, si) : h('div', null, h('ul', { className: 'thread' }, s.items.map(function (i, ii) {
            var b = bad.filter(function (d) { return d.i === ii; })[0], dr = !i.post && busy.some(function (d) { return i.keyword && C.norm(d.keyword) === C.norm(i.keyword); }), note = b ? h('small', { className: 'dup' }, b.why) : i.due && !i.post ? h('small', null, '最好 ' + i.due.slice(5).replace('-', '／') + ' 前上線') : null;
            return h('li', null, i.post ? h('button', { type: 'button', className: 'item', 'aria-current': String(!!cur.slug && cur.slug === i.post.slug), title: '拉出來改', onClick: function () { openLive(bySlug(i.post.slug)); } }, dot('live'), h('span', { className: 't' }, i.title, note)) : h('button', { type: 'button', className: 'item', 'aria-current': String(isCur(i)), onClick: function () { pick(i.title, i.keyword); } }, dot(dr ? 'draft' : ''), h('span', { className: 't' }, i.title, note)));
          })), h('button', { type: 'button', style: { margin: '4px 0 12px', fontSize: '14px' }, onClick: function () { editSeries = s.name; left(); } }, '調整順序和題目'))); return det;
        }), DB.series && DB.seriesRemote && DB.seriesRemote.text === JSON.stringify(DB.series) ? h('p', { className: 'sub', style: { marginTop: '10px' } }, '系列的修改已存進後台草稿，發布後網站才會更新。') : DB.series ? h('div', { style: { marginTop: '10px' } }, h('p', { className: 'sub' }, '系列改過了，還沒存進後台。'), h('div', { className: 'row' }, h('button', { type: 'button', className: 'go', onClick: saveSeries }, '存系列'), h('button', { type: 'button', onClick: function () { if (confirm('要放棄這次對系列的修改嗎？')) { DB.series = null; persist(); draw(); } } }, '放棄修改'))) : null));
      var all1 = h('details', { open: opened['*'] }, h('summary', null, '已上線的文章 ', h('span', { className: 'sub' }, index.posts.length + ' 篇')), h('p', { className: 'sub' }, '按一下就拉出來改。觀念類的寫好就不用定期動，只有標出來的要留意。'), h('ul', null, index.posts.map(function (p) { var li = P.life(p, today()); return h('li', null, h('button', { type: 'button', className: 'item', 'aria-current': String(cur.slug === p.slug), onClick: function () { openLive(p); } }, dot('live'), h('span', { className: 't' }, p.title, li.kind === 'ever' ? null : h('small', null, li.text)))); }))); all1.firstChild.addEventListener('click', function () { opened['*'] = !all1.open; }); L.push(h('section', null, all1));
    } else L.push(h('p', { className: 'sub' }, '文章清單讀不到，請重新整理。'));
    L.push(h('section', null, h('button', { type: 'button', onClick: guide }, '看教學影片')));
    L.push(h('section', null, h('p', { className: 'sub' }, h('a', { href: '/admin/#/collections/blog' }, '其他設定'), '：主題頁介紹、把文章放進「第一次來」、暫時隱藏文章。')));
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
    var b = e.currentTarget; if (!S.token()) return login(function () { draw(); }); b.disabled = true; b.textContent = '存檔中…'; var m = DB.seriesRemote || {};
    S.save({ branch: 'cms/writing/series', path: 'data/writing.json', text: JSON.stringify({ series: DB.series.map(function (s) { return order(s, ['name', 'topic', 'goal', 'items'], { items: s.items.map(function (i) { return order(i, ['title', 'keyword', 'slug', 'due'], {}); }) }); }) }, null, 2) + '\n', message: 'Update 文章系列 “series”', sha: m.sha, started: m.started, mayExist: true, onStart: function () { DB.seriesRemote = { started: true }; persist(); } }).then(function (r) { DB.seriesRemote = { sha: r.sha, started: true, text: JSON.stringify(DB.series) }; persist(); left(); say([h('span', null, '系列已存進後台草稿。'), ' ', h('a', { href: '/admin/#/workflow', target: '_blank', rel: 'noopener' }, '到後台發布'), '，網站才會更新。']); b.disabled = false; b.textContent = '存系列'; }, function (x) { b.disabled = false; b.textContent = '存系列'; oops(x, function () { draw(); }); });
  }

  /* ── 首頁 ── 上面四格先給答案：該寫什麼、排名、瀏覽、檢查；下面的分頁看明細 */
  var TABS = [['hot', '大家在搜什麼'], ['perf', '成效'], ['mat', '我的素材']], tab = 'hot', span = 1, pickW = '', look = '', full = {}, fullS = '', AT = { top: '前 3 名', one: '第一頁', two: '第二頁', far: '在後面' };
  function openTab(t, stay) { tab = t; start(); var b = $('tab-' + t); b.focus({ preventScroll: true }); if (!stay && b.getBoundingClientRect().top > window.innerHeight * 0.6) b.scrollIntoView({ block: 'start' }); }
  var nth = function (p) { return '第 ' + Math.max(1, Math.round(p)) + ' 名'; }, mday = function (d) { return +d.slice(5, 7) + '/' + +d.slice(8); }, fake = function () { return gsc.demo ? h('span', { className: 'wd-tag should demo' }, '示範，數字是編的') : null; };
  var GSAY = { load: '讀取中…', setup: '還沒接上 Search Console。', login: '登入後，這裡會讀 Search Console 的數字。', key: 'Search Console 的金鑰不對，請重新貼一次。', api: 'Google 那邊還沒啟用 Search Console API。', access: 'Search Console 還沒把服務帳戶加成使用者。', google: 'Google 現在沒有回應，晚點再看。', net: '現在讀不到 Search Console 的數字，晚點再看。' };
  function noData() { return [h('p', null, GSAY[gsc.state] || GSAY.net), gsc.state === 'login' ? h('p', null, h('button', { type: 'button', onClick: function () { signIn(); } }, '登入')) : null]; }
  function rankCell() {
    var R = gsc.rank, L = R.words.length ? R.words : R.posts.map(function (x) { return { q: x.title, p: x.p, at: x.at }; });
    return h('section', null, h('h2', null, '現在的排名'), L.length ? [h('ul', { className: 'top3' }, L.slice(0, 3).map(function (x) { return h('li', null, h('span', null, x.q), h('b', null, nth(x.p)), G.ruler(x.p, x.at || 'one')); })), h('p', { className: 'sub' }, R.words.length ? '別人搜這些字看到你，4 週平均。' : '每篇文章的 4 週平均。')] : h('p', null, '最近 4 週還沒有名次。'));
  }
  function bars(days, what) { var max = Math.max.apply(null, days.map(function (d) { return d.i; }).concat(1)); return h('div', { className: 'days', role: 'img', 'aria-label': '最近 4 週每天在' + what + '出現的次數，最多一天 ' + max + ' 次' }, days.map(function (d) { var i = h('i', { title: mday(d.d) + '：' + d.i + ' 次' }); i.style.height = Math.max(3, d.i / max * 100) + '%'; return i; })); }
  function figs(t) { return h('div', { className: 'figs' }, h('p', null, h('b', null, t.impressions.toLocaleString()), '次出現'), h('p', null, h('b', null, t.clicks.toLocaleString()), '次點擊')); }
  function viewCell() {
    return h('section', null, h('h2', null, '有多少人看到'), figs(gsc.data.total), gsc.days.length ? bars(gsc.days, ' Google ') : null, h('p', { className: 'sub' }, '最近 4 週' + (gsc.ai && gsc.ai.i ? '，其中 AI 回答出現 ' + gsc.ai.i + ' 次。' : '。')));
  }
  function perfCell() {
    var go = h('button', { type: 'button', className: 'see', onClick: function () { openTab('perf'); } }, gsc.state === 'setup' && !gsc.data ? '怎麼接' : '看成效，先改哪一篇');
    return gsc.data && gsc.rank ? h('div', { className: 'board' }, rankCell(), viewCell(), h('div', { className: 'all' }, go)) : h('div', { className: 'board one' }, h('section', null, h('h2', null, '成效'), noData(), go));
  }
  /* 圖表共用：期間、刻度、數字表 */
  function spanBar(D) {
    return h('div', { className: 'ctl' }, h('div', { className: 'seg', role: 'group', 'aria-label': '看多久' }, [1, 2, 3].map(function (n) { return h('button', { type: 'button', id: 'sp-' + n, 'aria-pressed': String(span === n), disabled: n > 1 && !(gsc.data.spans && gsc.data.spans[n]), onClick: function () { span = n; start(); } }, n + ' 個月'); })), h('span', { className: 'sub' }, mday(D.range.startDate) + '～' + mday(D.range.endDate)), fake());
  }
  function now1() { var D = P.span(gsc.data, span); if (!D) { span = 1; D = gsc.data; } return D; }
  function nice(v) { var L = [2, 4, 10, 20, 40, 100, 200, 400, 1000, 2000, 4000, 10000, 20000, 40000, 100000]; return L.filter(function (x) { return x >= v; })[0] || v; }
  function posLine(kind, key, name) {
    var W = P.weeks(gsc.data, kind, key, span), worst = Math.max.apply(null, W.map(function (w) { return w.p || 0; }).concat(1)), m = worst <= 10 ? 10 : worst <= 20 ? 20 : worst <= 50 ? 50 : 100; if (!W.length) return h('p', { className: 'sub' }, '走勢還讀不到。');
    return G.line({ pts: W.map(function (w) { return { x: mday(w.d), v: w.p, tip: mday(w.d) + '～' + mday(w.e) + '　' + (w.p == null ? '沒有出現' : nth(w.p) + '，出現 ' + w.i + ' 次') }; }), end: mday(W[W.length - 1].e), min: 1, max: m, flip: true, ticks: (m === 10 ? [1, 5, 10] : m === 20 ? [1, 10, 20] : m === 50 ? [1, 10, 25, 50] : [1, 10, 50, 100]).map(function (t) { return [t, String(t)]; }), label: '「' + name + '」每週的平均名次', empty: '這段時間沒有出現' });
  }
  function numLine(P0, f, name) { var m = nice(Math.max.apply(null, P0.map(function (x) { return x[f]; }).concat(1))); return G.line({ small: true, area: true, pts: P0.map(function (x) { return { x: mday(x.d), v: x[f], tip: mday(x.d) + (x.e ? '～' + mday(x.e) : '') + '　' + x[f] + ' 次' }; }), end: P0[P0.length - 1].e ? mday(P0[P0.length - 1].e) : '', min: 0, max: m, ticks: [[0, '0'], [m / 2, String(m / 2)], [m, m.toLocaleString()]], label: name + '的變化' }); }
  function table(cap, head, rows) { return h('details', { className: 'nums' }, h('summary', null, '看數字表'), h('div', { className: 'scroll', tabindex: '0', role: 'region', 'aria-label': cap }, h('table', null, h('thead', null, h('tr', null, head.map(function (x) { return h('th', { scope: 'col' }, x); }))), h('tbody', null, rows.map(function (r) { return h('tr', null, r.map(function (x) { return h('td', null, String(x)); })); }))))); }
  function pie(L, what) { return G.donut([['top', '前 3 名'], ['one', '第 4～10 名'], ['two', '第二頁'], ['far', '更後面']].map(function (k) { return [k[1], L.filter(function (x) { return x.at === k[0]; }).length, k[0]]; }), what, '名次分布'); }
  var scale = function () { return h('div', { className: 'pr scale', 'aria-hidden': 'true' }, h('span', { className: 'nm' }), h('span', { className: 'ticks' }, h('i', null, '第 1 名'), h('i', null, '第 10 名'), h('i', null, '第 50 名'))); };

  function lookView(D) {   // 查一個字
    var L = P.lookup(look, D, index); if (!L) return null; var g = h('a', { href: 'https://www.google.com/search?hl=zh-TW&gl=tw&q=' + encodeURIComponent(L.word), target: '_blank', rel: 'noopener noreferrer' }, '現在到 Google 搜看看'), wr = h('button', { type: 'button', className: 'go', onClick: function () { start2(L.word); } }, '寫一篇「' + L.word + '」');
    if (L.hits.length) return h('div', { className: 'found1', role: 'status' }, h('ul', null, L.hits.slice(0, 5).map(function (x) { return h('li', { className: 'r' }, h('b', { className: 'huge' }, nth(x.p)), h('div', null, h('b', null, x.q), h('div', { className: 'sub' }, '〈' + x.title + '〉，出現 ' + x.i + ' 次')), x.slug ? edit(x.slug) : null); })), g);
    return h('div', { className: 'found1', role: 'status' }, h('p', null, h('b', { className: 'huge' }, '還沒有名次')), h('p', null, L.how === 'own' ? '你有專門寫：〈' + L.post.title + '〉。只是近 ' + span + ' 個月，Google 還沒有這個字的紀錄。' : L.how === 'part' ? '你只在〈' + L.post.title + '〉裡提到，沒有專門寫一篇。' : '你還沒寫過這個字。'), h('div', { className: 'row' }, L.how === 'own' ? h('button', { type: 'button', onClick: function () { openTab('perf'); } }, '看怎麼改') : wr, L.post ? edit(L.post.slug, L.how === 'own' ? '拉出來改' : '改原本那篇') : null, g));
  }
  function rankTab() {
    var D = now1(), R = P.rankView(D, index), words = R.words, use = words.length ? words : R.posts, key = words.some(function (x) { return x.q === pickW; }) ? pickW : words.length ? words[0].q : '', inp = h('input', { id: 'look-q', maxlength: '30', autocomplete: 'off', placeholder: '打一個字，例如：太陽星' }), f = h('form', { className: 'look' }, h('label', { for: 'look-q' }, '查我排第幾'), h('div', { className: 'two1' }, inp, h('button', { type: 'submit', className: 'go' }, '查'))); inp.value = look;
    f.addEventListener('submit', function (e) { e.preventDefault(); look = inp.value.trim(); var L = P.lookup(look, D, index); if (L && L.hits.length) pickW = L.hits[0].q; start(); $('look-q').focus(); });
    var row = function (x, n) { var nm = x.q || x.title; return h('li', { className: 'pr' }, x.q ? h('button', { type: 'button', className: 'nm', id: 'pk-' + n, 'aria-pressed': String(x.q === key), 'aria-label': x.q + '，' + nth(x.p) + '。看走勢', onClick: function () { pickW = x.q; start(); $('trend').scrollIntoView({ block: 'nearest' }); } }, x.q) : h('span', { className: 'nm' }, nm), G.ruler(x.p, x.at, x.was), h('b', { className: 'num' }, nth(x.p)), h('span', { className: 'act' }, x.slug ? edit(x.slug, '改') : null)); };
    var hint = words.filter(function (x) { return x.miss; })[0];
    return [h('section', null, h('h2', null, '排在第幾名'), f, look ? lookView(D) : null,
      use.length ? [h('div', { className: 'ch-two' }, h('div', { className: 'ch-card' }, h('h3', null, words.length ? '這些字排在哪裡' : '文章排在哪裡'), pie(use, words.length ? '個字' : '篇文章')), h('div', { className: 'ch-card', id: 'trend' }, h('h3', null, words.length ? '「' + key + '」每週名次' : '全站每週名次'), words.length ? posLine('queries', key, key) : posLine('all', '', '全站'))),
        hint ? h('div', { className: 'tipbar' }, h('span', null, '「' + hint.q + '」有人搜，但文章標題沒寫到'), edit(hint.slug, '去加一段')) : null,
        words.length ? [h('h3', null, '每個字的名次'), scale(), V.more(words.map(row), 8)] : null] : h('p', null, '這段時間還沒有名次。')),
      use.length ? h('section', null, table('排名數字', ['字或文章', '平均名次', '出現', '點擊'], use.map(function (x) { return [x.q || '〈' + x.title + '〉', Math.round(x.p * 10) / 10, x.i, x.c]; })), h('p', { className: 'sub' }, '這是期間的平均，和你現在自己搜到的可能不同。太少人搜的字，Google 不公開。')) : ''];
  }
  function viewTab() {
    var d = gsc.data, D = now1(), W = P.weeks(d, 'all', '', span), pts = span === 1 ? gsc.days : W, sum = function (k) { return W.reduce(function (a, w) { return a + w[k]; }, 0); }, t = span === 1 ? d.total : { impressions: sum('i'), clicks: sum('c') }, b = d.before, up = span === 1 && b && b.impressions >= 20 && d.total.impressions >= 20 ? d.total.impressions - b.impressions : null, L = P.rankView(D, index).posts.sort(function (x, y) { return y.i - x.i || y.c - x.c; }), top = L.length ? L[0].i : 1;
    return [h('section', null, h('h2', null, '有多少人看到'), spanBar(D), h('div', { className: 'ch-two even' }, h('div', { className: 'ch-card' }, h('h3', null, '出現'), h('p', { className: 'big1' }, h('b', null, t.impressions.toLocaleString()), ' 次', up === null ? null : h('span', { className: 'sub' }, '　比前 4 週' + (up >= 0 ? '多 ' : '少 ') + Math.abs(up))), pts.length ? numLine(pts, 'i', '出現次數') : null), h('div', { className: 'ch-card' }, h('h3', null, '點擊'), h('p', { className: 'big1' }, h('b', null, t.clicks.toLocaleString()), ' 次'), pts.length ? numLine(pts, 'c', '點擊次數') : null)),
      L.length ? [h('h3', null, '每篇文章的成效'), h('div', { className: 'vr vh', 'aria-hidden': 'true' }, h('span', { className: 'nm' }), h('span', { className: 'v1' }, '出現'), h('span', { className: 'v2' }, '每週走勢'), h('span', { className: 'v3' }, '點擊'), h('span', { className: 'v4' }, '名次'), h('span', { className: 'act' })), V.more(L.map(function (x) { var w = P.weeks(d, 'pages', x.slug, span); return h('li', { className: 'vr' }, h('b', { className: 'nm' }, x.title), h('span', { className: 'v1' }, G.bar(x.i, top), h('span', null, h('span', { className: 'sr' }, '出現 '), String(x.i))), h('span', { className: 'v2' }, w.length ? G.spark(w.map(function (y) { return y.i; })) : null), h('span', { className: 'v3' }, h('span', { className: 'lb' }, '點擊 '), String(x.c)), h('span', { className: 'v4' }, nth(x.p)), h('span', { className: 'act' }, edit(x.slug, '改'))); }), 6), table('文章成效數字', ['文章', '出現', '點擊', '平均名次'], L.map(function (x) { return [x.title, x.i, x.c, Math.round(x.p * 10) / 10]; }))] : null,
      h('p', { className: 'sub' }, '出現：有人在 Google 看到你的標題。點擊：真的點進來。數字到 3 天前為止。', h('a', { href: 'https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Astarrygoat.com', target: '_blank', rel: 'noopener' }, '完整報表')), gsc.demo ? h('button', { type: 'button', onClick: function () { gsc = { state: 'load', off: true }; span = 1; loadGsc(); } }, '關掉示範') : null)];
  }
  /* 每兩週復盤：哪幾篇先改、可能卡在哪裡 */
  function loadFull() {   // 把每篇拉出來照規範檢查，只讀不改
    if (fullS || !index || !S.token()) return; fullS = 'load'; var mine = full; Promise.all(index.posts.map(function (p) { return S.read('content/blog/' + p.file).then(function (x) { var d = fromDraft(x.text); if (d) { d.slug = d.slug || p.slug; mine[p.slug] = C.check(art(d), live()); } }).catch(function () {}); })).then(function () { if (mine !== full) return; fullS = 'done'; if (tab === 'perf') start(); });
  }
  function reviewData() { return gsc.data && index ? P.review(gsc.data, index, today(), gsc.demo ? null : DB.touched, gsc.demo ? null : asked(), full) : null; }
  function fixPost(r) { Promise.resolve(openLive(r.post)).then(function () { if (has(cur) && cur.slug === r.slug && cur.body.trim()) review(); }); }
  function reviewTab() {
    var V0 = reviewData(); loadFull(); var U = P.due(DB.reviewed, today()), ARR = { up: ['↑', '往前了'], down: ['↓', '往後了'], same: ['→', '差不多'] };
    var one = function (r) {
      var bad = r.marks.filter(function (m) { return m.ok === false; }), how = bad.map(function (m) { return m.fix; }).concat(r.how), a = ARR[r.dir];
      return h('li', { className: 'rv' }, h('div', { className: 'rvh' }, h('b', { className: 'nm' }, r.title), h('span', { className: 'mv1' }, r.i ? nth(r.p) : '沒有名次', a ? h('span', { className: 'dir ' + r.dir }, a[0] + ' ' + a[1]) : null), r.group === 'wait' ? null : r.only ? h('a', { className: 'btn', href: 'https://search.google.com/search-console/inspect?resource_id=sc-domain%3Astarrygoat.com&id=' + encodeURIComponent('https://starrygoat.com/blog/' + r.slug + '/'), target: '_blank', rel: 'noopener', 'aria-label': '查有沒有收錄：' + r.title }, '查有沒有收錄') : h('button', { type: 'button', 'aria-label': '拉出來改：' + r.title, onClick: function () { fixPost(r); } }, '拉出來改')),
        h('ul', { className: 'marks' }, r.marks.map(function (m) { return h('li', { className: m.ok === null ? 'na' : m.ok ? 'yes' : 'no' }, h('span', { 'aria-hidden': 'true' }, m.ok === null ? '–' : m.ok ? '✓' : '✕'), m.ok === false ? m.no : m.name, m.ok === null ? h('span', { className: 'sub' }, m.id === 'rule' ? (fullS === 'load' ? '檢查中' : '登入後檢查') : '還沒有資料') : null); })),
        r.group === 'wait' ? h('p', { className: 'sub' }, r.text) : how.length ? h('details', null, h('summary', null, '可能的原因和改法'), h('ul', { className: 'how' }, how.map(function (x) { return h('li', null, x); }))) : null);
    };
    var B = [['fix', '可以改', V0.fix], ['wait', '改過或剛上線，先等', V0.wait], ['ok', '不用動', V0.ok]];
    return [h('section', null, h('h2', null, '先改哪一篇', fake()), h('div', { className: 'tally' }, B.map(function (x) { return h('p', { className: x[0] }, h('b', null, String(x[2].length)), h('span', null, x[1])); })),
      h('div', { className: 'tipbar' }, h('span', null, U.first ? '一次先改 1～2 篇就好，改完等 4 週再看結果' : U.due ? '滿兩週了，該看一次。一次先改 1～2 篇' : '下次復盤 ' + mday(U.next)), U.due ? h('button', { type: 'button', onClick: function () { DB.reviewed = today(); persist(); start(); say('記下來了，兩週後再提醒你。'); } }, '這次看完了') : null),
      V0.fix.length ? V.more(V0.fix.map(one), 2) : h('p', null, '目前沒有要改的。')),
      V0.wait.length ? h('details', null, h('summary', null, '先等的 ' + V0.wait.length + ' 篇'), h('ul', null, V0.wait.map(one))) : '', V0.ok.length ? h('details', null, h('summary', null, '不用動的 ' + V0.ok.length + ' 篇'), h('ul', null, V0.ok.map(one))) : '',
      V0.dup.length ? h('p', { className: 'sub' }, '同一個字出現兩篇：' + V0.dup.slice(0, 3).map(function (d) { return '「' + d.q + '」'; }).join('') + '。先看是不是在回答同一題。') : '', h('p', { className: 'sub' }, '這些是查得到的可能原因，不保證改了就會往前。')];
  }
  // 成效：先說改哪一篇，再看有多少人看到、排在第幾名
  function perfTab() { if (!gsc.data) return [h('section', null, h('h2', null, '成效'), setupBox())]; return index ? [].concat(reviewTab(), viewTab(), rankTab(), aiBox()) : []; }

  function dueBar() { var V0 = reviewData(), U = P.due(DB.reviewed, today()); return V0 && U.due && V0.fix.length ? h('div', { className: 'tipbar' }, h('span', null, (U.first ? '舊文章復盤：' : '滿兩週，該復盤了：') + V0.fix.length + ' 篇可以改'), h('button', { type: 'button', onClick: function () { openTab('perf'); } }, '開始復盤')) : null; }

  /* ── 還沒開始寫：可以寫什麼 ── */
  function start() {
    var box = $('start'), on = !writing && !has(cur) && !!index; box.hidden = !on; $('write').hidden = $('meta').hidden = on; document.body.classList.toggle('home', on); document.body.classList.toggle('wide', on && !plan); if (!on) return; if (plan) { box.replaceChildren.apply(box, planView().filter(Boolean)); return; }
    var old = $('idea'), val = old ? old.value : '', foc = old && document.activeElement === old, inp = h('input', { id: 'idea', maxlength: '40', autocomplete: 'off', placeholder: '打一個題目，例如：2027 感情運' }), f = h('form', { className: 'idea' }, h('label', { for: 'idea' }, '想寫別的'), h('div', { className: 'two1' }, inp, h('button', { type: 'submit', className: 'go' }, '給我標題和架構'))); inp.value = val; f.addEventListener('submit', function (e) { e.preventDefault(); if (inp.value.trim()) pick(inp.value.trim(), ''); else inp.focus(); });
    var ix = all(), one = C.first(ix, kw, today()), HL = C.hotList(ix, kw), md = function (d) { return +d.slice(5, 7) + '/' + +d.slice(8); };
    var rest = C.next(ix, kw, today()).filter(function (x) { return !(one && C.norm(x.keyword) === C.norm(one.keyword)) && !HL.some(function (t) { return C.norm(t.keyword) === C.norm(x.keyword); }); }), ys = P.yearIdeas(ix, today()).filter(function (y) { return !(one && C.norm(one.keyword) === C.norm(y)); });
    var why = !one ? '' : one.by === 'due' ? '這個題目有期限，最好 ' + md(one.due) + ' 前上線' + (one.rank ? '。大家常搜「' + one.word + '」，近 30 天排第 ' + one.rank + ' 名。' : '。') : one.by === 'rank' ? '近 30 天排第 ' + one.rank + ' 名。在你還沒寫、又適合寫成文章的題目裡，這個最多人搜。' : '排行裡的題目都寫過了，接著補系列還缺的。';
    var more = h('details', { open: !!opened.rest }, h('summary', null, '不在排行裡，但系列還缺的 ' + rest.length + ' 個題目'), ys.length ? h('p', { className: 'chips' }, h('span', { className: 'sub' }, '每年要換新的：'), ys.map(function (y) { return h('button', { type: 'button', onClick: function () { pick(y, y); } }, y); })) : null, h('ul', null, rest.map(function (x) { return h('li', { className: 'r' }, h('div', null, h('b', null, x.title), h('div', { className: 'sub' }, x.series + '系列')), h('button', { type: 'button', 'aria-label': '寫這篇：' + x.title, onClick: function () { pick(x.title, x.keyword); } }, '寫這篇')); }))); more.firstChild.addEventListener('click', function () { opened.rest = !more.open; });
    var go = h('section', { className: 'first' }, h('h2', null, '現在該寫什麼'),
      aiNew(), one ? h('div', { className: 'r' }, h('div', null, h('b', { className: 'big' }, one.title), h('p', null, why)), h('div', { className: 'two2' }, h('button', { type: 'button', className: 'go', onClick: function () { helpWrite(one); } }, '幫我寫'), h('button', { type: 'button', onClick: function () { ledWrite(one.title, one.keyword); } }, '帶我寫'))) : h('p', null, '排行和系列的題目都寫過了，在下面打一個新的題目。'),
      one ? h('p', { className: 'sub' }, '「幫我寫」是 AI 照你的素材寫整篇，再問你幾題。「帶我寫」是一段一段問你。', h('button', { type: 'button', className: 'see', onClick: function () { pick(one.title, one.keyword); } }, '先挑標題、看架構')) : null, f,
      h('p', { className: 'chips' }, h('button', { type: 'button', onClick: importBox }, '匯入寫好的文章'), h('button', { type: 'button', onClick: function () { writing = true; draw(); $('title').focus(); } }, '開一張空白稿紙'), h('button', { type: 'button', onClick: guide }, '看教學影片')), dueBar());
    var T = { hot: function () { return [hotTop(HL), rest.length || ys.length ? more : ''].concat(hotBox()); }, perf: perfTab, mat: matTab }, has1 = document.activeElement && document.activeElement.id, top1 = has1 && /^(tab|sp|pk|look)-/.test(has1) ? document.activeElement.getBoundingClientRect().top : null;
    var bar1 = h('div', { className: 'tabs', role: 'tablist', 'aria-label': '看明細' }, TABS.map(function (t, n) { var on1 = t[0] === tab, b = h('button', { type: 'button', role: 'tab', id: 'tab-' + t[0], 'aria-selected': String(on1), 'aria-controls': 'tabbox', tabindex: on1 ? '0' : '-1', onClick: function () { openTab(t[0]); } }, t[1]); b.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); openTab(TABS[(n + d + TABS.length) % TABS.length][0], true); } }); return b; }));
    box.replaceChildren(go, perfCell(), bar1, h('div', { id: 'tabbox', role: 'tabpanel', 'aria-labelledby': 'tab-' + tab }, T[tab]()));
    if (has1 && /^(tab|sp|pk|look)-/.test(has1) && $(has1)) { $(has1).focus({ preventScroll: true }); document.querySelector('main').scrollTop += $(has1).getBoundingClientRect().top - top1; }
    if (foc) inp.focus();
  }

  function aiNew() { var L = Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (d) { return d.ai && !d.ai.seen; }); return L.length ? h('div', { className: 'note' }, L.map(function (d) { return h('div', { className: 'r' }, h('div', null, h('b', null, d.ai.by + ' 寫好了〈' + (d.title || '還沒有標題') + '〉')), h('button', { type: 'button', className: 'go', onClick: function () { open(d); } }, '打開來看')); })) : null; }
  /* 幫我寫：AI 寫整篇。接上了就在對話裡說一句，稿子自己進來；還沒接就複製指示、再貼回來。o：title、keyword、plan（標題和架構頁的）、from（從哪張稿紙按的） */
  function helpWrite(o) {
    var t = (o.title || o.keyword || '').trim(), k = (o.keyword || '').trim(), trial = link.state === 'setup' && /\.pages\.dev$|^127\.|^localhost$/.test(location.hostname), who = trial ? ['Muse', 'Claude'] : link.apps.slice().sort().reverse(), shut = h('button', { type: 'button', onClick: aiClose }, '關閉'), kids;
    if (!t) { say('先打一個題目，再按「幫我寫」。', true); return; } from1 = o.from || '';
    if (who.length) {
      var line = '用「寫作工作台」幫我寫一篇「' + t + '」' + (k && C.norm(t).indexOf(C.norm(k)) < 0 ? '（關鍵字：' + k + '）' : '') + '，寫好直接放進工作台。', said = h('p', { className: 'sub', role: 'status' }, trial ? '' : '它會照你的規範寫，寫好當場檢查，再出現在首頁和左邊「寫到一半」。缺的地方會列成幾題問你。');
      kids = [trial ? h('p', null, h('span', { className: 'wd-tag should demo' }, '示範，沒有真的送出去')) : null, h('p', null, '在對話裡貼上這句，送出就好：'), h('p', { className: 'say1' }, line), h('div', { className: 'row' }, who.map(function (n, i) { return h('button', { type: 'button', className: i ? '' : 'go', onClick: function (e) { V.copy(line, e, '複製好了'); if (trial) { said.textContent = '接上後會打開 ' + n + '。示範稿幾秒後進來。'; return setTimeout(function () { demoDraft(n, t); }, 3500); } goChat(n); } }, '複製，打開 ' + n); }), shut), said].concat(who.map(room), [matLine()]);
    } else {
      var p = o.plan || P.plan(t, k, today()), d = blank(); d.title = t; d.keyword = k || p.keyword; var brief = C.brief(art(d), all() && live(), { heads: p.sections.map(function (s) { return s.h; }), sug: p.sug || [], notes: p.ai, mats: M.L }, kw);
      kids = [matLine(), h('ol', { className: 'heads' }, h('li', null, h('b', null, '複製寫作指示，貼給 Muse 或 Claude'), h('div', { className: 'row' }, h('button', { type: 'button', className: 'go', onClick: function (e) { V.copy(brief, e, '複製好了，去貼給 AI'); } }, '複製寫作指示'))), h('li', null, h('b', null, '它寫好後，複製整篇，貼回來'), h('div', { className: 'row' }, h('button', { type: 'button', onClick: function () { aiClose(); importBox(); } }, '貼上 AI 寫好的文章')))), link.state === 'login' ? h('p', { className: 'sub' }, '登入後，如果已經接上 AI，說一句就好，不用貼來貼去。') : joinBox(), h('div', { className: 'row' }, shut)];
    }
    aiShow(HELP, kids); if (!$('ai').open) $('ai').showModal();
  }
  /* ── 我的素材 ── 大正挑過的貼文。存在 D1（link.js 的 mats、keep、toss），AI 拿寫稿規範時會一起拿到。預覽網址只示範，不會存 */
  var M = { L: null, err: '' }, play = function () { return !!link.demo || link.state === 'setup' && /\.pages\.dev$|^127\.|^localhost$/.test(location.hostname); };
  function matCall(d) {
    if (play()) { var L = M.L || []; if (d.do === 'keep') L = L.concat(d.items.map(function (x, i) { return Object.assign({ id: 'demo' + Date.now() + i }, x); })); if (d.do === 'toss') L = L.filter(function (x) { return x.id !== d.id; }); M = { L: L, err: '' }; start(); return Promise.resolve({ mats: L }); }
    return S.link(d).then(function (r) { if (r.mats) M = { L: r.mats.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at; }), err: '' }; else { M.err = r.error || 'net'; if (M.err === 'login') link.state = 'login'; } start(); return r; });
  }
  function matLine() { var n = (M.L || []).length; return n ? h('p', { className: 'sub' }, '口氣和觀點會照你的 ' + n + ' 篇素材。') : M.L || play() ? h('div', { className: 'note' }, h('b', null, '還沒有「我的素材」'), h('p', null, '先挑幾篇你發過的貼文，AI 寫出來才像你講的話。'), h('div', { className: 'row' }, h('button', { type: 'button', onClick: pickMats }, '先挑素材'))) : null; }
  var matName = function (x) { return x.from + (x.date ? ' ' + x.date : ''); };
  function matTab() {
    var B = function (t, f, c) { return h('button', { type: 'button', className: c || '', onClick: f }, t); }, L = M.L, top = [h('h2', null, '我的素材' + (L && L.length ? '：' + L.length + ' 篇' : '')), h('p', null, 'AI 幫你寫文章時，口氣和觀點會照這些貼文。存在你自己的資料庫，不會公開，也不會出現在網站上。')];
    if (play()) top.push(h('p', null, h('span', { className: 'wd-tag should demo' }, '示範，不會真的存'))); else if (link.state === 'setup') return [h('section', null, top, h('p', null, '還沒接上資料庫，現在不能存素材。'))]; else if (link.state === 'login' || S.expired || !S.token()) return [h('section', null, top, h('div', { className: 'row' }, B('登入後看我的素材', function () { signIn(function () { openTab('mat'); }); }, 'go')))]; else if (!L) return [h('section', null, top, M.err ? h('p', { role: 'status' }, '素材讀不到，可能是網路不穩。') : h('p', { role: 'status' }, '讀取中…'), M.err ? B('再試一次', function () { matCall({ do: 'mats' }); }) : null)];
    return [h('section', null, top, h('div', { className: 'chips' }, B((link.apps.length ? '請 ' + link.apps.slice().sort().reverse()[0] : '請 AI') + (L && L.length ? ' 再挑幾篇' : ' 幫我挑 20 篇'), pickMats, 'go'), B('自己貼一篇', ownMat)),
      L && L.length ? h('ul', { className: 'mats' }, L.map(function (x) { return h('li', null, h('details', null, h('summary', null, x.text.replace(/\s+/g, ' ').slice(0, 42) + (x.text.length > 42 ? '…' : '')), h('div', { className: 'diff' }, x.text)), h('div', { className: 'chips' }, h('span', { className: 'sub' }, matName(x)), x.url ? h('a', { href: x.url, target: '_blank', rel: 'noopener' }, '看原文') : '', h('button', { type: 'button', className: 'see', 'aria-label': '拿掉：' + x.text.slice(0, 16), onClick: function () { matCall({ do: 'toss', id: x.id }).then(function (r) { if (!r.mats) return matBad(r); say([h('span', null, '拿掉了。'), ' ', h('button', { type: 'button', onClick: function () { matCall({ do: 'keep', items: [x] }); } }, '復原')]); }); } }, '拿掉'))); })) : h('p', { className: 'sub' }, '還沒有素材。AI 會從你的貼文挑，你打勾的才會存。'))];
  }
  function matBad(r, again) { if (r.error === 'login') { aiClose(); return login(again); } say(AIERR[r.error] || AIERR.busy, true); }
  function pickMats() {
    if (!play() && (link.state === 'login' || !S.token() || S.expired)) return login(pickMats); var title = '挑我的素材';
    if (play()) { matResult(['Threads\n日期：2026-11-02\n為什麼挑：口氣\n全文：\n（示範）很多人問我，夫妻宮有煞星是不是就完了？我都說，先別急著難過，我們看一下是哪一顆。', 'IG\n日期：2026-10-15\n為什麼挑：四化的觀點\n全文：\n（示範）化忌不是壞事，它是你最放不下的地方。', 'Threads\n日期：2026-09-08\n為什麼挑：諮詢裡的情況\n全文：\n（示範）有位客人看完命盤，說終於知道自己為什麼一直換工作。'].map(function (x) { return '平台：' + x; }).join('\n===\n')); return; }
    if (link.apps.length) return handoff({ kind: 'write', doc: 'mats', slug: '', mats: 1, art: { title: title }, text: C.matAsk(M.L, true), say: '請用「寫作工作台」連接器的 get_task 讀我剛交辦的〈' + title + '〉，照裡面的要求挑我發過的貼文，再用 send_draft 交回工作台。這次只讀貼文，不要發文。' });
    var back2 = h('textarea', { rows: '7', 'aria-label': '貼上 AI 挑好的貼文', placeholder: '把 AI 挑好的貼文整段貼在這裡' }), look = function () { if (!back2.value.trim()) return back2.focus(); matResult(back2.value); };
    aiShow(title, [h('ol', { className: 'heads' }, h('li', null, h('b', null, '複製這段話，貼給 Muse'), h('div', { className: 'row' }, h('button', { type: 'button', className: 'go', onClick: function (e) { V.copy(C.matAsk(M.L), e, '複製好了，去貼給 Muse'); } }, '複製'))), h('li', null, h('b', null, '把它挑好的貼回來'), back2)), h('div', { className: 'row foot2' }, h('button', { type: 'button', onClick: look }, '看挑了哪些'), h('button', { type: 'button', onClick: aiClose }, '關閉'))]); if (!$('ai').open) $('ai').showModal();
  }
  // AI 挑好了：大正打勾的才存。提到客人的先不勾
  function matResult(md, done) {
    var L = C.parseMats(md, M.L), on = L.map(function (x) { return !x.bad && !x.who; }), end = function () { if (done) done(); aiClose(); }, go = h('button', { type: 'button', className: 'go' }), msg = h('p', { role: 'status', style: { color: 'var(--must)' } }), lab = function () { var n = on.filter(Boolean).length; go.textContent = n ? '存這 ' + n + ' 篇' : '沒有勾選'; go.disabled = !n; }; lab();
    if (!$('ai').open) $('ai').showModal(); if (!L.length) return aiShow('沒有新的貼文', [h('p', null, '沒有讀到可以用的貼文，或這些你都已經有了。'), h('details', null, h('summary', null, 'AI 交回來的內容'), h('div', { className: 'diff' }, md)), h('div', { className: 'row' }, h('button', { type: 'button', onClick: end }, '關閉'))]);
    go.addEventListener('click', function () { go.disabled = true; go.textContent = '存檔中…'; matCall({ do: 'keep', items: L.filter(function (x, i) { return on[i]; }).map(function (x) { return { text: x.text, from: x.from, date: x.date, url: x.url }; }) }).then(function (r) { if (!r.mats) { lab(); if (r.error === 'login') return matBad(r, function () { matResult(md, done); }); msg.textContent = '沒有存到，請再按一次。'; return; } end(); writing = false; if (!$('start').hidden) openTab('mat'); say(r.full ? '存了一部分。素材最多 200 篇，請先拿掉幾篇舊的。' : '存好了，現在有 ' + r.mats.length + ' 篇素材。', !!r.full); }); });
    aiShow('挑了 ' + L.length + ' 篇，要留哪幾篇？', [h('p', null, '打勾的才會存。請看一下是不是你寫的原文。'), L.some(function (x) { return x.who; }) ? h('p', { className: 'sub' }, '提到客人的先沒勾。看過沒有姓名、生辰，也認不出是誰，再自己勾。') : null, msg,
      h('ul', { className: 'edits' }, L.map(function (x, i) { var c = h('input', { type: 'checkbox' }); c.checked = on[i]; c.disabled = !!x.bad; c.addEventListener('change', function () { on[i] = c.checked; lab(); }); return h('li', null, h('label', { className: 'ck' }, c, h('span', null, h('b', null, matName(x)), x.why ? h('span', { className: 'sub' }, '　' + x.why) : null)), x.bad ? h('p', { className: 'sub' }, x.bad + '，不能存。') : x.who ? h('p', null, h('span', { className: 'wd-tag should' }, '提到客人')) : null, h('div', { className: 'diff' }, x.text), x.url ? h('p', { className: 'sub' }, h('a', { href: x.url, target: '_blank', rel: 'noopener' }, '看原文')) : null); })),
      h('div', { className: 'row foot2' }, go, h('button', { type: 'button', onClick: end }, '都不要'))]);
  }
  function ownMat() {
    var box = h('textarea', { rows: '8', id: 'ownmat', 'aria-label': '貼上你寫過的貼文', placeholder: '把你寫過的貼文貼在這裡，一次一篇' }), msg = h('p', { role: 'status', style: { color: 'var(--must)' } }), go = h('button', { type: 'button', className: 'go', onClick: function () {
      var x = C.mat({ text: box.value }); if (!x.text) return box.focus(); if (x.bad) { msg.textContent = x.bad + '，不能存。'; return; } go.disabled = true; matCall({ do: 'keep', items: [{ text: x.text, from: '自己貼的', date: '', url: '' }] }).then(function (r) { go.disabled = false; if (!r.mats) { if (r.error === 'login') return matBad(r, ownMat); msg.textContent = '沒有存到，請再按一次。'; return; } aiClose(); say('存好了，現在有 ' + r.mats.length + ' 篇素材。'); });
    } }, '存起來');
    aiShow('自己貼一篇', [box, h('p', { className: 'sub' }, '不要放客人的姓名、生辰，或認得出是誰的細節。'), msg, h('div', { className: 'row foot2' }, go, h('button', { type: 'button', onClick: aiClose }, '取消'))]); if (!$('ai').open) $('ai').showModal(); box.focus();
  }
  // 帶我寫：先放好架構，一次一段
  function ledWrite(title, keyword) { pick(title, keyword); if (plan) startLed(); }
  function startLed() { useDoc(); say('架構放好了，從開頭開始，一次寫一段。'); }
  function demoDraft(n, t) { var d = blank(); Object.assign(d, { demo: true, title: '（示範）' + t, keyword: t.replace(/怎麼看.*$/, ''), description: '（示範）這裡會是 AI 寫好的摘要。', body: '（示範）開頭兩段先回答標題的問題。\n\n## 先看哪裡\n\n（示範）每個大標題底下都會有內容。【大正補：客人最常誤會的是什麼？】\n\n【大正補：你看盤時第一眼先看哪裡？為什麼？】\n\n## 整理一下\n\n- （示範）重點一\n- （示範）重點二', at: Date.now(), dirty: true, ai: { by: n, at: Date.now(), notes: ['（示範）用了你 Threads 的兩則貼文。', '（示範）四化請照你的說法確認。'], seen: false } }); DB.docs[d.id] = d; persist(); left(); start(); arrived([d]); }

  // 近 30 天排行：每一列都說你寫了沒、下一步按什麼
  function hotTop(HL) {
    var R = kw && kw.hot30; if (!R || !HL.length) return ''; var FIT = { text: '前幾名是文章，適合寫。', mixed: '前幾名有文章也有排盤工具。', tool: '前幾名多是排盤工具，比較難排上去。', star: '前幾名都是星座文章，標題要寫明紫微斗數。' }, md = function (d) { return +d.slice(5, 7) + '/' + +d.slice(8); }, old = (new Date(today()) - new Date(R.date)) / 864e5 > 35;
    var rows = HL.map(function (x) {
      var pe = C.peers(x.w, kw), say1 = x.state === 'live' ? '寫過了：〈' + x.name + '〉。拉出來檢查，看有沒有要補的。' : x.state === 'draft' ? '有草稿，把它寫完。' : '還沒寫。' + (pe ? FIT[pe.fit] : ''), b = h('span', { className: 'heat' }, h('i')); b.firstChild.style.width = Math.max(3, x.v) + '%';
      return h('li', { className: 'r rank' }, h('span', { className: 'no' }, String(x.rank)), h('div', null, h('b', null, x.w), x.up ? h('span', { className: 'wd-tag should' }, '變多') : null, b, h('div', { className: 'sub' }, say1)), x.state === 'live' ? edit(x.post.slug) : h('button', { type: 'button', 'aria-label': (x.state === 'draft' ? '繼續寫：' : '寫這篇：') + x.name, onClick: function () { pick(x.name, x.keyword); } }, x.state === 'draft' ? '繼續寫' : '寫這篇'));
    });
    var chart = h('details', null, h('summary', null, '看 Google 即時的圖（前 5 名）')); chart.addEventListener('toggle', function () { if (!chart.open || chart.childNodes.length > 1) return; var q = { comparisonItem: HL.slice(0, 5).map(function (x) { return { keyword: x.w, geo: 'TW', time: 'today 1-m' }; }), category: 0, property: '' }; chart.appendChild(h('iframe', { className: 'wd-chart', title: '前 5 名最近 30 天的搜尋熱度', sandbox: 'allow-scripts allow-same-origin allow-popups', referrerpolicy: 'no-referrer', src: 'https://trends.google.com/trends/embed/explore/TIMESERIES?req=' + encodeURIComponent(JSON.stringify(q)) + '&tz=-480&hl=zh-TW' })); });
    return h('section', null, h('h2', null, '最近 30 天，大家最常搜什麼'), h('p', { className: 'sub' }, '台灣的 Google 搜尋，' + md(R.from) + '～' + md(R.to) + '，從多排到少。你寫完會自動標成「寫過了」。名次不會自動變，這份是 ' + md(R.date) + ' 整理的，超過一個月會提醒你更新。'), h('details', { className: 'sub' }, h('summary', null, '「現在該寫什麼」是怎麼選的'), h('p', null, '先看有沒有 90 天內到期的題目，像明年的流年。沒有的話，就從第 1 名往下找，選第一個你還沒寫、而且 Google 前幾名是文章的。發布或存成草稿後，會自動換下一篇。')), old ? h('p', { style: { color: 'var(--must)' } }, '這份排行是 ' + R.date + ' 整理的，已經舊了。跟 Claude 說「更新熱門排行」，或先看下面的即時圖。') : null, V.more(rows, 6), chart);
  }
  // 一句話說這個字紅不紅、要不要換個說法
  function heatRow(k) {
    var x = C.hot(k, kw), rc = C.recent(k, kw), ht = C.heat(k, kw), sh = C.shorter(k, kw), q = '「' + k + '」', b = x && x.better, t;
    if (x && x.level) { t = h('span', { className: 'wd-tag ' + ({ hot: 'hot', warm: 'should' }[x.level] || '') }, { hot: '很多人搜', warm: '有人搜', cold: '很少人搜' }[x.level]); return h('div', { className: 'r' }, t, h('div', null, x.rank ? '「' + x.w + '」最近 30 天排第 ' + x.rank + ' 名' + (x.up ? '，還在變多。' : '。') : '最近 30 天，' + { hot: '很多人', warm: '有一些人', cold: '很少人' }[x.level] + '搜「' + x.w + '」。', b ? tip(b) : null)); }
    if (b) return h('div', { className: 'r' }, h('span', { className: 'wd-tag should' }, '換個字'), h('div', null, q + '還沒量過。', tip(b)));
    return h('div', { className: 'r' }, rc ? h('span', { className: 'wd-tag hot' }, '近期熱門') : V.heatTag(ht) || h('span', { className: 'wd-tag' }, '熱度'), h('div', null, rc ? q + '最近 90 天常被搜。' : ht ? q + { hot: '很多人搜。', warm: '有人在搜。', cold: '很少人搜，寫了也好，但別期待太多點擊。' }[ht.level] : q + '還沒量過，打開下面的圖就知道。', sh && !rc ? h('div', { className: 'sub' }, '單打「' + sh.word + '」的人多很多，標題可以把這個字寫清楚。') : null));
    function tip(b) { return h('div', null, '大家更常打「', h('b', null, b.w), '」（第 ' + b.rank + ' 名），標題用這個字，比較容易被找到。'); }
  }
  var hotTag = function (k) { var x = C.hot(k, kw); return x && x.level ? h('span', { className: 'wd-tag ' + ({ hot: 'hot', warm: 'should' }[x.level] || '') }, x.rank && x.level === 'hot' ? '第 ' + x.rank + ' 名' : { hot: '很多人搜', warm: '有人搜', cold: '很少人搜' }[x.level]) : C.recent(k, kw) ? h('span', { className: 'wd-tag hot' }, '近期熱門') : V.heatTag(C.heat(k, kw)); };

  /* ── 右邊 ── */
  var FIELD = { title: 'title', 'title-unique': 'title', 'title-len': 'title', 'title-hype': 'title', 'title-year': 'title', 'title-stuff': 'title', 'kw-title': 'title', 'description-unique': 'description', keyword: 'keyword', slug: 'slug', topic: 'sub', description: 'description', 'description-len': 'description', cover: 'cover', 'cover-alt': 'imageAlt', faq: 'addfaq', 'faq-full': 'addfaq', 'faq-dup': 'addfaq', tags: 'tags' };
  /* 帶你到要改的地方：一處一處選起來，下面的小條寫怎麼改 */
  var fix = null, RX = { hole: C.HOLE, punct: C.PUNCT, when: C.WHEN, caiku: /財庫/g, words: /注定|不?一定會|開運|改運/g, pii: /09\d{2}[-\s]?\d{3}[-\s]?\d{3}|[\w.+-]+@[\w-]+\.[\w.]+/g, filler: C.FILLER };
  function sure(t, m) { if (!/一定會/.test(m[0])) return true; var a = t.slice(0, m.index).search(/[^。！？\n]*$/), b = t.slice(m.index).match(/^[^。！？\n]*[。！？]?/)[0]; return m[0] === '一定會' && !C.mild(t.slice(a, m.index) + b); }
  function spots(id) {
    if (id === 'say') { if (rawMode || !keep.say) return []; var sk = C.norm(keep.say.text), sn = [].filter.call(bodyEl.querySelectorAll('#body>p,#body>div,#body>h2,#body>h3,#body li,#body blockquote'), function (e) { return C.norm(e.textContent).indexOf(sk) >= 0; }).pop(); if (!sn) return []; var sr = document.createRange(); sr.selectNodeContents(sn); return [sr]; }
    if (/^r-/.test(id)) { if (rawMode) return []; var rd = C.read(art(cur)).filter(function (x) { return 'r-' + x.id === id; })[0], nd = [].slice.call(bodyEl.querySelectorAll('#body>p,#body>div,#body>h2,#body li,#body blockquote')), got = [], todo = id === 'r-plain' ? rd.show.filter(function (x) { return !x.ok; }) : []; (todo.length ? todo : rd.show).forEach(function (x) { var k = C.norm(x.t || x.h), n = nd.filter(function (e) { return k && C.norm(e.textContent).indexOf(k) >= 0; })[0]; if (!n) n = nd.filter(function (e) { return k && C.norm(e.textContent) && k.indexOf(C.norm(e.textContent)) === 0; })[0]; if (n && got.indexOf(n) < 0) got.push(n); }); return got.map(function (n) { var r = document.createRange(); r.selectNodeContents(n); return r; }); }
    if (id === 'echo') RX.echo = new RegExp(C.echoes(art(cur)).map(function (x) { return x.w; }).join('|') || '(?!)', 'g');
    var el = function (sel, ok) { return [].filter.call(bodyEl.querySelectorAll(sel), ok || function () { return true; }).map(function (n) { var r = document.createRange(); if (n.tagName === 'IMG') r.selectNode(n); else r.selectNodeContents(n); return r; }); }, tx = function (n) { return n.textContent.replace(/\s+/g, ' ').trim(); }, n = function (x) { return Array.from(tx(x)).length; }, top = '#body>p,#body>div', href = function (a) { return a.getAttribute('href') || ''; };
    var rx = id === 'stuffing' && cur.keyword.trim() ? new RegExp(cur.keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : RX[id], out = [], w, t, m;
    if (rx) { if (rawMode) { rx.lastIndex = 0; while ((m = rx.exec(rawEl.value))) if (sure(rawEl.value, m)) out.push([m.index, m.index + m[0].length]); return out; } w = document.createTreeWalker(bodyEl, 4); while ((t = w.nextNode())) { rx.lastIndex = 0; while ((m = rx.exec(t.nodeValue))) if (sure(t.nodeValue, m)) { var r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); out.push(r); } } return out; }
    if (rawMode) return [];
    if (id === 'one-line') return el(top, function (p) { return tx(p) && !p.querySelector('img') && (tx(p).match(/[。！？]/g) || []).length <= 1 && n(p) < 60; });
    if (id === 'bullets') return el(top, function (p) { return (tx(p).match(/[•●▪◦‧]/g) || []).length > 1; });
    if (id === 'long') return el(top, function (p) { return n(p) > 220; });
    if (id === 'ymyl') return el(top, function (p) { return /自殺|憂鬱|懷孕|生育|疾病|生病|手術|離婚協議|監護權|官司|法律|股票|投資|貸款/.test(tx(p)); }).slice(0, 1);
    if (id === 'kw-open') return el(top, tx).slice(0, 1);
    if (id === 'h2' || id === 'kw-h2') return el('h2');
    if (id === 'skip') { var last = 1; return el('h2,h3,h4,h5,h6', function (x) { var l = +x.tagName[1], bad = l > last + 1; last = l; return bad; }); }
    if (id === 'old-url') return el('a', function (a) { return /dazhen-site\.(netlify\.app|pages\.dev)/.test(href(a)); });
    if (id === 'anchor') return el('a', function (a) { return /^(點這裡|按這裡|這裡|這篇|這篇文章|瞭解更多|了解更多|瞭解詳情|了解詳情|連結|網站|看更多)?$/.test(tx(a)); });
    if (id === 'dead') return el('a', function (a) { var s = (href(a).match(/^(?:https?:\/\/(?:www\.)?starrygoat\.com)?\/blog\/([^/#?]+)/) || [])[1]; try { s = s && decodeURIComponent(s); } catch (e) { /* 照原樣比 */ } return s && index && !bySlug(s); });
    if (id === 'alt') return el('img', function (i) { return C.badAlt(i.getAttribute('alt')); });
    if (id === 'source') return el('#body>p,#body>div,#body li,#body blockquote', function (p) { return C.CLAIM.test(tx(p)) && !p.querySelector('a[href^="http"]'); });
    if (id === 'link-alone') return el(top, function (p) { var a = p.querySelectorAll('a'); return a.length === 1 && tx(a[0]).replace(/[。.]$/, '') === tx(p).replace(/[。.]$/, ''); });
    if (id === 'cta') return el('a', function (a) { return C.CTA.test(href(a)); }).slice(1);
    if (id === 'link-dup') { var cn = {}, u = function (a) { return href(a).replace(/^https?:\/\/(www\.)?starrygoat\.com/, ''); }; el('a', function (a) { cn[u(a)] = (cn[u(a)] || 0) + 1; return false; }); return el('a', function (a) { return cn[u(a)] > 2; }).slice(1); }
    if (id === 'dup-h') { var hs = {}; return el('h2,h3,h4,h5,h6', function (x) { var k = C.norm(tx(x)), was = hs[k]; hs[k] = 1; return was; }); }
    if (id === 'h-stuck') return el('h2,h3,h4,h5,h6', function (x) { return C.stuck('## ' + x.textContent.replace(/\s+/g, ' ')) !== null; });
    if (id === 'empty-h') return el('h2,h3,h4,h5,h6', function (x) { var y = x.nextElementSibling; while (y && !tx(y) && !y.querySelector('img') && !/^H\d$/.test(y.tagName)) y = y.nextElementSibling; return !y || (/^H\d$/.test(y.tagName) && +y.tagName[1] <= +x.tagName[1]); });
    if (id === 'faq-dup') return el('h2,h3,h4,p,li', function (x) { return cur.faq.some(function (f) { return f.q.trim() && C.norm(tx(x)) === C.norm(f.q); }); });
    return [];
  }
  function queue() { var L = C.check(art(cur), all()).filter(function (x) { return !x.ok; }); return L.filter(function (x) { return x.level === 'must'; }).concat(L.filter(function (x) { return x.level === 'should'; })); }
  function goto(id) {
    if ($('res').open) $('res').close(); document.body.classList.remove('right'); dock(); fix = { id: id, i: 0, n: 0 }; show();
    if (id === 'inner') { keep.link = true; right(); if (window.innerWidth <= 860) return; }
  }
  function show() {   // 選起第 i 處；沒有特定位置就到那一格
    var s = spots(fix.id), f = FIELD[fix.id] || 'body', el = $(f), at; fix.n = s.length; if (fix.i >= s.length) fix.i = 0; at = s[fix.i];
    if (!at && /^(hole|pii|when|punct|echo)$/.test(fix.id)) { f = 'description'; el = $(f); [$('title'), $('description')].concat([].slice.call($('faq').querySelectorAll('input,textarea'))).some(function (n) { RX[fix.id].lastIndex = 0; var m = RX[fix.id].exec(n.value); if (!m) return false; el = n; var up = n.closest('details'); while (up) { up.open = true; up = up.parentElement.closest('details'); } setTimeout(function () { n.focus(); n.setSelectionRange(m.index, m.index + m[0].length); }); return true; }); }
    if (at && !rawMode) { bodyEl.focus({ preventScroll: true }); var g = getSelection(), n = at.startContainer; g.removeAllRanges(); g.addRange(at); (n.nodeType === 1 ? n : n.parentElement).scrollIntoView({ block: 'center' }); }
    else if (at) { rawEl.focus(); rawEl.setSelectionRange(at[0], at[1]); }
    else { if (f !== 'body' && $('meta').contains(el)) $('meta').open = true; if (f === 'body' && rawMode) el = rawEl; el.scrollIntoView({ block: f === 'body' ? 'start' : 'center' }); el.focus({ preventScroll: true }); }
    bar();
  }
  function bar() {
    var B = $('fixbar'); if (!fix || !has(cur)) { fix = null; B.hidden = true; document.body.classList.remove('fixing'); return; } var Q = queue(), me = Q.filter(function (x) { return x.id === fix.id; })[0], at = Q.indexOf(me), n = spots(fix.id).length, nx = me ? Q[at + 1] : Q[0], rr = /^r-/.test(fix.id) ? C.read(art(cur)).filter(function (x) { return 'r-' + x.id === fix.id; })[0] : null, btn = function (t, fn, c) { return h('button', { type: 'button', className: c || '', onClick: fn }, t); };
    if (rr) { me = { text: rr.rule, id: fix.id, how: (rr.none ? rr.none + ' ' : '') + rr.guide.fix }; nx = null; }
    if (fix.id === 'say' && keep.say) { me = { text: keep.say.label, id: 'say', how: '「' + keep.say.text + '」' + (keep.say.why ? '　' + keep.say.why : '') + '　要不要改由你決定。' }; nx = null; }
    if (fix.id === 'body' && !cur.body.trim()) me = { text: '還沒有內文', id: 'body' };
    B.hidden = false; document.body.classList.add('fixing'); B.replaceChildren(h('div', { role: 'status' }, h('b', null, me ? me.text : '這一項改好了'), me && n > 1 ? h('span', { className: 'sub' }, '　第 ' + (Math.min(fix.i, n - 1) + 1) + '／' + n + ' 處') : '', h('div', null, me ? me.how || C.HOW[me.id] || '' : nx ? '還有 ' + Q.length + ' 項可以看。' : '全部都改好了。')), h('div', { className: 'row' },
      me && (n > 1 || (n && n < fix.n)) ? btn('下一處', function () { var now = spots(fix.id).length; if (now >= fix.n) fix.i++; show(); }, 'go') : '', nx ? btn(me && me.level === 'should' ? '這項跳過' : '下一項', function () { goto(nx.id); }, me && (n > 1 || (n && n < fix.n)) ? '' : 'go') : '', btn('回到檢查結果', function () { var sy = fix.id === 'say'; fix = null; bar(); review(rr ? 'read' : sy ? 'look' : 0); }), btn('關閉', function () { fix = null; bar(); })));
  }
  // 先看 Google 前幾篇在寫什麼
  function serp(k) {
    var p = C.peers(k, kw), g = h('div', { className: 'sub' }, h('a', { href: 'https://www.google.com/search?hl=zh-TW&gl=tw&q=' + encodeURIComponent(k), target: '_blank', rel: 'noopener noreferrer' }, '在 Google 搜「' + k + '」'), p ? '，看現在的排名。用無痕視窗比較準。' : '。用無痕視窗看比較準，跳過廣告，看前三篇在講什麼、少講什麼。前三篇都是文章，才適合用文章來寫。'); if (!p) return g;
    return h('div', null, h('p', null, p.note), h('ul', { className: 'peer' }, p.list.map(function (x) { return h('li', null, h('a', { href: x[2], target: '_blank', rel: 'noopener noreferrer' }, x[0]), h('span', { className: 'sub' }, '　' + x[1])); })), h('p', { className: 'sub' }, (p.from || '搜「' + p.q + '」') + '時，Google 第一頁的文章，' + p.date + ' 整理。看他們在回答什麼問題就好，標題不要照抄。'), g);
  }
  var keep = {}, fold = function (id, title, kids, on) { var d = h('details', { open: id in keep ? keep[id] : !!on }, h('summary', null, title), h('div', null, kids)); d.firstChild.addEventListener('click', function () { keep[id] = !d.open; }); return d; };
  function rules() { return h('ol', { className: 'rules' }, C.RULES.map(function (r) { return h('li', null, r[1]); })); }
  /* ── 上線後要求建立索引 ── Google 沒有開放程式代按，所以提醒大正按，並記下日期 */
  var GSC = 'https://search.google.com/search-console?resource_id=sc-domain%3Astarrygoat.com';
  function mark(slug, v) { DB.idx = DB.idx || {}; DB.idx[slug] = Object.assign(DB.idx[slug] || {}, v); persist(); }
  function asked() { var o = {}, I = DB.idx || {}; Object.keys(I).forEach(function (s) { if (I[s].day) o[s] = I[s].day; }); return o; }
  function waiting() {   // 從工作台發布的（含修改），加上兩週內新上線的
    var I = DB.idx || {}, out = Object.keys(I).filter(function (s) { return I[s].live && !(I[s].done >= I[s].live); }).map(function (s) { var p = bySlug(s); return { slug: s, title: p ? p.title : I[s].title || s, up: !!p }; });
    (index ? index.posts : []).forEach(function (p) { var n = (new Date(today()) - new Date(p.date)) / 864e5; if (!I[p.slug] && n >= 0 && n < 14) out.push({ slug: p.slug, title: p.title, up: true }); }); return out;
  }
  function todo() {
    var box = $('todo'), W = waiting(); box.hidden = !W.length; if (!W.length) return;
    box.replaceChildren(h('h2', null, '已經上線，還沒按「要求建立索引」'), h('p', null, '按下面的按鈕，把網址貼到 Search Console 最上面的框，按 Enter，再按「要求建立索引」。'), h('ul', null, W.map(function (w) {
      var url = 'https://starrygoat.com/blog/' + w.slug + '/';
      return h('li', { className: 'r' }, h('div', null, h('b', null, w.title), h('div', { className: 'sub' }, w.up ? url : '剛發布，網站一兩分鐘後才會更新')), h('button', { type: 'button', className: 'go', onClick: function (e) { V.copy(url, e, '網址複製好了'); window.open(GSC, '_blank', 'noopener'); } }, '複製網址，去按'), h('button', { type: 'button', 'aria-label': '按好了：' + w.title, onClick: function () { mark(w.slug, { done: Date.now(), day: today() }); advise(); draw(); say('記下來了，〈' + w.title + '〉滿 4 週再看成效。'); } }, '按好了'));
    })));
  }

  /* ── 送出前檢查 ── 能照規則改的一鍵調整；要動腦的給建議寫法；都可以復原 */
  function fixes() { return X.fixes(art(cur), live(), kw, today(), { live: !!cur.remote, year: String((cur.front || {}).date || today()).slice(0, 4) }); }
  var KEEP = ['title', 'keyword', 'description', 'body', 'slug', 'sub', 'tags', 'faq'], NAMES = { title: '標題', keyword: '主要關鍵字', description: '摘要', slug: '網址代稱', sub: '分類', tags: '標籤', faq: '常見問題' };
  var snap = function (d) { var o = {}; KEEP.forEach(function (k) { o[k] = d[k]; }); return JSON.stringify(o); };
  function write(d, more) { var was = snap(d), old = undo; Object.assign(d, more); d.dirty = true; d.at = Date.now(); open(d); undo = { id: d.id, was: was, now: snap(d), prev: old && old.id === d.id && old.now === was ? old : null }; }   // 記下改前的樣子，才能復原
  function put(items) { fix = null; var clean = !unproofed(cur).length; write(cur, X.apply(cur, items)); if (clean) { proofed(cur); persist(); } review(items.length); }   // 照規則改的，不用再校正一次
  function diffBox(x) { return h('div', { className: 'diff' }, C.diff(String(x.old), String(x.text)).map(function (y) { return y[0] ? h(y[0] < 0 ? 'del' : 'ins', null, y[1]) : h('span', null, y[1]); })); }
  var whereOf = function (x) { return x.at || (x.k === 'body' ? '第 ' + (x.src[0] + 1) + ' 段' : NAMES[x.k]); };
  // 標點、重複的字、留空：一處一處列出改前改後，按了才動
  function useRow(u) {
    if (!u.at) return h('div', { className: 'use' }, h('span', null, u.text), h('button', { type: 'button', onClick: function () { put([u.item]); } }, u.go || '用這句'));
    var b = function (t, f, c) { return h('button', { type: 'button', className: c || '', 'aria-label': t + '：' + u.at, onClick: f }, t); }, at = u.text ? u.text.indexOf(u.w) : -1;
    return h('div', { className: 'use one' }, h('b', null, u.at), u.diff ? diffBox(u.item) : h('p', null, u.text.slice(0, at), h('mark', null, u.w), u.text.slice(at + u.w.length).split(u.w).reduce(function (L, t, i) { return L.concat(i ? [h('mark', null, u.w), t] : [t]); }, [])), h('div', { className: 'chips' },
      u.hole && u.hole.item.k === 'body' ? b('我用講的，AI 幫我補', function () { tell({ old: u.hole.cell.t, t: u.hole.t }, [u.hole.ask || '這裡你想講什麼？']); }, 'go') : '', u.item ? b(u.go, function () { put([u.item]); }, u.hole ? '' : 'go') : '', u.pass ? b('這樣沒錯', function () { cur.passed = Object.assign({}, cur.passed); cur.passed[u.pass] = 1; persist(); review(); }) : ''));
  }
  function review(done) {
    if (!has(cur)) { say('先打開或寫一篇文章，再按檢查。', true); return; } var toRead = done === 'read', toZone = done === 'ai', toLook = done === 'look'; done = typeof done === 'number' ? done : 0; var a = art(cur), ix = all(), list = C.check(a, ix), of = function (L, l) { return L.filter(function (x) { return !x.ok && x.level === l; }); }, dup = ix ? C.overlap(a, ix).filter(function (o) { return o.level === 'high'; }) : [], nobody = !cur.body.trim();
    var fx = nobody ? [] : fixes(), then = fx.length ? C.check(art(Object.assign({}, cur, X.apply(cur, fx))), ix) : list, must = of(list, 'must'), m2 = of(then, 'must'), s2 = of(then, 'should'), all1 = must.length + of(list, 'should').length + (nobody ? 1 : 0); if (nobody) { must.unshift({ id: 'body' }); m2.unshift({ id: 'body', text: '還沒有內文', src: '規範' }); } var saved = !!(cur.remote && cur.remote.pr && !cur.dirty);
    var row = function (x) {
      var n = spots(x.id).length, ad = X.advice(x.id, a, live()); return h('li', { className: 'r' }, h('div', null, h('b', null, x.text), h('div', null, C.HOW[x.id] || '', ad.say ? ' ' + ad.say : ''),
        x.id === 'hole' && ad.use.length > 1 ? h('div', { className: 'chips', style: { margin: '8px 0' } }, h('button', { type: 'button', className: 'go', onClick: fillAll }, '一次答完 ' + ad.use.length + ' 題，AI 幫我補')) : '', ad.use.map(useRow)), h('button', { type: 'button', 'aria-label': '去改：' + x.text, onClick: function () { goto(x.id); } }, n > 1 ? '去改（' + n + ' 處）' : '去改'));
    };
    var on = fx.map(function () { return true; }), go = h('button', { type: 'button', className: 'go', onClick: function () { put(fx.filter(function (x, i) { return on[i]; })); } }), lab = function () { var n = on.filter(Boolean).length; go.textContent = n ? '一鍵調整 ' + n + ' 處' : '沒有勾選'; go.disabled = !n; }; lab();
    var why = []; fx.forEach(function (x) { x.why.split('、').forEach(function (w) { w = x.k === 'body' || x.f ? w : NAMES[x.k] + '：' + w; if (why.indexOf(w) < 0) why.push(w); }); });
    var auto1 = fx.length ? h('section', { className: 'fixall' }, h('h3', null, '這 ' + fx.length + ' 處可以自動改好'), h('ul', { className: 'how' }, why.map(function (w) { return h('li', null, w); })), h('div', { className: 'row' }, go),
      h('details', { open: fx.length < 9 }, h('summary', null, '會改成什麼'), h('p', { className: 'sub' }, '劃掉的是原本的，有底色的是新的。不要的就取消勾選。'), h('ul', { className: 'edits' }, fx.map(function (x, i) { var c = h('input', { type: 'checkbox' }); c.checked = true; c.addEventListener('change', function () { on[i] = c.checked; lab(); }); return h('li', null, h('label', { className: 'ck' }, c, h('span', null, h('b', null, whereOf(x)), h('span', { className: 'sub' }, '　' + x.why))), x.k === 'sub' ? h('p', null, '選「' + subName(x.text) + '」') : diffBox(x)); })))) : null;
    var ask = C.needs(list).length, un = nobody ? 0 : unread(cur).length, typo = nobody ? 0 : unproofed(cur).length;
    $('resh').textContent = must.length ? '有 ' + all1 + ' 項不符合規範' : all1 ? '必要的都符合，還有 ' + all1 + ' 項可以更好' : typo ? '電腦查的都符合，錯字還沒校正' : un ? '電腦查的都符合，還有 ' + un + ' 條要你確認' : saved ? '可以發布了' : '可以存成草稿了';
    $('resb').replaceChildren.apply($('resb'), [
      done ? h('div', { className: 'did', role: 'status' }, h('span', null, '改好 ' + done + ' 處了。'), h('button', { type: 'button', onClick: function () { back(); review(); } }, '復原')) : null,
      h('p', null, must.length ? '其中 ' + must.length + ' 項一定要先改，改完才能發布。' : all1 ? typo ? '先請 AI 校正錯字才能發布。其他的挑你覺得有道理的改。' : '挑你覺得有道理的改，不改也能發布。' : '' + (typo ? '先請 AI 校正錯字，再確認 7 條，就能發布。' : un ? '下面 7 條確認完就能發布。' : saved ? '看過預覽就可以發布。' : '先存成草稿，看過預覽再發布。')), cur.remote || nobody ? null : h('p', { className: 'sub' }, '存成草稿後，稿子會放在公開的 GitHub，知道地方的人看得到。還不想給人看，就先不要存，這裡會自動備份。'), auto1,
      m2.length ? h('section', null, h('h3', null, '電腦檢查：要改的 ' + m2.length + ' 項'), h('ul', null, m2.map(row))) : null, dup.length ? h('ul', null, dup.slice(0, 2).map(function (o) { return h('li', { className: 'r' }, h('span', { className: 'wd-tag must' }, '重複'), h('div', null, '和〈' + o.title + '〉回答同一題', h('div', { className: 'sub' }, o.why))); })) : null,
      s2.length ? h('details', { open: !m2.length && !un }, h('summary', null, '電腦檢查：改了會更好 ' + s2.length + ' 項（不改也能發布）'), h('ul', null, s2.map(row))) : null,
      nobody ? null : aiZone(ask), nobody ? null : readBox(foot),
      must.length ? null : h('div', { className: 'note' }, h('b', null, '發布後，記得按「要求建立索引」'), h('p', null, '要等文章上線才能按。發布後，工作台最上面會幫你複製網址、打開 Search Console。之後看成效，就從你按的那天算。')),
      must.length ? null : h('details', null, h('summary', null, '發布之後要做的 ' + C.AFTER.length + ' 件事'), h('ol', { className: 'heads' }, C.AFTER.map(function (x) { return h('li', null, x); }))),
      h('section', { className: 'every' }, h('h3', null, '電腦檢查：全部 ' + list.length + ' 項，' + list.filter(function (x) { return x.ok; }).length + ' 項符合'), C.grouped(list).map(function (g) { var n = g.list.filter(function (x) { return x.ok; }).length, full = n === g.list.length; return h('details', null, h('summary', null, h('span', { className: full ? 'yes' : 'no' }, full ? '✓' : '✕'), ' ' + g.name, h('span', { className: 'sub' }, '　' + n + '／' + g.list.length)), h('ul', null, g.list.map(function (x) { return h('li', null, h('span', { className: x.ok ? 'yes' : 'no' }, x.ok ? '✓' : '✕'), h('span', null, x.text)); }))); }), h('p', { className: 'sub' }, '符合規則能讓 Google 看懂，不保證排名。'))].filter(Boolean));
    foot(); $('ressave').className = must.length ? '' : 'go'; $('ressave').hidden = saved && !!must.length; $('ressave').textContent = saved ? '發布上線' : must.length ? '先存成草稿' : '存成草稿'; $('ressave').dataset.do = saved ? 'pub' : 'save'; $('resx').textContent = must.length ? '回去改' : '關閉'; if (!$('res').open) $('res').showModal(); $('res').scrollTop = 0; if (toRead && $('read7')) $('read7').scrollIntoView(); if ((toZone || toLook) && $('aizone')) { if (toLook && $('lookd')) $('lookd').open = true; $(toLook && $('lookd') ? 'lookd' : 'aizone').scrollIntoView(); }
    function foot() { var n = nobody ? 0 : unread(cur).length, t = nobody ? 0 : unproofed(cur).length; $('ressave').disabled = saved && n + t > 0; $('reswhy').hidden = !(saved && n + t && !must.length); $('reswhy').textContent = '還不能發布：' + [t ? '錯字還沒校正' : '', n ? '還有 ' + n + ' 條你還沒確認' : ''].filter(Boolean).join('，') + '。'; }
  }
  /* AI 建議：和電腦檢查、你自己確認分開。AI 看過 7 條的結果留著，看那一條時放在旁邊參考 */
  var AIS = { ok: ['有做到', 'yes'], fix: ['要改', 'no'], ask: ['要你確認', 'ask1'], '': ['沒回報', 'none'] };
  function ruleList(L) { return h('ul', { className: 'air' }, L.map(function (x, i) { var g = AIS[x.s] || AIS['']; return h('li', null, h('b', { className: g[1] }, g[0]), h('span', null, (i + 1) + '. ' + x.rule, x.t ? h('span', { className: 'say7' }, x.t) : '')); })); }
  function tally(L) { return [['ok', '有做到'], ['fix', '要改'], ['ask', '要你確認'], ['', '沒回報']].map(function (g) { var n = L.filter(function (x) { return (x.s || '') === g[0]; }).length; return n ? n + ' 條' + g[1] : ''; }).filter(Boolean).join('，'); }
  /* 讀者的眼光：當客人讀一遍，再看小問題有沒有回答。都是提醒，不擋發布。pick 有給就是剛交回來、可以勾要補的 */
  var HAVE = { yes: ['有回答', 'yes'], some: ['只提到', 'none'], no: ['沒有', 'none'] }, KINDS = [['left', '讀完還沒得到答案'], ['ad', '讀起來像廣告'], ['any', '換成別的老師也說得通']];
  function lookSum(K) { var n = K.left.length + K.ad.length + K.any.length, y = K.Q.filter(function (q) { return q.s === 'yes' || q.done; }).length; return (n ? n + ' 個提醒' : '沒有要提醒的句子') + (K.Q.length ? '，小問題 ' + K.Q.length + ' 題，' + y + ' 題有回答' : ''); }
  // 要大正回答的，一次最多 5 題
  function askList(K) { return K ? K.Q.filter(function (q) { return q.ask && !q.done; }).concat(K.left.filter(function (x) { return !x.done; })).slice(0, 5) : []; }
  function lookBox(K, pick) {
    var all1 = C.norm([cur.title, cur.description, cur.body].concat(cur.faq.map(function (f) { return f.q + f.a; })).join('').replace(/\]\([^)]*\)/g, '')), any = false;
    var kinds = KINDS.map(function (k) { var L = K[k[0]]; if (!L.length) return null; any = true; return h('div', null, h('b', null, k[1]), h('ul', { className: 'how' }, L.map(function (x) {
      var here = k[0] !== 'left' && all1.indexOf(C.norm(x.text)) >= 0; return h('li', null, k[0] === 'left' ? x.text : '「' + x.text + '」', x.why ? h('span', { className: 'sub' }, '　' + x.why) : '', x.done ? h('span', { className: 'sub' }, '　你回答過了') : k[0] !== 'left' && !here ? h('span', { className: 'sub' }, '　這句改過了') : '', !pick && here ? h('button', { type: 'button', className: 'mini1', 'aria-label': '去看：' + x.text, onClick: function () { keep.say = { text: x.text, why: x.why, label: k[1] }; goto('say'); } }, '去看') : ''); }))); });
    return h('div', { className: 'eyes' }, h('h3', null, '當客人讀一遍'), any ? [h('p', { className: 'sub' }, '只是提醒，不改也能發布。'), kinds] : h('p', { className: 'sub' }, '沒有要提醒的句子。'),
      K.Q.length ? [h('h3', null, '讀者接著會問的 ' + K.Q.length + ' 題'), h('p', { className: 'sub' }, '題目是 AI 猜的，不是真的搜尋紀錄。' + (pick && K.Q.some(function (q) { return q.add && !q.done; }) ? '要補的自己勾，' : '缺的') + '補在這一篇就好，不用另外開文章。'), h('ul', { className: 'air' }, K.Q.map(function (q, i) {
        var g = q.done ? ['補了', 'yes'] : HAVE[q.s], box = ''; if (q.add && !q.done) {
          var c = h('input', { type: 'checkbox' }), ins = h('p', { className: 'addp' }, q.add); if (pick) c.addEventListener('change', function () { pick(i, c.checked); });
          box = h('div', null, pick ? h('label', { className: 'ck' }, c, h('span', null, '補在第 ' + q.at + ' 段後面')) : '', ins, /\d/.test(q.add) ? h('p', { className: 'sub' }, h('span', { className: 'wd-tag should' }, '有數字'), ' 請確認是對的。') : '', pick ? '' : h('button', { type: 'button', 'aria-label': '放進文章：' + q.q, onClick: function () { addOne(q); } }, '放進文章'));
        } else if (q.ask && !q.done) box = h('p', { className: 'say7' }, '要問你：' + q.ask);
        return h('li', null, h('b', { className: g[1] }, g[0]), h('div', null, q.q, q.s === 'yes' && q.n ? h('span', { className: 'sub' }, '　第 ' + q.n + ' 段') : '', box)); }))] : '');
  }
  function addOne(q) { var x = C.applyPolish(art(cur), [{ k: 'add', old: q.old, nth: q.nth, of: q.of, text: q.add, any: 1 }]); q.done = 1; var k = {}; k[C.hash(q.add)] = 1; write(cur, { body: x.body }); proofed(cur, k); persist(); review('look'); }
  function toAi(only) { $('res').close(); getSelection().removeAllRanges(); ai(only); }
  function aiZone(n) {
    var L = cur.ai7 && cur.ai7.L, wait = DB.job && !DB.job.reply && DB.job.kind === 'polish' && DB.job.doc === cur.id, back1 = DB.job && DB.job.reply && DB.job.doc === cur.id;
    var U = unproofed(cur), all1 = C.pieces(art(cur)).length, part = U.length < all1 && U.length <= 8, few = U.length && part && U.every(function (x) { return x.n; }) ? U.map(function (x) { return x.n; }) : null, skip = !!(cur.proof && cur.proof.skip) && !U.length, B = function (t, f, c) { return h('button', { type: 'button', className: c || '', onClick: f }, t); };
    return h('section', { id: 'aizone', className: U.length ? 'typo' : '' }, h('h3', null, U.length ? '錯字還沒校正' : '錯字和 AI 建議'),
      U.length ? h('p', null, part ? '後來改過 ' + U.length + ' 處：' + U.map(function (x) { return x.at; }).join('、') + '。這幾處還沒校正。' : '同音字、打錯的字，電腦檢查不出來，要請 AI 讀過一次才能發布。') : h('p', { className: skip ? '' : 'yes' }, skip ? '這次你選了跳過錯字校正。內容再改，會重新提醒。' : '✓ 錯字校正過了。'),
      L ? h('details', null, h('summary', null, (cur.ai7.by || 'AI') + ' 上次看 7 條：' + tally(L)), ruleList(L)) : null,
      cur.look ? h('details', { id: 'lookd' }, h('summary', null, (cur.look.by || 'AI') + ' 上次當客人讀：' + lookSum(cur.look)), lookBox(cur.look), askList(cur.look).length ? h('p', { className: 'chips' }, B('回答這 ' + askList(cur.look).length + ' 題，AI 幫我補', function () { fillAll(askList(cur.look)); })) : null) : null,
      h('p', null, wait ? '已經交給 AI 了，還沒交回來。' : back1 ? 'AI 交回來了，還沒看。' : 'AI 會改錯字、潤稿、看 7 條、當客人讀一遍' + (n ? '，也會處理電腦檢查沒過的其中 ' + n + ' 項' : '') + '。'),
      h('p', { className: 'chips' }, back1 ? B('看 AI 的結果', function () { $('res').close(); showReply(); }, 'go') : wait ? B('看怎麼交給 AI', function () { toAi(); }) : [few ? B('只校正改過的 ' + few.length + ' 段', function () { toAi(few); }, 'go') : '', B(few ? '整篇交給 AI 校正' : '交給 AI 校正', function () { toAi(); }, U.length && !few ? 'go' : '')], U.length ? B('這次先跳過', function () { cur.proof = { seen: (cur.proof || {}).seen || {}, skip: whole(C.pieces(art(cur))) }; persist(); review('ai'); }) : ''), wait || back1 ? null : h('p', { className: 'sub' }, HOWAI));
  }
  /* 7 條一次看一條：該看的句子直接拿出來，不用背 */
  function readBox(then) {
    var box = h('section', { id: 'read7' }), at = -1;
    var glued = fixes().filter(function (f) { return f.ids.indexOf('h-stuck') >= 0; });
    (function show(go) {
      var L = C.read(art(cur)), k = cur.read || {}, ok = function (x) { return k[x.id] === x.key; }, n = L.filter(ok).length; at = go === undefined ? L.findIndex(function (x) { return !ok(x); }) : go; var x = L[at];
      box.replaceChildren(h('h3', null, '你自己確認的 7 條', h('span', { className: 'sub' }, '　你確認了 ' + n + '／7。打勾是你按的，不是電腦或 AI 判斷的')),
        h('div', { className: 'steps' }, L.map(function (y, i) { return h('button', { type: 'button', className: ok(y) ? 'yes' : '', 'aria-current': i === at ? 'step' : 'false', 'aria-label': '第 ' + (i + 1) + ' 條，' + (ok(y) ? '你確認過了' : '還沒確認') + '：' + y.rule, onClick: function () { show(i); } }, ok(y) ? '✓' : String(i + 1)); })),
        x ? h('div', { className: 'card7', tabIndex: -1 }, h('b', null, x.rule), h('p', { className: 'sub' }, '這樣就算做到：' + x.guide.look), x.top ? h('p', { className: 'sub' }, '標題：' + x.top) : '', x.none ? h('p', { className: 'none' }, x.none) : x.id === 'plain' ? termBox(x.show) : h('ul', null, x.show.map(function (s) { return h('li', null, s.h ? h('b', null, s.h) : '', s.t ? h('span', null, s.t) : s.stuck ? h('span', { className: 'none' }, '內文黏在標題裡了。', glued.length ? h('button', { type: 'button', onClick: function () { put(glued); } }, '幫我分開') : '請把游標放在標題和內文中間，按 Enter。') : h('span', { className: 'none' }, '底下還沒有內容')); })), teach(x),
          said(x), h('p', { className: 'ask' }, x.ask),
          h('div', { className: 'row' }, h('button', { type: 'button', className: 'go', onClick: function () { cur.read = Object.assign({}, cur.read); cur.read[x.id] = x.key; persist(); show(); then(); var c = box.querySelector('.card7'); if (c) c.focus({ preventScroll: true }); } }, ok(x) ? '我確認過了，下一條' : '我確認有做到'), h('button', { type: 'button', onClick: function () { goto('r-' + x.id); } }, '去改'))) : h('p', { className: 'done7' }, '7 條你都確認過了。之後改到相關的句子，會再請你確認那一條。'),
        h('p', { className: 'sub' }, '看不準的話，可以先按上面的「交給 AI 校正」，AI 的看法會放在每一條旁邊，最後還是你來確認。'));
    })(); return box;
  }
  function said(x) {   // AI 上次對這一條的看法；那幾句後來改過就說清楚
    var g = cur.ai7 && cur.ai7.L.filter(function (y) { return y.id === x.id; })[0]; if (!g || !g.s) return ''; return h('p', { className: 'said' }, h('b', null, (cur.ai7.by || 'AI') + ' 的看法：' + AIS[g.s][0]), g.t ? '。' + g.t : '', g.key !== x.key ? h('span', { className: 'sub' }, '（這幾句後來改過，AI 看的是之前的樣子）') : '');
  }
  // 改之前、改之後的例子；要靠大正經驗的那幾條，問他問題，AI 整理成一段
  function teach(x) {
    var g = x.guide, d = h('details', { className: 'eg', open: !keep.eg }, h('summary', null, '怎麼改：' + g.fix), h('dl', null, h('dt', null, '改之前'), h('dd', null, g.was), h('dt', { className: 'yes' }, '改之後'), h('dd', null, g.now)), h('p', { className: 'sub' }, '例子只示範寫法，內容換成你自己的。'), g.qs ? h('button', { type: 'button', onClick: function () { tell({ id: x.id }, g.qs); } }, '問我問題，AI 幫我寫這段') : '');
    d.firstChild.addEventListener('click', function () { keep.eg = d.open; }); return d;
  }
  // 命理名詞：同一句的放一起，還沒解釋的在前面，按名詞就在它後面留空給你填
  function termBox(L) {
    var rows = function (list, put) { var by = [], at = {}; list.forEach(function (x) { if (!(x.t in at)) { at[x.t] = by.length; by.push({ t: x.t, w: [] }); } by[at[x.t]].w.push(x.h); }); return h('ul', null, by.map(function (g) { return h('li', null, put && !rawMode ? h('div', { className: 'chips' }, g.w.map(function (w) { return h('button', { type: 'button', 'aria-label': '幫「' + w + '」補解釋', onClick: function () { putWord(w); } }, '＋ ' + w); })) : h('b', null, g.w.join('、')), h('span', null, g.t)); })); }, no = L.filter(function (x) { return !x.ok; }), yes = L.filter(function (x) { return x.ok; });
    return h('div', null, no.length ? [h('p', { className: 'wh' }, '可能還沒解釋的 ' + no.length + ' 個', rawMode ? '' : h('span', { className: 'sub' }, '　按名詞，就能在後面補說明')), rows(no, true)] : h('p', { className: 'yes' }, '找到的 ' + yes.length + ' 個名詞，看起來都有解釋。'), yes.length ? h('details', null, h('summary', null, '看起來有解釋的 ' + yes.length + ' 個'), rows(yes)) : '');
  }
  function fillAt(r, md, where) {   // 放進去之後，直接選起第一個要填的地方
    $('res').close(); document.body.classList.remove('right'); dock(); bodyEl.focus({ preventScroll: true }); var g = getSelection(), key = md.match(/【[^】]*】/)[0]; g.removeAllRanges(); g.addRange(r);
    // 用編輯器自己的指令另起一段，才能按 Ctrl＋Z 復原；在清單裡要多按一次 Enter 才會跳出清單
    if (where) document.execCommand('insertParagraph'); if (where === 'top') { r = document.createRange(); r.setStart(bodyEl.firstElementChild, 0); g.removeAllRanges(); g.addRange(r); } else if (where && g.anchorNode && (g.anchorNode.nodeType === 1 ? g.anchorNode : g.anchorNode.parentElement).closest('li')) document.execCommand('insertParagraph');
    document.execCommand('insertHTML', false, md); changed(); var S = spots('hole'), same = S.map(function (x, i) { return String(x) === key ? i : -1; }).filter(function (i) { return i >= 0; }), c = getSelection().rangeCount ? getSelection().getRangeAt(0) : null, best = same[0];
    if (c) same.forEach(function (i) { if (S[i].compareBoundaryPoints(Range.START_TO_START, c) <= 0) best = i; }); fix = { id: 'hole', i: Math.max(0, best || 0), n: 0 }; show();
  }
  /* 問大正問題，他用講的回答，AI 整理成一段，看過再放進文章。at 是 C.placeTold 的位置；q 是問題 */
  function tell(at, q) {
    if ($('res').open) $('res').close(); document.body.classList.remove('right'); dock(); var me = cur, key = at.id || C.hash(at.old + at.t), box = h('textarea', { rows: '6', id: 'tellbox', 'aria-label': '你的回答', placeholder: '像跟客人講話一樣就好，講得亂沒關係。手機可以按鍵盤上的麥克風用講的。' }), msg = h('p', { role: 'status', style: { color: 'var(--must)' } }), back2 = h('textarea', { rows: '4', 'aria-label': '貼上 AI 整理好的這一段', placeholder: '把 AI 整理好的這一段貼在這裡' }), on = link.apps.length; box.value = (me.told || {})[key] || '';
    box.addEventListener('input', function () { me.told = me.told || {}; me.told[key] = box.value; msg.textContent = ''; persist(); });
    var get = function () { var t = box.value.trim(), bad = !t ? '先講幾句，AI 才有東西可以整理。' : C.check({ title: 'x', body: t }, null).some(function (x) { return x.id === 'pii' && !x.ok; }) ? '這裡面有電話、Email 或生辰，先拿掉再送。' : ''; msg.textContent = bad; if (bad) box.focus(); return bad ? '' : t; };
    aiShow('講給我聽，AI 幫你整理', [at.old ? h('div', { className: 'note' }, h('b', null, '要補的這一段'), h('p', null, at.old)) : null, h('label', { htmlFor: 'tellbox' }, h('ul', { className: 'how qs' }, q.map(function (x) { return h('li', null, h('b', null, x)); }))), box, msg, h('p', { className: 'sub' }, '不要講客人的姓名和生辰。AI 只整理你講的話，不會加別的。整理好你看過，才會放進文章。'),
      on ? h('div', { className: 'row foot2' }, h('button', { type: 'button', className: 'go', onClick: function () { var t = get(); if (t) handoff({ kind: 'write', doc: me.id, slug: me.slug, ins: at, art: { title: me.title }, text: C.tellAsk(art(me), at, q, t, true), say: sayOf(me.title, '這一篇裡的一段', '照裡面的要求整理，再用 send_draft 交回工作台。') }); } }, '交給 ' + link.apps.join(' 或 ') + ' 整理'), h('button', { type: 'button', onClick: aiClose }, '先不要'))
        : h('div', null, h('p', null, h('button', { type: 'button', className: 'go', onClick: function (e) { var t = get(); if (t) V.copy(C.tellAsk(art(me), at, q, t), e, '複製好了，去貼給 AI'); } }, '複製，貼給 Muse 或 Claude')), back2, h('div', { className: 'row foot2' }, h('button', { type: 'button', onClick: function () { if (!back2.value.trim()) return back2.focus(); told(at, back2.value); } }, '看整理好的樣子'), h('button', { type: 'button', onClick: aiClose }, '先不要')))]);
    if (!$('ai').open) $('ai').showModal(); box.focus();
  }
  function told(at, md, done) {   // 先看整理好的樣子，按了才放進去
    var me = cur.id, body = C.placeTold(cur.body, at, md), bad = C.echoes({ body: md }).length || md.match(C.PUNCT) || md.match(C.HOLE), end = function () { if (done) done(); aiClose(); };
    aiShow('整理好的這一段', [at.old && body !== null ? h('div', { className: 'diff' }, C.diff(at.old, C.blocks(md).join('\n\n')).map(function (y) { return y[0] ? h(y[0] < 0 ? 'del' : 'ins', null, y[1]) : h('span', null, y[1]); })) : h('div', { className: 'got' }, html(md)), body === null ? h('p', { style: { color: 'var(--must)' } }, '原本那一段後來改過，放不回去。可以自己複製上面這段。') : null, bad ? h('p', { className: 'sub' }, '裡面還有重複的字、疊在一起的標點或留空，放進去後再按一次檢查。') : null,
      h('div', { className: 'row foot2' }, body === null ? null : h('button', { type: 'button', className: 'go', onClick: function () {
        if (cur.id !== me) { end(); return say('現在開的不是當時那一篇，沒有放進去。', true); } var b = C.placeTold(cur.body, at, md), old = {}; if (b === null) return told(at, md, done); C.pieces(art(cur)).forEach(function (x) { old[x.key] = 1; }); end(); write(cur, { body: b });
        var k = {}, t1 = ''; C.pieces(art(cur)).forEach(function (x) { if (!old[x.key]) { k[x.key] = 1; if (!t1) t1 = C.norm(C.blocks(cur.body)[x.n - 1]); } }); proofed(cur, k); persist();
        var n = [].filter.call(bodyEl.children, function (e) { return t1 && C.norm(e.textContent).indexOf(t1.slice(0, 20)) === 0; })[0]; if (n) n.scrollIntoView({ block: 'center' });
        say([h('span', null, '放進文章了。'), ' ', h('button', { type: 'button', onClick: back }, '復原'), ' ', h('button', { type: 'button', onClick: function () { review(at.id ? 'read' : 0); } }, '回到檢查結果')]);
      } }, at.old ? '換成這一段' : '放進文章'), h('button', { type: 'button', onClick: end }, '不要'))]); if (!$('ai').open) $('ai').showModal();
  }
  function putWord(w) {
    var tw = document.createTreeWalker(bodyEl, 4), t, i, r = document.createRange(), a; while ((t = tw.nextNode())) { if (t.parentElement.closest('h1,h2,h3,h4,h5,h6')) continue; i = t.nodeValue.indexOf(w); if (i < 0) continue; a = t.parentElement.closest('a'); if (a) r.setStartAfter(a); else r.setStart(t, i + w.length); r.collapse(true); return fillAt(r, '（【大正補：' + w + '是什麼】）'); }
  }
  var subName = function (s) { var o = [].filter.call($('sub').options, function (x) { return x.value === s; })[0]; return o ? o.textContent : s; };

  /* ── 教學影片 ── 用自己的操作畫面錄的，影片和文字版在 guide.mp4、guide.json。按段落就跳到那裡 */
  var clock = function (t) { t = Math.round(t); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }, film = null;
  function guide() {
    var v = $('vid'), bad = function () { $('vmsg').textContent = '影片讀不到，請重新整理再試一次。下面有文字版。'; }; $('how').showModal(); $('how').scrollTop = 0; if (film) return;
    fetch('/admin/desk/guide.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (g) {
      film = g; var tip = '全長 ' + clock(g.long) + '。想看哪一段，就按那一段。', busy = false, want = 0; $('vmsg').textContent = tip;
      // 主機不支援只讀影片的一段，所以按播放時先讀完整支，才能跳段，iPhone 也才播得了
      var seek = function () { v.currentTime = want; v.play().catch(function () { $('vmsg').textContent = '影片好了，按一下播放。'; }); }, play = function (t) {
        want = t; if (v.src) return seek(); if (busy) return; busy = true; $('vgo').disabled = true; $('vgo').textContent = '讀取中…';
        fetch(g.src).then(function (r) { if (!r.ok) throw 0; var n = 0, all = +r.headers.get('Content-Length'), P = [], R = r.body.getReader(); return (function next() { return R.read().then(function (x) { if (x.done) return new Blob(P, { type: 'video/mp4' }); P.push(x.value); n += x.value.length; if (all) $('vgo').textContent = '讀取中 ' + Math.min(99, Math.round(n / all * 100)) + '%'; return next(); }); })(); })
          .then(function (b) { v.addEventListener('loadedmetadata', function () { if ($('how').open) seek(); }, { once: true }); v.src = URL.createObjectURL(b); v.controls = true; $('vgo').hidden = true; $('vmsg').textContent = tip; }).catch(function () { busy = false; $('vgo').disabled = false; $('vgo').textContent = '再試一次'; bad(); });
      };
      $('vgo').addEventListener('click', function () { play(0); });
      var B = g.parts.map(function (p, i) { return h('button', { type: 'button', onClick: function () { play(p.t); v.scrollIntoView({ block: 'nearest' }); } }, h('span', { className: 'sub' }, clock(p.t)), ' ' + p.name); });
      v.addEventListener('timeupdate', function () { var n = -1; g.parts.forEach(function (p, i) { if (v.currentTime >= p.t - 0.2) n = i; }); B.forEach(function (b, i) { b.setAttribute('aria-current', String(i === n)); }); });
      $('vch').replaceChildren(h('div', { className: 'chips' }, B), h('details', null, h('summary', null, '文字版'), g.parts.map(function (p) { return h('div', null, h('h3', null, p.name), p.say.map(function (t) { return h('p', null, t); })); })));
    }).catch(bad);
  }

  /* ── AI 校正 ── 選了字就只看那幾段，沒選就看整篇。改前改後並排給大正看，勾了才套用 */
  var AIERR = { login: '要先登入，再按一次。', key: 'AI 的金鑰不對或沒有權限，請重新貼一次。', credit: 'AI 的額度用完了，要先到 Anthropic 儲值。', busy: 'AI 現在太忙，等一下再試。', long: '這篇太長，請選起幾段再按。', refuse: 'AI 這次沒有回答，請選起幾段再試。', net: '連線斷了，請再試一次。', ai: 'AI 沒有接受這次的內容，請再試一次。' }, undo = null, aiRun = 0;
  function chosen() {   // 選起來的是第幾段
    var g = getSelection(); if (rawMode || !g.rangeCount || g.isCollapsed || !bodyEl.contains(g.anchorNode) || !bodyEl.contains(g.focusNode)) return []; var B = C.blocks(cur.body), r = g.getRangeAt(0), out = [], from = 0;
    [].forEach.call(bodyEl.childNodes, function (n) { var d = document.createElement('div'); d.appendChild(n.cloneNode(true)); C.blocks(Doc.toMd(d)).forEach(function (m) { var i = B.indexOf(m, from); if (i < 0) return; from = i + 1; if (r.intersectsNode(n) && n.textContent.trim()) out.push(i + 1); }); }); return out.length < B.length ? out : [];
  }
  var HOWAI = '按了以後，到 Claude 或 Muse 的對話貼一句話。AI 交回來，你勾選的才會改。', ONLY1 = function (o) { return '只看你選的第 ' + o.join('、') + ' 段，不看 7 條和其他沒過的項目。'; };
  /* AI 留空的地方，一次答完：大正用講的回答，AI 同一趟補進文章、校正錯字、看 7 條。沒講到的留著 */
  function fillAll(more) {   // more：讀者會問、要大正回答的。先問，有回答的才放進文章
    var me = cur, E = Array.isArray(more) ? more : null, B = C.blocks(cur.body), scan = function () { B = C.blocks(me.body); return C.holes(art(me)).map(function (x) { var c = x.cell, k = c.k === 'body' ? c.src[0] + 1 : c.k === 'faq' ? c.f + (c.i + 1) : ''; if (!k) return null; var hd = ''; if (c.k === 'body') for (var i = c.src[0]; i >= 0 && !hd; i--) if (/^#{2,4}\s/.test(B[i])) hd = B[i].replace(/^#+\s*/, '').split('\n')[0]; return { k: k, at: C.spot(k), t: x.t, ask: x.ask, head: c.k === 'faq' ? me.faq[c.i].q : hd || '開頭', key: C.hash(c.t + x.t) }; }).filter(Boolean); }, H = scan(); if (E) { var had = H.map(function (x) { return x.t; }); H = E.map(function (x) { var q = x.ask || x.text.slice(0, 120), hd = '', i = B.indexOf(x.old), at0 = i; for (; i >= 0 && !hd; i--) if (/^#{2,4}\s/.test(B[i])) hd = B[i].replace(/^#+\s*/, '').split('\n')[0]; return { t: '【大正補：' + q + '】', ask: q, head: hd || (at0 >= 0 ? '第 ' + (at0 + 1) + ' 段後面' : '最後一個大標題前面'), key: 'q' + C.hash(q), x: x }; }).filter(function (x, i, L) { return had.indexOf(x.t) < 0 && L.findIndex(function (y) { return y.t === x.t; }) === i; }); } if (!H.length) return review(0);
    if ($('res').open) $('res').close(); document.body.classList.remove('right'); dock(); me.told = me.told || {}; var msg = h('p', { role: 'status', style: { color: 'var(--must)' } }), boxes = H.map(function (x) { var b = h('textarea', { rows: '3', 'aria-label': x.ask || '這裡你想講什麼？' }); b.value = me.told[x.key] || ''; b.addEventListener('input', function () { me.told[x.key] = b.value; msg.textContent = ''; persist(); }); return b; });
    aiShow((E ? '讀者會問的 ' : 'AI 問你 ') + H.length + ' 題', [E ? h('p', null, '這些要你的看法才答得出來。有回答的才會放進文章，沒回答的不會留空格。') : null, h('p', null, '像跟客人講話一樣回答就好，講得亂沒關係。手機可以按鍵盤上的麥克風用講的。答不出來的先空著。'), h('ol', { className: 'heads asks' }, H.map(function (x, i) { return h('li', null, h('b', null, x.ask || '這裡你想講什麼？'), h('p', { className: 'sub' }, '寫在「' + x.head + '」'), boxes[i]); })), h('p', { className: 'sub' }, '不要講客人的姓名和生辰。AI 只整理你講的話，會順便校正錯字、看 7 條。改了哪裡，你看過才會套用。'), msg,
      h('div', { className: 'row foot2' }, h('button', { type: 'button', className: 'go', onClick: function () {
        var L = H.map(function (x, i) { return { at: x.at, t: x.t, say: boxes[i].value.trim() }; }).filter(function (x) { return x.say; }); if (!L.length) { msg.textContent = '先回答一題，AI 才有東西可以整理。'; return boxes[0].focus(); }
        if (C.mat({ text: L.map(function (x) { return x.say; }).join('\n') }).bad) { msg.textContent = '回答裡有電話、Email 或生辰，先拿掉再送。'; return; } if (cur !== me) return aiClose(); if (!E) return ai([], L);
        var S1 = H.filter(function (x, i) { return boxes[i].value.trim(); }), said1 = {}; S1.forEach(function (x) { said1[x.t] = me.told[x.key].trim(); x.x.done = 1; });   // 視窗不關，直接換內容；關了再開會卡在準備中
        write(me, { body: C.applyPolish(art(me), S1.map(function (x) { return { k: 'add', old: x.x.old, nth: x.x.nth, of: x.x.of, text: x.t, any: 1 }; })).body });
        L = scan().filter(function (x) { return said1[x.t]; }).map(function (x) { me.told[x.key] = said1[x.t]; return { at: x.at, t: x.t, say: said1[x.t] }; }); persist(); ai([], L, true);
      } }, '交給 AI 補好，順便校正'), h('button', { type: 'button', onClick: aiClose }, '先不要'))]); if (!$('ai').open) $('ai').showModal(); boxes[0].focus();
  }
  function ai(pick, fill, quiet) {   // quiet：剛看過讀者的眼光，這趟不用再看。 fill：留空的地方，大正的回答。pick：指定哪幾段。選了字就只看那幾段；沒選就看整篇，連同 7 條和檢查沒過的項目
    if (!has(cur) || !cur.body.trim()) { say('先寫一點內文，再交給 AI 校正。', true); return; } var list = C.check(art(cur), all()); if (list.some(function (x) { return x.id === 'pii' && !x.ok; })) { goto('pii'); return; }
    var only = Array.isArray(pick) ? pick : chosen(), need = only.length ? [] : C.needs(list), a = Object.assign(art(cur), { image: '' }, fill ? { fill: fill } : {}, quiet ? { quiet: 1 } : {}), sl = !cur.remote && !only.length;
    if (link.apps.length) return handoff({ kind: 'polish', doc: cur.id, slug: cur.slug, slugOk: sl, only: only, need: need, art: a, text: C.polish(a, only, kw, need, { tool: true, slug: sl }), say: sayOf(cur.title, '這一篇', '照裡面的要求校正，再用 send_edits 交回工作台。') });
    var t = C.polish(a, only, kw, need, { slug: sl }), run = ++aiRun, n = h('p', { role: 'status' }, 'AI 正在看' + (only.length ? '你選的 ' + only.length + ' 段' : '整篇') + '，長文章要等一兩分鐘。'); fix = null; bar();
    aiShow('交給 AI 校正', [n, h('div', { className: 'row' }, h('button', { type: 'button', onClick: aiClose }, '取消'))]); if (!$('ai').open) $('ai').showModal();
    if (aiOff) return aiPaste(a, t, only);
    S.polish(t, function (k) { if (run === aiRun) n.textContent = 'AI 正在寫建議，已經寫了 ' + k + ' 字。'; }).then(function (r) { if (run === aiRun) aiResult(a, C.parsePolish(r.text), r.cut, null, null, only); }, function (x) { if (run !== aiRun) return; if (x.code === 'setup') { aiOff = true; return aiPaste(a, t, only); } aiPaste(a, t, only, AIERR[x.code] || AIERR.busy); });
  }
  var aiOff = false, aiShow = function (title, kids) { $('aih').textContent = title; $('aib').replaceChildren.apply($('aib'), kids.filter(Boolean)); $('ai').scrollTop = 0; }, aiClose = function () { aiRun++; if ($('ai').open) $('ai').close(); };
  function aiPaste(a, t, only, err) {   // 還沒接上，或接不通：複製給 AI，再把回覆貼回來
    var box = h('textarea', { rows: '7', 'aria-label': '貼上 AI 的回覆', placeholder: '把 AI 的回覆整段貼在這裡' }), note = h('p', { role: 'status', style: { color: 'var(--must)' } }), look = function () { if (!box.value.trim()) return box.focus(); if (/^以下是文章。/m.test(box.value)) { note.textContent = '這是要給 AI 的內容，不是 AI 的回覆。先貼給 AI，再把它回你的整段貼回來。'; return; } aiResult(a, C.parsePolish(box.value), false, note, null, only); };
    box.addEventListener('paste', function () { setTimeout(look); });
    aiShow('交給 AI 校正' + (only.length ? '：你選的 ' + only.length + ' 段' : ''), [only.length ? h('p', { className: 'sub' }, ONLY1(only)) : null, err ? h('p', { style: { color: 'var(--must)' } }, err + '也可以先用下面的方法。') : null, h('ol', { className: 'heads' }, h('li', null, h('b', null, '複製給 Muse、ChatGPT 或 Claude'), h('div', { style: { margin: '6px 0' } }, h('button', { type: 'button', className: 'go', onClick: function (e) { V.copy(t, e, '複製好了，貼給 AI'); } }, only.length ? '複製這幾段' : '複製整篇'))), h('li', null, h('b', null, '把回覆貼回來'), box, note)), h('p', { className: 'sub' }, '貼上後會列出改前和改後，你勾了才會套用。'),
      err ? null : joinBox(),
      err ? null : h('details', null, h('summary', null, '全自動，按一下就好（要另外付費）'), h('ol', { className: 'heads' }, h('li', null, '到 ', h('a', { href: 'https://platform.claude.com/settings/keys', target: '_blank', rel: 'noopener' }, 'Claude 的開發者網站'), ' 建立帳號、儲值，並設每月上限。這和 Claude 訂閱是分開算錢的。'), h('li', null, '建立一把 API 金鑰。金鑰等於密碼，不要傳給任何人，也不要貼到對話裡。'), h('li', null, '到 ', h('a', { href: 'https://dash.cloudflare.com/', target: '_blank', rel: 'noopener' }, 'Cloudflare'), ' 的 dazhen-site →「設定」→「變數和密碼」，新增 ANTHROPIC_API_KEY，類型選「密碼」，貼上後存檔，再重新部署一次。'), h('li', null, '送出去的文章，Anthropic 會保留 30 天。工作台查到電話、Email 或生辰就不會送。'))),
      h('div', { className: 'row' }, h('button', { type: 'button', onClick: look }, '看改了什麼'), h('button', { type: 'button', onClick: aiClose }, '關閉'))]);
  }
  function aiResult(a, got, short, note, done, only, by) {
    var me = cur.id, saw = function (also) { if (short || cur.id !== me) return; var k = {}; C.pieces(a).forEach(function (x) { if (!(only && only.length) || only.indexOf(x.n) >= 0) k[x.key] = 1; }); (also || []).forEach(function (x) { k[C.hash(x.text.trim())] = 1; }); proofed(cur, k); persist(); }, end = function () { if (done) done(); aiClose(); }, r = C.matchPolish(a, got, !cur.remote, only); r.items = r.items.filter(function (x) { if (x.k !== 'slug' || !bySlug(x.text)) return true; r.lost.push({ k: 'slug', at: '網址代稱', why: '其他文章用過了', text: x.text }); return false; });
    var told7 = r.rules.some(function (x) { return x.s; }), K1 = r.look, looked = !!K1.n, nothing = !r.items.length && !r.tips.length && !told7 && !looked;
    if (note && nothing && !got.ok) { note.textContent = r.lost.length ? 'AI 的修改都不能用：' + r.lost.map(function (x) { return x.at + x.why; }).join('；') + '。請再請它改一次。' : '讀不懂這段回覆。請把 AI 的回覆整段複製，包含 [3] 這種編號。'; return; }
    if (told7) { var K = {}; C.read(a).forEach(function (x) { K[x.id] = x.key; }); cur.ai7 = { by: by || 'AI', at: Date.now(), L: r.rules.map(function (x) { return { id: x.id, rule: x.rule, s: x.s, t: x.t, key: K[x.id] }; }) }; persist(); }
    if (looked) { cur.look = { by: by || 'AI', at: Date.now(), left: K1.left, ad: K1.ad, any: K1.any, Q: K1.Q }; persist(); }
    var lostBox = r.lost.length ? h('section', null, h('h3', null, '這 ' + r.lost.length + ' 處沒有採用'), h('ul', { className: 'how lost' }, r.lost.map(function (x) { return h('li', null, h('b', null, x.at), '：' + x.why + '。', h('details', null, h('summary', null, 'AI 想改成什麼'), h('p', null, x.text))); })), h('p', { className: 'sub' }, '覺得 AI 寫得比較好，可以自己複製過去改。')) : null;
    var seven = told7 ? h('section', null, h('h3', null, 'AI 看 7 條：' + tally(r.rules)), ruleList(r.rules), h('p', { className: 'sub' }, '這是 AI 的看法，不會幫你打勾。發布前還是要你自己確認。')) : only && only.length ? h('p', { className: 'sub' }, ONLY1(only)) : h('p', { className: 'sub' }, 'AI 這次沒有回報 7 條的結果，不算看過。');
    if (!r.items.length && !r.tips.length && !looked) { var odd = !got.items.length && !got.ok && !told7; return aiShow(odd ? '這次沒有成功' : r.lost.length ? '有建議，但沒有能直接套用的' : '文字不用改', [h('p', null, odd ? 'AI 的回覆格式不對，沒有動到你的文章。請再按一次。' : r.lost.length ? '你的文章沒有動。原因在下面。' : 'AI 沒有要改的文字。'), odd ? null : lostBox, odd ? null : seven, h('div', { className: 'row' }, h('button', { type: 'button', className: 'go', onClick: function () { if (!odd) saw(); end(); } }, '關閉'))]); }
    var on = r.items.map(function () { return true; }), plus = {}, can = looked && K1.Q.some(function (q) { return q.add; }), asks = looked ? askList(cur.look) : [], go2 = asks.length ? h('button', { type: 'button' }) : null, go = h('button', { type: 'button', className: 'go' }), lab = function () { var n = on.filter(Boolean).length + Object.keys(plus).length; if (go2) go2.textContent = (n ? '套用這 ' + n + ' 處，再' : '') + '回答讀者會問的 ' + asks.length + ' 題'; go.textContent = n ? '套用勾選的 ' + n + ' 處' : '沒有勾選'; go.disabled = !n; }; lab();
    var use = function () {
      if (cur.id !== me) { end(); return say('現在開的不是當時那一篇，沒有套用。', true); }
      var d = cur, L1 = r.items.filter(function (y, i) { return on[i]; }), Q1 = looked ? K1.Q.filter(function (q, i) { return plus[i]; }) : []; if (looked) K1.Q.concat(K1.left).forEach(function (q) { var e = L1.filter(function (y) { return q.at && y.k === q.at; })[0]; if (e) q.now = e.text; }); L1 = L1.concat(Q1.map(function (q) { q.done = 1; return { k: 'add', old: q.old, nth: q.nth, of: q.of, text: q.add }; })); var x = C.applyPolish(art(d), L1); end(); write(d, Object.assign({ title: x.title, description: x.description, body: x.body, faq: x.faq }, x.slug !== d.slug && !d.remote ? { slug: x.slug, autoSlug: false } : {})); saw(L1); if (looked) { K1.Q.forEach(function (q) { if (q.now) { q.old = q.now; q.nth = 0; q.of = 1; delete q.now; } }); persist(); }
      say([h('span', null, '套用了 ' + x.done + ' 處' + (x.miss ? '。' + x.missed.join('、') + '你後來改過，沒有動。' : '。')), ' ', h('button', { type: 'button', onClick: back }, '復原')]); return true;
    };
    go.addEventListener('click', use);
    if (go2) go2.addEventListener('click', function () { var n = on.filter(Boolean).length + Object.keys(plus).length; if (n ? !use() : (saw(), end(), false)) return; fillAll(asks); });
    aiShow(r.items.length ? 'AI 建議改 ' + r.items.length + ' 處' : 'AI 的建議', [h('p', null, '這是', h('b', null, titleOf(a.title)), '的結果。'), r.items.length ? h('p', null, '已經全部勾選，不要的就取消。劃掉的是原本的，有底色的是新的。') : looked ? h('p', null, r.lost.length ? '你的文章沒有動，原因在下面。' : '錯字和句子沒有要改的。') : null, short ? h('p', { style: { color: 'var(--must)' } }, '文章太長，AI 沒有看完。下面是看完的部分，後面的請選起來再按一次。') : null,
      r.items.length ? h('ul', { className: 'edits' }, r.items.map(function (x, i) { var c = h('input', { type: 'checkbox', checked: true }); c.checked = true; c.addEventListener('change', function () { on[i] = c.checked; lab(); }); return h('li', null, h('label', { className: 'ck' }, c, h('span', null, h('b', null, C.spot(x.k)), x.why ? h('span', { className: 'sub' }, '　' + x.why) : null)), x.num ? h('p', { className: 'sub' }, h('span', { className: 'wd-tag should' }, '多了數字 ' + x.num), ' 請確認是對的。') : null, h('div', { className: 'diff' }, C.diff(x.old, x.text).map(function (y) { return y[0] ? h(y[0] < 0 ? 'del' : 'ins', null, y[1]) : h('span', null, y[1]); }))); })) : null,
      lostBox, r.tips.length ? h('div', { className: 'note' }, h('b', null, 'AI 提醒你補或確認的'), h('ul', { className: 'how' }, r.tips.map(function (x) { return h('li', null, x); }))) : null, looked ? lookBox(cur.look, function (i, v) { if (v) plus[i] = 1; else delete plus[i]; lab(); }) : null, seven,
      h('div', { className: 'row foot2' }, r.items.length || can ? go : null, go2, h('button', { type: 'button', onClick: function () { saw(); end(); } }, r.items.length ? '都不要' : '關閉'))]);
  }

  /* ── 交給 Claude 或 Muse 的對話 ── 送出後在這裡等，AI 交回來就自動出現。文章放在自己的網站一天，過期就清掉 */
  var link = { state: '', apps: [] }, waiting1 = false, tick, HOME = { Claude: 'https://claude.ai/new', Muse: 'https://muse.ai/' }, MCP = 'https://starrygoat.com/api/cms/mcp', OKCHAT = { Claude: /^(https:\/\/([\w-]+\.)*claude\.ai\/(?!new\/?$|new[?#])[^?#\s]+|claude:\/\/claude\.ai\/epitaxy\/local_[\da-f-]{36}$)/, Muse: /^https:\/\/([\w-]+\.)*(muse|meta)\.ai\/[^?#\s]+/ };
  // 固定的對話：網頁版開新分頁；電腦版 Claude 的對話（claude://）直接叫出程式，不留空白分頁
  function goChat(n) { var u = (DB.chat || {})[n] || HOME[n]; if (u.indexOf('claude:') === 0) location.href = u; else window.open(u, '_blank', 'noopener'); }
  // 「打開 Muse」會到哪裡：放在按鈕下面，貼上網址就記住。每台電腦各記各的
  function room(n) {
    var where = n === 'Muse' ? '主聊天室' : '新的對話', st = h('p', { className: 'sub', role: 'status' }), box = h('div', { className: 'row' }), b = function (t, f) { return h('button', { type: 'button', onClick: f }, t); };
    function save(v) { DB.chat = DB.chat || {}; DB.chat[n] = v; persist(); }
    function show(t, focus) { var u = (DB.chat || {})[n]; st.textContent = (t || '') + '「打開 ' + n + '」會到' + (u ? '你固定的對話。' : where + '。'); box.replaceChildren.apply(box, u ? [b('換一個', edit), b('不固定', function () { save(''); show('', true); })] : [b('固定到我的專案', edit)]); if (focus) box.firstChild.focus(); }
    function edit() {
      var i = h('input', { type: 'url', 'aria-label': n + ' 專案的網址', placeholder: n === 'Muse' ? 'https://muse.ai/thread/…' : 'https://claude.ai/chat/…', autocomplete: 'off' });
      st.textContent = '在 ' + n + ' 點進你的專案，複製瀏覽器最上面的網址，貼在這裡。' + (n === 'Claude' ? '電腦版 Claude 的對話，貼 claude:// 開頭的網址。' : '');
      i.addEventListener('input', function () { var v = i.value.trim(); if (!v) return; if (OKCHAT[n].test(v)) { save(v); return show('記住了。', true); } st.textContent = /^https:\/\/([\w-]+\.)*(claude|muse|meta)\.ai\/?/.test(v) ? '這不是 ' + n + ' 專案的網址，沒有存。先點進專案，再複製網址。' : '這不像 ' + n + ' 的網址，沒有存。'; });
      box.replaceChildren(i, b('取消', function () { show('', true); })); i.focus();
    }
    show(); return h('div', { className: 'room' }, st, box);
  }
  function loadLink() { if (link.demo) return Promise.resolve(); return S.link({ do: 'status' }).then(function (d) { link = { state: d.apps ? 'ok' : d.error || 'net', apps: d.apps || [] }; if (link.state === 'ok' && S.token() && !M.L) matCall({ do: 'mats' }); lead(); start(); sync(); }); }
  function joinBox() {   // 還沒接上：怎麼接
    if (link.state === 'setup') return /\.pages\.dev$|^127\.|^localhost$/.test(location.hostname) ? h('div', { className: 'note' }, h('b', null, '接上 Claude 之後，不用再複製整篇'), h('p', null, '這是預覽，還沒真的接上。可以先看用起來的樣子。'), h('button', { type: 'button', onClick: function () { link = { state: 'ok', apps: ['Claude', 'Muse'], demo: true }; lead(); ai(); } }, '看接上後的樣子（示範）')) : null;
    if (link.state !== 'ok') return null; var cp = function () { return h('button', { type: 'button', onClick: function (e) { V.copy(MCP, e, '網址複製好了'); } }, '複製網址'); }, A1 = function (u, t) { return h('a', { href: u, target: '_blank', rel: 'noopener' }, t); };
    return h('details', { open: true }, h('summary', null, '接上 Claude 或 Muse，之後不用複製整篇（用你原本的方案，不另外收費）'), h('ol', { className: 'heads' }, h('li', null, h('b', null, 'Claude'), '：打開 ', A1('https://claude.ai/customize/connectors', 'Claude 的連接器'), '，按「新增」→「新增自訂連接器」，貼上網址 ', cp(), '，名稱填「寫作工作台」，再按「連接」。'), h('li', null, h('b', null, 'Muse'), '：在 Muse 的對話裡說「幫我建立自訂連接器」，貼上同一個網址，方式選 Streamable HTTP 和 OAuth。'), h('li', null, '會跳出說明頁，按「同意」，用 GitHub 登入，再回到這裡。')), h('button', { type: 'button', onClick: function (e) { var b = e.currentTarget; b.disabled = true; loadLink().then(function () { b.disabled = false; if (link.apps.length) ai(); else b.textContent = '還沒接上，再看一次'; }); } }, '接好了，看一下'));
  }
  var waits = function () { var j = DB.job; return !!j && !j.reply && j.id !== 'demo' && Date.now() - j.at < 864e5; };
  // 貼給 AI 的那句：寫明是哪一篇。固定用同一個對話時，AI 記得上一篇，要請它重新讀、拿錯就停
  var titleOf = function (t) { return '〈' + (String(t || '').trim() || '還沒有標題') + '〉'; };
  function sayOf(t, what, then) { t = titleOf(t); return '這次要改的是' + t + what + '。請重新用「寫作工作台」連接器的 get_task 讀一次，不要用這個對話之前讀過的文章。如果拿到的不是' + t + '，先停下來告訴我。' + then; }
  var held = function () { var j = DB.job; return !!j && j.id !== 'demo' && (!!j.reply || waits()); };
  function handoff(o) {   // o：kind（polish 校正、write 寫）、text、say（要貼給 AI 的那句）、doc、art、part。一次只交辦一份，上一份還沒回來就先問
    if (held()) { if (!$('ai').open) $('ai').showModal(); return askSwap(o); }
    var run = ++aiRun; aiShow('交給 ' + link.apps.join(' 或 '), [h('p', { role: 'status' }, '準備中…')]); if (!$('ai').open) $('ai').showModal();
    (link.demo ? Promise.resolve({ id: 'demo' }) : S.link({ do: 'send', kind: o.kind, title: o.art.title || '', text: o.text, full: o.kind === 'polish' && !o.only.length, reader: o.kind === 'polish' && !o.only.length && !o.art.quiet })).then(function (r) {
      if (run !== aiRun) return; if (!r.id) { if (r.error === 'login') { aiClose(); return login(function () { handoff(o); }); } return o.kind === 'polish' ? aiPaste(o.art, C.polish(o.art, o.only, kw, o.need, { slug: o.slugOk }), o.only, AIERR[r.error] || AIERR.busy) : aiShow('沒有送出去', [h('p', null, AIERR[r.error] || AIERR.busy), h('div', { className: 'row' }, h('button', { type: 'button', onClick: aiClose }, '關閉'))]); }
      DB.job = { id: r.id, kind: o.kind, doc: o.doc, slug: o.slug, art: o.art, part: o.part, ins: o.ins, mats: o.mats, say: o.say, slugOk: o.slugOk, only: o.only, need: o.need, at: Date.now() }; persist(); aiLab(); waitView(); watch();
    });
  }
  // 上一份還沒收，又交新的一份：先問，這裡不放「打開 Muse」，免得把上一篇又交出去一次
  function askSwap(o) {
    var j = DB.job, old = titleOf(j.art && j.art.title), now1 = titleOf(o.art.title), same1 = j.doc === o.doc, back1 = !!j.reply; waiting1 = false;
    aiShow(back1 ? '上一份的結果還沒看' : '上一份還沒交回來', [h('p', { className: 'swap' }, '你現在要交的是', h('b', null, now1), '。'), h('p', null, (same1 ? '這一篇之前交辦過，' : '之前交辦的是' + old + '，') + (back1 ? 'AI 已經交回來了，你還沒看。' : 'AI 還沒交回來。') + '一次只能交辦一份。'),
      h('div', { className: 'row foot2' }, h('button', { type: 'button', className: 'go', onClick: function () { DB.job = null; handoff(o); } }, (back1 ? '不看了，' : '不等了，') + '改交' + (same1 ? '這次的' : now1)), h('button', { type: 'button', onClick: function () { if (DB.job !== j) return aiClose(); if (j.reply) return showReply(); waitView(); watch(); } }, (j.reply ? '先看' : '繼續等') + (same1 ? '上次的' : old)), h('button', { type: 'button', onClick: aiClose }, '關閉'))]);
  }
  function waitView() {
    var j = DB.job, name = titleOf(j.art && j.art.title); DB.chat = DB.chat || {}; waiting1 = true;
    aiShow('還差一步：到 ' + link.apps.join(' 或 ') + ' 貼一句話', [h('p', null, '這次交辦的是', h('b', null, name), j.seen ? '。' : '，AI 還沒開始看。'), j.only && j.only.length ? h('p', { className: 'sub' }, ONLY1(j.only)) : null, link.demo ? h('p', null, h('span', { className: 'wd-tag should demo' }, '示範，沒有真的送出去')) : null, h('ol', { className: 'heads' }, h('li', null, h('b', null, '按這顆：複製一句話，並打開對話'), h('div', { className: 'row', style: { margin: '6px 0' } }, link.apps.map(function (n) { return h('button', { type: 'button', className: 'go', onClick: function (e) { V.copy(j.say, e, '複製好了'); if (link.demo) j.go = Date.now(); if (!link.demo || (DB.chat || {})[n]) goChat(n); } }, '打開 ' + n); })), link.apps.map(room)), h('li', null, h('b', null, '在對話裡貼上，送出'), h('p', { className: 'say1' }, j.say)), h('li', null, h('b', null, '回到這一頁，結果會自己出現。你勾選的才會' + (j.mats ? '存' : '改')))),
      h('p', { role: 'status', id: 'linkst', className: 'note' }, (j.seen ? 'AI 讀到文章了，正在處理。' : '等 ' + link.apps.join(' 或 ') + ' 來拿文章。') + '這個視窗可以先關掉。'),
      h('details', null, h('summary', null, '中斷連接'), h('button', { type: 'button', onClick: function () { if (link.demo) { link = { state: 'setup', apps: [] }; DB.job = null; persist(); lead(); return aiClose(); } if (!confirm('要中斷連接嗎？之後 ' + link.apps.join('、') + ' 就讀不到，要用得重新接。')) return; S.link({ do: 'off' }).then(function (d) { if (d.error) return say(AIERR[d.error] || AIERR.busy, true); link.apps = []; DB.job = null; persist(); lead(); aiClose(); say('已經中斷連接。'); }); } }, link.demo ? '關掉示範' : '中斷連接')),
      h('div', { className: 'row' }, j.kind === 'polish' ? h('button', { type: 'button', onClick: function () { var a = j.art, w = j.only || []; if (!mineOf(j)) return lostDoc(); DB.job = null; persist(); aiLab(); aiPaste(a, C.polish(a, w, kw, j.need, { slug: !!j.slugOk && !cur.remote }), w); } }, '改用複製貼上') : null, h('button', { type: 'button', onClick: aiClose }, '先關掉，等一下看'))]);
  }
  // 是不是當時交辦的那一篇：認編號；存進後台後編號可能會換，才用網址認，而且網址不能是空的
  function mineOf(j, d) { d = d || cur; return has(d) && (d.id === j.doc || !!j.slug && !!d.remote && d.slug === j.slug); }
  function lostDoc() { DB.job = null; persist(); aiLab(); aiClose(); return say('找不到當時交辦的那一篇，可能已經刪掉了。沒有動到現在這篇。', true); }
  function late() { var j0 = DB.job; DB.job = null; persist(); aiLab(); if ($('ai').open && waiting1) aiShow('這次交辦過期了', [h('p', null, '超過一天，AI 沒有交回來。你的文章沒有動。'), h('div', { className: 'row' }, h('button', { type: 'button', className: 'go', onClick: function () { if (j0 && j0.mats) return pickMats(); aiClose(); if (has(cur)) ai(); } }, '重新交辦'), h('button', { type: 'button', onClick: aiClose }, '關閉'))]); }
  function watch() {
    clearTimeout(tick); var j = DB.job; if (!j || j.reply) return aiLab(); if (document.hidden || stale) return;   // 回到這一頁時會再看
    (link.demo || j.id === 'demo' ? Promise.resolve(demoReply(j)) : S.link({ do: 'look', id: j.id })).then(function (d) {
      if (DB.job !== j) return; if (d.gone || !d.reply && Date.now() - j.at > 864e5) return late();
      if (d.reply) { j.reply = d.reply; j.by = d.by; persist(); aiLab(); if ($('ai').open && waiting1) return showReply(); return say([h('span', null, (d.by || 'AI') + ' 把' + titleOf(j.art && j.art.title) + '交回來了。'), ' ', h('button', { type: 'button', className: 'go', onClick: showReply }, '看結果')]); }
      if (d.seen && !j.seen) { j.seen = 1; persist(); } if (d.seen && $('linkst')) $('linkst').textContent = (d.by || 'AI') + ' 讀到文章了，正在處理。';
      tick = setTimeout(watch, Date.now() - j.at < 9e5 ? 4000 : 20000);
    });
  }
  function aiLab() { var n = !DB.job || !mineOf(DB.job) ? 0 : DB.job.reply ? 2 : 1; $('ai1').textContent = ['交給 AI 校正', '等 AI 交回', '看 AI 的結果'][n]; $('ai2').textContent = ['交給 AI', '等 AI 交回', '看 AI 結果'][n]; }   // 手機下面放不下，字短一點
  function showReply() {
    var j = DB.job, done = function () { DB.job = null; persist(); aiLab(); }; if (!j || !j.reply) return;
    if (j.mats) { waiting1 = false; return matResult(j.reply.markdown, done); }
    if (j.whole) {   // 舊版交辦的整篇初稿
      done(); aiClose(); return bring(j.reply.markdown); }
    var go = function () {
      if (!mineOf(j)) return lostDoc(); if (!$('ai').open) $('ai').showModal(); waiting1 = false;
      if (j.kind === 'polish') return aiResult(j.art, { items: j.reply.items || [], tips: j.reply.tips || [], rules: j.reply.rules || [], look: j.reply.look || [], ok: true }, false, null, done, j.only, j.by);
      if (j.ins) return told(j.ins, j.reply.markdown, done);
      var P = C.parts(cur.body), p = P[j.part], md = j.reply.markdown; if (!p) { done(); aiClose(); return say('文章的段落改過了，這段放不回去。', true); }
      aiShow('整理好的這一段：' + (p.h || '開頭'), [h('div', { className: 'got' }, html(md)), /【/.test(md) ? h('p', { className: 'sub' }, '【】是要你自己補的地方，放進去以後再改就好。') : null, h('div', { className: 'row foot2' }, h('button', { type: 'button', className: 'go', onClick: function () { done(); aiClose(); placed(j.part, md); } }, '放進文章，下一段'), h('button', { type: 'button', onClick: function () { done(); aiClose(); } }, '不要，重來'))]);
    };
    if (mineOf(j)) return go(); var d = DB.docs[j.doc] || Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (x) { return mineOf(j, x); })[0]; if (d) { open(d); return go(); } var rm = j.slug && remote.filter(function (x) { return x.doc && x.doc.slug === j.slug; })[0]; if (rm) { openRemote(rm); return go(); } var b = j.slug && bySlug(j.slug); if (b) return Promise.resolve(openLive(b)).then(go); go();
  }
  function demoReply(j) {   // 預覽網址用的示範，沒有送到任何地方
    if (!j.go) return {}; if (Date.now() - j.go < 5000) return { seen: true, by: 'Claude' };
    if (j.ins) return { by: 'Claude', reply: { markdown: j.ins.old ? j.ins.old.split(j.ins.t).join('（示範：這裡會是你講的話）') : '（示範）這裡會是照你講的話整理好的一段，只有你講過的內容。' } };
    if (j.kind === 'write') return { by: 'Claude', reply: { markdown: '（示範）這裡會是照你講的話整理好的一段。\n\n你沒講到、但這段需要的，會寫成【大正補：你在諮詢裡看到的情況】，不會幫你編。' } };
    var B = C.blocks(j.art.body), eye = j.only && j.only.length || j.art.quiet ? [] : demoLook(j.art, B);
    if (j.art.fill) return { by: 'Claude', reply: { look: eye, items: C.blocks(j.art.body).map(function (b, i) { var t = j.art.fill.reduce(function (s, x) { return x.at === C.spot(i + 1) ? s.replace(x.t, x.say) : s; }, b); return t === b ? null : { k: i + 1, text: t, why: '補上你講的話' }; }).filter(Boolean), tips: [], rules: [1, 2, 3, 4, 5, 6, 7].map(function (n) { return { n: n, s: 'ok', t: '' }; }) } };
    var n = -1; B.some(function (b, i) { n = i; return !/^(#|- |!|>|\d+\.|【)/.test(b) && !/\]\(|【/.test(b); }); var s = X.summary(Object.assign({}, j.art, { description: '' }));
    return { by: 'Claude', reply: { look: eye, items: [s ? { k: 'description', text: s, why: '直接回答標題' } : null, j.slug && /^post-/.test(j.slug) ? { k: 'slug', text: 'demo-topic', why: '看得出這篇在講什麼' } : null, n >= 0 ? { k: n + 1, text: B[n] + '（示範：這裡會是改好的句子。）', why: '示範' } : null].filter(Boolean), tips: ['（示範）可以補一個你在諮詢裡看到的情況。'], rules: [1, 2, 3, 4, 5, 6, 7].map(function (n) { return { n: n, s: n === 4 ? 'fix' : n === 5 ? 'ask' : 'ok', t: n === 4 ? '（示範）還沒有寫到你在諮詢裡看到的情況。' : n === 5 ? '（示範）請確認例子是真的。' : '' }; }) } };
  }

  function demoLook(a, B) {   // 示範：句子從文章裡拿，問題是編的
    var S = []; B.forEach(function (b, i) { if (/^(#|- |!|>|\||\d+\.)/.test(b) || /\]\(|【/.test(b)) return; (b.match(/[^。！？\n]{8,}[。！？]/g) || []).forEach(function (t) { S.push([t.trim(), i + 1]); }); }); var k = a.keyword || (a.seo && a.seo.keyword) || a.title, p = S.length ? S[S.length - 1][1] : 1, q = function (t, s, more) { return Object.assign({ t: 'q', text: '（示範）' + k + t, s: s, n: p, add: '', ask: '' }, more); };
    return [{ t: 'left', text: '（示範）看完之後，我該先看命盤的哪裡？', why: '' }, S[0] ? { t: 'ad', text: S[0][0], why: '（示範）這裡會寫為什麼像廣告' } : null, S[1] ? { t: 'any', text: S[1][0], why: '（示範）這裡會寫哪裡不夠像你' } : null,
      q('要怎麼看？', 'yes'), q('會一直不變嗎？', 'yes'), q('不好怎麼辦？', 'some', { ask: '（示範）客人擔心' + k + '不好，你通常先跟他說什麼？' }), q('和流年有關嗎？', 'no', { add: '（示範）這裡會是兩三句一般的說明，你勾了才會放進文章。' })].filter(Boolean);
  }

  /* ── 一步一步帶你寫 ── 一次一段：先回答兩個問題，AI 整理，你看過再放進去 */
  function lead() {
    var box = $('lead'), L = cur && cur.lead, on = !!L && !L.off && !rawMode; box.hidden = !on; $('leadon').setAttribute('aria-pressed', String(on)); if (!on) { box.replaceChildren(); return; }
    var P = C.parts(cur.body), i = L.i = Math.max(0, Math.min(L.i || 0, P.length - 1)), p = P[i], me = cur, left = P.filter(function (x) { return !x.done; }).length; L.n = L.n || {};
    var go = function (n) { L.i = n; persist(); lead(); box.scrollIntoView({ block: 'nearest' }); }, note = h('textarea', { rows: '4', id: 'leadnote', placeholder: '想到什麼打什麼，講得亂沒關係。手機可以按鍵盤上的麥克風用講的。' }), msg = h('p', { role: 'status', style: { color: 'var(--must)' } }), back1 = h('textarea', { rows: '4', 'aria-label': '貼上 AI 整理好的這一段', placeholder: '把 AI 整理好的這一段貼在這裡' }); note.value = L.n[p.h] || '';
    note.addEventListener('input', function () { L.n[p.h] = note.value; msg.textContent = ''; persist(); });
    var ask = function () { var t = note.value.trim(); if (!t) { msg.textContent = '先寫幾句你想講的，AI 才不會亂編。'; note.focus(); return ''; } if (C.check({ title: 'x', body: t }, null).some(function (x) { return x.id === 'pii' && !x.ok; })) { msg.textContent = '這裡面有電話、Email 或生辰，先拿掉再送。'; note.focus(); return ''; } return t; };
    var linked = link.apps.length, send = linked ? h('button', { type: 'button', className: 'go', onClick: function () { var t = ask(); if (t) handoff({ kind: 'write', doc: me.id, slug: me.slug, part: i, art: { title: me.title }, text: C.partAsk(art(me), i, t, true), say: sayOf(me.title, '這一篇的第 ' + (i + 1) + ' 段', '照裡面的要求整理，再用 send_draft 交回工作台。') }); } }, '交給 ' + link.apps.join(' 或 ') + ' 整理') : h('button', { type: 'button', className: 'go', onClick: function (e) { var t = ask(); if (t) V.copy(C.partAsk(art(me), i, t), e, '複製好了，去貼給 AI'); } }, '複製，貼給 Muse 或 Claude');
    box.replaceChildren.apply(box, [h('div', { className: 'lh' }, h('b', null, '帶你寫：第 ' + (i + 1) + ' 段，共 ' + P.length + ' 段'), h('button', { type: 'button', onClick: function () { me.lead.off = true; persist(); lead(); } }, '收起來')),
      h('div', { className: 'steps' }, P.map(function (x, n) { return h('button', { type: 'button', className: x.done ? 'ok' : '', 'aria-current': String(n === i), 'aria-label': '第 ' + (n + 1) + ' 段：' + (x.h || '開頭') + (x.done ? '，寫好了' : ''), onClick: function () { go(n); } }, x.done ? '✓' : String(n + 1)); })),
      left ? null : h('div', { className: 'note' }, h('b', null, '每一段都有內容了'), h('p', null, '接著按「送出前檢查」，摘要、網址和每一條規範會一起看。'), h('button', { type: 'button', className: 'go', onClick: review }, '送出前檢查')),
      h('h2', null, p.h || '開頭'), p.done ? h('p', { className: 'sub' }, '這段已經有內容。再整理一次會換掉它，換掉後可以復原。') : null,
      h('ol', { className: 'heads' }, h('li', null, h('label', { htmlFor: 'leadnote' }, h('b', null, '先回答這兩個問題')), h('ul', { className: 'how' }, C.questions(p).map(function (q) { return h('li', null, q); })), note, msg), h('li', null, h('b', null, '請 AI 整理成一段'), h('div', { style: { margin: '6px 0' } }, send), linked ? h('p', { className: 'sub' }, '整理好會自己回到這裡，你看過再放進文章。') : null), linked ? null : h('li', null, h('b', null, '貼回來'), back1, h('div', { style: { margin: '6px 0' } }, h('button', { type: 'button', onClick: function () { if (!back1.value.trim()) return back1.focus(); placed(i, back1.value); } }, '放進文章，下一段')))),
      h('div', { className: 'row' }, i ? h('button', { type: 'button', onClick: function () { go(i - 1); } }, '上一段') : null, i < P.length - 1 ? h('button', { type: 'button', onClick: function () { go(i + 1); } }, '先跳過') : null, h('button', { type: 'button', onClick: function () { var H = bodyEl.querySelectorAll('h2'), el = i ? H[i - 1] : bodyEl; if (el) el.scrollIntoView({ block: i ? 'start' : 'center' }); bodyEl.focus(); } }, '這段我自己寫'))].filter(Boolean));
  }
  function placed(i, md) {   // 放進文章，跳到下一個還沒寫的段落
    var d = cur, b = C.putPart(d.body, i, md), P = C.parts(b), n = i; for (var k = 1; k <= P.length; k++) if (!P[(i + k) % P.length].done) { n = (i + k) % P.length; break; } if (d.lead) d.lead.i = n === i ? Math.min(i + 1, P.length - 1) : n; write(d, { body: b });
    say([h('span', null, '放進「' + (P[i].h || '開頭') + '」了。' + (/【/.test(P[i].md) ? '【】的地方要你自己補。' : '')), ' ', h('button', { type: 'button', onClick: back }, '復原')]);
  }
  function back() { if (!undo || cur.id !== undo.id) return; if (snap(cur) !== undo.now && !confirm('調整之後你又改過內容，復原會一起拿掉。要復原嗎？')) return; var u = undo; Object.assign(cur, JSON.parse(u.was)); cur.dirty = true; cur.at = Date.now(); open(cur); undo = u.prev; say('復原了。'); }

  /* ── Search Console ── */
  function advise() { full = {}; fullS = ''; if (index && gsc.data) gsc.adv = P.advise(gsc.data, index, today(), gsc.demo ? null : DB.touched, gsc.demo ? null : asked()); if (index && gsc.data) { gsc.ai = P.aiView(gsc.data, index); gsc.rank = P.rankView(gsc.data, index); gsc.days = P.daily(gsc.data.days, gsc.data.range); if (!gsc.data.days) gsc.days = []; } }
  function loadGsc() { var off = gsc.off; return S.gsc().then(function (d) { gsc = d && d.pages ? { state: 'ok', data: d } : { state: (d && d.error) || 'net' }; if (gsc.state === 'setup' && !off && /\.pages\.dev$/.test(location.hostname)) return demo(); advise(); start(); right(); }); }   // 預覽網址沒有金鑰，直接放標明的示範
  function more3(d) {   // 示範用的 2、3 個月和每週走勢
    var W = function (r, k, n) { var out = []; for (var w = 0; w < 12; w++) { var f = [.2, .3, .2, .5, .6, .5, .8, .7, .9, 1, .9, 1.2][(w + n) % 12] * (0.4 + w / 18); if (w < n) continue; out.push({ k: k, w: w, i: Math.max(1, Math.round(r.impressions / 4 * f)), c: Math.round(r.clicks / 4 * f), p: Math.max(1, Math.round((r.position + (11 - w) * 0.9 + [0, 1.4, -0.8][w % 3]) * 10) / 10) }); } return out; }, all = {}, join = function (L, f) { return [].concat.apply([], L.map(f)); }, big = function (L, m) { return L.map(function (r) { return Object.assign({}, r, { impressions: Math.round(r.impressions * m), clicks: Math.round(r.clicks * m), position: r.position + m - 1 }); }); }, st = function (n) { return new Date(Date.now() - n * 864e5).toISOString().slice(0, 10); };
    var pg = join(d.pages, function (r, n) { return W(r, r.page, n); }); pg.forEach(function (x) { var a = all[x.w] || (all[x.w] = { k: '', w: x.w, i: 0, c: 0, p: 9 }); a.i += x.i; a.c += x.c; });
    d.trend = { start: st(86), all: Object.keys(all).map(function (w) { return all[w]; }), pages: pg, queries: join(d.queries, function (r, n) { return W(r, r.query, n); }) }; d.spans = { 2: { range: { startDate: st(58), endDate: st(3) }, pages: big(d.pages, 1.7), queries: big(d.queries, 1.7) }, 3: { range: { startDate: st(86), endDate: st(3) }, pages: big(d.pages, 2.1), queries: big(d.queries, 2.1) } };
  }
  function demo() {   // 接上前先看樣子，數字是編的
    var U = 'https://starrygoat.com/blog/', S1 = [['how-to-read-wealth-in-chart', 6, 420, 11.6, 5], ['northern-stars-and-sun', 1, 380, 7.2, 3], ['relationship-expectations-and-boundaries', 5, 160, 6.1, 14], ['how-to-read-personality-in-chart', 14, 210, 5.4, 12], ['children-and-marriage-decisions', 1, 36, 14, 0]];
    var ds = Array.apply(null, Array(28)).map(function (_, i) { return { key: new Date(Date.now() - (30 - i) * 864e5).toISOString().slice(0, 10), clicks: 0, impressions: [1, 0, 2, 3, 2, 4, 3, 5, 4, 6, 5, 7, 6, 8][i % 14] + (i > 13 ? 4 : 0) }; }), S2 = [['how-to-read-wealth-in-chart', 3, 88, 40], ['how-to-read-personality-in-chart', 1, 52, 31], ['northern-stars-and-sun', 0, 28, 33]], kp = function (n) { return function (x) { return { key: U + x[0] + '/', clicks: x[1], impressions: x[n] }; }; };
    gsc = { state: 'ok', demo: true, data: { ai: { total: { clicks: 4, impressions: 168 }, before: { clicks: 1, impressions: 104 }, pages: S2.map(kp(2)), prev: S2.map(kp(3)), days: ds, countries: [{ key: 'twn', clicks: 4, impressions: 131 }, { key: 'hkg', clicks: 0, impressions: 24 }, { key: 'mys', clicks: 0, impressions: 13 }], devices: [{ key: 'MOBILE', clicks: 3, impressions: 119 }, { key: 'DESKTOP', clicks: 1, impressions: 49 }] }, range: { startDate: ds[0].key, endDate: ds[27].key }, total: { clicks: 27, impressions: 1206 }, before: { clicks: 34, impressions: 1120 }, days: ds.map(function (d, i) { return { key: d.key, clicks: i % 3 ? 1 : 0, impressions: 28 + d.impressions * 3 }; }), pages: S1.map(function (x) { return { page: U + x[0] + '/', clicks: x[1], impressions: x[2], position: x[3] }; }), prev: S1.map(function (x) { return { page: U + x[0] + '/', clicks: x[4], impressions: x[2], position: x[3] }; }), queries: [{ page: U + 'how-to-read-wealth-in-chart/', query: '田宅宮 存不了錢', clicks: 1, impressions: 90, position: 12 }, { page: U + 'northern-stars-and-sun/', query: '紫微斗數 太陽星', clicks: 0, impressions: 140, position: 8 }, { page: U + 'how-to-read-personality-in-chart/', query: '命宮 個性', clicks: 9, impressions: 110, position: 3 }, { page: U + 'relationship-expectations-and-boundaries/', query: '感情 界線', clicks: 3, impressions: 64, position: 6 }] } }; more3(gsc.data); advise(); start(); right();
  }
  function setupBox() {   // 還沒接上時：怎麼接、先看樣子
    var out = [];
    if (gsc.state === 'login') return noData();
    out.push(h('p', null, GSAY[gsc.state] || GSAY.net)); if (gsc.state !== 'load') out.push(h('button', { type: 'button', onClick: demo }, '看接上後的樣子（示範）'));
    if (/^(setup|key|api|access)$/.test(gsc.state)) { var A1 = function (u, t) { return h('a', { href: u, target: '_blank', rel: 'noopener' }, t); }, st = h('details', null, h('summary', null, '怎麼接（做一次，約 15 分鐘）'), h('ol', { className: 'heads' }, h('li', null, '打開 ', A1('https://console.cloud.google.com/projectcreate', 'Google Cloud'), '，用管理 Search Console 的那個 Google 帳號，建立一個專案。'), h('li', null, '打開 ', A1('https://console.cloud.google.com/apis/library/searchconsole.googleapis.com', 'Search Console API'), '，按「啟用」。'), h('li', null, '打開 ', A1('https://console.cloud.google.com/iam-admin/serviceaccounts', '服務帳戶'), '，建立一個，名稱隨意，角色不用選。'), h('li', null, '點進那個帳戶，「金鑰」→「新增金鑰」→「JSON」，會下載一個檔案。這個檔案等於密碼，不要傳給任何人，也不要貼到對話裡。'), h('li', null, '打開 ', A1('https://search.google.com/search-console/users', 'Search Console 的使用者和權限'), '，把服務帳戶的 Email 加進去，權限選「限制」。'), h('li', null, '到 ', A1('https://dash.cloudflare.com/', 'Cloudflare'), ' 的 dazhen-site 專案 →「設定」→「變數和密碼」，新增 GSC_SERVICE_ACCOUNT，類型選「密碼」，把整個檔案的內容貼上，存檔後重新部署一次。'))); st.firstChild.addEventListener('click', function () { opened.gsc = !st.open; }); st.open = !!opened.gsc; out.push(st); }
    return h('section', null, out);
  }

  // Google 的 AI 回答（AI 摘要、AI 模式）裡，哪些文章有出現
  function aiBox() {
    if (!gsc.data) return ''; var A = gsc.ai, out = [h('h2', null, 'Google 的 AI 回答，有沒有用到你的文章', gsc.demo ? h('span', { className: 'wd-tag should demo' }, '示範，數字是編的') : null)], SC = 'https://search.google.com/search-console/performance/', Q = '?resource_id=sc-domain%3Astarrygoat.com', go = function (u, t) { return h('a', { href: SC + u + Q, target: '_blank', rel: 'noopener' }, t); };
    if (!A) return h('section', null, out, h('p', null, '現在讀不到 AI 回答的數字，其他數字不受影響。可以先看 ', go('search-analytics/ai', 'Search Console 的報表'), '。'));
    if (!A.i) return h('section', null, out, h('p', null, '最近 4 週還沒有出現在 AI 回答裡。先照平常的方式寫，開頭直接回答標題就好。'));
    var top = A.rows.length ? A.rows[0].i : 1, part = function (t, L) { if (!L.length) return null; var m = L[0].i; return h('div', { className: 'mini' }, h('h3', null, t), h('ul', null, L.slice(0, 4).map(function (x) { return h('li', null, h('span', null, x.name), G.bar(x.i, m), h('b', null, String(x.i))); }))); };
    out.push(h('div', { className: 'ch-two even' }, h('div', { className: 'ch-card' }, h('h3', null, '最近 4 週出現'), h('p', { className: 'big1' }, h('b', null, A.i.toLocaleString()), ' 次', h('span', { className: 'sub' }, '　點擊 ' + A.c + ' 次' + ({ up: '，比前 4 週多', down: '，比前 4 週少', same: '，和前 4 週差不多' }[A.trend] || ''))), A.days.length ? numLine(A.days, 'i', 'AI 回答出現次數') : null), h('div', { className: 'ch-card' }, part('從哪裡看到', A.places), part('用什麼看', A.devices))));
    if (A.i < 50) out.push(h('p', { className: 'sub' }, '次數還少，先看有沒有慢慢變多，不用為了這個改文章。'));
    if (A.rows.length) out.push(h('h3', null, '哪幾篇有出現'), V.more(A.rows.map(function (r) { return h('li', { className: 'vr ai' }, h('b', { className: 'nm' }, r.title), h('span', { className: 'v1' }, G.bar(r.i, top), h('span', null, h('span', { className: 'sr' }, '出現 '), String(r.i))), h('span', { className: 'act' }, r.slug ? edit(r.slug, '改') : null)); }), 5), table('AI 回答數字', ['文章或頁面', '出現', '前 4 週', '點擊'], A.rows.map(function (r) { return [r.title, r.i, r.was, r.c]; })));
    out.push(h('p', { className: 'sub' }, 'Google 不提供大家問了什麼，也沒有名次。有開放的話，', go('insights', '深入分析'), '會把類似的問題歸成一組；完整報表在 ', go('search-analytics/ai', '生成式 AI 成效'), '。'));
    return h('section', null, out);
  }

  /* ── 寫新的一篇：先給標題和架構 ── */
  function showPlan(q, k) {
    if (!String(q || k || '').trim()) return; open(blank()); plan = P.plan(q || k, k, today()); plan.pick = 0; if (q && k && C.norm(q) !== C.norm(plan.query === q ? plan.titles[0] : '') && Array.from(q).length >= 8 && !/怎麼看$|是什麼$/.test(q)) plan.titles.unshift(q); var hb = (C.hot(plan.keyword, kw) || {}).better; if (hb) { var yr = (plan.keyword.match(/^20\d\d/) || [])[0], rest = plan.keyword.replace(/^20\d\d\s*/, ''); plan.best = hb.title && C.norm(hb.to) === C.norm(plan.keyword) ? hb.title : yr ? hb.w + '：' + rest + '先看哪裡' : ''; if (plan.best) plan.titles = [plan.best].concat(plan.titles.filter(function (t) { return t !== plan.best; }).slice(0, 3)); } plan.sug = null; draw(); document.querySelector('main').scrollTop = 0; document.body.classList.remove('left', 'right'); dock();
    var me = plan; V.ask(plan.keyword.replace(/20\d\d\s*/, '')).catch(function () { return []; }).then(function (ws) { me.sug = P.useful(ws, me.keyword); if (plan === me) start(); });
  }
  function useDoc() {
    var d = blank(), p = plan; d.title = p.titles[p.pick]; d.keyword = p.keyword; d.plan = { heads: p.sections.map(function (s) { return s.h; }), sug: p.sug || [], notes: p.ai }; d.at = Date.now();
    d.skel = Doc.toMd(html(P.skeleton(p))); d.body = d.skel; d.faq = p.faq.map(function (q) { return { q: q, a: '' }; }); d.lead = { i: 0, n: {} }; open(d);
  }
  function planView() {
    var p = plan, ix = all(), ov = ix ? C.overlap({ title: p.titles[p.pick], seo: { keyword: p.keyword } }, ix).filter(function (o) { return o.level !== 'low'; }).slice(0, 2) : []
    ; return [h('div', { className: 'row' }, h('button', { type: 'button', onClick: function () { plan = null; draw(); $('idea').focus(); } }, '換一個題目')), h('h2', { className: 'big' }, '「' + p.keyword + '」可以這樣寫'),
      heatRow(p.keyword), heatNode(p.keyword),
      ov.length ? h('ul', null, ov.map(function (o) { return h('li', { className: 'r' }, h('span', { className: 'wd-tag ' + (o.level === 'high' ? 'must' : 'should') }, o.level === 'high' ? '重複' : '有點像'), h('div', null, ref(o, ix.posts), h('div', { className: 'sub' }, o.level === 'high' ? '已經有這篇了，直接改這篇比較好。' : '角度不同再另開一篇。')), edit(o.slug)); })) : null,
      h('fieldset', null, h('legend', null, '標題選一個'), p.titles.map(function (t, i) { var r = h('input', { type: 'radio', name: 'pt', value: String(i) }); r.checked = i === p.pick; r.addEventListener('change', function () { p.pick = i; }); return h('label', { className: 'ck' }, r, h('span', null, t, t === p.best ? h('span', { className: 'sub' }, '（建議，用了比較多人搜的字）') : null)); })),
      h('h2', null, '同行怎麼下標題'), serp(p.keyword),
      h('details', null, h('summary', null, '寫作規則 ' + C.RULES.length + ' 條（提示詞裡已經有）'), rules()),
      h('h2', null, '內文照這個順序'), h('ol', { className: 'heads' }, p.sections.map(function (s) { return h('li', null, h('b', null, s.h), h('span', { className: 'sub' }, s.n)); })),
      p.notes.length ? h('div', null, p.notes.map(function (n) { return h('p', { className: 'sub' }, n); })) : null,
      h('h2', null, '大家也會搜'), p.sug === null ? h('p', { className: 'sub' }, '查詢中…') : p.sug.length ? h('p', null, p.sug.join('、'), h('span', { className: 'sub' }, '。挑兩三個，寫成小標題或常見問題。')) : h('p', { className: 'sub' }, 'Google 沒有給建議。'),
h('div', { className: 'row foot' }, h('button', { type: 'button', className: 'go', onClick: function () { helpWrite({ title: p.titles[p.pick], keyword: p.keyword, plan: p }); } }, '幫我寫'), h('button', { type: 'button', onClick: startLed }, '帶我寫'), h('span', { className: 'sub' }, '幫我寫：AI 寫整篇。帶我寫：一段一段問你。'))];
  }
  function hotBox() {
    var se = C.season(today()); return se.length ? [h('h2', null, '快到的日子'), h('ul', null, se.map(function (d) { return h('li', { className: 'r' }, h('div', null, h('b', null, d.name), '，還有 ' + d.days + ' 天', h('div', { className: 'sub' }, '適合寫：' + d.about + '。最好提早幾週上線，Google 才來得及找到。'))); }))] : [];
  }
  function start2(w) { if (!index) return pick('', w); var i = [].concat.apply([], C.series(live()).map(function (s) { return s.items; })).filter(function (x) { return !x.post && x.keyword && C.terms(x.keyword).join() === C.terms(w).join(); })[0]; pick(i ? i.title : '', i ? i.keyword : w); }
  function right() {
    var box = $('right'), at = box.scrollTop, on = has(cur), out = [], n = 0;
    if (!on) { document.body.classList.remove('right'); }
    else {
      var a = art(cur), ix = all(), idea = !cur.body.trim(), list = C.check(a, ix), miss = list.filter(function (x) { return !x.ok && !(idea && !/^(title|keyword|kw-title)/.test(x.id)); }), must = miss.filter(function (x) { return x.level === 'must'; }), should = miss.filter(function (x) { return x.level === 'should'; });
      n = must.length; var row = function (x) { return h('li', { className: 'r' }, h('div', null, x.text, ' ', h('span', { className: 'sub' }, x.src)), x.ok ? null : h('button', { type: 'button', 'aria-label': '去補：' + x.text, onClick: function () { goto(x.id); } }, '去補')); };
      var fx = idea ? [] : fixes(), ov = ix ? C.overlap(a, ix).filter(function (o) { return o.level !== 'low'; }).slice(0, 3) : [];
      out.push(h('section', null, h('p', { className: 'sum', role: 'status' }, idea ? '先看題目' : must.length ? '還有 ' + must.length + ' 項要修' : '該有的都有了'), h('p', { className: 'sub' }, idea ? '寫了內文，就會自動檢查整篇。' : '邊寫會自動更新。'), must.length ? h('ul', null, must.map(row)) : null, fx.length ? h('p', null, h('button', { type: 'button', onClick: function () { put(fx); } }, '一鍵調整 ' + fx.length + ' 處')) : null));
      var T = [];
      if (cur.keyword.trim()) T.push(heatRow(cur.keyword.trim()), heatNode(cur.keyword.trim()));
      if (!ix) T.push(h('p', { className: 'sub' }, '文章清單讀不到，先不能比對重複。')); else if (ov.length) T.push(h('ul', null, ov.map(function (o) { return h('li', { className: 'r' }, h('span', { className: 'wd-tag ' + (o.level === 'high' ? 'must' : 'should') }, o.level === 'high' ? '重複' : '有點像'), h('div', null, ref(o, ix.posts), h('div', { className: 'sub' }, o.why)), edit(o.slug)); })), h('p', { className: 'sub' }, '回答同一個問題的話，補進那篇通常比另開一篇好。')); else if (cur.title.trim() || cur.keyword.trim()) T.push(h('div', { className: 'r' }, h('span', { className: 'wd-tag ok' }, '沒重複'), h('div', null, '和已上線的文章、草稿都不一樣。')));
      out.push(fold('topic', '題目', T, true));
      if (index && cur.slug && bySlug(cur.slug) && gsc.adv) { var g1 = gsc.adv.rows.filter(function (x) { return x.slug === cur.slug; })[0], ga = gsc.ai && gsc.ai.rows.filter(function (x) { return x.slug === cur.slug; })[0]; if (g1) out.push(fold('gsc', 'Google 成效' + (gsc.demo ? '（示範）' : ''), [h('p', null, g1.text + '。'), g1.how.length ? h('ul', null, g1.how.map(function (x) { return h('li', { className: 'r' }, x); })) : null, g1.i ? h('p', { className: 'sub' }, '4 週出現 ' + g1.i + ' 次、點擊 ' + g1.c + ' 次、平均第 ' + Math.round(g1.p) + ' 名。') : null, ga ? h('p', { className: 'sub' }, '在 Google 的 AI 回答出現 ' + ga.i + ' 次、點擊 ' + ga.c + ' 次。') : null], true)); }
      if (should.length) out.push(fold('should', '建議 ' + should.length + ' 項', h('ul', null, should.map(row)), !must.length));
      if (ix) { var li = C.linkIdeas(a, live()).out; if (li.length) out.push(fold('link', '可以連的文章', h('ul', null, li.map(function (l) { return h('li', { className: 'r' }, h('div', null, l.title, h('div', { className: 'sub' }, l.tag)), h('button', { type: 'button', onMouseDown: null, onClick: function () { putLink(l); } }, '插入')); })), !idea && !must.length)); }
      if (cur.keyword.trim()) out.push(fold('peer', '同行怎麼下標題', serp(cur.keyword.trim())));
      if (fresh(cur) && !isLive(cur)) out.push(fold('muse', '請 AI 寫這篇', [h('p', null, '它只用你發過的貼文，缺的地方留【大正補】。寫好會自動檢查。'), h('button', { type: 'button', onClick: function () { helpWrite({ title: cur.title, keyword: cur.keyword, from: cur.id }); } }, '幫我寫')], true));
      if (has(cur) && !(isLive(cur) && !cur.dirty)) out.push(h('p', { style: { marginTop: '18px' } }, h('button', { type: 'button', onClick: function () { del(cur); } }, isLive(cur) ? '放棄這次的修改' : '刪除這份草稿')));
    }
    box.replaceChildren.apply(box, out.filter(Boolean)); box.scrollTop = at; $('dockr').hidden = !on; $('dockr').textContent = n ? '提醒（要修 ' + n + '）' : '提醒';
    $('kwheat').replaceChildren.apply($('kwheat'), cur.keyword.trim() ? [hotTag(cur.keyword.trim())].filter(Boolean) : []);
  }
  var charts = {}; function heatNode(k) { return charts[k] || (charts = {}, charts[k] = V.heatChart(k)); }   // 重畫時留著同一張圖，不重新載入
  /* 刪除草稿：這台電腦、自動備份、後台草稿一起刪。先放進「最近刪除」（DB.trash，只在這台電腦），30 天內可以放回來。已上線的文章不會動到 */
  var nameOf = function (d) { return '〈' + (d.title.trim() || d.keyword.trim() || '還沒有標題') + '〉'; }, deling = {};
  function trash() { return (DB.trash || []).filter(function (t) { return t && t.doc && Date.now() - t.at < 30 * 864e5; }); }
  function pack(d, head) { var L = [{ at: Date.now(), head: head || '', doc: d }].concat(trash().filter(function (t) { return t.doc.id !== d.id; })), out = []; while (L.length > 1 && (L.length > 30 || JSON.stringify(L).length > 2500000)) out.push(L.pop()); return { L: L, out: out }; }   // 放不下就先清最舊的
  function bury(d, head) { DB.trash = pack(d, head).L; delete DB.docs[d.id]; }
  // 先試存一次：這台電腦放得下「最近刪除」，才真的刪
  function fits(d) { var T = DB.trash, had = DB.docs[d.id], ok; bury(d); ok = local(); if (T) DB.trash = T; else delete DB.trash; if (had) DB.docs[d.id] = had; local(); return ok; }
  // 後台那份沒了，變回一般的稿。封面只在那份草稿裡的話，一起拿回來
  function unhook(d, head) {
    var r = d.remote, need = d.image && !d.imageData && /^\/images\/uploads\//.test(d.image);
    return (need ? S.pic(d.image, head) : Promise.resolve({})).then(function (x) { d.remote = r && r.isNew === false ? Object.assign({}, r, { pr: 0, live: true }) : null; d.dirty = true; if (x.data) { d.imageData = x.data; d.coverNew = true; } if (x.none) d.image = ''; if (d === cur) cover(); return x.none ? '封面找不回來，請再選一次。' : ''; });
  }
  function delBtn(t, go) { return h('button', { type: 'button', className: 'del', 'aria-label': '刪除〈' + (t || '還沒有標題') + '〉', onClick: go }, '刪除'); }
  function del(d) {
    var r = d.remote && d.remote.pr ? d.remote : null, old = !!d.remote && d.remote.isNew === false, out = pack(d).out; if (deling[d.id] || (r && deling[r.branch])) return; if (r && !S.token()) return login(function () { del(d); });
    if (!confirm((isLive(d) ? '要放棄' + nameOf(d) + '這次的修改嗎？' : '要刪除' + nameOf(d) + '嗎？') + '\n\n' + (old ? '只會刪掉這次的修改，網站上的文章不變。' : r ? '後台那份草稿也會一起刪掉。' : '') + '30 天內，可以在這台電腦的「最近刪除」放回來。' + (out.length ? '\n\n「最近刪除」放不下了，最舊的 ' + out.length + ' 份會先清掉，找不回來：' + out.map(function (t) { return nameOf(t.doc); }).join('、') : ''))) return;
    if (!fits(d)) return stale ? null : say('這台電腦的瀏覽器存不下了，刪掉會放不回來，所以沒有刪。先清掉一些舊草稿的封面，或換一台電腦刪。', true);
    var end = function () { delete deling[d.id]; if (r) delete deling[r.branch]; }; deling[d.id] = 1; if (r) { deling[r.branch] = 1; say('刪除中…'); }
    return (r ? S.drop(r) : Promise.resolve({ clean: true })).then(function (z) {
      end(); bury(d, z.head); var kept = local(); if (r) remote = remote.filter(function (x) { return x.branch !== r.branch; }); if (d === cur) { open(blank()); top(); } else { persist(); draw(); }
      var t = DB.trash[0]; if (!kept) return; say([h('span', null, '刪掉' + nameOf(d) + '了。' + (z.clean ? '' : '後台有一點沒清乾淨，網址代稱「' + d.slug + '」先不要再用。')), ' ', h('button', { type: 'button', onClick: function () { unbury(t); } }, '放回來')]);
    }, function (x) { end(); status(); oops(x, function () { del(d); }); });
  }
  function unbury(t) {
    t = trash().filter(function (x) { return x.doc.id === t.doc.id; })[0]; if (!t) return; var d = t.doc, r = d.remote && d.remote.pr ? d.remote : null; if (deling[d.id]) return; if (r && !S.token()) return login(function () { unbury(t); });
    var put = function (n, note) { delete deling[d.id]; DB.trash = trash().filter(function (x) { return x.doc.id !== d.id; }); if (!n && DB.docs[d.id]) d = Object.assign({}, d, { id: blank().id, title: d.title + '（還原的版本）', dirty: true });   // 另一台後來又改過同一份：兩份都留
      if (n) openRemote(n); else { d.at = Date.now(); open(d); } if (note || !cur.remote || cur.dirty) say(note || nameOf(d) + '放回來了。'); };
    if (!r) return put(); deling[d.id] = 1; say('放回來…');
    return S.undrop(r, t.head).then(function () {
      return readDrafts().catch(function () { return null; }).then(function () { var n = remote.filter(function (x) { return x.branch === r.branch; })[0]; put(n && !d.dirty && n.sha !== r.sha ? n : null); });   // 刪的時候後台那份比較新：打開後台那份
    }, function (x) {
      if (x.code !== 'taken') { delete deling[d.id]; return oops(x, function () { unbury(t); }); }
      return unhook(d, t.head).then(function (z) { put(null, nameOf(d) + '放回來了，但後台那份接不回去，請再存一次草稿。' + z); }, function (e) { delete deling[d.id]; oops(e, function () { unbury(t); }); });
    });
  }
  function bin() {
    var L = trash(); if (!L.length) return null; var det = h('details', { className: 'bin', open: !!opened['最近刪除'] }, h('summary', null, '最近刪除 ', h('span', { className: 'sub' }, String(L.length))), h('p', { className: 'sub' }, '最多留 30 天，只在這台電腦。'), h('ul', null, L.map(function (t) { var a = new Date(t.at); return h('li', { className: 'mine' }, h('span', { className: 't' }, t.doc.title || t.doc.keyword || '還沒有標題', h('small', null, (a.getMonth() + 1) + '/' + a.getDate() + ' 刪除')), h('button', { type: 'button', className: 'del', 'aria-label': '放回來' + nameOf(t.doc), onClick: function () { unbury(t); } }, '放回來')); })));
    det.firstChild.addEventListener('click', function () { opened['最近刪除'] = !det.open; }); return det;
  }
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
  function keys() { aiLab(); ['ai1', 'ai2', 'chk', 'chk2'].forEach(function (i) { $(i).hidden = !has(cur); }); $('signin').hidden = !!S.token() && !S.expired; }   // 有內容才出現
  function draw() { keys(); todo(); left(); start(); grow(); right(); bar(); $('count').textContent = cur.body ? Array.from(cur.body.replace(/\]\([^)]*\)/g, '').replace(/[\s#*>\[\]\-]/g, '')).length.toLocaleString() + ' 字' : ''; }

  /* ── 查詢 ── */
  function drafted(k) { var n = C.norm(k); return !!n && (Object.keys(DB.docs).some(function (x) { return C.norm(DB.docs[x].keyword) === n; }) || remote.some(function (x) { return x.doc && C.norm(x.doc.keyword) === n; })); }
  function find() {
    var q = $('q').value.trim(), box = $('found'); if (!q) { box.hidden = true; return; } box.hidden = false;
    var ts = C.terms(q), posts = index ? index.posts.filter(function (p) { var t = C.norm([p.title, p.keyword].concat(p.headings || []).join(' ')); return ts.every(function (x) { return t.indexOf(x) >= 0; }); }).slice(0, 4) : [], todo = index ? [].concat.apply([], C.series(live()).map(function (s) { return s.items.filter(function (i) { return !i.post && ts.every(function (x) { return C.norm(i.title + i.keyword).indexOf(x) >= 0; }); }).map(function (i) { return Object.assign({ s: s.name }, i); }); })).slice(0, 3) : [];
    var c = index ? C.covered(q, all()) : null, more = h('div', null, h('button', { type: 'button', onClick: function () { sug(q, more); } }, '看大家接著搜什麼'));
    box.replaceChildren.apply(box, [h('div', { className: 'r', style: { borderTop: '0' } }, hotTag(q), h('div', null, h('b', null, q), h('div', { className: 'sub' }, how(c) || '還沒寫過')), h('button', { type: 'button', onClick: function () { start2(q); } }, '寫這個')),
      posts.length ? h('ul', null, posts.map(function (p) { return h('li', { className: 'r' }, h('span', { className: 'wd-tag' }, '已上線'), h('div', null, h('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.title)), edit(p.slug)); })) : null, todo.length ? h('ul', null, todo.map(function (i) { return h('li', { className: 'r' }, h('span', { className: 'wd-tag' }, drafted(i.keyword) ? '草稿' : '還沒寫'), h('div', null, i.title, h('div', { className: 'sub' }, i.s + '系列')), h('button', { type: 'button', onClick: function () { pick(i.title, i.keyword); } }, '寫這篇')); })) : null, V.heatChart(q), more].filter(Boolean));
  }
  function how(c) { return !c ? '' : c.post.how ? '有草稿了' : c.how === '寫過' ? '寫過了' : '其他文章提過'; }
  function sug(q, box) { box.replaceChildren(h('p', { className: 'sub' }, '查詢中…')); V.ask(q).then(function (ws) { ws = ws.filter(function (w) { return C.norm(w) !== C.norm(q); }); box.replaceChildren(ws.length ? V.more(ws.map(function (w) { var c = index ? C.covered(w, all()) : null; return h('li', { className: 'r' }, V.heatTag(C.heat(w, kw)), h('div', null, w, c ? h('div', { className: 'sub' }, how(c)) : null), h('button', { type: 'button', onClick: function () { start2(w); } }, '寫這個')); }), 6) : h('p', { className: 'sub' }, 'Google 沒有相關的建議，換短一點的字試試。')); }, function () { box.replaceChildren(h('p', { className: 'sub' }, '現在問不到 Google 的建議，', h('a', { href: 'https://www.google.com/search?hl=zh-TW&gl=tw&q=' + encodeURIComponent(q), target: '_blank', rel: 'noopener noreferrer' }, '直接去 Google 看'), '。')); }); }

  /* ── 匯入 ── */
  var fresh = function (d) { return !d.body.trim() || (!!d.skel && d.body.trim() === d.skel.trim()); };   // 還沒寫，或只有架構
  function importBox() { $('paste').replaceChildren(); $('file').value = ''; $('box').showModal(); $('paste').focus(); }
  function bring(text) {
    if (!text.trim()) { $('paste').focus(); return; } var x = fromText(text), same = fresh(cur) && !isLive(cur) && (!has(cur) || !x.p.title || (cur.keyword && C.norm(x.p.keyword) === C.norm(cur.keyword)) || (cur.keyword && C.terms(cur.keyword).every(function (t) { return C.norm(x.p.title).indexOf(t) >= 0; }))), d = same ? cur : blank(); fill(d, x.p); d.front = null; if (d.slug && index && index.posts.some(function (p) { return p.slug === d.slug; })) { d.slug = ''; d.autoSlug = true; }
    d.at = Date.now(); d.dirty = true; if ($('box').open) $('box').close(); open(d); say('匯入好了，右邊是檢查結果。'); if (window.innerWidth <= 860) { document.body.classList.add('right'); dock(); }
  }
  var clip = function (e) { var t = e.clipboardData, ht = t.getData('text/html'), tx = t.getData('text/plain'); if (/^\s*(---\n|```)/.test(tx) || (/^#{1,3}\s/m.test(tx) && !/<h[1-6]/i.test(ht))) return tx; return ht ? Doc.fromHtml(ht) : tx; };   // 本來就是 Markdown 就照原文

  /* ── 存檔 ── */
  function login(again) {
    say([h('span', null, S.expired ? '登入過期了，請重新登入。內容都還在。' : '要先登入才能存。內容都還在。'), ' ', h('button', { type: 'button', className: 'go', onClick: function () { signIn(again); } }, S.expired ? '重新登入' : '用 GitHub 登入')], true);
  }
  // 出錯時都走這裡：登入過期就把「登入」按鈕叫出來，登入後接著做 again；其他錯誤照原本的說明
  function oops(x, again) { if (x.code !== 'login') return say(x.message, true); S.expired = true; keys(); login(again); }
  function signIn(again) {
    S.login().then(function () { S.expired = false; keys(); say('登入好了。'); loadGsc(); loadLink(); return (remoteState === 'ok' ? Promise.resolve() : firstDrafts()).then(function () { if (typeof again === 'function' && !S.expired) again(); }); }, function (x) { say([h('span', null, x.message), ' ', h('button', { type: 'button', className: 'go', onClick: function () { signIn(again); } }, '再登入一次')], true); });
  }
  function store() {
    if (!has(cur)) { $('title').focus(); return say('還沒有內容可以存。', true); }
    var a = art(cur), stop = C.check(a, index).filter(function (x) { return !x.ok && /^(title|slug|pii|hidden)$/.test(x.id); })[0];
    if (stop) { say('先處理這一項才能存：' + stop.text, true); goto(stop.id); return; } if (slugStop(cur)) return; if (!S.token()) return login(store);
    var d = cur, sent, pic1, im = [], B = [$('chk'), $('chk2')]; B.forEach(function (b) { b.disabled = true; }); say('存檔中…');
    if (d.imageData) { if (!d.image || !d.remote || d.coverNew) { d.image = '/images/uploads/' + d.slug + '-cover-' + Date.now().toString(36) + '.jpg'; d.coverNew = false; } im.push({ path: 'static' + d.image, b64: d.imageData.split(',')[1] }); }
    var R = d.remote || { branch: 'cms/blog/' + d.slug, path: 'content/blog/' + d.slug + '.md' }; sent = toFile(d); pic1 = d.imageData;
    S.save({ branch: R.branch, path: R.path, sha: R.sha, started: d.started === R.branch, mayExist: R.isNew === false, images: im, text: sent, message: (R.pr || R.isNew === false ? 'Update' : 'Create') + ' 部落格文章 “' + d.slug + '”', onStart: function () { d.started = R.branch; persist(); } }).then(function (r) {
      d.remote = { branch: r.branch, path: r.path, sha: r.sha, pr: r.pr, isNew: R.isNew, live: R.live }; if (R.isNew === false) { DB.touched = DB.touched || {}; DB.touched[d.slug] = today(); advise(); } d.dirty = sent !== toFile(d) || pic1 !== d.imageData; d.autoSlug = false; persist(); if (d === cur) status(); draw();
    }, function (x) { if (x.code === 'newer') clash(d); else oops(x, store); }).then(function () { B.forEach(function (b) { b.disabled = false; }); });
  }
  // 後台那份比較新：兩份都留著，你自己對照
  function clash(d) { var lv = isLive(d) && index && index.posts.filter(function (p) { return 'content/blog/' + p.file === d.remote.path; })[0];
    if (lv) return say([h('span', null, '網站上這篇在你打開之後被改過，所以沒有存。'), ' ', h('button', { type: 'button', onClick: function () { d.remote = null; d.front = null; d.title += '（這台電腦的版本）'; d.dirty = true; persist(); openLive(lv); } }, '打開最新的來對照')], true);
    say([h('span', null, '後台那份比較新，所以沒有存。'), ' ', h('button', { type: 'button', onClick: function (e) { e.currentTarget.disabled = true; readDrafts().then(function () { var r = remote.filter(function (x) { return d.remote && x.branch === d.remote.branch; })[0]; if (!r) return say('後台找不到這份草稿了，可能已經發布或刪除。這台電腦的還在。', true); d.remote = null; d.front = null; d.title += '（這台電腦的版本）'; d.dirty = true; persist(); openRemote(r); say('已打開後台那份。你剛剛改的那份也留著，在左邊「寫到一半」。'); }, function (x) { oops(x, function () { clash(d); }); }); } }, '打開後台那份來對照')], true); }
  // 打開頁面、重新登入後讀草稿：讀不到也不擋寫文章
  function firstDrafts() { return readDrafts().then(draw, function (x) { remoteState = x.code === 'login' ? 'login' : 'fail'; draw(); if (x.code === 'login') oops(x); }); }
  function readDrafts() { return S.drafts().then(function (rs) { remote = rs.map(function (x) { return Object.assign(x, { doc: fromDraft(x.text) }); }); remoteState = 'ok'; return tidy(); }); }
  // 已經在後台發布的：沒有新修改就從「寫到一半」拿掉，有的話改成修改已上線的那篇。在別台刪掉的：沒有新修改就一起收進「最近刪除」，有的話留著當還沒存的稿
  function tidy() {
    var gone = Object.keys(DB.docs).map(function (k) { return DB.docs[k]; }).filter(function (d) { return d.remote && d.remote.pr && !deling[d.id] && !remote.some(function (r) { return r.branch === d.remote.branch; }); });
    return Promise.all(gone.map(function (d) { var n = d.remote.pr; return S.fate(n).then(function (f) {
      if (!f.is || DB.docs[d.id] !== d || !d.remote || d.remote.pr !== n) return;
      if (f.is === 'live') { mark(d.slug, { live: Date.now(), title: d.title }); if (d.dirty) d.remote = Object.assign({}, d.remote, { pr: 0, isNew: false, live: true }); else { delete DB.docs[d.id]; if (cur === d) open(blank()); } return; }
      if (d.dirty) return unhook(d, f.head).catch(function () { return null; });   // 網路不通就下次再試
      bury(d, f.head); if (cur === d) { open(blank()); say(nameOf(d) + '在別的地方刪掉了，所以這裡收進「最近刪除」。'); }
    }); })).then(persist);
  }
  function dock() { [].forEach.call(document.querySelectorAll('.dock [data-side]'), function (b) { b.setAttribute('aria-expanded', String(document.body.classList.contains(b.dataset.side))); }); }

  /* ── 接上按鈕 ── */
  var subs = $('sub'); subs.appendChild(h('option', { value: '' }, '選一個分類'));
  $('cancel').addEventListener('click', function () { $('box').close(); }); $('doimport').addEventListener('click', function () { bring($('paste').dataset.md || Doc.toMd($('paste')) || ''); });
  $('paste').addEventListener('paste', function (e) { e.preventDefault(); var md = clip(e); this.dataset.md = md; this.textContent = md; this.style.whiteSpace = 'pre-wrap'; }); $('paste').addEventListener('input', function () { delete this.dataset.md; var s = this.innerText; if (s.trim()) this.dataset.md = s; });
  $('file').addEventListener('change', function () { var f = this.files[0]; if (f) f.text().then(bring); });
  ['title', 'keyword', 'description', 'tags', 'imageAlt', 'raw'].forEach(function (id) { $(id).addEventListener('input', changed); }); bodyEl.addEventListener('input', function (e) { if (e.inputType === 'insertParagraph') { var nb = blockAt(); if (isHead(nb) && isHead(nb.previousElementSibling) && !bare(nb.previousElementSibling) && edge(nb)) document.execCommand('formatBlock', false, 'p'); } if (e.inputType === 'insertParagraph' && document.queryCommandState('bold') && !/^H/.test(String(getSelection().anchorNode.parentElement.nodeName))) document.execCommand('bold'); changed(); });   // 換行後不要一直粗體
  $('title').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('keyword').focus(); } });
  $('slug').addEventListener('input', function () { cur.slug = this.value.trim(); cur.autoSlug = false; changed(); }); subs.addEventListener('change', function () { cur.sub = this.value; cur.autoSub = false; changed(); });
  $('addfaq').addEventListener('click', function () { cur.faq.push({ q: '', a: '' }); faq(); changed(); $('faq').lastChild.querySelector('input').focus(); });
  $('cover').addEventListener('change', function () { var f = this.files[0]; if (!f) return; createImageBitmap(f).then(function (b) { var k = Math.min(1, 1600 / b.width), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); cur.imageData = c.toDataURL('image/jpeg', 0.84); cur.coverNew = true; cover(); changed(); }, function () { say('這張圖讀不到，請換 JPG 或 PNG。', true); }); });
  bodyEl.addEventListener('paste', function (e) { e.preventDefault(); var md = clip(e); if (!md) return; if (fresh(cur) && Array.from(md).length > 200) { var keepT = cur.title, x = fromText(md); fill(cur, x.p); if (keepT.trim()) cur.title = keepT; cur.dirty = true; return open(cur); } if (!/\n/.test(md.trim())) return document.execCommand('insertHTML', false, (html(md.trim()).firstChild || document.createElement('p')).innerHTML); if (isHead(blockAt()) && !bare(blockAt())) document.execCommand('insertParagraph'); document.execCommand('insertHTML', false, html(md).innerHTML); });
  /* 標題和內文不要黏在一起：退格、Delete 不把內文併進標題；標題裡換行，下一行就是內文 */
  var blockAt = function () { var s = getSelection(), n = s.rangeCount ? s.anchorNode : null; while (n && n.parentNode !== bodyEl) n = n.parentNode; return n && n.nodeType === 1 ? n : null; }, isHead = function (n) { return !!n && /^H[1-6]$/.test(n.nodeName); }, bare = function (n) { return !n.textContent.trim() && !n.querySelector('img'); };
  var edge = function (b, end) { var s = getSelection(), r = document.createRange(), d; if (!s.isCollapsed) return false; r.selectNodeContents(b); if (end) r.setStart(s.focusNode, s.focusOffset); else r.setEnd(s.focusNode, s.focusOffset); d = r.cloneContents(); return !d.textContent && !d.querySelector('img') && (!d.querySelector('br') || bare(b)); };
  bodyEl.addEventListener('beforeinput', function (e) {
    var b = blockAt(), p; if (!b) return;
    if (e.inputType === 'insertLineBreak' && isHead(b)) { e.preventDefault(); return void document.execCommand('insertParagraph'); }
    if (e.inputType === 'deleteContentBackward' && edge(b)) { p = b.previousElementSibling; if (isHead(p) && !bare(p) && (!bare(b) || (!isHead(b) && (!b.nextElementSibling || isHead(b.nextElementSibling))))) e.preventDefault(); }
    if (e.inputType === 'deleteContentForward' && edge(b, true)) { p = b.nextElementSibling; if (p && isHead(b) && !bare(b) && !bare(p)) e.preventDefault(); }
  });
  bodyEl.addEventListener('click', function (e) {   // 連按三下選整段：不要連下一段的開頭也選到，不然一刪就把下一個標題併上來
    var s = getSelection(), b, r; if (e.detail < 3 || !s.rangeCount || s.isCollapsed) return; b = blockAt(); r = s.getRangeAt(0); if (b && !b.contains(r.endContainer)) { r = r.cloneRange(); r.setEnd(b, b.childNodes.length); s.removeAllRanges(); s.addRange(r); }
  });
  bodyEl.addEventListener('drop', function (e) { e.preventDefault(); });
  document.execCommand('defaultParagraphSeparator', false, 'p');
  [].forEach.call(document.querySelectorAll('.bar [data-c]'), function (b) { b.addEventListener('mousedown', function (e) { e.preventDefault(); }); b.addEventListener('click', function () {
    caret(); var c = b.dataset.c, now = String(document.queryCommandValue('formatBlock')).toLowerCase(), X = function (x, v) { document.execCommand(x, false, v); };
    if (c === 'b') X('bold'); else hold(function () { if (c === 'h2' || c === 'h3') X('formatBlock', now === c ? 'p' : c); else if (c === 'q') X(now === 'blockquote' || (getSelection().anchorNode.parentElement.closest('#body blockquote')) ? 'outdent' : 'formatBlock', 'blockquote'); else if (c === 'ul') X('insertUnorderedList'); });
    if (c === 'a') { var s = getSelection().toString(), u = prompt('要連到哪裡？貼上網址，自己的文章用 /blog/ 開頭。', ''); if (!u) return; u = u.trim().replace(/^https?:\/\/(www\.)?starrygoat\.com(?=\/)/, ''); if (!/^(https?:\/\/|\/)/.test(u)) return say('網址要用 https:// 或 / 開頭。', true); if (s) X('createLink', u); else { var a = document.createElement('a'); a.href = u; a.setAttribute('href', u); a.textContent = u; X('insertHTML', a.outerHTML); } }
    changed(); }); });
  $('q').addEventListener('input', function () { clearTimeout(this._t); this._t = setTimeout(find, 200); }); $('q').addEventListener('focus', find); $('find').addEventListener('submit', function (e) { e.preventDefault(); find(); });
  document.addEventListener('pointerdown', function (e) { if (!$('find').contains(e.target)) $('found').hidden = true; if (window.innerWidth <= 1180 && e.target.closest('main')) { document.body.classList.remove('left', 'right'); dock(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { $('found').hidden = true; document.body.classList.remove('left', 'right'); dock(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); store(); } });
  $('upd').addEventListener('change', function () { cur.upd = this.checked; changed(); }); $('chk').addEventListener('click', review); $('chk2').addEventListener('click', review); $('ai').addEventListener('close', function () { aiRun++; waiting1 = false; }); $('resx').addEventListener('click', function () { $('res').close(); }); $('ressave').addEventListener('click', function () { $('res').close(); if (this.dataset.do === 'pub') publish(); else store(); });
  $('leadon').addEventListener('click', function () { if (!cur.lead) cur.lead = { i: 0, n: {} }; else if (cur.lead.off) delete cur.lead.off; else cur.lead.off = true; persist(); lead(); if (!cur.lead.off) $('lead').scrollIntoView({ block: 'start' }); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) return sync(); if (link.state === 'ok' && !link.apps.length) loadLink(); else sync(); watch(); });   // 從 AI 那邊回來，馬上看好了沒
  $('tipon').addEventListener('click', function () { DB.notips = !DB.notips; tips(); persist(); });
  $('howx').addEventListener('click', function () { $('how').close(); }); $('how').addEventListener('close', function () { $('vid').pause(); });
  $('signin').addEventListener('click', function () { signIn(); });
  if (window.parent !== window) { $('back').hidden = false; $('back').addEventListener('click', function () { window.parent.postMessage('dz-office-back', location.origin); }); }   // 包在工作後台（/office/）裡時，按這顆回去
  ['ai1', 'ai2'].forEach(function (i) { $(i).addEventListener('click', function () { if (DB.job && !mineOf(DB.job)) ai(); else if (DB.job && DB.job.reply) showReply(); else if (waits() && link.apps.length) { $('ai').showModal(); waitView(); watch(); } else ai(); }); }); $('ai1').addEventListener('mousedown', function (e) { e.preventDefault(); });   // 不要弄掉選起來的字
  [].forEach.call(document.querySelectorAll('.dock [data-side]'), function (b) { b.addEventListener('click', function () { var s = b.dataset.side, on = document.body.classList.contains(s); document.body.classList.remove('left', 'right'); if (!on) document.body.classList.add(s); dock(); }); });
  window.addEventListener('storage', function (e) { if (e.key !== KEY || !e.newValue || !cur) return; if (behind()) return halt(); left(); aiLab(); watch(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && behind()) { if (document.querySelector('dialog[open]')) halt(); else fresh1(); } });
  $('halt').addEventListener('cancel', function (e) { e.preventDefault(); }); $('haltgo').addEventListener('click', fresh1);

  // 去後台發布完再回到這一頁，就看有沒有上線
  var last = Date.now(); document.addEventListener('visibilitychange', function () { if (document.hidden || remoteState !== 'ok' || Date.now() - last < 2e4 || !Object.keys(DB.docs).some(function (k) { return DB.docs[k].remote && DB.docs[k].remote.pr; })) return; last = Date.now(); var was = waiting().length; readDrafts().then(function () { draw(); if (waiting().length > was) { document.querySelector('main').scrollTop = 0; window.scrollTo(0, 0); } }, function (x) { if (x.code === 'login') oops(x); }); });

  var here = null; try { here = sessionStorage.getItem(HERE); sessionStorage.removeItem(HERE); } catch (e) { here = null; }   // 自己換成最新的，就停在原本那一篇
  cur = here !== null ? DB.docs[here] || blank() : (DB.cur && DB.docs[DB.cur]) || blank();
  Promise.all([V.load().catch(function () { return null; }), V.loadKw()]).then(function (r) {
    index = r[0]; kw = r[1]; if (index) Object.keys(C.TOPIC).forEach(function (t) { subs.appendChild(h('optgroup', { label: C.TOPIC[t] }, index.subtopics.filter(function (s) { return s.topic === t; }).map(function (s) { return h('option', { value: s.slug }, s.title); }))); });
    if (index && DB.series && flat(DB.series) === flat(index.series)) { DB.series = null; DB.seriesRemote = null; }   // 已經發布了
    open(cur); loadGsc(); aiLab(); loadLink().then(watch);
    return firstDrafts();
  });
})();
