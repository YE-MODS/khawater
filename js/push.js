// تنبيهات المتابعين (Web Push عن طريق Firebase Cloud Messaging). مفيش سيرفر: الإرسال بيتم من GitHub Actions.
// نسخة تشخيص 2: بتسجل كل نداء لـ Firebase Installations و FCM، وبتعرض اللي فشل بالاسم والرسالة،
// ولو الخطأ 401 بتمسح بيانات التثبيت القديمة وتعيد المحاولة مرة واحدة لوحدها.
(function () {
  const btn = document.getElementById('bellBtn'); if (!btn) return;
  const cfg = window.FIREBASE_CONFIG || {}, vapid = window.FIREBASE_VAPID || '';
  const configured = !!(cfg.messagingSenderId && vapid && !/PASTE_/.test(cfg.apiKey + cfg.appId));
  if (!configured && !DB.DEMO) return;
  btn.hidden = false;
  const UA = navigator.userAgent, IOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const SUPPORTED = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const K = 'khawater_push';
  const root = location.origin + location.pathname.replace(/(\/(?:p|c)\/[^/]*\/?|\/(?:about|latest|top|fav)\/?)?(index\.html)?$/, '').replace(/\/?$/, '/');
  const SW = root + 'firebase-messaging-sw.js?c=' + encodeURIComponent(JSON.stringify({ apiKey: cfg.apiKey, projectId: cfg.projectId, appId: cfg.appId, messagingSenderId: cfg.messagingSenderId }));
  const tok = () => { try { return localStorage.getItem(K) || ''; } catch (e) { return ''; } };
  const on = () => !!tok() && SUPPORTED && Notification.permission === 'granted';
  const paint = () => { btn.classList.toggle('on', on()); btn.textContent = on() ? '🔔' : '🔕'; btn.title = on() ? 'التنبيهات شغالة' : 'فعّل التنبيهات'; };
  paint();
  let loading = null;
  const loadMsg = () => loading || (loading = DB.sdk().then(() => new Promise((ok, no) => {
    if (window.firebase && firebase.messaging) return ok();
    const s = document.createElement('script'); s.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js'; s.onload = ok; s.onerror = () => { loading = null; no(new Error('load')); }; document.head.appendChild(s);
  })));
  const getToken = async () => {
    await loadMsg();
    if (!(await firebase.messaging.isSupported())) throw new Error('unsupported');
    const reg = await navigator.serviceWorker.register(SW, { scope: root });
    await navigator.serviceWorker.ready;
    const m = firebase.messaging();
    return { m, token: await m.getToken({ vapidKey: vapid, serviceWorkerRegistration: reg }) };
  };
  if (on() && !DB.DEMO) addEventListener('load', () => setTimeout(() => loadMsg().then(async () => {
    const { m, token } = await getToken();
    if (token && token !== tok()) { await DB.savePushToken(token); try { const o = tok(); if (o) DB.dropPushToken(o); localStorage.setItem(K, token); } catch (e) {} }
    m.onMessage((p) => { const d = p.data || {}; toast('خاطرة جديدة: ' + (d.title || '')); });
  }).catch(() => {}), 3000));

  // ===== تسجيل نداءات الشبكة المهمة =====
  const net = window.__kwNet || (window.__kwNet = []);
  const seen = /firebaseinstallations|fcmregistrations/;
  if (!window.__kwFetch) {
    window.__kwFetch = 1;
    const of = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      const url = (typeof input === 'string') ? input : ((input && input.url) || '');
      const m = (init && init.method) || (input && input.method) || 'GET';
      let hdrs = '';
      try {
        const h = init && init.headers;
        if (h) {
          const arr = (typeof h.entries === 'function') ? [...h.entries()] : Object.entries(h);
          hdrs = arr.map(([k, v]) => k.toLowerCase() + '=' + String(v).slice(0, 16) + (String(v).length > 16 ? '…' : '')).join(' , ');
        }
      } catch (e) {}
      const rec = { url: url.replace('https://', '').slice(0, 120), m, hdrs };
      if (seen.test(url)) net.push(rec);
      try {
        const r = await of(input, init);
        rec.status = r.status;
        if (seen.test(url)) { try { rec.body = (await r.clone().text()).replace(/\s+/g, ' ').slice(0, 320); } catch (e) {} }
        return r;
      } catch (e) { rec.err = String(e).slice(0, 120); throw e; }
    };
  }

  function dlg(html) {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = '<div class="login"><h2>التنبيهات</h2>' + html + '<div class="err" id="pe"></div><div class="actions" id="pa"></div></div>';
    document.body.appendChild(ov); ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    return ov;
  }
  const act = (ov, label, fn, pri) => { const b = document.createElement('button'); b.className = 'btn' + (pri ? ' pri' : ''); b.textContent = label; b.onclick = () => fn(b); ov.querySelector('#pa').appendChild(b); return b; };
  const close = (ov) => act(ov, 'إغلاق', () => ov.remove());

  const diag = () => {
    const t = [];
    t.push('الخطوة: ' + (window.__ps || '؟'));
    t.push('الخطأ: ' + (window.__pe || 'مفيش'));
    t.push('الرابط: ' + location.href);
    t.push('المتصفح: ' + navigator.userAgent);
    t.push('iOS: ' + IOS + ' | standalone: ' + STANDALONE + ' | supported: ' + SUPPORTED);
    t.push('الإذن: ' + (('Notification' in window) ? Notification.permission : 'مفيش Notification'));
    t.push('vapid: ' + vapid.length + ' | project: ' + cfg.projectId + ' | sender: ' + cfg.messagingSenderId);
    t.push('محاولة تانية بعد المسح: ' + (sessionStorage.getItem('kwpush_retried') === '1' ? 'أيوه' : 'لأ'));
    t.push('--- نداءات الشبكة ---');
    if (!net.length) t.push('مفيش نداء اتسجل');
    net.forEach((r, i) => {
      t.push((i + 1) + ') ' + r.m + ' ' + r.url);
      if (r.status) t.push('   الحالة: ' + r.status);
      if (r.err) t.push('   فشل: ' + r.err);
      if (r.hdrs) t.push('   الهيدرز: ' + r.hdrs);
      if (r.body) t.push('   الرد: ' + r.body);
    });
    return t.join('\n');
  };
  const showErr = (ov, msg) => {
    const er = ov.querySelector('#pe'); if (!er) return;
    er.style.whiteSpace = 'pre-wrap'; er.style.direction = 'ltr'; er.style.textAlign = 'left';
    er.textContent = msg;
    let d = ov.querySelector('#pdbg');
    if (!d) { d = document.createElement('pre'); d.id = 'pdbg'; d.style.cssText = 'direction:ltr;text-align:left;white-space:pre-wrap;font-size:11px;line-height:1.5;max-height:38vh;overflow:auto;background:#0002;padding:8px;border-radius:8px;margin-top:8px'; ov.querySelector('.login').appendChild(d); }
    d.textContent = diag();
  };
  const copyDiag = async () => {
    const txt = diag();
    try { await navigator.clipboard.writeText(txt); toast('اتنسخ التشخيص'); return; } catch (e) {}
    try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('اتنسخ التشخيص'); } catch (e) { toast('انسخ النص من تحت بإيدك'); }
  };
  const clearInstall = () => new Promise((res) => {
    let done = false; const fin = () => { if (!done) { done = true; res(); } };
    try {
      ['firebase-installations-database', 'firebase-messaging-database'].forEach((n) => {
        try { const rq = indexedDB.deleteDatabase(n); rq.onsuccess = rq.onerror = rq.onblocked = fin; } catch (e) {}
      });
      setTimeout(fin, 1200);
    } catch (e) { fin(); }
  });

  async function runEnable(ov, b) {
    const er = ov.querySelector('#pe'); er.textContent = ''; b.disabled = true;
    window.__ps = 'بدء'; window.__pe = '';
    let perm; try { perm = await Notification.requestPermission(); } catch (e) { perm = 'default'; }
    window.__ps = 'الإذن';
    if (perm !== 'granted') { er.textContent = perm === 'denied' ? 'اتمنع الإذن. فعّله من إعدادات الموقع في المتصفح.' : 'ما اخترتش السماح، فمفيش تنبيهات.'; b.disabled = false; paint(); return; }
    try {
      window.__ps = 'تحميل مكتبة فايربيز'; await loadMsg();
      window.__ps = 'فحص دعم المتصفح'; if (!(await firebase.messaging.isSupported())) throw new Error('isSupported() returned false');
      window.__ps = 'تسجيل الـ service worker'; const reg = await navigator.serviceWorker.register(SW, { scope: root });
      window.__ps = 'انتظار تفعيل الـ worker'; await navigator.serviceWorker.ready;
      window.__ps = 'getToken'; const m = firebase.messaging();
      const token = await m.getToken({ vapidKey: vapid, serviceWorkerRegistration: reg });
      if (!token) throw new Error('getToken returned empty');
      window.__ps = 'حفظ التوكن'; await DB.savePushToken(token);
      window.__ps = 'تم';
      try { localStorage.setItem(K, token); } catch (e) {} paint();
      sessionStorage.removeItem('kwpush_retried');
      ov.remove(); toast('اتفعلت التنبيهات');
    } catch (e) {
      window.__pe = (e && (e.name || 'Error')) + ': ' + (e && (e.message || e.code || String(e)));
      const unauth = net.some((r) => r.status === 401);
      const tried = sessionStorage.getItem('kwpush_retried') === '1';
      if (unauth && !tried) {
        sessionStorage.setItem('kwpush_retried', '1');
        er.style.direction = 'rtl'; er.style.textAlign = 'right'; er.textContent = 'مسحت بيانات التثبيت القديمة وبجرب تاني لوحدي…';
        await clearInstall();
        location.reload();
        return;
      }
      showErr(ov, 'تعذر التفعيل دلوقتي — ' + window.__ps + '\n' + window.__pe);
      act(ov, 'انسخ التشخيص', copyDiag, 1);
      b.disabled = false;
    }
  }

  btn.onclick = () => {
    if (DB.DEMO) { const ov = dlg('<p>التنبيهات بتشتغل على الموقع الحقيقي بس، مش في الوضع التجريبي.</p>'); close(ov); return; }
    if (!SUPPORTED) {
      if (IOS && !STANDALONE) {
        const ov = dlg('<p>على الآيفون التنبيهات بتشتغل بس لما الموقع يكون مضاف على الشاشة الرئيسية:</p><p>١. افتح الموقع في Safari.<br>٢. اضغط زرار المشاركة ثم "إضافة إلى الشاشة الرئيسية".<br>٣. افتح الموقع من الأيقونة الجديدة، واضغط 🔕 تاني.</p><p>(محتاج iOS 16.4 أو أحدث)</p>'); close(ov);
      } else { const ov = dlg('<p>المتصفح ده مش بيدعم التنبيهات. جرب Chrome على الأندرويد أو الكمبيوتر.</p>'); close(ov); }
      return;
    }
    if (on()) {
      const ov = dlg('<p>التنبيهات شغالة على جهازك. هتوصلك رسالة لما تتنشر خاطرة جديدة.</p>');
      act(ov, 'إيقاف التنبيهات', async (b) => { b.disabled = true; try { await loadMsg(); const { m, token } = await getToken(); await DB.dropPushToken(token); await m.deleteToken(); } catch (e) { const o = tok(); if (o) try { await DB.dropPushToken(o); } catch (x) {} } try { localStorage.removeItem(K); } catch (e) {} paint(); ov.remove(); toast('اتوقفت التنبيهات'); }); close(ov); return;
    }
    if (Notification.permission === 'denied') {
      const ov = dlg('<p>التنبيهات متمنوعة للموقع ده في المتصفح. عشان تفعّلها: اضغط على القفل 🔒 جنب الرابط، ثم الإشعارات، ثم "السماح"، وبعدها ارجع اضغط 🔕.</p>'); close(ov); return;
    }
    const ov = dlg('<p>فعّل التنبيهات وهتوصلك رسالة على جهازك أول ما تتنشر خاطرة جديدة، حتى لو الموقع مقفول.</p><p>المتصفح هيسألك عن الإذن. تقدر توقفها في أي وقت.</p>' + (IOS ? '<p>تنبيه: على الآيفون لازم تفتح الموقع من أيقونة الشاشة الرئيسية.</p>' : ''));
    loadMsg().catch(() => {});
    const b = act(ov, 'فعّل التنبيهات', (bb) => runEnable(ov, bb), 1);
    close(ov);
    if (sessionStorage.getItem('kwpush_retried') === '1' && !net.length) setTimeout(() => { try { b.click(); } catch (e) {} }, 900);
  };
})();
