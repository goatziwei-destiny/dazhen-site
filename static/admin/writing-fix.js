/*
 * 寫作工作台：不符合規範的地方，哪些可以一鍵調整、哪些給建議寫法。
 * 只用規則，不用 AI、不連外、不碰畫面；測試：tools/writing-desk-test.js
 * 原則：只動「不符合」的那幾項；會改變意思的不自動改，只給建議；經驗、出處、個資、【大正補】一定留給大正。
 */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./writing-core.js'), require('./writing-plan.js')); else root.WritingFix = make(root.WritingCore, root.WritingPlan); })(typeof self !== 'undefined' ? self : this, function (C, P) {
  'use strict';
  var norm = C.norm, len = function (s) { return Array.from(String(s || '')).length; };
  var plain = function (s) { return String(s || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`>#]/g, ''); };
  var LINK = /(^|[^!])\[([^\]]*)\]\(([^)\s]+)([^)]*)\)/g, OLD = /https?:\/\/(?:[\w-]+\.|[\w-]+--)?dazhen-site\.(?:netlify\.app|pages\.dev)(\/[^\s)]*)?/g;
  var VAGUE = /^(點這裡|按這裡|這裡|這篇|這篇文章|瞭解更多|了解更多|瞭解詳情|了解詳情|連結|網站|看更多)?$/;
  var isP = function (t) { return !!t && !/^(#|[-*] |\d+\.|!\[|>|\||<|---)/.test(t); };
  var home = function (u) { return u.replace(/^https?:\/\/(www\.)?starrygoat\.com/, ''); };
  var slugIn = function (u) { var m = home(u).match(/^\/blog\/([^/#?]+)/); if (!m) return ''; try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } };
  var sents = function (t) { return (plain(t).replace(/\s+/g, ' ').match(/[^。！？]+[。！？]?[」』）]?/g) || []).map(function (x) { return x.trim(); }).filter(Boolean); };

  // 內文開頭的句子，湊成 60～130 字的摘要
  function summary(a) {
    var own = a.description ? sents(a.description) : [], more = [], out = '', add = function (s) { if (out.indexOf(s) >= 0) return true; if (len(out + s) > 130) return false; out += s; return true; };
    C.blocks(a.body).some(function (b) { if (!isP(b) || /【/.test(b)) return false; sents(b).forEach(function (s) { if (more.indexOf(s) < 0) more.push(s); }); return more.length > 8; });
    own.concat(more).some(function (s) { if (!/[。！？」』）]$/.test(s)) s += '。'; return !add(s) || len(out) >= 80; });
    return len(out) >= (a.description ? 60 : 20) ? out : '';
  }
  // 太長的段落：從最靠近中間的句號切開。不切在連結、引號、粗體中間
  function split(t) {
    if (len(plain(t)) <= 220) return t; var best = -1, mid = t.length / 2, re = /[。！？][」』）]?/g, m;
    while ((m = re.exec(t))) { var at = m.index + m[0].length, x = t.slice(0, at), n = function (r) { return (x.match(r) || []).length; }; if (at >= t.length || n(/\*\*/g) % 2 || n(/\[/g) !== n(/\]/g) || n(/\(/g) !== n(/\)/g) || n(/「/g) !== n(/」/g) || n(/『/g) !== n(/』/g) || n(/（/g) !== n(/）/g)) continue; if (best < 0 || Math.abs(at - mid) < Math.abs(best - mid)) best = at; }
    return best < 0 ? t : split(t.slice(0, best).trim()) + '\n\n' + split(t.slice(best).trim());
  }
  function tags(a, index) {
    var text = norm([a.title, a.keyword, a.description, a.body].join(' ')), n = {}, out = a.tags.map(String).slice(0, 6), put = function (t) { if (t && out.length < 5 && !out.some(function (x) { return norm(x) === norm(t); })) out.push(t); };
    if (a.tags.length > 6) return out; if (a.keyword && len(a.keyword) <= 8) put(a.keyword);
    ((index && index.posts) || []).forEach(function (p) { [].concat(p.tags || []).forEach(function (t) { if (text.indexOf(norm(t)) >= 0) n[t] = (n[t] || 0) + 1; }); });
    Object.keys(n).sort(function (x, y) { return n[y] - n[x]; }).forEach(put); if (/紫微/.test(text) || out.length < 3) put('紫微斗數'); return out;
  }
  function keyword(a, kw) {   // 標題裡有出現、而且查過有人搜的字，取最長的
    var t = norm(a.title), ws = Object.keys((kw && kw.heat && kw.heat.words) || {}).concat(((kw && kw.recent && kw.recent.words) || []).map(function (x) { return x.w || x; }));
    return ws.filter(function (w) { return typeof w === 'string' && norm(w).length > 1 && !/^(紫微斗數|命盤|算命)$/.test(w) && t.indexOf(norm(w)) >= 0; }).sort(function (x, y) { return len(y) - len(x); })[0] || '';
  }
  var CARE = [[/自殺|憂鬱/, '如果你現在很難受，可以打 1925 安心專線，或找身心科、諮商師談談。'], [/懷孕|生育|疾病|生病|手術/, '身體的狀況，請以醫師的判斷為準。'], [/離婚協議|監護權|官司|法律/, '法律上的事，請先問過律師。'], [/股票|投資|貸款/, '投資和貸款的決定，請先問過專業人員。']];

  /* ── 一鍵調整 ── 回傳 items：每一處改前、改後、為什麼 */
  function fixes(input, index, kw, today, opt) {
    var a = C.normalize(input), bad = {}, posts = (index && index.posts) || [], out = [], by = {}; opt = opt || {}; C.check(input, index).forEach(function (x) { if (!x.ok) bad[x.id] = 1; }); posts.forEach(function (p) { by[p.slug] = p; });
    var B = C.blocks(a.body), G = B.map(function (t, i) { return { src: [i], text: t, why: [], ids: [] }; });
    var set = function (g, id, t, why) { if (t === g.text) return; g.text = t; if (g.ids.indexOf(id) < 0) { g.ids.push(id); g.why.push(why); } }, each = function (id, why, f) { if (bad[id]) G.forEach(function (g, i) { set(g, id, f(g.text, i), why); }); };
    var links = function (t, f) { return t.replace(LINK, function (m, x, w, u, r) { var y = f(w, u, r, m.slice(x.length)); return y == null ? m : x + y; }); };
    each('punct', '標點疊在一起，留一個', C.tidy);
    each('bullets', '列點一項一行', C.unpack);
    var year = +opt.year || +String(today || new Date().getFullYear()).slice(0, 4); each('when', '改成寫這篇那年的年份', function (t) { return C.dated(t, year); });
    each('h1', '最大標題改成大標題', function (t) { return t.replace(/^#\s/gm, '## '); });
    if (bad.h1) bad.skip = 1; var last = 1; each('skip', '標題層級接回來', function (t) { return t.replace(/^(#{2,6})(\s)/gm, function (m, s, sp) { var l = Math.min(s.length, last + 1); last = l; return new Array(l + 1).join('#') + sp; }); });
    each('h-stuck', '內文從標題裡分出來', function (t, i) { return C.stuck(t, i && C.blocks(G[i - 1].text).pop()) || t; });
    each('hidden', '拿掉看不見的註解', function (t) { return t.replace(/<!--[\s\S]*?-->/g, '').trim(); });
    each('old-url', '換成正式的網址', function (t) { return t.replace(OLD, function (m, p) { return p || '/'; }); });
    if (posts.length) each('dead', '連到不存在的文章，改回文字', function (t) { return links(t, function (w, u) { var s = slugIn(u); return s && !by[s] ? w : null; }); });
    each('anchor', '連結寫出那篇的標題', function (t) { return links(t, function (w, u) { var p = by[slugIn(u)]; return p && VAGUE.test(w.trim()) ? '〈[' + p.title + '](' + u + ')〉' : null; }); });
    var seen = {}, cnt = {}; G.forEach(function (g) { links(g.text, function (w, u) { cnt[home(u)] = (cnt[home(u)] || 0) + 1; return null; }); });
    each('link-dup', '同一個連結留第一個', function (t) { return links(t, function (w, u) { var k = home(u); if (cnt[k] < 3) return null; if (!seen[k]) { seen[k] = 1; return null; } return w; }); });
    var ctaN = 0; each('cta', '預約連結留第一個', function (t) { var alone = C.ALONE.test(t); return links(t, function (w, u) { return C.CTA.test(u) && ctaN++ ? (alone ? '' : w) : null; }).replace(/^[。.]$/, ''); });
    each('link-alone', '連結前面加一句說明', function (t) { if (!C.ALONE.test(t)) return t; var m = t.match(/^\[([^\]]*)\]\(([^)\s]+)/), p = m && by[slugIn(m[2])]; return p ? '想了解' + (p.keyword || '更多') + '，可以接著看〈' + t.replace(/[。.]$/, '') + '〉。' : t; });
    each('caiku', '「財庫」改成「田宅宮」', function (t) { return t.replace(/[^。！？\n]+/g, function (s) { return /田宅宮/.test(s) ? s : s.replace(/財庫/g, '田宅宮'); }); });
    each('words', '「一定會」改成「通常會」', function (t) { return t.replace(/[^。！？\n]+[。！？]?/g, function (s) { return C.mild(s) ? s : s.replace(/「[^」]*」|不?一定會/g, function (m) { return m === '一定會' ? '通常會' : m; }); }); });
    each('filler', '拿掉空話', function (t) { return t.replace(/(總而言之|綜上所述|值得(?:注意|一提)的是|眾所(?:周|皆)知)[，,：:]?/g, '').replace(/(^|[。！？])每個人的(?:狀況|情況)都?(?:不同|不一樣)。/g, '$1').trim(); });
    if (bad.ymyl) { var g0 = null; CARE.some(function (c) { return (g0 = G.filter(function (g) { return isP(g.text) && c[0].test(g.text); })[0]); }); if (g0) set(g0, 'ymyl', g0.text + CARE.filter(function (c) { return c[0].test(g0.text); }).map(function (c) { return c[1]; }).join(''), '加一句提醒找專業'); }
    if (bad.inner) {   // 內文已經提到的題目，直接變成連結；最多兩個
      var done = 0; C.linkIdeas(input, index).out.forEach(function (l) { if (done >= 2) return; var p = by[l.slug], k = p && String(p.keyword || '').trim(); if (!k || len(k) < 2 || norm(k) === norm(a.keyword)) return; G.some(function (g) { if (!isP(g.text) || /\]\(|【/.test(g.text) || g.text.indexOf(k) < 0) return false; set(g, 'inner', g.text.replace(k, function () { return '[' + k + '](' + l.url + ')'; }), '提到的題目連到你寫過的文章'); done++; return true; }); });
    }
    if (bad['one-line']) {   // 一句一段的，接到前後段，留兩句給你強調用
      var one = function (g) { return isP(g.text) && !/\n/.test(g.text) && !/【|\]\(/.test(g.text) && (g.text.match(/[。！？]/g) || []).length <= 1 && len(plain(g.text)) < 60; }, join = function (x, y) { return x + (/[。！？…：」』）*]$/.test(x) ? '' : '。') + y; }, ok = function (x) { return x && x.text && isP(x.text) && !/\n\n/.test(x.text) && !/【/.test(x.text); }, go = true;
      while (go && G.filter(one).length > 2) go = G.some(function (g, i) { if (!one(g)) return false; var p = G[i - 1], n = G[i + 1], A = ok(p) && !p.said && len(plain(p.text + g.text)) <= 180 ? [p, g] : ok(n) && !g.said && len(plain(g.text + n.text)) <= 180 ? [g, n] : null; if (!A) return false; var m = { src: A[0].src.concat(A[1].src), text: join(A[0].text, A[1].text), ids: A[0].ids.concat(A[1].ids), why: A[0].why.concat(A[1].why) }; if (m.ids.indexOf('one-line') < 0) { m.ids.push('one-line'); m.why.push('太碎的句子接在一起'); } m.said = A[0].said || /：$/.test(A[0].text); G.splice(G.indexOf(A[0]), 2, m); return true; });
    }
    each('long', '太長的段落分成幾段', function (t) { return C.blocks(t).map(function (b) { return isP(b) ? split(b) : b; }).join('\n\n'); });
    G.forEach(function (g) { var old = g.src.map(function (i) { return B[i]; }).join('\n\n'); if (g.text !== old) out.push({ k: 'body', src: g.src, old: old, text: g.text, ids: g.ids, why: g.why.join('、') }); });

    // 欄位
    var F = [], clean = function (t) { return C.dated(C.tidy(t), year); }, reason = function (t) { return [C.tidy(t) !== t ? '標點疊在一起，留一個' : '', C.dated(t, year) !== t ? '改成寫這篇那年的年份' : ''].filter(Boolean).join('、'); }, field = function (k, old, t, id, why) { if (t && String(t) !== String(old)) F.push({ k: k, old: old, text: t, ids: [].concat(id), why: why }); };
    var kword = a.keyword; if (bad.keyword) { kword = keyword(a, kw); field('keyword', '', kword, 'keyword', '標題裡有人搜的字'); }
    if (bad.description || bad['description-len'] || bad['description-unique']) { var S = summary(bad['description-unique'] ? Object.assign({}, a, { description: '' }) : a); S = clean(S); if (norm(S) !== norm(a.description)) field('description', a.description, S, ['description', 'description-len', 'description-unique'].filter(function (x) { return bad[x]; }), a.description ? '調到適合的長度' : '先用內文開頭的句子，你再順一次'); }
    if (bad.slug && !opt.live) field('slug', a.slug, C.suggestSlug(Object.assign({}, a, { slug: '', seo: { keyword: kword } }), index, today), 'slug', '格式改正');
    if (bad.topic) { var se = index ? C.seriesOf(input, index)[0] : null; field('sub', a.subtopics[0] || '', C.guessSub(Object.assign({}, a, { seo: { keyword: kword } }), se && se.topic), 'topic', '最接近的分類'); }
    if (bad.tags) { var T = tags(a, index); if (T.length >= 3) field('tags', a.tags.join('、'), T.join('、'), 'tags', a.tags.length > 6 ? '留前 6 個' : '這篇有講到的主題'); }
    if (bad['faq-full'] && a.faq.some(function (x) { return !x.q && !x.a; })) F.push({ k: 'faq', old: a.faq.length + ' 題', text: a.faq.filter(function (x) { return x.q || x.a; }).length + ' 題', ids: ['faq-full'], why: '拿掉空白的題目' });
    C.cells(a).forEach(function (c) { var t = c.k === 'body' ? c.t : clean(c.t); if (t === c.t || F.some(function (x) { return x.k === c.k && c.k !== 'faq'; })) return; F.push(Object.assign(C.cell(c, t), { ids: ['punct', 'when'].filter(function (x) { return bad[x]; }), why: reason(c.t), at: c.at })); });
    return F.concat(out);
  }
  // 套用。d 是工作台的稿（tags、faq 是陣列，sub 是小類），回傳要改的欄位
  function apply(d, items) {
    var r = {}, B = C.blocks(d.body), body = items.filter(function (x) { return x.k === 'body'; });
    items.forEach(function (x) { if (x.k === 'body') return; if (x.k !== 'faq') { r[x.k] = x.k === 'tags' ? x.text.split('、') : x.text; return; } if (x.f) { if (String((d.faq[x.i] || {})[x.f] || '').trim() === x.old.trim()) { r.faq = (r.faq || d.faq).slice(); r.faq[x.i] = Object.assign({}, r.faq[x.i]); r.faq[x.i][x.f] = x.text; } } });
    items.forEach(function (x) { if (x.k !== 'faq' || x.f) return; var L = r.faq || d.faq || []; r.faq = x.add ? L.concat(x.add) : L.filter(function (f) { return f.q.trim() || f.a.trim(); }); });
    body.forEach(function (x) { if (x.src.map(function (i) { return B[i]; }).join('\n\n') !== x.old) return; x.src.forEach(function (i, n) { B[i] = n ? null : x.text; }); }); if (body.length) r.body = B.filter(Boolean).join('\n\n'); return r;
  }

  /* ── 不能自動改的：給這一篇可以直接用的寫法 ── 回傳 { say, use: [{ text, item }] } */
  function advice(id, input, index) {
    var a = C.normalize(input), k = a.keyword, t = a.title, B = C.blocks(a.body), out = { say: '', use: [] }, title = function (x) { x = x.replace(/^[，：:、\s]+|[，：:、\s]+$/g, ''); if (x && x !== t && len(x) <= 32 && len(x) >= 5 && !out.use.some(function (u) { return u.text === x; })) out.use.push({ text: x, item: { k: 'title', old: t, text: x } }); }, para = function (i, x) { out.use.push({ text: x, item: { k: 'body', src: [i], old: B[i], text: x } }); };
    var plans = function () { if (k) P.plan(k, k, '').titles.slice(0, 2).forEach(title); };
    if (id === 'hole') C.holes(input).forEach(function (x) { out.use.push({ at: x.at, hole: x, item: x.item, go: '拿掉這裡', diff: 1 }); });
    else if (id === 'echo') C.echoes(input).forEach(function (x) { out.use.push({ at: x.at, text: x.item ? '' : x.s, w: x.w, item: x.item, go: '拿掉重複的', diff: x.item ? 1 : 0, pass: x.key }); });
    else if (id === 'title' || id === 'title-unique') plans();
    else if (id === 'kw-title') { if (k) title(k + '：' + t); plans(); }
    else if (id === 'title-len') { t.split(/(?<=[？?！!])|[：:｜|，,]/).filter(function (x) { return !k || norm(x).indexOf(norm(k)) >= 0; }).slice(0, 2).forEach(title); if (!out.use.length) plans(); }
    else if (id === 'title-hype') title(t.replace(/保證|百分之百|100%|最準的?|第一名的?|絕對|驚人的?|必看[！!：:]?/g, ''));
    else if (id === 'kw-open' && k) { var i = B.findIndex(isP); if (i >= 0 && !/【/.test(B[i])) para(i, '講到' + k + '，' + B[i]); }
    else if (id === 'kw-h2' && k) { var j = B.findIndex(function (b) { return /^## [^\n]+$/.test(b); }); if (j >= 0) para(j, '## ' + k + '：' + B[j].slice(3)); }
    else if (id === 'inner' && index) C.linkIdeas(input, index).out.slice(0, 2).forEach(function (l) { var p = index.posts.filter(function (x) { return x.slug === l.slug; })[0] || {}, s = '想了解' + (p.keyword || '更多') + '，可以接著看〈[' + l.title + '](' + l.url + ')〉。', n = B.length - 1; if (n >= 0) out.use.push({ text: plain(s) + '（放在文末）', item: { k: 'body', src: [n], old: B[n], text: B[n] + '\n\n' + s } }); });
    else if (id === 'faq' && (k || t)) { var q = P.plan(k || t, k, '').faq.filter(function (x) { return !a.faq.some(function (f) { return norm(f.q) === norm(x); }); }).slice(0, Math.max(0, 3 - a.faq.length)); if (q.length) out.use.push({ text: q.join('　'), go: '放進去，我來回答', item: { k: 'faq', add: q.map(function (x) { return { q: x, a: '' }; }) } }); }
    else if (id === 'own') out.say = '可以從這句接下去：「我在諮詢裡常看到的是……」';
    else if (id === 'cover-alt') out.say = '例如：「一個人站在窗邊看晚霞」。';
    return out;
  }
  return { fixes: fixes, apply: apply, advice: advice, split: split, summary: function (d) { return summary(C.normalize(d)); } };
});
