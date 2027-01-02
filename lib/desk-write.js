// AI 在對話裡自己開一篇時用的：給它題目、規範和架構，交稿時照工作台的規則檢查。規則和工作台共用 static/admin/writing-*.js，只有一份。
import C from '../static/admin/writing-core.js';
import P from '../static/admin/writing-plan.js';
const today = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);   // 台灣日期
const LATER = /^(slug|topic|cover|cover-alt|hole)$/;   // 大正在工作台補的，不用叫 AI 改

// 已上線文章的清單和熱門字：讀網站自己的檔案，讀不到就少一點建議，不會擋住
export async function facts(env, origin) {
  const get = (p) => (env.ASSETS ? env.ASSETS.fetch(new Request(origin + p)) : fetch(origin + p)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [index, kw] = await Promise.all([get('/blog/writing-index.json'), get('/admin/keywords.json')]); return { index: index && Array.isArray(index.posts) ? index : null, kw };
}
export function rules(title, keyword, { index, kw }, mats) {   // mats：大正在工作台挑過的素材
  if (!title) {
    const one = index && C.first(index, kw, today()), L = index ? C.hotList(index, kw).filter((x) => x.state !== 'live').slice(0, 6) : [];
    return ['大正還沒說要寫什麼。先問大正要寫哪一題，或從這些還沒寫的題目選，再帶題目重新呼叫 get_rules：'].concat(one ? ['- ' + one.title + '（工作台最建議）'] : [], L.filter((x) => !one || x.name !== one.title).map((x) => '- ' + x.name)).join('\n');
  }
  const p = P.plan(title, keyword, today());
  return C.brief({ title, seo: { keyword: p.keyword } }, index || { posts: [] }, { heads: p.sections.map((s) => s.h), sug: [], notes: p.ai, mats }, kw, true) + '\n\n標題可以參考：\n' + p.titles.map((t) => '- ' + t).join('\n') + (index ? '\n\n已上線的文章，題目有關的自然連 1～2 篇，不要硬塞：\n' + index.posts.slice(0, 60).map((x) => `- [${x.title}](${x.url})`).join('\n') : '');
}
// 還沒過的項目。stop：有客人個資或藏起來的字，不收
export function judge(d, { index }) {
  const L = C.check({ title: d.title, slug: d.slug, description: d.description, body: d.body, tags: d.tags, faq: d.faq, seo: { keyword: d.keyword } }, index).filter((x) => !x.ok);
  const n = C.holes({ body: d.body, faq: d.faq }).length, many = n > 5 ? [`【大正補】有 ${n} 處，最多 5 處。留下大正才答得出來的，其他用素材或一般說明寫完`] : [];
  return { stop: L.filter((x) => /^(pii|hidden)$/.test(x.id)).map((x) => x.text), must: L.filter((x) => x.level === 'must' && !LATER.test(x.id)).map((x) => x.text), should: L.filter((x) => x.level === 'should' && !LATER.test(x.id)).map((x) => (x.id === 'inner' ? '還沒有連到自己的其他文章，從 get_rules 給的清單選有關的' : x.text)).concat(many) };
}
const str = (x, n) => (typeof x === 'string' ? x.replace(/\r\n?/g, '\n').slice(0, n).trim() : '');
// 變成工作台的一份稿（欄位和 desk.js 的 blank 一樣）
export function draft(a, index) {
  const p = C.parseImport(str(a.markdown, 60000)), slug = str(a.slug, 80).toLowerCase(), used = index && index.posts.some((x) => x.slug === slug), okSlug = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && !used;
  const faq = (Array.isArray(a.faq) ? a.faq : []).map((x) => ({ q: str(x && x.q, 200), a: str(x && x.a, 2000) })).filter((x) => x.q && x.a).slice(0, 8), tags = (Array.isArray(a.tags) ? a.tags : []).map((x) => str(x, 30).replace(/^#/, '')).filter(Boolean).slice(0, 8);
  return { title: str(a.title, 200) || p.title, keyword: str(a.keyword, 60) || p.keyword, description: str(a.description, 600) || p.description, body: p.body, slug: okSlug ? slug : '', sub: '', tags: tags.length ? tags : p.tags.slice(0, 8), faq: faq.length ? faq : p.faq, image: '', imageAlt: '', imageData: '', autoSlug: !okSlug, autoSub: true, remote: null, front: null, dirty: true };
}
