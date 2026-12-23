/*
 * 工作台直接存成後台草稿。格式和 Decap CMS 3.20（publish_mode: editorial_workflow）一樣：
 *   分支 cms/<collection>/<slug>、一個開著的 PR、標籤 decap-cms/draft。所以在後台「工作流程」打得開、發布也在那裡按。
 * 這裡只會寫到 cms/ 開頭的分支，永遠不碰 main，也沒有發布功能。登入沿用後台的 GitHub 登入。
 */
(function () {
  'use strict';
  var REPO = 'goatziwei-destiny/dazhen-site', OWNER = REPO.split('/')[0], API = 'https://api.github.com', LABEL = 'decap-cms/';
  function token() { try { return (JSON.parse(localStorage.getItem('decap-cms-user') || '{}') || {}).token || ''; } catch (e) { return ''; } }
  function err(code, text) { var e = new Error(text); e.code = code; return e; }
  function api(method, path, body) {
    var t = token(), H = { Accept: 'application/vnd.github+json' }; if (t) H.Authorization = 'Bearer ' + t; if (body) H['Content-Type'] = 'application/json';
    return fetch(API + '/repos/' + REPO + path, { method: method, headers: H, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }).then(function (r) {
      if (r.ok) return r.status === 204 ? null : r.json();
      if (r.status === 401) throw err('login', '後台登入過期了，請重新登入後台再存。');
      if (r.status === 404) throw err('404', '找不到');
      if (r.status === 409 || (r.status === 422 && method === 'PUT')) throw err('newer', '後台那份比較新，沒有存。請從左邊重新打開那篇草稿，再把這次改的補上。');
      if (r.status === 403 || r.status === 429) throw err('busy', 'GitHub 暫時不讓存，過幾分鐘再試一次。內容還在這台電腦。');
      return r.text().then(function () { throw err('http', '沒有存成功（' + r.status + '），請再試一次。內容還在這台電腦。'); });
    }, function () { throw err('net', '連不上 GitHub，請檢查網路再試一次。內容還在這台電腦。'); });
  }
  var none = function (p) { return p.catch(function (e) { if (e.code === '404') return null; throw e; }); };
  var enc = function (p) { return p.split('/').map(encodeURIComponent).join('/'); };
  function b64(text) { var b = new TextEncoder().encode(text), s = ''; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); }
  function unb64(s) { var b = atob(String(s).replace(/\s/g, '')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new TextDecoder().decode(u); }
  var file = function (path, ref) { return none(api('GET', '/contents/' + enc(path) + '?ref=' + encodeURIComponent(ref))); };

  /* 後台裡還沒上線的文章草稿（repo 是公開的，沒登入也讀得到） */
  function drafts() {
    return api('GET', '/pulls?state=open&base=main&per_page=100').then(function (ps) {
      ps = ps.filter(function (p) { return p.head.ref.indexOf('cms/blog/') === 0 && p.head.repo && p.head.repo.full_name === REPO; }).slice(0, 20);
      return Promise.all(ps.map(function (p) {
        return api('GET', '/pulls/' + p.number + '/files?per_page=50').then(function (fs) {
          var f = fs.filter(function (x) { return /^content\/blog\/[^/]+\.md$/.test(x.filename) && x.status !== 'removed'; })[0]; if (!f) return null;
          return file(f.filename, p.head.ref).then(function (c) { return c ? { pr: p.number, branch: p.head.ref, path: f.filename, sha: c.sha, isNew: f.status === 'added', text: unb64(c.content) } : null; });
        }).catch(function () { return null; });
      })).then(function (r) { return r.filter(Boolean); });
    });
  }
  /*
   * o: { branch, path, text, message, sha(上次讀到的版本), started(上次存到一半), mayExist(本來就在網站上的檔案), images:[{path,b64}], onStart }
   * 不會蓋掉別的草稿：版本不一樣就停下來。
   */
  function save(o) {
    if (o.branch.indexOf('cms/') !== 0) return Promise.reject(err('bad', '草稿位置不對，沒有存。'));
    if (!token()) return Promise.reject(err('login', '請先登入後台，再回來按一次。'));
    var pr, B = encodeURIComponent(o.branch);
    return api('GET', '/pulls?state=open&base=main&head=' + encodeURIComponent(OWNER + ':' + o.branch)).then(function (ps) {
      pr = ps[0] || null; if (pr) return null;
      return Promise.all([o.mayExist && !o.sha ? null : file(o.path, 'main'), none(api('GET', '/git/ref/heads/' + enc(o.branch)))]).then(function (r) {
        if (o.mayExist && o.sha && !o.started && (!r[0] || r[0].sha !== o.sha)) throw err('newer', '網站上這篇在你打開之後被改過，所以沒有存。');
        if (r[0] && !o.mayExist) throw err('exists', '這個網址代稱已經有上線的文章，請換一個。');
        if (r[1]) { if (o.started) return null; throw err('exists', o.mayExist ? '這篇有一份沒處理完的修改留在後台。先到後台「作業流程」看一下，再回來存。' : '這個網址代稱以前用過，請換一個。'); }
        return api('GET', '/git/ref/heads/main').then(function (m) { return api('POST', '/git/refs', { ref: 'refs/heads/' + o.branch, sha: m.object.sha }); }).then(function () { if (o.onStart) o.onStart(); });
      });
    }).then(function () { return file(o.path, o.branch); }).then(function (cur) {
      if (cur && (pr || (o.sha && !o.started)) && cur.sha !== o.sha) throw o.sha ? err('newer', '後台那份比較新，沒有存。請從左邊重新打開那篇草稿，再把這次改的補上。') : err('exists', '後台已經有同一個網址代稱的草稿。請從左邊打開那篇，或換一個網址代稱。');
      return (o.images || []).reduce(function (p, im) { return p.then(function () { return file(im.path, o.branch); }).then(function (c) { return c ? null : api('PUT', '/contents/' + enc(im.path), { message: 'Upload “' + im.path + '”', content: im.b64, branch: o.branch }); }); }, Promise.resolve())
        .then(function () { var d = { message: o.message, content: b64(o.text), branch: o.branch }; if (cur) d.sha = cur.sha; return api('PUT', '/contents/' + enc(o.path), d); });
    }).then(function (res) {
      var sha = res.content.sha, lab = function () { return (pr.labels || []).some(function (l) { return l.name.indexOf(LABEL) === 0; }) ? null : api('POST', '/issues/' + pr.number + '/labels', { labels: [LABEL + 'draft'] }); };
      return (pr ? Promise.resolve() : api('POST', '/pulls', { title: o.message, body: 'Automatically generated by Decap CMS', head: o.branch, base: 'main' }).then(function (p) { pr = p; })).then(lab).then(function () { return { sha: sha, pr: pr.number, branch: o.branch, path: o.path }; });
    });
  }
  /* 預覽網址：Cloudflare 會寫在 PR 留言裡，存好後大約一兩分鐘才有 */
  function preview(n) { return api('GET', '/issues/' + n + '/comments?per_page=100').then(function (cs) { var u = ''; cs.forEach(function (c) { if (c.user && c.user.login !== 'cloudflare-workers-and-pages[bot]') return; var m = /successful/i.test(c.body) && c.body.match(/https:\/\/[a-z0-9-]+\.dazhen-site\.pages\.dev/g); if (m) u = m[m.length - 1]; }); return u; }); }
  // 已上線文章的原稿（公開的，沒登入也讀得到）
  function read(path) { return file(path, 'main').then(function (c) { if (!c) throw err('404', '找不到這篇的原稿，請重新整理再試。'); return { path: path, sha: c.sha, text: unb64(c.content) }; }); }
  var merged = function (n) { return api('GET', '/pulls/' + n).then(function (p) { return !!p.merged_at; }, function () { return false; }); };
  // Search Console 的數字：由網站自己的程式去拿，金鑰不會到瀏覽器
  function gsc() { var t = token(); return fetch('/api/cms/gsc', { headers: t ? { Authorization: 'Bearer ' + t } : {}, cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return { error: 'net' }; }); }
  window.WritingSave = { read: read, merged: merged, gsc: gsc, token: token, drafts: drafts, save: save, preview: preview };
})();
