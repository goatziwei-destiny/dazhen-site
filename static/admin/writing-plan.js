/*
 * 寫作工作台：開新文章的標題和架構、哪些文章要隨年份更新、看 Search Console 數字提示怎麼改。
 * 只有判斷，不碰畫面、不連外；測試：tools/writing-desk-test.js
 */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./writing-core.js')); else root.WritingPlan = make(root.WritingCore); })(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var norm = C.norm, arr = function (v) { return Array.isArray(v) ? v : []; };
  var has = function (text, w) { var t = norm(text), ts = C.terms(w); return ts.length > 0 && ts.every(function (x) { return t.indexOf(x) >= 0; }); };

  /* ── 標題和架構 ── */
  var PALACE = { 命宮: '你的個性和做事方式', 兄弟宮: '手足和同輩的相處', 夫妻宮: '你和伴侶怎麼相處', 子女宮: '你和孩子的相處', 財帛宮: '你怎麼賺錢和用錢', 疾厄宮: '你的身體和壓力', 遷移宮: '你在外面的樣子', 交友宮: '朋友和合作的人', 官祿宮: '你怎麼工作', 事業宮: '你怎麼工作', 田宅宮: '家和存款', 福德宮: '你心裡真正在意的事', 父母宮: '你和父母的相處' };
  var YEAR = [[/感情|愛情|桃花|正緣|婚姻/, '感情', '流年夫妻宮', ['單身的人可以看什麼', '有伴的人可以看什麼']], [/工作|事業|轉職|職場/, '工作', '流年官祿宮', ['想換工作的人看什麼', '想留下來的人看什麼']], [/財|錢|投資/, '財運', '流年財帛宮和田宅宮', ['收入可以看哪裡', '存不存得住看哪裡']], [/家|父母|孩子|小孩/, '家庭', '流年父母宮和子女宮', ['和父母的相處看什麼', '和孩子的相處看什麼']]];
  // 天干四化（甲～癸）。戊、庚、壬各派不同，所以畫面上都請大正自己確認
  var HUA = ['廉貞祿、破軍權、武曲科、太陽忌', '天機祿、天梁權、紫微科、太陰忌', '天同祿、天機權、文昌科、廉貞忌', '太陰祿、天同權、天機科、巨門忌', '貪狼祿、太陰權、右弼科、天機忌', '武曲祿、貪狼權、天梁科、文曲忌', '太陽祿、武曲權、太陰科、天同忌', '巨門祿、太陽權、文曲科、文昌忌', '天梁祿、紫微權、左輔科、武曲忌', '破軍祿、巨門權、太陰科、貪狼忌'];
  function ganzhi(y) { var i = ((y - 4) % 60 + 60) % 60; return { name: '甲乙丙丁戊己庚辛壬癸'.charAt(i % 10) + '子丑寅卯辰巳午未申酉戌亥'.charAt(i % 12), hua: HUA[i % 10] }; }
  function clean(q) { return String(q || '').replace(/[？?。！!]+$/, '').replace(/^(我)?(想要?|要)?寫(一篇)?(關於|有關)?/, '').replace(/(20\d\d)\s*年?\s*的?\s*/, '$1 ').replace(/的?(文章|部落格)$/, '').replace(/運勢$/, function (m, at, all) { return /(工作|感情|事業|愛情|財)運勢$/.test(all) ? '運' : m; }).replace(/\s+/g, ' ').trim(); }
  var SUM = { h: '整理一下', n: '3～5 點重點，加一件讀者可以先做的事' };
  function plan(query, keyword, today) {
    var q = clean(query), t = q + ' ' + (keyword || ''), y = (t.match(/20\d\d/) || [])[0], pal = Object.keys(PALACE).filter(function (p) { return t.indexOf(p) >= 0; }), k = String(keyword || '').trim(), type, T, S, F, notes = [], ai = [];
    var bare = q.replace(/(要|應該)?(怎麼看|怎麼樣|是什麼|代表什麼|什麼意思)$/, '').trim() || q;
    if (y) {
      type = 'year'; var a = YEAR.filter(function (x) { return x[0].test(t); })[0], g = ganzhi(+y); k = k || bare; var kk = has(k, y) ? k : y + ' ' + k, lead = a ? a[2] : '流年命宮';
      k = kk; T = [k + '怎麼看？先看' + lead, k + '會順嗎？用紫微斗數看這一年', a && a[1] === '感情' ? k + '：單身、有伴、想復合各看什麼' : k + '：這一年要留意的事'];
      S = [{ h: k + '先看哪裡', n: '直接回答，講' + lead }, { h: y + ' 年的四化帶來什麼', n: g.name + '年四化對這件事的影響' }].concat((a ? a[3] : ['這一年適合往哪裡用力', '這一年哪裡要慢一點']).map(function (h) { return { h: h, n: '說法和一個生活例子' }; }), [{ h: '流年看完，生活裡可以怎麼做', n: '讀者今天就能做的一件事' }, SUM]);
      F = [k + '不好，要怎麼面對？', '流年要從國曆還是農曆開始算？', '流年和大限要一起看嗎？'];
      ai.push(y + ' 是' + g.name + '年，四化是' + g.hua + '。只能用這組，並標【大正補：確認四化】。');
      notes.push(y + ' 是' + g.name + '年，四化是' + g.hua + '。各派不完全一樣，請照你的說法確認。', '這種文章有年份，每年要寫新的一篇，舊的那篇放連結指到新的。');
    } else if (pal.length === 1 && !/嗎|為什麼|怎麼辦/.test(q)) {
      type = 'palace'; var p = pal[0]; k = k || p; T = [p + '怎麼看？紫微斗數看' + PALACE[p], p + '代表什麼？主星、四化一起看', '看懂' + p + '：怎麼看和常見的誤會'];
      S = [{ h: p + '看的是什麼', n: '直接回答，也說它不看什麼' }, { h: p + '怎麼看：主星、對宮、四化', n: '你自己看盤的順序' }, { h: p + '沒有主星怎麼辦', n: '空宮先看哪裡' }, { h: '看' + p + '最常見的誤會', n: '諮詢裡常聽到的一句話' }, { h: '回到生活，可以怎麼用', n: '讀者可以做的一件事' }, SUM];
      F = [p + '有煞星是不是不好？', p + '化忌代表什麼？', p + '是空宮怎麼看？'];
    } else if (/差在哪|差別|差異|不同|哪個準/.test(q)) {
      type = 'compare'; k = k || bare; T = [q + '？一次看懂', q + '？先看你想問什麼', q + '：各適合什麼問題'];
      S = [{ h: q + '？先說結論', n: '兩三句講完最大的差別' }, { h: '各自在看什麼', n: '兩邊用同一件事比較' }, { h: '什麼問題適合用哪一種', n: '你的建議' }, { h: '可以一起看嗎', n: '你的做法' }, SUM];
      F = ['哪一種比較準？', '兩種結果不一樣，要聽哪一個？'];
    } else if (!/空宮/.test(q) && /嗎|要不要|該不該|怎麼辦|什麼時候|為什麼|能不能|如何|可以/.test(q)) {
      type = 'question'; k = k || q; T = [q + '？命盤能看的和不能看的', q + '？先看你現在的處境', q + '？紫微斗數怎麼看'];
      S = [{ h: q + '？先說我的想法', n: '直接回答標題' }, { h: '為什麼會這樣想', n: '讀者的處境和擔心' }, { h: '命盤可以看哪裡', n: '宮位或四化，一兩個就好' }, { h: '命盤不能替你決定的事', n: '界線' }, { h: '現在可以先做的一件事', n: '小而具體' }, SUM];
      F = ['一定要算命才知道嗎？', '命盤和現實不一樣怎麼辦？'];
    } else {
      type = 'topic'; k = k || (/空宮/.test(q) ? '空宮' : bare); T = [k + '怎麼看？紫微斗數的看法', k + '是什麼？用生活例子說明', k + '：常見的誤會和正確看法'];
      S = [{ h: k + '是什麼', n: '直接回答標題' }, { h: k + '在命盤裡怎麼看', n: '你自己看盤的順序' }, { h: /^化/.test(k) ? k + '一定' + (k === '化忌' ? '不好' : '好') + '嗎' : k + '最常見的誤會', n: '諮詢裡常聽到的一句話' }, { h: '一個生活裡的例子', n: '去掉看得出是誰的細節' }, { h: '可以怎麼用在生活裡', n: '讀者可以做的一件事' }, SUM];
      F = [k + '代表什麼？', k + '要怎麼面對？'];
    }
    return { query: q, type: type, keyword: k, titles: T, sections: S, faq: F, notes: notes, ai: ai };
  }
  // Google 的建議裡，找工具的、別種占卜的、太長的（多半是歌詞或文章句子）先拿掉
  function useful(ws, k) { var n = norm(k); return arr(ws).filter(function (w) { return norm(w) !== n && norm(w).length <= 10 && !/抽籤|占卜|塔羅|星座|免費|app|ptt|dcard|線上|軟體|排盤|英文|歌詞/i.test(w); }).slice(0, 8); }
  // 放進稿紙的骨架：每一格都留【大正補】，沒補完檢查不會過
  function skeleton(p) { return '【大正補：開頭兩段，先回答標題】\n\n' + p.sections.map(function (s) { return '## ' + s.h + '\n\n【大正補：' + s.n.slice(0, 24) + '】'; }).join('\n\n'); }

  /* ── 哪些不用動、哪些要換年份 ── */
  function life(p, today) {
    var now = +String(today).slice(0, 4), y = ((p.title + ' ' + (p.keyword || '')).match(/20\d\d/) || [])[0];
    if (y) return { kind: 'year', year: +y, text: +y < now ? '年份過了，要寫 ' + now + ' 年的' : '每年寫新的一篇' };
    var old = +String(p.date).slice(0, 4) < now && /今年|明年/.test(p.text || '');
    if (old) return { kind: 'check', text: '內文寫到「今年」或「明年」，要看一下' };
    if (/節|連假|過年/.test(p.title)) return { kind: 'season', text: '內容不用改，節日到了可以再分享' };
    return { kind: 'ever', text: '寫好就不用定期改' };
  }
  // 10 月到隔年 3 月提醒寫年份題目
  function yearIdeas(index, today) {
    var y = +today.slice(0, 4), m = +today.slice(5, 7); if (m >= 10) y++; else if (m > 3) return [];
    return ['流年', '感情運', '工作運', '財運'].map(function (w) { return y + ' ' + w; }).filter(function (k) { return !index.posts.some(function (p) { return has(p.title + ' ' + (p.keyword || ''), k); }); });
  }

  /* ── Search Console ── 不套用外面的「標準點擊率」，只和自己的網站比；數字太少就說太少，不硬給建議 */
  var MIN = 50, WAIT = 28;
  var slugOf = function (u) { var m = String(u).split(/[?#]/)[0].match(/\/blog\/([^/]+)\/?$/); if (!m) return ''; try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } };
  function group(rows) { var m = {}; arr(rows).forEach(function (r) { var s = slugOf(r.page); if (!s) return; var x = m[s] || (m[s] = { c: 0, i: 0, w: 0 }); x.c += r.clicks; x.i += r.impressions; x.w += r.position * r.impressions; }); Object.keys(m).forEach(function (s) { m[s].p = m[s].i ? m[s].w / m[s].i : 0; }); return m; }
  function advise(data, index, today, touched, asked) {
    var now = group(data.pages), old = group(data.prev), Q = {}, days = function (d) { return Math.floor((new Date(today) - new Date(d)) / 864e5); };
    arr(data.queries).forEach(function (r) { var s = slugOf(r.page); if (s) (Q[s] = Q[s] || []).push({ q: r.query, i: r.impressions, c: r.clicks, p: r.position }); });
    var top = { c: 0, i: 0 }; Object.keys(now).forEach(function (s) { if (now[s].p <= 10) { top.c += now[s].c; top.i += now[s].i; } }); var own = top.c >= 20 ? top.c / top.i : 0;
    var rows = index.posts.map(function (p) {
      var n = now[p.slug] || { c: 0, i: 0, p: 0 }, o = old[p.slug] || { c: 0, i: 0, p: 0 }, qs = (Q[p.slug] || []).sort(function (a, b) { return b.i - a.i; }), r = { slug: p.slug, title: p.title, c: n.c, i: n.i, p: n.p, kind: 'ok', act: false, text: '', how: [] };
      var head = [p.title, p.keyword].concat(arr(p.headings), arr(p.faq)).join(' '), miss = qs.filter(function (x) { return x.i >= 5 && !has(head, x.q); }).slice(0, 3), big = qs[0];
      var fill = miss.map(function (x) { return '有人搜「' + x.q + '」看到這篇，' + (has(p.text || '', x.q) ? '內文有提到，但沒有大標題。可以加一個。' : '文章沒有回答到。合適的話加一段或一題常見問題。'); });
      var mod = touched && touched[p.slug], idx = asked && asked[p.slug];
      if (idx && days(idx) < WAIT && !(mod && mod > idx)) { r.kind = 'wait'; r.text = idx.slice(5).replace('-', '/') + ' 要求建立索引，滿 4 週再看結果'; }
      else if (mod && days(mod) < WAIT) { r.kind = 'wait'; r.text = mod.slice(5).replace('-', '/') + ' 改過，滿 4 週再看結果'; }
      else if (days(p.date) < WAIT) { r.kind = 'wait'; r.text = '上線不到 4 週，再等等'; }
      else if (!n.i) { r.kind = 'none'; r.act = true; r.rank = 2; r.text = '這 4 週沒有出現在 Google'; r.how = ['先到 Search Console 貼上這篇的網址，看有沒有被收錄。', '從相關的文章連到這篇。']; }
      else if (o.c >= 10 && n.c <= o.c * 0.6) { r.kind = 'drop'; r.act = true; r.rank = 5; r.text = '點擊從 ' + o.c + ' 次掉到 ' + n.c + ' 次'; r.how = [n.i <= o.i * 0.6 ? '出現的次數也少了，可能是搜的人變少，先搜一次看看現在排在前面的文章寫了什麼。' : '出現的次數差不多，是點的人變少，先看標題和摘要。'].concat(fill); }
      else if (n.i < MIN) { r.kind = 'few'; r.text = '只出現 ' + n.i + ' 次，還看不出好壞'; }
      else if (n.p <= 10 && ((n.i >= 100 && !n.c) || (own && n.i >= 100 && n.c / n.i < own / 2))) { r.kind = 'ctr'; r.act = true; r.rank = 4; r.text = '出現 ' + n.i + ' 次，只有 ' + n.c + ' 次點擊'; r.how = [big && !has(p.title, big.q) ? '最多人是搜「' + big.q + '」看到這篇，標題可以寫到這個字。' : '標題換一個說法，直接講讀者會得到什麼答案。', '摘要第一句直接回答問題。', '一次只改標題和摘要，4 週後再比。']; }
      else if (n.p > 8 && n.p <= 20) { r.kind = 'near'; r.act = true; r.rank = 3; r.text = '平均排第 ' + Math.round(n.p) + ' 名，補一點內容有機會往前'; var bk = C.linkIdeas(p, index).back[0]; r.how = fill.concat(bk ? ['從〈' + bk.title + '〉連到這篇。'] : []); if (!r.how.length) r.how = ['先搜一次這個字，看前幾名回答了什麼你沒寫到的。']; }
      else if (n.p > 20) { r.kind = 'far'; r.act = n.i >= 100; r.rank = 1; r.text = '平均排第 ' + Math.round(n.p) + ' 名，還在後面'; r.how = fill.length ? fill : ['先確認文章有直接回答標題的問題，再從相關文章連過來。']; }
      else r.text = '目前不用改';
      return r;
    }).sort(function (a, b) { return (b.act - a.act) || (b.rank || 0) - (a.rank || 0) || b.i - a.i; });
    var both = {}, dup = []; Object.keys(Q).forEach(function (s) { Q[s].forEach(function (x) { if (x.i >= 20) (both[x.q] = both[x.q] || []).push(s); }); }); Object.keys(both).forEach(function (q) { if (both[q].length > 1) dup.push({ q: q, slugs: both[q] }); });
    var tot = data.total || { clicks: 0, impressions: 0 };
    return { rows: rows, dup: dup, clicks: tot.clicks, impressions: tot.impressions, thin: tot.impressions < 200 };
  }
  /* ── Google 的 AI 回答 ── 只有出現次數和點擊；數字少就不算點擊率、不說變多變少 */
  var PLACE = { twn: '台灣', hkg: '香港', mac: '澳門', chn: '中國', sgp: '新加坡', mys: '馬來西亞', jpn: '日本', kor: '韓國', usa: '美國', can: '加拿大', aus: '澳洲', gbr: '英國' }, DEV = { MOBILE: '手機', DESKTOP: '電腦', TABLET: '平板' };
  function aiView(data, index) {
    var A = data && data.ai; if (!A) return null; var all = (data.total || {}).impressions || 0, byDay = {}, sum = function (rows) { var m = {}; arr(rows).forEach(function (r) { var s = slugOf(r.key), k = s || String(r.key).replace(/^https?:\/\/[^/]+/, '').split(/[?#]/)[0] || '/', x = m[k] || (m[k] = { slug: s, path: k, c: 0, i: 0 }); x.c += r.clicks; x.i += r.impressions; }); return m; }, now = sum(A.pages), old = sum(A.prev), t = A.total, b = A.before;
    var rows = Object.keys(now).map(function (k) { var x = now[k], p = x.slug && index.posts.filter(function (q) { return q.slug === x.slug; })[0]; return { slug: p ? x.slug : '', title: p ? p.title : ({ '/': '首頁', '/booking/': '預約頁', '/blog/': '文章列表' }[k] || k), i: x.i, c: x.c, was: (old[k] || { i: 0 }).i }; }).sort(function (x, y) { return y.i - x.i || y.c - x.c; });
    arr(A.days).forEach(function (d) { byDay[d.key] = d.impressions; }); var days = [], r = data.range || {}; if (r.startDate && r.endDate) for (var d = new Date(r.startDate); d <= new Date(r.endDate); d = new Date(+d + 864e5)) { var k = d.toISOString().slice(0, 10); days.push({ d: k, i: byDay[k] || 0 }); }
    var part = function (list, names) { return arr(list).filter(function (x) { return x.impressions; }).sort(function (x, y) { return y.impressions - x.impressions; }).map(function (x) { return { name: names[x.key] || String(x.key).toUpperCase(), i: x.impressions, c: x.clicks }; }); };
    return { i: t.impressions, c: t.clicks, ctr: t.impressions >= MIN ? t.clicks / t.impressions : null, share: all >= MIN ? Math.min(1, t.impressions / all) : null, was: b.impressions, trend: b.impressions >= 20 && t.impressions >= 20 ? (t.impressions >= b.impressions * 1.3 ? 'up' : t.impressions <= b.impressions * 0.7 ? 'down' : 'same') : '', rows: rows, days: days, places: part(A.countries, PLACE), devices: part(A.devices, DEV) };
  }
  /* ── 現在的排名 ── Search Console 的平均名次（最近 4 週），不是現在搜尋看到的那一刻；次數太少的字 Google 不給 */
  var where = function (p) { p = Math.round(p); return p <= 3 ? 'top' : p <= 10 ? 'one' : p <= 20 ? 'two' : 'far'; }, NAME = { '/': '首頁', '/booking/': '預約頁', '/blog/': '文章列表', '/about/': '關於我', '/services/': '服務項目', '/voice/': '文字版頁面', '/privacy-policy/': '隱私權' };
  function rankView(data, index) {
    if (!data || !arr(data.pages).length) return { words: [], posts: [], first: 0, few: true };
    var name = function (u) { var s = slugOf(u), p = s && index.posts.filter(function (x) { return x.slug === s; })[0], path = String(u).replace(/^https?:\/\/[^/]+/, '').split(/[?#]/)[0] || '/'; return p ? { slug: s, title: p.title, post: p } : { slug: '', title: NAME[path] || (/^\/topics\//.test(path) ? '主題頁：' + (((arr(index.topics).filter(function (t) { return '/topics/' + t.slug + '/' === path; })[0]) || {}).title || path) : path) }; }, W = {};
    arr(data.queries).forEach(function (r) { var k = norm(r.query), x = W[k] || (W[k] = { q: r.query, i: 0, c: 0, w: 0, best: 0, page: '' }); x.i += r.impressions; x.c += r.clicks; x.w += r.position * r.impressions; if (r.impressions > x.best) { x.best = r.impressions; x.page = r.page; } });
    var words = Object.keys(W).map(function (k) { var x = W[k], n = name(x.page), p = x.w / x.i, post = n.post; return { q: x.q, i: x.i, c: x.c, p: p, at: where(p), slug: n.slug, title: n.title, miss: !!post && x.i >= 5 && !has([post.title, post.keyword].concat(arr(post.headings), arr(post.faq)).join(' '), x.q) }; }).sort(function (a, b) { return b.i - a.i || a.p - b.p; });
    var now = group(data.pages), old = group(data.prev), posts = Object.keys(now).map(function (s) { var n = now[s], o = old[s], p = index.posts.filter(function (x) { return x.slug === s; })[0]; return p ? { slug: s, title: p.title, i: n.i, c: n.c, p: n.p, at: where(n.p), was: o && o.i >= 10 && n.i >= 10 ? o.p : 0 } : null; }).filter(Boolean).sort(function (a, b) { return a.p - b.p || b.i - a.i; });
    return { words: words, posts: posts, first: posts.filter(function (x) { return Math.round(x.p) <= 10; }).length, few: ((data.total || {}).impressions || 0) < 200 };
  }
  // 每天的次數補滿 28 天
  function daily(rows, range) { var m = {}, out = []; arr(rows).forEach(function (d) { m[d.key] = d; }); if (range && range.startDate && range.endDate) for (var d = new Date(range.startDate); d <= new Date(range.endDate); d = new Date(+d + 864e5)) { var k = d.toISOString().slice(0, 10); out.push({ d: k, i: (m[k] || {}).impressions || 0, c: (m[k] || {}).clicks || 0 }); } return out; }
  /* ── 1～3 個月 ── n：幾個 4 週。第一個月用原本的數字，其他用 spans */
  function span(data, n) { if (!data) return null; var s = n > 1 && data.spans && data.spans[n]; return n > 1 ? (s ? { range: s.range, pages: s.pages, queries: s.queries, prev: [], total: { impressions: arr(s.pages).reduce(function (a, r) { return a + r.impressions; }, 0) } } : null) : data; }
  // 每週一點，共 12 週；那一週沒出現就沒有名次（p 是 null，不是 0）。kind：all、pages、queries
  function weeks(data, kind, key, n) {
    var T = data && data.trend; if (!T || !T.start) return []; var out = [], k = kind === 'pages' ? key : norm(key || ''), W = {};
    arr(T[kind]).forEach(function (r) { if (kind === 'pages' ? slugOf(r.k) !== k : kind === 'queries' && norm(r.k) !== k) return; var x = W[r.w] || (W[r.w] = { i: 0, c: 0, s: 0 }); x.i += r.i; x.c += r.c; x.s += r.p * r.i; });
    for (var w = 12 - Math.min(12, (n || 3) * 4); w < 12; w++) { var d = new Date(+new Date(T.start) + w * 6048e5), x = W[w]; out.push({ d: d.toISOString().slice(0, 10), e: new Date(+d + 6 * 864e5).toISOString().slice(0, 10), i: x ? x.i : 0, c: x ? x.c : 0, p: x && x.i ? x.s / x.i : null }); } return out;
  }
  /* ── 查一個字 ── 有名次就列出來；沒有就說你寫了沒，因為「沒寫」和「寫了還沒人看到」要做的事不一樣 */
  function lookup(word, data, index) {
    var w = String(word || '').trim(); if (!norm(w)) return null; var ts = C.terms(w), hit = rankView(data, index).words.filter(function (x) { return has(x.q, w); }).sort(function (a, b) { return (norm(b.q) === norm(w)) - (norm(a.q) === norm(w)); }), c = C.covered(w, index), base = norm(w).replace(/^(.{2,})星$/, '$1');
    if (c && c.how === '寫過') return { word: w, hits: hit, how: 'own', post: c.post };
    var count = function (p) { return norm(p.text || '').split(base).length - 1 + 3 * (norm([p.title].concat(arr(p.headings)).join(' ')).split(base).length - 1); }, best = index.posts.filter(function (p) { return !p.how; }).map(function (p) { return { p: p, n: count(p) }; }).sort(function (a, b) { return b.n - a.n; })[0];
    return best && best.n ? { word: w, hits: hit, how: 'part', post: best.p } : { word: w, hits: hit, how: 'new', post: null, terms: ts };
  }
  /* ── 每兩週復盤 ── 每篇看五件事，都是查得到的；列的是「可能的原因」，不是一定。full：{ slug: 檢查結果 }，還沒讀到就是不知道 */
  function review(data, index, today, touched, asked, full) {
    var adv = advise(data, index, today, touched, asked), three = span(data, 3) || data, Q = {}, seen = {}; arr(three.queries).forEach(function (r) { var s = slugOf(r.page); if (s) (Q[s] = Q[s] || []).push(r); }); arr(data.pages).forEach(function (r) { var s = slugOf(r.page); if (s) seen[s] = (seen[s] || 0) + r.impressions; });
    var two = function (L) { var x = L.reduce(function (a, r) { a.i += r.i; a.s += (r.p || 0) * r.i; return a; }, { i: 0, s: 0 }); return { i: x.i, p: x.i ? x.s / x.i : null }; };
    var rows = adv.rows.map(function (r) {
      var p = index.posts.filter(function (x) { return x.slug === r.slug; })[0], head = [p.title, p.keyword].concat(arr(p.headings), arr(p.faq)).join(' '), qs = (Q[p.slug] || []).sort(function (a, b) { return b.impressions - a.impressions; }), miss = qs.filter(function (x) { return x.impressions >= 3 && !has(head, x.query); })[0], back = index.posts.filter(function (q) { return q !== p && arr(q.links).indexOf(p.slug) >= 0; }).length, idea = back ? null : C.linkIdeas(p, index).back[0], F = full && full[p.slug], bad = F ? F.filter(function (x) { return !x.ok; }) : [], must = bad.filter(function (x) { return x.level === 'must'; });
      var W = weeks(data, 'pages', p.slug, 1), now = two(W.slice(2)), old = two(W.slice(0, 2)), dir = now.i >= 5 && old.i >= 5 ? (now.p <= old.p - 1 ? 'up' : now.p >= old.p + 1 ? 'down' : 'same') : '';
      var marks = [{ id: 'seen', name: 'Google 有顯示', no: 'Google 還沒顯示', ok: !!seen[p.slug], fix: '這 4 週沒有人在 Google 看到這篇。到 Search Console 貼上網址，看有沒有被收錄。' }, { id: 'word', name: '有寫到大家搜的字', no: '沒寫到大家搜的字', ok: qs.length ? !miss : null, fix: miss ? '有人搜「' + miss.query + '」看到這篇，但標題和大標題沒寫到。加一段來回答。' : '' }, { id: 'link', name: '有別篇連過來', no: '沒有別篇連過來', ok: back > 0, fix: '沒有別的文章連到這篇。' + (idea ? '可以從〈' + idea.title + '〉連過來。' : '') }, { id: 'rule', name: '符合規範', no: must.length + ' 項不符合規範', ok: F ? !must.length : null, fix: must.length ? must.length + ' 項要改：' + must.slice(0, 3).map(function (x) { return x.text; }).join('；') : '' }];
      var wrong = marks.filter(function (m) { return m.ok === false; }), wait = r.kind === 'wait'; return { slug: p.slug, title: p.title, post: p, group: wait ? 'wait' : r.act || wrong.length ? 'fix' : 'ok', text: r.text, how: r.act && r.kind !== 'none' ? r.how.filter(function (x) { return !(miss && x.indexOf('「' + miss.query + '」') >= 0); }) : [], marks: marks, now: now, old: old, dir: dir, i: r.i, p: r.p, only: wrong.length === 1 && wrong[0].id === 'seen', score: (r.act && r.kind !== 'none' ? (r.rank || 0) * 10 : 0) + (miss ? 15 : 0) + must.length * 5 + wrong.length * 3 + Math.min(9, r.i / 5) };
    }).sort(function (a, b) { return b.score - a.score || b.i - a.i; });
    var g = function (k) { return rows.filter(function (r) { return r.group === k; }); }; return { fix: g('fix'), wait: g('wait'), ok: g('ok'), dup: adv.dup, thin: adv.thin };
  }
  // 上次復盤滿兩週就該看了
  function due(last, today) { if (!last) return { due: true, next: today, first: true }; var n = new Date(+new Date(last) + 14 * 864e5).toISOString().slice(0, 10); return { due: today >= n, next: n, first: false }; }
  return { span: span, weeks: weeks, lookup: lookup, review: review, due: due, rankView: rankView, daily: daily, aiView: aiView, plan: plan, useful: useful, skeleton: skeleton, life: life, yearIdeas: yearIdeas, advise: advise, ganzhi: ganzhi, clean: clean };
});
