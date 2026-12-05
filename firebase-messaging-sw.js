// Service worker للتنبيهات. الإعدادات بتيجي في رابط الملف (?c=...) من js/push.js
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
let cfg = {}; try { cfg = JSON.parse(new URL(self.location.href).searchParams.get('c') || '{}'); } catch (e) {}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
if (cfg.projectId && cfg.messagingSenderId) {
  firebase.initializeApp(cfg);
  const m = firebase.messaging();
  m.onBackgroundMessage((p) => {
    const d = p.data || {};
    return self.registration.showNotification(d.title || 'خواطر', {
      body: d.body || '', icon: d.icon || 'img/icon-192.png', badge: 'img/icon-192.png', dir: 'rtl', lang: 'ar', tag: d.tag || undefined, data: { url: d.url || './' }
    });
  });
}
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const u = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    for (const c of l) if (c.url.startsWith(self.registration.scope) && 'focus' in c) { if (c.navigate) c.navigate(u); return c.focus(); }
    return self.clients.openWindow(u);
  }));
});
