/*
 * 工作台直接存成後台草稿。格式和 Decap CMS 3.20（publish_mode: editorial_workflow）一樣：
 *   分支 cms/<collection>/<slug>、一個開著的 PR、標籤 decap-cms/draft。所以在後台「工作流程」也打得開。
 * 存檔只寫到 cms/ 開頭的分支。只有 publish() 會動到網站：大正按「發布上線」並確認後，照 Decap 的做法合併那個 PR。登入沿用後台的 GitHub 登入。
 */
(function () {
  'use strict';
  var REPO = 'goatziwei-destiny/dazhen-site', OWNER = REPO.split('/')[0], API = 'https://api.github.com', LABEL = 'decap-cms/';
  function token() { try { return (JSON.parse(localStorage.getItem('decap-cms-user') || '{}') || {}).token || ''; } catch (e) { return ''; } }
  /* 登入：跟舊後台同一個 GitHub 登入視窗、存同一份登入資料，在哪邊登入都算。要在按下去的當下呼叫，瀏覽器才不會擋視窗 */
  function login() {
    var w = window.open('/api/cms/auth', 'cms-login', 'width=640,height=760'); if (!w) return Promise.reject(err('popup', '瀏覽器擋住了登入視窗，請允許彈出視窗後再按一次。'));
    try { w.focus(); } catch (e) { /* 視窗已經在前面 */ }
    return new Promise(function (ok, no) {
      var gone = 0, tick = setInterval(function () { var c = false; try { c = w.closed; } catch (e) { c = false; } if (c && ++gone > 2) end(no, err('closed', '登入視窗關掉了，還沒登入。')); }, 500);
      function end(f, v) { clearInterval(tick); window.removeEventListener('message', on); f(v); }
      function on(e) {
        if (e.origin !== location.origin || e.source !== w || typeof e.data !== 'string') return;
        if (e.data === 'authorizing:github') return w.postMessage(e.data, location.origin);
        var m = e.data.match(/^authorization:github:(success|error):([\s\S]*)$/), d; if (!m) return; try { d = JSON.parse(m[2]); } catch (x) { d = {}; }
        if (m[1] === 'error' || !d.token) return end(no, err('login', d.message || '沒有登入成功，請再試一次。'));
        end(ok, d.token);
      }
      window.addEventListener('message', on);
    }).then(function (t) {
      return fetch(API + '/user', { headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + t }, cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { throw err('net', '登入後連不上 GitHub，請再試一次。'); })
        .then(function (u) { localStorage.setItem('decap-cms-user', JSON.stringify({ backendName: 'github', token: t, login: u.login, name: u.name || u.login, avatar_url: u.avatar_url })); });
    });
  }
  function err(code, text) { var e = new Error(text); e.code = code; return e; }
  function api(method, path, body) {
    var t = token(), H = { Accept: 'application/vnd.github+json' }; if (t) H.Authorization = 'Bearer ' + t; if (body) H['Content-Type'] = 'application/json';
    return fetch(API + '/repos/' + REPO + path, { method: method, headers: H, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }).then(function (r) {
      if (r.ok) return r.status === 204 ? null : r.json();
      if (r.status === 401) throw err('login', '登入過期了，請重新登入再存。');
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
  // 留言寫的是哪一次存檔的，和最新的對不上就當作還沒好，免得看到舊的
  function preview(n) { return Promise.all([api('GET', '/issues/' + n + '/comments?per_page=100'), api('GET', '/pulls/' + n)]).then(function (x) { var u = '', head = String(x[1].head.sha || ''); x[0].forEach(function (c) { if (c.user && c.user.login !== 'cloudflare-workers-and-pages[bot]') return; var of = c.body.match(/<code>([0-9a-f]{7,40})<\/code>/), m = /successful/i.test(c.body) && c.body.match(/https:\/\/[a-z0-9-]+\.dazhen-site\.pages\.dev/g); if (m && !(of && head.indexOf(of[1]) !== 0)) u = m[m.length - 1]; }); return u; }); }
  // 已上線文章的原稿（公開的，沒登入也讀得到）
  function read(path) { return file(path, 'main').then(function (c) { if (!c) throw err('404', '找不到這篇的原稿，請重新整理再試。'); return { path: path, sha: c.sha, text: unb64(c.content) }; }); }
  // 後台那份草稿後來怎麼了：live 發布了、gone 沒發布就關掉（刪掉）了、空白是還在或讀不到
  var fate = function (n) { return api('GET', '/pulls/' + n).then(function (p) { return { is: p.merged_at ? 'live' : p.state === 'closed' ? 'gone' : '', head: p.head.sha }; }, function () { return { is: '', head: '' }; }); };
  // 這份草稿只能有這一篇和它的圖。混到別的檔案就停，不然會一起發布或一起刪掉
  function only(r, what) {
    return api('GET', '/pulls/' + r.pr + '/files?per_page=100').then(function (fs) {
      var x = fs.filter(function (f) { return f.filename !== r.path && !/^static\/images\/uploads\/[^/]+$/.test(f.filename); })[0];
      if (x || fs.length >= 100) throw err('bad', '這份草稿裡還混到別的檔案' + (x ? '（' + x.filename + '）' : '') + '，所以沒有' + what + '。請把這句話貼給 Claude 處理。');
    });
  }
  // 清掉分支：內容還是剛剛那一版才刪。回傳有沒有清乾淨
  function sweep(branch, head) {
    var go = function () { return none(api('GET', '/git/ref/heads/' + enc(branch))).then(function (b) { return !b ? true : b.object.sha !== head ? false : api('DELETE', '/git/refs/heads/' + enc(branch)).then(function () { return true; }); }); };
    return go().catch(go).catch(function () { return false; });
  }
  /* 刪掉後台草稿：關掉那個 PR、刪掉它的分支（跟 Decap 一樣）。只動 cms/blog/ 開頭、還沒發布的。回傳最後的版本 head（放回來時要用）和分支有沒有清乾淨 */
  function drop(r) {
    if (String(r.branch).indexOf('cms/blog/') !== 0 || !r.pr) return Promise.reject(err('bad', '這份不在後台草稿，沒有刪。'));
    if (!token()) return Promise.reject(err('login', '請先登入後台，再回來按一次。'));
    return api('GET', '/pulls/' + r.pr).then(function (p) {
      if (p.merged_at) throw err('live', '這篇已經發布了，不能當草稿刪。請重新整理再看一次。');
      if (p.head.ref !== r.branch || p.base.ref !== 'main') throw err('bad', '後台的草稿對不起來，沒有刪。請重新整理再試。');
      if (p.state === 'closed') return { head: p.head.sha, clean: true };
      return only(r, '刪').then(function () { return api('PATCH', '/pulls/' + r.pr, { state: 'closed' }); }).then(function (q) { var head = (q && q.head && q.head.sha) || p.head.sha; return sweep(r.branch, head).then(function (ok) { return { head: head, clean: ok }; }); });
    }).catch(function (e) { throw e.code === '404' ? err('bad', '後台找不到這份草稿，沒有刪。請重新整理再看一次。') : e.code === 'http' || e.code === 'busy' ? err(e.code, 'GitHub 沒有收，草稿還在。過幾分鐘再試一次。') : e.code === 'net' ? err('net', '連不上 GitHub，草稿還在。請檢查網路再試一次。') : e; });
  }
  /* 封面只在刪掉的那份草稿裡：照那一版拿回來。網站上本來就有的不用拿。{} 不用拿、{ data } 拿到了、{ none } 找不到 */
  function pic(image, head) {
    var p = 'static' + image; return file(p, 'main').then(function (c) {
      if (c) return {}; if (!head) return { none: true };
      return file(p, head).then(function (x) { return !x ? null : x.content ? x : api('GET', '/git/blobs/' + x.sha); }).then(function (x) { return x && x.content ? { data: 'data:image/' + (/\.png$/i.test(p) ? 'png' : /\.webp$/i.test(p) ? 'webp' : 'jpeg') + ';base64,' + x.content.replace(/\s/g, '') } : { none: true }; });
    });
  }
  /* 放回來：分支接回原來的版本，再把 PR 打開。同一個網址代稱已經有新的草稿就不動它（taken） */
  function undrop(r, head) {
    if (String(r.branch).indexOf('cms/blog/') !== 0 || !r.pr || !head) return Promise.reject(err('taken', ''));
    if (!token()) return Promise.reject(err('login', '請先登入後台，再回來按一次。'));
    return none(api('GET', '/git/ref/heads/' + enc(r.branch))).then(function (b) {
      if (b && b.object.sha !== head) throw err('taken', ''); return b ? null : api('POST', '/git/refs', { ref: 'refs/heads/' + r.branch, sha: head });
    }).then(function () { return api('PATCH', '/pulls/' + r.pr, { state: 'open' }); }).then(function () { return r.pr; }).catch(function (e) { throw e.code === 'http' || e.code === 'busy' ? err(e.code, 'GitHub 沒有收，還沒放回來。過幾分鐘再試一次。') : e.code === 'net' ? err('net', '連不上 GitHub，還沒放回來。請檢查網路再試一次。') : e; });
  }
  /* 發布上線：合併這份草稿的 PR。草稿在別處改過、或跟網站現在的版本合不起來，就停下來 */
  function publish(r, anyway) {
    if (String(r.branch).indexOf('cms/blog/') !== 0 || !r.pr) return Promise.reject(err('bad', '這份還沒存成草稿，不能發布。'));
    if (!token()) return Promise.reject(err('login', '請先登入後台，再回來按一次。'));
    return Promise.all([api('GET', '/pulls/' + r.pr), file(r.path, r.branch)]).then(function (x) {
      var p = x[0]; if (p.merged_at) return null;   // 已經在別處發布了。同名的分支可能是後來的新修改，不要碰
      if (p.state !== 'open' || p.head.ref !== r.branch || p.base.ref !== 'main') throw err('bad', '後台找不到這份草稿了，請重新整理再看一次。');
      if (!x[1] || x[1].sha !== r.sha) throw err('newer', '後台那份草稿比較新，沒有發布。請從左邊重新打開那篇，看過再發布。');
      return only(r, '發布').then(function () { return Promise.all([anyway || r.isNew !== false ? false : moved(r), broken(p.head.sha)]); }).then(function (y) {
        if (y[1]) throw err('bad', '後台自動檢查沒過（' + y[1] + '），沒有發布。請把這句話貼給 Claude 處理。');
        if (y[0]) throw err('moved', '你存這份草稿之後，網站上這篇又改過。現在發布，會把兩邊的修改合在一起。');
        return api('PUT', '/pulls/' + r.pr + '/merge', { merge_method: 'merge', sha: p.head.sha, commit_title: p.title });
      }).catch(function (e) { throw /^(login|busy|net|bad|moved)$/.test(e.code) ? e : err('merge', '沒有發布成功。可能網站上這篇剛被改過，請到後台「作業流程」看一下。草稿還在。'); }).then(function () { return sweep(r.branch, p.head.sha); });
    });
  }
  // 網站上這篇，和當初拉出來改的那一版還一樣嗎
  function moved(r) { return none(api('GET', '/compare/main...' + encodeURIComponent(r.branch))).then(function (c) { var b = c && c.merge_base_commit; return !b ? false : Promise.all([file(r.path, b.sha), file(r.path, 'main')]).then(function (x) { return !!x[0] && !!x[1] && x[0].sha !== x[1].sha; }); }); }
  // 後台的自動檢查有沒有失敗的。還在跑的、讀不到的不擋
  function broken(head) { return api('GET', '/commits/' + head + '/check-runs').then(function (c) { var x = (c.check_runs || []).filter(function (k) { return k.conclusion === 'failure' && (k.app || {}).slug !== 'netlify'; })[0]; return x ? x.name : ''; }, function (e) { if (e.code === 'login') throw e; return ''; }); }
  /* AI 校正：網站自己的程式去問 Claude，金鑰不會到瀏覽器。邊收邊回報收到幾個字 */
  function polish(prompt, tick) {
    var t = token(), H = { 'Content-Type': 'application/json' }; if (t) H.Authorization = 'Bearer ' + t; var bad = function (c) { var e = new Error(c); e.code = c; return e; };
    return fetch('/api/cms/polish', { method: 'POST', headers: H, body: JSON.stringify({ prompt: prompt }), cache: 'no-store' }).catch(function () { throw bad('net'); }).then(function (r) {
      if (!/event-stream/.test(r.headers.get('content-type') || '')) return r.json().catch(function () { return {}; }).then(function (d) { throw bad(d.error || (r.status === 404 || r.status === 405 ? 'setup' : 'busy')); });
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = '', out = '', stop = '';
      return (function next() {
        return rd.read().catch(function () { throw bad('net'); }).then(function (x) {
          buf += x.done ? dec.decode() + '\n' : dec.decode(x.value, { stream: true }); var L = buf.split('\n'); buf = L.pop();
          L.forEach(function (l) { if (l.indexOf('data:') !== 0) return; var d; try { d = JSON.parse(l.slice(5)); } catch (e) { return; } if (d.type === 'error') throw bad('busy'); if (d.type === 'content_block_delta' && d.delta.type === 'text_delta') { out += d.delta.text; if (tick) tick(out.length); } if (d.type === 'message_delta' && d.delta.stop_reason) stop = d.delta.stop_reason; });
          if (!x.done) return next(); if (stop === 'refusal') throw bad('refuse'); if (!stop) throw bad('net'); return { text: out, cut: stop === 'max_tokens' };
        });
      })();
    });
  }
  // Search Console 的數字：由網站自己的程式去拿，金鑰不會到瀏覽器
  function gsc() { var t = token(); return fetch('/api/cms/gsc', { headers: t ? { Authorization: 'Bearer ' + t } : {}, cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return { error: 'net' }; }); }
  // 交給 Claude 或 Muse 的對話：送出、看好了沒、中斷。程式在 functions/api/cms/link.js
  function link(d) { var t = token(); return fetch('/api/cms/link', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}), body: JSON.stringify(d), cache: 'no-store' }).then(function (r) { return r.status === 404 || r.status === 405 ? { error: 'setup' } : r.json(); }).catch(function () { return { error: 'net' }; }); }
  window.WritingSave = { link: link, read: read, fate: fate, drop: drop, undrop: undrop, pic: pic, gsc: gsc, token: token, drafts: drafts, save: save, preview: preview, publish: publish, polish: polish, login: login };
})();
