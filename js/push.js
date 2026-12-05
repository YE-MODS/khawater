// تنبيهات المتابعين (Web Push عن طريق Firebase Cloud Messaging). مفيش سيرفر: الإرسال بيتم من GitHub Actions.
(function () {
  const btn = document.getElementById('bellBtn'); if (!btn) return;
  const cfg = window.FIREBASE_CONFIG || {}, vapid = window.FIREBASE_VAPID || '';
  const configured = !!(cfg.messagingSenderId && vapid && !/PASTE_/.test(cfg.apiKey + cfg.appId));
  if (!configured && !DB.DEMO) return;           // الأدمن لسه ما فعّلش التنبيهات: الزرار مخفي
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
  // لو الزائر مشترك: جدّد التوكن بهدوء، واعرض الإشعار لو الصفحة مفتوحة
  if (on() && !DB.DEMO) addEventListener('load', () => setTimeout(() => loadMsg().then(async () => {
    const { m, token } = await getToken();
    if (token && token !== tok()) { await DB.savePushToken(token); try { const o = tok(); if (o) DB.dropPushToken(o); localStorage.setItem(K, token); } catch (e) {} }
    m.onMessage((p) => { const d = p.data || {}; toast('خاطرة جديدة: ' + (d.title || '')); });
  }).catch(() => {}), 3000));

  function dlg(html) {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = '<div class="login"><h2>التنبيهات</h2>' + html + '<div class="err" id="pe"></div><div class="actions" id="pa"></div></div>';
    document.body.appendChild(ov); ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    return ov;
  }
  const act = (ov, label, fn, pri) => { const b = document.createElement('button'); b.className = 'btn' + (pri ? ' pri' : ''); b.textContent = label; b.onclick = () => fn(b); ov.querySelector('#pa').appendChild(b); return b; };
  const close = (ov) => act(ov, 'إغلاق', () => ov.remove());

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
    act(ov, 'فعّل التنبيهات', async (b) => {
      const er = ov.querySelector('#pe'); er.textContent = ''; b.disabled = true;
      let perm; try { perm = await Notification.requestPermission(); } catch (e) { perm = 'default'; }
      if (perm !== 'granted') { er.textContent = perm === 'denied' ? 'اتمنع الإذن. فعّله من إعدادات الموقع في المتصفح.' : 'ما اخترتش السماح، فمفيش تنبيهات.'; b.disabled = false; paint(); return; }
      try { const { token } = await getToken(); if (!token) throw new Error('no token'); await DB.savePushToken(token); try { localStorage.setItem(K, token); } catch (e) {} paint(); ov.remove(); toast('اتفعلت التنبيهات'); }
      catch (e) { er.textContent = 'تعذر التفعيل دلوقتي. جرب بعد شوية.'; b.disabled = false; }
    }, 1);
    close(ov);
  };
})();
