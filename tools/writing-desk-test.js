// 寫作工作台的測試：先 hugo 建站，再 node tools/writing-desk-test.js（不用瀏覽器、不連外）
const fs = require('fs'), path = require('path'), assert = require('assert'), root = path.join(__dirname, '..');
const C = require('../static/admin/writing-core.js'), P = require('../static/admin/writing-plan.js'), F = require('../static/admin/writing-fix.js');
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const index = read('public/blog/writing-index.json'), kw = read('static/admin/keywords.json');
const failed = (a) => C.check(a, index).filter((x) => !x.ok).map((x) => x.id);
const top = (title, keyword, body) => C.overlap({ title, body, seo: { keyword } }, index)[0];
const T = {
  '清單只有公開文章': () => { assert(index.posts.length >= 15); assert(index.posts.every((p) => p.slug && p.title && p.text)); assert(!index.posts.some((p) => p.slug === 'welcome')); assert.equal(index.topics.length, 5); assert.equal(index.subtopics.length, 15); },
  '現有文章彼此不會被說成搶排名': () => index.posts.forEach((p) => assert(!C.overlap(p, index).some((o) => o.level === 'high'), p.title)),
  '同題目抓得到': () => { assert.equal(top('財運要怎麼看', '紫微斗數 財運').level, 'high'); assert.equal(top('調頻復合有用嗎', '調頻復合').slug, 'reconciliation-rituals-and-breakup'); assert.equal(top('調頻復合有用嗎', '調頻復合').level, 'mid'); },
  '照抄抓得到': () => { const p = index.posts.find((x) => x.slug === 'how-to-read-wealth-in-chart'), o = top('隨便一個標題', '', p.text.slice(0, 1200)); assert.equal(o.slug, p.slug); assert.equal(o.level, 'high'); },
  '沒寫過的題目不誤報': () => assert.equal(top('官祿宮怎麼看：你適合什麼工作', '官祿宮').level, 'low'),
  '編輯自己時不算撞題': () => assert(!C.overlap({ title: 'x', slug: index.posts[0].slug }, index).some((o) => o.slug === index.posts[0].slug)),
  '個資一定擋': () => ['0912-345-678', 'someone@example.com', '1990年5月3日早上8點'].forEach((s) => assert(failed({ title: 'x', body: '客人的資料是' + s + '。' }).includes('pii'), s)),
  '一般日期不當個資': () => assert(!failed({ title: 'x', body: '這篇寫於 2026 年 12 月，2027 年會再更新。' }).includes('pii')),
  '必修規則': () => { const f = failed({ title: 'x', body: '# 大標\n\n財庫很重要。[這裡](/blog/no-such-post/)\n\n<!-- 藏字 -->' }); ['h1', 'caiku', 'dead', 'hidden', 'anchor'].forEach((k) => assert(f.includes(k), k)); },
  '空白文章不會壞': () => { assert(Array.isArray(C.check({}, index))); assert.deepEqual(C.overlap({}, index), []); assert(C.check({ title: 'x' }, null).length); C.linkIdeas({}, index); },
  '系列設定完整': () => index.series.forEach((s) => { assert(C.TOPIC[s.topic], s.name); s.items.forEach((i) => { assert(i.title, s.name); if (i.slug) assert(index.posts.some((p) => p.slug === i.slug) || i.slug === 'children-palace-guide', i.slug); }); }),
  '有時間性的題目排前面': () => assert.equal(C.next(index, kw, '2026-12-23')[0].keyword, '2027 流年'),
  '關鍵字判斷': () => { assert.equal(C.covered('復合儀式有用嗎', index).how, '寫過'); assert.equal(C.covered('紫微斗數 夫妻宮 七殺', index), null); assert.equal(C.covered('紫微斗數 離婚', index).how, '提過'); },
  '熱門度': () => { assert.equal(C.heat('化忌', kw).level, 'hot'); assert.equal(C.heat('調頻復合', kw).level, 'cold'); assert.equal(C.heat('沒量過的字', kw), null); assert.equal(C.shorter('紫微斗數 命宮', kw).word, '命宮'); assert.equal(C.shorter('命宮', kw), null); },
  '留空的地方要補': () => { assert(failed({ title: 'x', body: '這裡【大正補：你的例子】。' }).includes('hole')); assert(!failed({ title: 'x', body: '【提醒】先看命宮。' }).includes('hole')); },
  '給 Muse 的指示': () => { const t = C.brief({ title: '調頻復合有用嗎', seo: { keyword: '調頻復合' } }, index); assert(/不要自己編/.test(t) && /大正補/.test(t) && /\/blog\//.test(t) && !/undefined/.test(t)); C.brief({}, null); },
  '帶到後台的網址': () => { const q = new URLSearchParams(C.newUrl('標題&1', '字', { body: '## 大\n\n> 內文 "100%"' }).split('?')[1]); assert.equal(q.get('title'), '標題＆1'); assert.equal(q.get('body'), '## 大\n\n內文 「100%」'); },
  '匯入會分欄位': () => { const yaml = require('../static/admin/vendor/js-yaml.min.js'), x = C.parseImport('**標題**：夫妻宮怎麼看？\n\n**摘要**：看相處。\n\n關鍵字：夫妻宮\n\n## 內文\n\n開頭。\n\n# 大標\n\n內容。\n\n## 常見問題\n\n**Q1：會離婚嗎？**\n\nA：不一定。', yaml.load); assert.deepEqual([x.title, x.description, x.keyword, x.body, x.faq], ['夫妻宮怎麼看？', '看相處。', '夫妻宮', '開頭。\n\n## 大標\n\n內容。', [{ q: '會離婚嗎？', a: '不一定。' }]]); },
  '匯入現有文章不掉字': () => { const yaml = require('../static/admin/vendor/js-yaml.min.js'), dir = path.join(root, 'content/blog'); fs.readdirSync(dir).filter((f) => f !== '_index.md').forEach((f) => { const raw = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r/g, ''), body = raw.replace(/^---\n[\s\S]*?\n---\n/, '').trim().replace(/\n{3,}/g, '\n\n'), x = C.parseImport(raw, (t) => yaml.load(t, { schema: yaml.JSON_SCHEMA })); assert(x.title, f); assert.equal(x.body, body, f); }); },
  '網址和分類先填好': () => { const g = (t, k) => [C.suggestSlug({ title: t, seo: { keyword: k } }, index, '2026-12-23'), C.guessSub({ title: t, seo: { keyword: k } })]; assert.deepEqual(g('2027 流年怎麼看', '2027 流年'), ['2027-annual-luck', 'basics-timing']); assert.deepEqual(g('夫妻宮怎麼看', '夫妻宮'), ['spouse-palace-guide', 'basics-palaces']); assert.equal(g('今天天氣', '')[0], 'post-20261223'); },
  '系列重複抓得到': () => { assert.deepEqual(C.seriesIssues(index), []); const x = JSON.parse(JSON.stringify(index)); x.series[2].items.push({ title: '化忌怎麼面對', keyword: '紫微斗數 化忌' }, { title: '財運', keyword: '財運' }); assert.equal(C.seriesIssues(x).length, 2); },
  '近 30 天排行': () => {
    const x = C.hot('2027流年', kw); assert.equal(x.better.w, '2027 運勢'); assert.equal(C.hot('2027 感情運', kw).better.w, '2027 運勢'); assert.equal(C.hot('夫妻宮', kw).better, null); assert(C.hot('夫妻宮', kw).rank > 0); assert.equal(C.hot('沒量過的字', kw), null);
    const L = C.hotList({ posts: [{ slug: 'a', title: '夫妻宮', keyword: '夫妻宮', url: '/blog/a/' }, { slug: 'draft:b', how: '草稿', title: '四化', keyword: '四化' }], series: [{ name: 's', items: [{ title: '流年怎麼看', keyword: '流年', slug: '' }] }] }, kw), by = w => L.find(r => r.w === w);
    assert.equal(by('夫妻宮').state, 'live'); assert.equal(by('四化').state, 'draft'); assert.equal(by('流年').state, 'new'); L.forEach((r, i) => { assert.equal(r.rank, i + 1); assert(!i || r.v <= L[i - 1].v, r.w); });
  },
  '每一項都有寫怎麼改': () => { const src = require('fs').readFileSync(require('path').join(__dirname, '../static/admin/writing-core.js'), 'utf8'), ids = [...src.matchAll(/add\('(?:must|should)', '([\w-]+)'/g)].map(m => m[1]); assert(ids.length > 30); ids.forEach(i => assert(C.HOW[i], i)); },
  'SEO Coach 的檢查': () => {
    const long = '這一段是用來湊長度的正常內文，說明夫妻宮看的是相處方式。'.repeat(14), f = (d) => failed(Object.assign({ title: '夫妻宮怎麼看', seo: { keyword: '夫妻宮' } }, d)), has = (id, d) => assert(f(d).includes(id), '該抓到 ' + id), no = (id, d) => assert(!f(d).includes(id), '誤報 ' + id);
    has('title-year', { title: '2020 流年怎麼看' }); no('title-year', { title: new Date().getFullYear() + 1 + ' 流年怎麼看' }); no('title-year', {});
    has('title-stuff', { title: '夫妻宮怎麼看？夫妻宮推薦' }); no('title-stuff', {});
    has('description-unique', { description: index.posts[0].description }); no('description-unique', { slug: index.posts[0].slug, description: index.posts[0].description });
    has('empty-h', { body: '## 甲\n\n## 乙\n\n有內容。' }); has('empty-h', { body: '## 甲\n\n有內容。\n\n## 乙' }); no('empty-h', { body: '## 甲\n\n### 小標\n\n有內容。' });
    has('dup-h', { body: '## 甲乙\n\n內容。\n\n## 甲乙\n\n內容。' }); no('dup-h', { body: '## 甲\n\n內容。\n\n## 乙\n\n內容。' });
    has('own', { body: long }); no('own', { body: long + '我在諮詢裡常看到這件事。' });
    has('filler', { body: '每個人的狀況不同，選擇非常重要的事。\n\n總而言之，要多看。' }); no('filler', { body: '總而言之，先看命宮。' });
    has('source', { body: '研究顯示多數人會後悔。' }); has('source', { body: '有 70% 的人這樣想。' }); no('source', { body: '[研究](https://example.org/a)顯示多數人會後悔。' }); no('source', { body: '我研究命盤很多年。' });
    has('link-alone', { body: '前文。\n\n[夫妻宮怎麼看](/blog/a/)\n\n後文。' }); no('link-alone', { body: '**延伸閱讀**\n\n- [夫妻宮怎麼看](/blog/a/)' });
    has('link-dup', { body: '[甲](/blog/a/)、[乙](/blog/a/)、[丙](https://starrygoat.com/blog/a/)' }); no('link-dup', { body: '[甲](/blog/a/)、[乙](/blog/b/)、[丙](/blog/c/)' });
    has('cta', { body: '[預約](/booking/)，或看[服務](/services/)。' }); no('cta', { body: '可以[預約](/booking/)。' });
    has('alt', { body: '![IMG_2034.jpg](/images/a.webp)' }); no('alt', { body: '![命盤的夫妻宮標示](/images/a.webp)' });
assert.equal(C.RULES.length, 7); assert.equal(C.AFTER.length, 3);
  },
  '7 條規則在提示詞、規範和 AI 檢查裡': () => {
    const a = { title: '夫妻宮怎麼看', description: '摘要文字', body: '內文文字', faq: [{ q: '問一', a: '答一' }], seo: { keyword: '夫妻宮' } }, b = C.brief(a, index, {}), f = C.polish(a), g = fs.readFileSync(path.join(__dirname, '../docs/writing-guide.md'), 'utf8');
    C.RULES.forEach((r) => { const m = r[1].replace('寫你在', '寫我在'); assert(b.includes(m), r[0]); assert(f.includes(m), r[0]); assert(g.includes(r[1].replace(/寫你|你在/g, (m) => m.replace('你', '大正')).replace(/。$/, '')), '規範 ' + r[0]); });
    assert(b.includes('【大正補：你在諮詢裡看到的情況】') && b.includes('【大正補：讀者看完可以先做什麼】')); ['夫妻宮怎麼看', '摘要文字', '內文文字', '問一', '答一', '第 5 條你沒辦法判斷真假'].forEach((x) => assert(f.includes(x), x));
  },
  '從要求建立索引那天算 4 週': () => {
    const s = 'how-to-read-wealth-in-chart', go = (m, i, d) => P.advise({ pages: [], prev: [], queries: [] }, index, d || '2026-12-23', m, i).rows.find((r) => r.slug === s);
    assert(/^12\/10 要求建立索引/.test(go(null, { [s]: '2026-12-10' }).text)); assert(/^12\/20 改過/.test(go({ [s]: '2026-12-20' }, { [s]: '2026-12-10' }).text)); assert.equal(go(null, { [s]: '2026-11-01' }).kind, 'none');
  },
  '先寫哪一篇：先看期限，再照排行': () => {
    const add = (k) => ({ ...index, posts: index.posts.concat(k.map((x, i) => ({ slug: 'n' + i, title: x, keyword: x, url: '/x/' }))) }), f = (k, d) => C.first(add(k), kw, d || '2026-12-24');
    assert.deepEqual([f([]).keyword, f([]).by, f([]).rank], ['2027 流年', 'due', 2]); const n = f(['2027 流年']); assert.deepEqual([n.keyword, n.by], ['夫妻宮', 'rank']); assert.notEqual(f(['2027 流年', '夫妻宮']).keyword, '夫妻宮'); assert.equal(f([], '2027-03-01').by, 'rank');
  },
  '同行標題': () => {
    const W = kw.peers.words, L = C.hotList(index, kw).map((x) => x.w); Object.keys(W).forEach((w) => { assert(L.includes(w), w); assert(/^(text|mixed|tool|star)$/.test(W[w].fit) && W[w].note && W[w].q, w); assert(W[w].list.length >= 2); W[w].list.forEach((x) => assert(x.length === 3 && /^https?:\/\//.test(x[2]), w)); });
    assert.equal(C.peers('2027 流年', kw).w, '2027 運勢'); assert.equal(C.peers('紫微斗數 夫妻宮', kw).w, '夫妻宮'); assert.equal(C.peers('天氣', kw), null); assert(C.brief({ title: '夫妻宮', keyword: '夫妻宮' }, index, {}, kw).includes(W['夫妻宮'].list[0][0]));
  },
  'AI 校正': () => {
    const a = { title: '夫妻宮怎麼看', description: '舊摘要', keyword: '夫妻宮', body: '第一段有[連結](/blog/a/)。\n\n## 大標\n\n- 甲\n- 乙\n\n第四段注定會好。\n\n第五段【大正補：例子】。' }, go = (t) => C.matchPolish(a, C.parsePolish(t));
    assert(C.polish(a).includes('[4]\n第四段注定會好。')); assert(/只改第 4 段/.test(C.polish(a, [4])) && !/\[建議\]/.test(C.polish(a, [4])));
    const r = go('好的：\n```\n[標題]\n夫妻宮怎麼看？\n原因：加問號\n\n**[4]**\n第四段比較容易好。\n\n**原因：** 太滿\n\n[建議]\n- 第 1 段缺例子\n```'); assert.deepEqual(r.items.map((x) => [x.k, x.text, x.why]), [['title', '夫妻宮怎麼看？', '加問號'], [4, '第四段比較容易好。', '太滿']]); assert.deepEqual(r.tips, ['第 1 段缺例子']);
    [['[1]\n第一段沒有連結。', 1], ['[1]\n第一段有[連結](/blog/b/)。', 1], ['[2]\n大標', 1], ['[5]\n第五段補好了。', 1], ['[99]\n沒有這段。', 1], ['[4]\n第四段注定會好。', 0]].forEach(([t, n]) => { const x = go(t); assert.equal(x.items.length, 0, t); assert.equal(x.skip, n, t); });
    assert.equal(go('[4]\n有 70% 會好。').items[0].num, '70'); assert.equal(go('看不懂的回覆').items.length, 0);
    const y = C.applyPolish({ ...a, body: '新加的一段。\n\n' + a.body }, r.items); assert.equal(y.done, 2); assert(y.body.startsWith('新加的一段。') && y.body.includes('第四段比較容易好。') && y.title === '夫妻宮怎麼看？'); assert.equal(C.applyPolish({ ...a, body: '全部重寫。' }, r.items).miss, 1);
    [['一樣', '一樣'], ['夫妻宮注定好', '夫妻宮比較容易好'], ['', '新'], ['舊', '']].forEach(([p, q]) => { const d = C.diff(p, q); assert.equal(d.filter((x) => x[0] < 1).map((x) => x[1]).join(''), p); assert.equal(d.filter((x) => x[0] > -1).map((x) => x[1]).join(''), q); });
  },
  '現有文章切成段落再接回去不變': () => index.posts.forEach((p) => { const f = path.join(root, 'content/blog', p.file), b = fs.readFileSync(f, 'utf8').replace(/\r/g, '').replace(/^---\n[\s\S]*?\n---\n/, '').trim(); assert.equal(C.blocks(b).join('\n\n'), b.replace(/\n[ \t]*\n+/g, '\n\n').replace(/[ \t]+(?=\n\n|$)/g, ''), p.slug); }),
  '近期熱門和時節': () => { assert(C.recent('夫妻宮', kw)); assert(C.recent('流年', kw)); assert.equal(C.recent('紫微斗數 免費', kw), null); assert.equal(C.season('2026-12-23')[0].name, '農曆新年'); assert.deepEqual(C.season('2030-01-01'), []); },
  '標題和架構': () => ['我想寫 2027 的感情運', '2027年工作運勢', '夫妻宮怎麼看', '正緣什麼時候出現', '紫微斗數和八字差在哪', '宮位沒有主星（空宮）怎麼辦', '化忌', '要不要結婚'].forEach((q) => { const p = P.plan(q, '', '2026-12-23'); assert(p.sections.length >= 5 && p.sections.length <= 6, q); p.titles.forEach((t) => { const bad = failed({ title: t, body: P.skeleton(p), seo: { keyword: p.keyword } }).filter((x) => /^(title-len|title-hype|kw-title|kw-h2|h2|skip)$/.test(x)); assert.deepEqual(bad, [], t); }); assert(failed({ title: 'x', body: P.skeleton(p) }).includes('hole')); }),
  '年份天干': () => { assert.equal(P.ganzhi(2027).name, '丁未'); assert.equal(P.ganzhi(2024).name, '甲辰'); assert(/^太陰祿、天同權、天機科、巨門忌/.test(P.ganzhi(2027).hua)); assert.equal(P.plan('我想寫 2027 的感情運', '').keyword, '2027 感情運'); },
  '不用動和要換年份': () => { assert.equal(P.life({ title: '2027 流年怎麼看', date: '2026-12-30' }, '2028-01-02').text, '年份過了，要寫 2028 年的'); assert.equal(P.life({ title: '夫妻宮怎麼看', date: '2026-12-30', text: '' }, '2029-01-02').kind, 'ever'); assert.equal(P.life({ title: '某題', date: '2026-12-30', text: '今年很多人問' }, '2027-01-02').kind, 'check'); assert(P.yearIdeas(index, '2026-12-23').includes('2027 感情運')); assert.deepEqual(P.yearIdeas(index, '2027-06-01'), []); },
  'AI 回答的數字': () => { const U = 'https://starrygoat.com', s = 'how-to-read-wealth-in-chart', r = (key, impressions, clicks) => ({ key, impressions, clicks: clicks || 0 }), go = (ai, all) => P.aiView({ total: { clicks: 0, impressions: all }, range: { startDate: '2026-12-01', endDate: '2026-12-28' }, ai }, index), base = { total: { impressions: 15, clicks: 0 }, before: { impressions: 0, clicks: 0 }, pages: [r(U + '/', 4), r(U + '/blog/' + s + '/', 6), r(U + '/blog/' + s + '/?a=1', 5, 1)], prev: [], days: [r('2026-12-27', 9)], countries: [r('hkg', 3), r('twn', 12)], devices: [r('MOBILE', 15)] };
    assert.equal(go(null, 67), null); const a = go(base, 67); assert.equal(a.rows[0].slug, s); assert.equal(a.rows[0].i, 11); assert.equal(a.rows[0].c, 1); assert.equal(a.rows[1].title, '首頁'); assert.equal(a.rows[1].slug, ''); assert.equal(a.days.length, 28); assert.equal(a.days[26].i, 9); assert.equal(a.ctr, null); assert.equal(a.trend, ''); assert.equal(Math.round(a.share * 100), 22); assert.equal(a.places[0].name, '台灣'); assert.equal(a.devices[0].name, '手機');
    const b = go({ ...base, total: { impressions: 100, clicks: 2 }, before: { impressions: 50, clicks: 0 } }, 400); assert.equal(b.trend, 'up'); assert.equal(b.ctr, 0.02); assert.equal(go({ ...base, total: { impressions: 0, clicks: 0 }, pages: [], days: [], countries: [], devices: [] }, 10).i, 0); },
  '一鍵調整': () => {
    const art = (d) => ({ title: d.title, keyword: d.keyword, description: d.description, slug: d.slug, topics: d.sub ? [d.sub.split('-')[0]] : [], subtopics: d.sub ? [d.sub] : [], tags: d.tags, faq: d.faq, image: 'x', imageAlt: '兩個人走在路上', body: d.body }), base = { title: '夫妻宮怎麼看？先看主星', keyword: '夫妻宮', description: '', slug: '', sub: '', tags: [], faq: [] };
    const go = (body, more) => { const d = { ...base, ...more, body }, f = F.fixes(art(d), index, kw, '2026-12-29'); return { f, d: { ...d, ...F.apply(d, f) }, one: (id) => f.filter((x) => x.ids.includes(id))[0] }; }, bad = (d) => C.check(art(d), index).filter((x) => !x.ok).map((x) => x.id);
    const long = '夫妻宮看的是你怎麼和伴侶相處，也看你期待什麼。', x = go(['很多人看夫妻宮，都會先擔心。', '其實不用怕。', '我會先看主星。', '再看四化。', '# 先看什麼', '#### 主星', long.repeat(11), '有伴的人可以看你們怎麼溝通，單身的人可以看自己喜歡哪一種相處。你一定會遇到對的人。', '你的財庫要顧好。', '看[這裡](/blog/how-to-read-wealth-in-chart/)和[舊文](https://a-b.dazhen-site.pages.dev/blog/northern-stars-and-sun/)。', '[不見了](/blog/nope/)也可以看。', '[預約](/booking/)', '[我要預約](/booking/)', '懷孕、生病或貸款的時候，先別急。'].join('\n\n'), { faq: [{ q: '', a: '' }] });
    const left = bad(x.d); ['description', 'slug', 'topic', 'tags', 'h1', 'skip', 'long', 'words', 'caiku', 'anchor', 'old-url', 'dead', 'cta', 'ymyl', 'faq-full'].forEach((id) => assert(!left.includes(id), id)); assert(x.d.description.length >= 60 && x.d.description.length <= 130); assert(!/dazhen-site\.pages|nope|財庫|一定會/.test(x.d.body)); assert(x.d.body.includes('〈[財運怎麼看？')); assert.equal(F.fixes(art(x.d), index, kw, '2026-12-29').length, 0, '改完再看一次不會又要改');
    ['這裡不是說這樣的人一定會傷害伴侶。', '算命一定會準嗎？', '不能只看一顆星，就說兩個人一定會分手。', '他說「你一定會後悔」，注定的事。'].forEach((t) => { const r = go(t); assert(!r.one('words'), t); }); assert(!bad({ ...base, body: '不是說一定會這樣。' }).includes('words')); assert(bad({ ...base, body: '你一定會遇到對的人。' }).includes('words'));
    const c = go('田宅宮就是財庫。財庫很重要。'); assert(c.d.body.startsWith('田宅宮就是財庫。田宅宮很重要。'));
    const h = go('我的電話 0912-345-678。\n\n【大正補：例子】'); assert(h.d.body.includes('0912-345-678') && h.d.body.includes('【大正補：例子】'), '個資和要補的地方一定留給大正');
    const y = go('有人說：\n\n先不要分手。\n\n我不這樣想。\n\n你可以先等。'); assert(y.d.body.startsWith('有人說：先不要分手。\n\n'), y.d.body); assert.equal(go('一段。\n\n內文提到財運的事。\n\n## 整理一下\n\n- 一').f.filter((q) => q.k === 'body' && /\]\(\/blog\//.test(q.text) && /^#/.test(q.old)).length, 0);
    assert.equal(F.split('沒有句號的長段落'.repeat(40)), '沒有句號的長段落'.repeat(40)); F.split(('他說「先等等。再想想。」' + long).repeat(12)).split('\n\n').forEach((p) => assert.equal((p.match(/「/g) || []).length, (p.match(/」/g) || []).length));
    assert(!F.fixes(art({ ...base, body: '內文。' }), index, kw, '2026-12-29', { live: true }).some((q) => q.k === 'slug'), '已上線的網址不動');
    const t = F.advice('kw-title', { ...art({ ...base, title: '感情怎麼看', body: '' }) }, index).use; assert(t.length && t.every((u) => u.text.length <= 32 && u.text.includes('夫妻宮'))); assert(F.advice('faq', art({ ...base, body: '' }), index).use[0].item.add.length >= 2);
    index.posts.forEach((p) => { const b = fs.readFileSync(path.join(root, 'content/blog', p.file), 'utf8').replace(/\r/g, '').replace(/^---\n[\s\S]*?\n---\n/, '').trim(), a = { ...p, body: b, image: 'x', imageAlt: '兩個人' }, must = (d) => C.check(d, index).filter((q) => !q.ok && q.level === 'must').length; assert(must({ ...a, ...F.apply({ body: b, faq: [], tags: [] }, F.fixes(a, index, kw, '2026-12-29', { live: true }).filter((q) => q.k === 'body')) }) <= must(a), p.slug); });
  },
  '現在的排名': () => { const U = 'https://starrygoat.com', s = '/blog/how-to-read-wealth-in-chart/', r = (query, page, impressions, position) => ({ query, page: U + page, impressions, position, clicks: 0 }), v = P.rankView({ total: { impressions: 55 }, pages: [{ page: U + s, clicks: 0, impressions: 30, position: 3.5 }, { page: U + '/', clicks: 0, impressions: 5, position: 2 }], prev: [], queries: [r('田宅宮存錢', s, 6, 12), r('田宅宮 存錢', '/', 2, 4), r('工作和財運', '/topics/career/', 3, 2.7)] }, index);
    assert.equal(v.words.length, 2); assert.equal(v.words[0].i, 8); assert.equal(v.words[0].p, 10); assert.equal(v.words[0].at, 'one'); assert(/^主題頁：/.test(v.words[1].title)); assert.equal(v.posts.length, 1); assert.equal(v.posts[0].at, 'one', '3.5 算第 4 名'); assert.equal(v.posts[0].was, 0); assert(v.few); assert.deepEqual(P.rankView(null, index).words, []);
    const d = P.daily([{ key: '2026-12-26', impressions: 5, clicks: 1 }], { startDate: '2026-11-29', endDate: '2026-12-26' }); assert.equal(d.length, 28); assert.equal(d[27].i, 5); assert(C.polish({ title: 'a', body: 'b' }, [], kw, ['標題太長']).includes('- 標題太長')); },
  '看成效給建議': () => { const U = 'https://starrygoat.com/blog/', s = 'how-to-read-wealth-in-chart', go = (n, o, q, d, t) => P.advise({ total: { clicks: 1, impressions: 500 }, pages: n ? [{ page: U + s + '/', clicks: n[0], impressions: n[1], position: n[2] }] : [], prev: o ? [{ page: U + s + '/', clicks: o[0], impressions: o[1], position: 5 }] : [], queries: q || [] }, index, d || '2026-12-23', t).rows.find((r) => r.slug === s); assert.equal(go([0, 30, 5]).kind, 'few'); assert.equal(go([0, 150, 5]).kind, 'ctr'); assert.equal(go([2, 80, 12]).kind, 'near'); assert.equal(go([3, 80, 5], [20, 90]).kind, 'drop'); assert.equal(go(null).kind, 'none'); assert.equal(go([0, 150, 5], null, [], '2026-10-20').kind, 'wait'); assert.equal(go([0, 150, 5], null, [], '2026-12-23', { [s]: '2026-12-10' }).kind, 'wait'); assert(/田宅宮 空宮/.test(go([2, 80, 12], null, [{ page: U + s + '/', query: '田宅宮 空宮', clicks: 0, impressions: 20, position: 12 }]).how.join())); },
};
(async () => {
  let bad = 0; for (const k of Object.keys(T)) { try { await T[k](); console.log('✅ ' + k); } catch (e) { bad++; console.log('❌ ' + k + '：' + e.message.split('\n')[0]); } }
  console.log(bad ? bad + ' 項失敗' : '全部通過'); process.exit(bad ? 1 : 0);
})();
