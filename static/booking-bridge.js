(function () {
  'use strict';
  var nonce = '', redirected = false, started = false;
  function track(name, params, done) {
    if (window.dzTrack) window.dzTrack(name, params, done); else if (done) done();
  }
  // 把網頁捲到表單頂端（扣掉固定在上方的導覽列）。立即捲、之後再補捲兩次：表單高度變動會讓第一次捲動被「吃掉」，客人就得自己再滑一下
  function scrollFrame_() {
    var go = function () {
      try {
        var fr = document.querySelector('iframe[data-booking-frame]'); if (!fr) return;
        var hd = document.querySelector('.site-nav, header, nav'), off = 0;
        if (hd) { var cs = getComputedStyle(hd); if (cs.position === 'fixed' || cs.position === 'sticky') off = hd.offsetHeight || 0; }
        window.scrollTo(0, Math.max(0, fr.getBoundingClientRect().top + (window.pageYOffset || 0) - off - 8));
      } catch (_) {}
    };
    go(); setTimeout(go, 300); setTimeout(go, 900);
  }
  // 表單框固定成「剛好塞滿畫面剩下的高度」，只在表單裡面捲動。
  // 原本是把框撐到跟表單一樣長、讓整頁捲，但手機上 Google 包在外面的那一層有時沒跟著變高，客人得在框裡再滑一次（兩層捲動）。
  window.dazhenFitFrame = function (fr) {
    if (!fr) return function () {};
    fr.setAttribute('data-fixed', '');
    var fit = function () {
      if (!fr.offsetParent) return;   // 收起來（看不到）時不用算
      var vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
      fr.style.height = Math.max(360, Math.floor(vh - fr.getBoundingClientRect().top)) + 'px';
    };
    window.addEventListener('resize', fit);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
    fit(); setTimeout(fit, 300);
    return fit;
  };
  window.dazhenBookingUrl = function (raw) {
    var url = new URL(raw);
    var bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    nonce = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    redirected = false;
    track('booking_view', { page: location.pathname });
    url.searchParams.set('bridge', nonce);
    var tf = new URLSearchParams(location.search).get('testfill'); if (tf) url.searchParams.set('testfill', tf);
    // 專屬優惠連結（/booking/?code=XXXXXX）：表單自動套用優惠。先記在這個分頁裡，LINE 登入跳轉回來網址沒帶 code 也找得回來
    var cd = new URLSearchParams(location.search).get('code');
    try { if (cd) sessionStorage.setItem('dz_code', cd); else cd = sessionStorage.getItem('dz_code'); } catch (_) {}
    if (cd && /^[A-Za-z0-9]{4,12}$/.test(cd)) url.searchParams.set('code', cd);   // 專屬優惠連結（/booking/?code=XXXXXX）：表單自動套用優惠
    var sv = new URLSearchParams(location.search).get('svc'); if (sv === 'text' || sv === 'live') url.searchParams.set('svc', sv);   // 從 /text/、/voice/ 來的：表單直接是那個服務，不用再選（12/24）
    var sl = new URLSearchParams(location.search).get('slot'); if (sl && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(sl)) url.searchParams.set('slot', sl);   // LINE 時段卡點的時間：表單直接選好（12/27）
    var rb = new URLSearchParams(location.search).get('rb'); if (rb && /^[A-Za-z0-9.\-]{8,80}$/.test(rb)) url.searchParams.set('rb', rb);   // 信裡「下次預約點這裡」：沿用上次的命盤資料
    return url.href;
  };
  // 表單回報自己的高度 → 把外框撐到剛好，整頁只剩一條捲軸
  window.addEventListener('message', function (event) {
    var d = event.data;
    if (!d || d.type !== 'dazhen-booking-height' || !nonce || d.nonce !== nonce) return;
    var o; try { o = new URL(event.origin); } catch (_) { return; }
    if (o.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*googleusercontent\.com$/.test(o.hostname)) return;
    var ld = document.getElementById('bkLoading'); if (ld) ld.remove();
    window.dazhenBookingReady = true;   // 表單真的在跑（不只是框載完：Google 錯誤頁也會觸發 load）
    var hp = document.getElementById('bkHelp'); if (hp) hp.remove();
    var h = Math.max(600, Math.min(20000, Number(d.height) || 0));
    document.querySelectorAll('iframe[data-booking-frame], .booking-iframe-wrap iframe').forEach(function (f) { if (!f.hasAttribute('data-fixed')) f.style.height = (h + 24) + 'px'; });
  });
  // 表單回報「客人開始填寫」→ 記錄漏斗第 ③ 步（每次打開只記一次）
  window.addEventListener('message', function (event) {
    var d = event.data;
    if (started || !d || d.type !== 'dazhen-booking-start' || !nonce || d.nonce !== nonce) return;
    var o; try { o = new URL(event.origin); } catch (_) { return; }
    if (o.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*googleusercontent\.com$/.test(o.hostname)) return;
    started = true;
    track('booking_form_start', { page: location.pathname });
  });
  // 「處理中」畫面：由網站顯示，固定在螢幕正中間（表單在框框裡，自己顯示會跑到畫面外，客人要滑才看得到）
  function busyOv_(on, title, text) {
    var o = document.getElementById('dzBusyOv');
    if (!on) { if (o) o.style.display = 'none'; return; }
    if (!o) {
      o = document.createElement('div'); o.id = 'dzBusyOv';
      o.setAttribute('role', 'status'); o.setAttribute('aria-live', 'polite');
      o.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(255,255,255,.94);display:flex;align-items:center;justify-content:center;padding:24px;text-align:center';
      o.innerHTML = '<div style="max-width:320px"><div class="dz-sp" style="width:44px;height:44px;margin:0 auto 16px;border:4px solid #e5e7eb;border-top-color:#8b5e3c;border-radius:50%;animation:dzspin .9s linear infinite"></div><b style="display:block;font-size:17px;margin-bottom:8px;color:#1f2937"></b><span style="font-size:13.5px;color:#6b7280;line-height:1.7"></span></div>';
      var st = document.createElement('style'); st.textContent = '@keyframes dzspin{to{transform:rotate(360deg)}}'; document.head.appendChild(st);
      document.body.appendChild(o);
    }
    o.querySelector('b').textContent = String(title || '處理中，請稍候…').slice(0, 40);
    // 只接受表單送來的固定文字，換行用 <br>；其他一律當純文字
    var sp = o.querySelector('span'); sp.textContent = '';
    String(text || '').split(/<br\s*\/?>/i).slice(0, 4).forEach(function (line, i) { if (i) sp.appendChild(document.createElement('br')); sp.appendChild(document.createTextNode(line.slice(0, 120))); });
    o.style.display = 'flex';
  }
  window.addEventListener('message', function (event) {
    var d = event.data;
    if (!d || d.type !== 'dazhen-booking-busy' || !nonce || d.nonce !== nonce) return;
    var o; try { o = new URL(event.origin); } catch (_) { return; }
    if (o.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*googleusercontent\.com$/.test(o.hostname)) return;
    busyOv_(!!d.on, d.title, d.text);
  });
  // 防機器人（Cloudflare Turnstile，12/29）：表單在 Google 的框裡，驗證要跑在這個網站上，拿到一次性憑證再交給表單。
  // 後台沒開時表單不會來要，這段完全不動作、也不載入 Cloudflare 的程式。
  var human = null, humanBox = null, humanId = null, humanNo = 0;
  function humanLoad_() {
    if (!human) human = new Promise(function (ok, no) {
      window.dzHumanReady = function () { ok(window.turnstile); };
      var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=dzHumanReady'; s.async = true;
      s.onerror = function () { human = null; s.remove(); no(new Error('load')); }; document.head.appendChild(s);
    });
    return human;
  }
  window.addEventListener('message', function (event) {
    var d = event.data;
    if (!d || (d.type !== 'dazhen-human-prep' && d.type !== 'dazhen-human-ask') || !nonce || d.nonce !== nonce) return;
    var o; try { o = new URL(event.origin); } catch (_) { return; }
    if (o.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*googleusercontent\.com$/.test(o.hostname)) return;
    if (!/^[0-9]x[\w-]{15,60}$/.test(String(d.key))) return;
    if (d.type === 'dazhen-human-prep') { humanLoad_().catch(function () {}); return; }
    var no = ++humanNo;
    var tell = function (state, token) { if (no === humanNo) try { event.source.postMessage({ type: 'dazhen-human', nonce: nonce, state: state, token: token || '' }, event.origin); } catch (_) {} };
    var end = function (token) { tell('done', token); if (no === humanNo && humanBox) humanBox.style.display = 'none'; };
    tell('ack');
    humanLoad_().then(function (ts) {
      if (no !== humanNo) return;
      if (!humanBox) { humanBox = document.createElement('div'); humanBox.id = 'dzHuman'; document.body.appendChild(humanBox); }
      humanBox.style.cssText = 'position:fixed;left:50%;bottom:12%;transform:translateX(-50%);z-index:2147483001';   // 蓋在「處理中」上面，需要點一下時才看得到
      if (humanId !== null) try { ts.remove(humanId); } catch (_) {}
      humanId = ts.render(humanBox, { sitekey: d.key, action: 'booking', appearance: 'interaction-only', language: 'zh-tw', retry: 'never',
        callback: end, 'before-interactive-callback': function () { tell('click'); }, 'error-callback': function () { end(''); return true; }, 'timeout-callback': function () { end(''); } });
    }).catch(function () { end(''); });
  });
  // 客人按下送出：把網頁捲到表單頂端，才看得到「預約處理中」
  window.addEventListener('message', function (event) {
    var d = event.data;
    if (!d || d.type !== 'dazhen-booking-scroll' || !nonce || d.nonce !== nonce) return;
    var o; try { o = new URL(event.origin); } catch (_) { return; }
    if (o.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*googleusercontent\.com$/.test(o.hostname)) return;
    scrollFrame_();
  });
  // 客人回報完匯款：把網頁捲回成功頁頂端，才看得到「已收到您的匯款回報」
  window.addEventListener('message', function (event) {
    var d = event.data;
    if (!d || d.type !== 'dazhen-booking-reported' || !nonce || d.nonce !== nonce) return;
    var o; try { o = new URL(event.origin); } catch (_) { return; }
    if (o.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*googleusercontent\.com$/.test(o.hostname)) return;
    busyOv_(false);
    scrollFrame_();
    // 頁首那句「填好出生資料…」已經不適用 → 換成可以關閉的提示
    try { var ld = document.querySelector('.bk-lead'); if (ld) { ld.textContent = '✅ 已完成所有步驟，您現在可以關閉此頁面。'; ld.style.color = '#166534'; ld.style.fontWeight = '700'; } } catch (_) {}
  });
  window.addEventListener('message', function (event) {
    var data = event.data;
    if (redirected || !nonce || !data || data.type !== 'dazhen-booking-success' || data.nonce !== nonce) return;
    // The Apps Script UI is a nested googleusercontent iframe; its WindowProxy differs from the outer frame.
    var origin;
    try { origin = new URL(event.origin); } catch (_) { return; }
    if (origin.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*googleusercontent\.com$/.test(origin.hostname)) return;
    if (!/^GRW?\d{8}-\d{2}$/.test(data.batchId) || !/^@[a-zA-Z0-9._-]+$/.test(data.basicId)) return;
    redirected = true;
    try { sessionStorage.removeItem('dz_code'); } catch (_) {}   // 優惠碼用掉了，這個分頁之後再預約不再自動帶
    busyOv_(false);
    // 送出後表單會縮短、成功頁出現在最上面；把網頁捲回表單頂端，避免手機畫面還停在原本很下面的位置而看不到成功頁
    scrollFrame_();
    var text = '大正，我的訂單編號是' + data.batchId;
    var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    // 選 Google Meet／文字版（flow=email）：客人留在預約成功頁，在網頁回報匯款，不用加 LINE。
    // 選 LINE 語音：手機直接開 LINE 綁定這筆訂單；電腦不跳轉，成功頁上就有 QR Code。
    // 有「LINE 登入綁定」連結（表單 11/8 起會帶）就用它：開 LINE → 登入 → 這筆訂單直接綁定，順便問要不要加好友，客人不用再傳訂單編號。
    var bind = (typeof data.bindUrl === 'string' && /^https:\/\/liff\.line\.me\/[0-9A-Za-z-]+\?bind=GRW?\d{8}-\d{2}&bt=[0-9a-f]{24}$/.test(data.bindUrl) && data.bindUrl.indexOf('bind=' + data.batchId + '&') > 0) ? data.bindUrl : '';
    // 沒有可用的綁定連結（舊版表單、格式不對）：不自動跳走，讓客人留在成功頁，那裡有訂單編號、複製鈕、LINE 按鈕和 QR（GPT #9 11/8）
    var go = (data.flow === 'line' && mobile) ? bind : '';
    // 先把「送出成功」送到 GA（最多等 1.3 秒）；需要跳轉才跳轉，沒有 GA 就立刻跳
    track('booking_submit', { page: location.pathname, device: mobile ? 'mobile' : 'desktop', flow: data.flow === 'email' ? 'email' : (data.flow === 'bound' ? 'bound' : 'line') }, function () { if (go) window.location.assign(go); });
  });
})();
