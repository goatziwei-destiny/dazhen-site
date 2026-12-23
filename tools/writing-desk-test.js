// 寫作工作台的測試：先 hugo 建站，再 node tools/writing-desk-test.js（不用瀏覽器、不連外）
const fs = require('fs'), path = require('path'), assert = require('assert'), root = path.join(__dirname, '..');
const C = require('../static/admin/writing-core.js');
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
};
(async () => {
  let bad = 0; for (const k of Object.keys(T)) { try { await T[k](); console.log('✅ ' + k); } catch (e) { bad++; console.log('❌ ' + k + '：' + e.message.split('\n')[0]); } }
  console.log(bad ? bad + ' 項失敗' : '全部通過'); process.exit(bad ? 1 : 0);
})();
