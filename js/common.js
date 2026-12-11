const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (ms) => new Date(ms).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
// رابط الغلاف: بس http/https. demo:N للوضع التجريبي
function coverStyle(c) {
  if (!c) return null;
  if (/^demo:\d$/.test(c)) return { cls: 'g' + c.slice(5), style: '' };
  if (/^https?:\/\//i.test(c)) return { cls: '', style: `background-image:url('${encodeURI(c).replace(/'/g, '%27')}')` };
  return null;
}
function coverHtml(c) { const v = coverStyle(c); return v ? `<div class="cover ${v.cls}" style="${v.style}"></div>` : ''; }
function paragraphs(t) { return String(t).split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''); }
function toast(msg) { document.querySelectorAll('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), Math.min(9000, Math.max(2200, 1200 + String(msg).length * 55))); }
// وضع القراءة: فاتح / داكن
(function () {
  const saved = localStorage.getItem('khawater_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = saved;
})();
function toggleTheme() {
  const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = n; localStorage.setItem('khawater_theme', n);
  const b = $('#themeBtn'); if (b) b.textContent = n === 'dark' ? '☀' : '☾';
}

// صلاحيات الزائر الحالية من نتيجة DB.myPlan(): الأدمن كل حاجة، كود قديم من غير خطة = الوضع القديم، غير كده صلاحيات الخطة
function planPerms(mp, S) {
  const F = { vip: false, noWatermark: false, noSignature: false, download: true, subName: false };
  if (!mp) return F;
  if (mp.kind === 'admin') return { vip: true, noWatermark: false, noSignature: false, download: true, subName: false };
  if (!mp.plan) { return { vip: true, noWatermark: true, noSignature: true, download: true, subName: false }; }
  const r = Object.assign({}, F, { download: false }, mp.plan.perms);
  if (mp.kind === 'free') r.download = true; // الزائر من غير اشتراك دايماً يقدر ينزّل الصورة
  return r;
}
// الاسم اللي يظهر على صورة المشترك: الاسم المخصص للكود، وإلا اسم الكود
const subDisplayName = (mp) => mp && mp.kind === 'member' && mp.rec ? String(mp.rec.displayName || mp.rec.label || '').trim() : '';
const nAr = (n) => Number(n || 0).toLocaleString('ar-EG');
// ---------- مشاركة البوست كصورة ----------
const CARD_THEMES = {
  light: { name: 'فاتح', bg: '#f8f2e6', frame: '#b5832f', title: '#1f5c4d', body: '#2a2118', muted: '#7a6c5a' },
  dark: { name: 'داكن', bg: '#12171a', frame: '#d6a954', title: '#d6a954', body: '#efe5d1', muted: '#a39982' },
  green: { name: 'أخضر', bg: '#1f5c4d', frame: '#e5d3a1', title: '#f3e6bd', body: '#f8f2e6', muted: '#cfe0d6' }
};
function wrapLines(ctx, text, maxW) {
  const out = [];
  String(text).split('\n').forEach(par => {
    if (!par.trim()) { out.push(''); return; }
    let line = '';
    par.split(/\s+/).forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    });
    out.push(line);
  });
  return out;
}
const WM_ALPHA = { light: 0.07, medium: 0.12 };
const footDefaults = (S) => ({ footerLine: S.siteName || 'خواطر', copyright: '© {year} ' + (S.siteName || 'خواطر') + ' - جميع الحقوق محفوظة' });
function renderFooter(S) {
  const d = footDefaults(S), v = (k) => String(S[k] !== undefined ? S[k] : d[k]).trim(), c = document.getElementById('credit'), r = document.getElementById('copy');
  if (c) { c.textContent = v('footerLine').replace(/@/g, '\u200E@'); c.hidden = !c.textContent; }
  if (r) { r.textContent = v('copyright').replace(/\{year\}/g, new Date().getFullYear()).replace(/@/g, '\u200E@'); r.hidden = !r.textContent; }
  // لينك سياسة الخصوصية في الفوتر: بيتضاف مرة واحدة على كل صفحة بتحمّل common.js
  const row = document.getElementById('subLink');
  if (row && row.parentElement && !document.getElementById('privacyLink')) {
    const pa = document.createElement('a');
    pa.id = 'privacyLink';
    pa.href = new URL('privacy.html', document.baseURI || location.href).href;
    pa.textContent = 'سياسة الخصوصية';
    pa.style.cssText = 'color:var(--gold);font-family:var(--f-ui);font-size:13px;margin-inline-start:14px';
    row.parentElement.appendChild(pa);
  }
  if (row && row.parentElement && !document.getElementById('waChannel')) {
    const ca = document.createElement('a');
    ca.id = 'waChannel';
    ca.href = 'https://whatsapp.com/channel/0029Vb9Lnvu1CYoMaX3CC22C';
    ca.target = '_blank'; ca.rel = 'noopener';
    ca.textContent = 'قناة واتساب';
    ca.style.cssText = 'color:var(--gold);font-family:var(--f-ui);font-size:13px;margin-inline-start:14px';
    row.parentElement.appendChild(ca);
  }
}
// ---------- أماكن إعلانات أدسنس (مخفية تمامًا لحد ما تتفعّل من الإعدادات) ----------
function adsCfg() {
  const S = window.SITE_SET || {};
  const client = String(S.adsClient || '').trim();
  const slots = { top: String(S.adsSlotTop || '').trim(), post: String(S.adsSlotPost || '').trim(), list: String(S.adsSlotList || '').trim(), bottom: String(S.adsSlotBottom || '').trim() };
  return { ok: String(S.adsOn || '') === '1' && /^ca-pub-\d{10,}$/.test(client), client, slots };
}
function adsReady(key) {
  const c = adsCfg();
  if (!c.ok) return false;
  return key ? /^\d{6,}$/.test(c.slots[key] || '') : true;
}
function adsLoad() {
  const c = adsCfg();
  if (!c.ok || document.getElementById('adsbygoogle-js')) return;
  const sc = document.createElement('script');
  sc.id = 'adsbygoogle-js'; sc.async = true; sc.crossOrigin = 'anonymous';
  sc.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(c.client);
  document.head.appendChild(sc);
}
function adSlotHtml(key) {
  if (!adsReady(key)) return '';
  const c = adsCfg();
  return '<div class="ad-slot" data-ad="' + key + '" style="position:relative;margin:26px auto 6px;width:100%;max-width:720px;min-height:132px;overflow:hidden;text-align:center"><span style="position:absolute;top:0;inset-inline-start:4px;font-family:var(--f-ui);font-size:11px;color:var(--muted)">إعلان</span><ins class="adsbygoogle" data-kh-ad style="display:block;width:100%;min-height:110px" data-ad-client="' + esc(c.client) + '" data-ad-slot="' + esc(c.slots[key]) + '" data-ad-format="auto" data-full-width-responsive="true"></ins></div>';
}
function adsFill() {
  if (!adsReady()) return;
  adsLoad();
  document.querySelectorAll('ins.adsbygoogle[data-kh-ad]').forEach((el) => {
    if (el.dataset.khInit) return;
    el.dataset.khInit = '1';
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  });
}

// ---------- إشعار تحديث التطبيق (من الأدمن) ----------
const safeUrl = (u) => /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
function noticeData(S) {
  if (S.updOn !== '1') return null;
  const n = { title: String(S.updTitle || '').trim(), body: String(S.updBody || '').trim(), version: String(S.updVersion || '').trim(), url: safeUrl(S.updUrl), date: String(S.updDate || '').trim(), style: ['bar', 'popup', 'both'].includes(S.updStyle) ? S.updStyle : 'bar' };
  if (!n.title && !n.body) return null;
  let h = 0; const t = [n.version, n.title, n.body, n.date, n.url].join('|'); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  n.id = String(h); return n;
}
const noticeSeen = (k, id) => { try { return localStorage.getItem('khawater_upd_' + k) === id; } catch (e) { return false; } };
const noticeMark = (k, id) => { try { localStorage.setItem('khawater_upd_' + k, id); } catch (e) {} };
function noticeDate(d) { const t = Date.parse(d + 'T00:00:00'); return isNaN(t) ? d : fmtDate(t); }
function renderNotice(S) {
  const host = document.getElementById('upd'); if (host) host.innerHTML = '';
  document.querySelectorAll('.upd-ov').forEach(x => x.remove());
  const n = noticeData(S); if (!n) return;
  const head = (n.version ? 'تحديث جديد للتطبيق ' + n.version : 'تحديث جديد للتطبيق');
  if ((n.style === 'bar' || n.style === 'both') && host && !noticeSeen('bar', n.id)) {
    const bar = document.createElement('div'); bar.className = 'upd-bar'; bar.setAttribute('role', 'status');
    const msg = [head + (n.title ? ': ' + n.title : ''), n.body].filter(Boolean).join(' | ');
    const tr = document.createElement('div'); tr.className = 'upd-tr';
    const tk = document.createElement('div'); tk.className = 'upd-tk';
    for (let i = 0; i < 2; i++) { const sp = document.createElement('span'); sp.textContent = '✦  ' + msg + '  '; tk.appendChild(sp); }
    tr.appendChild(tk); bar.appendChild(tr);
    if (n.url) { const a = document.createElement('a'); a.href = n.url; a.target = '_blank'; a.rel = 'noopener'; a.className = 'upd-go'; a.textContent = 'تحميل'; bar.appendChild(a); }
    const x = document.createElement('button'); x.className = 'upd-x'; x.setAttribute('aria-label', 'إغلاق'); x.textContent = '×'; x.onclick = () => { noticeMark('bar', n.id); bar.remove(); }; bar.appendChild(x);
    host.appendChild(bar);
  }
  if ((n.style === 'popup' || n.style === 'both') && !noticeSeen('popup', n.id)) {
    const ov = document.createElement('div'); ov.className = 'upd-ov';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:41;display:grid;place-items:center;padding:16px';
    const bx = document.createElement('div'); bx.className = 'login'; bx.style.cssText = 'margin:0;width:100%;text-align:center'; bx.setAttribute('role', 'dialog'); bx.setAttribute('aria-modal', 'true');
    const mk = (tag, txt, css) => { const e = document.createElement(tag); e.textContent = txt; if (css) e.style.cssText = css; return e; };
    bx.appendChild(mk('div', '✦ ✦ ✦', 'color:var(--gold);letter-spacing:6px;font-size:16px'));
    bx.appendChild(mk('h2', n.title || head));
    const meta = [n.version ? 'الإصدار ' + n.version : '', n.date ? noticeDate(n.date) : ''].filter(Boolean).join(' | ');
    if (meta) bx.appendChild(mk('p', meta, 'font-family:var(--f-ui);font-size:13px;color:var(--muted);margin:0 0 8px'));
    if (n.body) bx.appendChild(mk('p', n.body, 'white-space:pre-line;margin:8px 0 14px'));
    const act = document.createElement('div'); act.className = 'actions'; act.style.justifyContent = 'center';
    if (n.url) { const a = mk('a', 'تحميل التحديث'); a.className = 'btn pri'; a.href = n.url; a.target = '_blank'; a.rel = 'noopener'; a.onclick = () => { noticeMark('popup', n.id); ov.remove(); }; act.appendChild(a); }
    const c = mk('button', 'تمام'); c.className = 'btn'; c.onclick = () => { noticeMark('popup', n.id); ov.remove(); }; act.appendChild(c);
    bx.appendChild(act); ov.appendChild(bx); document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target === ov) { noticeMark('popup', n.id); ov.remove(); } });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { noticeMark('popup', n.id); ov.remove(); document.removeEventListener('keydown', k); } });
    c.focus();
  }
}
function siteUrl() { return location.host + location.pathname.replace(/(index|admin)\.html$/, '').replace(/\/$/, ''); }
// صورة مشاركة مخصصة للبوست: لو الرابط شغال (ويسمح بـ CORS) بتتستخدم بدل الصورة المتولدة، وإلا بنرجع للمتولدة
function loadCustomImg(url) {
  return new Promise(res => { try { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im.naturalWidth > 0 ? im : null); im.onerror = () => res(null); im.src = url; setTimeout(() => res(null), 8000); } catch (e) { res(null); } });
}
async function renderCard(post, catName, siteName, themeKey, o) {
  o = o || {};
  if (post.shareImg && /^https:\/\//i.test(post.shareImg)) {
    const im = await loadCustomImg(post.shareImg);
    if (im) {
      const W = 1080, H = Math.max(600, Math.min(2400, Math.round(W * im.naturalHeight / im.naturalWidth))), c = document.createElement('canvas');
      c.width = W; c.height = H; c.getContext('2d').drawImage(im, 0, 0, W, H);
      try { c.toDataURL('image/png'); return c; } catch (e) {}
    }
  }
  const S0 = window.SITE_SET || {}, subNm = o.subName ? String(o.subName).trim() : '';
  const showSig = !o.noSignature || !!subNm, showWm = !o.noWatermark;
  const T = CARD_THEMES[themeKey] || CARD_THEMES.light;
  try { await Promise.all([document.fonts.load('700 60px Amiri', 'خواطر'), document.fonts.load('44px "Noto Naskh Arabic"', 'خواطر')]); } catch (e) {}
  const W = 1080, P = 110, maxW = W - P * 2;
  const cv = document.createElement('canvas'); let ctx = cv.getContext('2d');
  ctx.direction = 'rtl';
  const titleF = '700 70px Amiri, "Noto Naskh Arabic", serif', bodyF = '42px "Noto Naskh Arabic", Amiri, serif';
  ctx.font = titleF; const tl = wrapLines(ctx, post.title, maxW);
  ctx.font = bodyF; const PB = shownBody(post.title, post.body), bl = wrapLines(ctx, PB, maxW);
  const TL = 108, BL = 80;
  const H = Math.max(1080, 150 + 60 + 40 + tl.length * TL + 70 + bl.length * BL + (!showSig ? 130 : subNm ? 170 : 200));
  cv.width = W; cv.height = H; ctx = cv.getContext('2d'); ctx.direction = 'rtl';
  ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = T.frame; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.lineWidth = 1; ctx.strokeRect(54, 54, W - 108, H - 108);
  const center = bl.length <= 9 && PB.length < 420;
  let y = 150;
  ctx.textAlign = 'center'; ctx.fillStyle = T.frame; ctx.font = '30px "Noto Naskh Arabic", serif';
  ctx.fillText('✦  ✦  ✦', W / 2, y); y += 56;
  ctx.fillStyle = T.muted; ctx.font = '30px "Noto Naskh Arabic", serif'; ctx.fillText(catName, W / 2, y); y += 40;
  ctx.fillStyle = T.title; ctx.font = titleF; ctx.textBaseline = 'alphabetic';
  tl.forEach(l => { y += TL; ctx.fillText(l, W / 2, y - 24); });
  y += 34; ctx.strokeStyle = T.frame; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2 - 60, y); ctx.lineTo(W / 2 + 60, y); ctx.stroke(); y += 24;
  ctx.fillStyle = T.body; ctx.font = bodyF; ctx.textAlign = center ? 'center' : 'right';
  const bx = center ? W / 2 : W - P;
  bl.forEach(l => { y += BL; if (l) ctx.fillText(l, bx, y - 20); });
  if (showSig) {
    const S = S0, l1 = subNm || String(S.sigLine1 !== undefined ? S.sigLine1 : siteName).trim(), l2 = subNm ? '' : String(S.sigLine2 !== undefined ? S.sigLine2 : siteUrl()).trim();
    const fit = (t, tpl, size, min) => { let z = size; for (; z > min; z -= 2) { ctx.font = tpl.replace('#', z); if (ctx.measureText(t).width <= maxW) return t; } ctx.font = tpl.replace('#', min); if (ctx.measureText(t).width <= maxW) return t; let c = t; while (c.length > 1 && ctx.measureText(c + '…').width > maxW) c = c.slice(0, -1); return c + '…'; };
    ctx.textAlign = 'center';
    const dir = (t) => /[\u0600-\u06FF]/.test(t) ? 'rtl' : 'ltr', fx = (t) => t.replace(/@/g, '\u200E@');
    const y1 = l1 && l2 ? H - 128 : H - 96, y2 = l1 && l2 ? H - 74 : H - 96;
    if (l1) { ctx.fillStyle = T.title; const t = fit(l1, '700 #px Amiri, serif', 46, 26); ctx.direction = dir(t); ctx.fillText(fx(t), W / 2, y1); }
    if (l2) { ctx.fillStyle = T.muted; const t = fit(l2, '#px "Noto Naskh Arabic", serif', 26, 16); ctx.direction = dir(t); ctx.fillText(fx(t), W / 2, y2); }
    ctx.direction = 'inherit';
  }
  else { ctx.textAlign = 'center'; ctx.fillStyle = T.frame; ctx.font = '30px "Noto Naskh Arabic", serif'; ctx.fillText('✦  ✦  ✦', W / 2, H - 96); }
  if (showWm) {
    const S = S0, wt = String(S.wmText !== undefined ? S.wmText : siteName).trim(), wa = WM_ALPHA[S.wmLevel || 'light'];
    if (wt && wa) {
      ctx.save(); ctx.beginPath(); ctx.rect(62, 62, W - 124, H - 62 - 175); ctx.clip();
      ctx.globalAlpha = wa; ctx.fillStyle = T.body; ctx.font = '700 56px Amiri, "Noto Naskh Arabic", serif'; ctx.textAlign = 'center'; ctx.direction = /[\u0600-\u06FF]/.test(wt) ? 'rtl' : 'ltr';
      const tw = ctx.measureText(wt).width, sx = tw + 150, sy = 200, R = Math.hypot(W, H);
      ctx.translate(W / 2, (H - 175) / 2); ctx.rotate(-Math.PI / 6);
      for (let r = -Math.ceil(R / sy); r <= Math.ceil(R / sy); r++) for (let c = -Math.ceil(R / sx) - 1; c <= Math.ceil(R / sx) + 1; c++) ctx.fillText(wt, c * sx + (r % 2 ? sx / 2 : 0), r * sy);
      ctx.restore(); ctx.direction = 'rtl';
    }
  }
  return cv;
}
async function openShareImage(post, catName, siteName, opts) {
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.72);z-index:30;overflow:auto;padding:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px';
  ov.innerHTML = '<div class="actions" style="margin:0" id="shT"></div><img id="shI" alt="" style="width:auto;height:auto;max-width:min(100%,460px);max-height:calc(100vh - 200px);object-fit:contain;border-radius:10px;box-shadow:0 6px 30px #000"><div class="actions" style="margin:0"><button class="btn pri" id="shS">مشاركة</button><button class="btn" id="shD">تنزيل الصورة</button><button class="btn" id="shX">إغلاق</button></div>';
  document.body.appendChild(ov);
  let cv = null, key = 'light';
  opts = opts || {};
  // sub = الزائر عنده صلاحية يشيل اسم الموقع (من خطته). nb = الاسم متشال حاليًا
  const sub = !!(opts.noWatermark || opts.noSignature); let nb = sub;
  const draw = async (k) => {
    key = k; cv = await renderCard(post, catName, siteName, k, nb ? opts : Object.assign({}, opts, { noWatermark: false, noSignature: false })); $('#shI', ov).src = cv.toDataURL('image/png');
    ov.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('pri', b.dataset.t === k));
  };
  $('#shT', ov).innerHTML = Object.keys(CARD_THEMES).map(k => `<button class="btn" data-t="${k}">${CARD_THEMES[k].name}</button>`).join('') + `<button class="btn" id="shN">${sub ? '✓ بدون اسم الموقع' : '🔒 بدون اسم الموقع'}</button>`;
  $('#shN', ov).onclick = () => { if (sub) { nb = !nb; $('#shN', ov).textContent = (nb ? '✓ ' : '') + 'بدون اسم الموقع'; draw(key); } else { ov.remove(); codeDialog(); } };
  ov.querySelectorAll('[data-t]').forEach(b => b.onclick = () => draw(b.dataset.t));
  const blob = () => new Promise(r => cv.toBlob(r, 'image/png'));
  $('#shX', ov).onclick = () => ov.remove();
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  $('#shD', ov).onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(await blob()); a.download = 'khawater.png'; a.click(); };
  $('#shS', ov).onclick = async () => {
    const f = new File([await blob()], 'khawater.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: post.title }).catch(() => {});
    else { toast('المشاركة غير متاحة هنا، هتتنزل الصورة'); $('#shD', ov).click(); }
  };
  await draw('light');
}

// نافذة إدخال كود الاشتراك
function codeDialog() {
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:40;display:grid;place-items:center;padding:16px';
  ov.innerHTML = '<div class="login" style="margin:0;width:100%"><h2>تفعيل الاشتراك</h2><p class="ui" style="font-size:14px;color:var(--muted);margin:0">اكتب كود الاشتراك اللي وصلك. بيتحفظ على جهازك وبعدها كل الأقسام الحصرية بتفتح.</p><label>الكود</label><input id="cd" dir="ltr" autocomplete="off" placeholder="XXXX-XXXX" style="text-align:center;letter-spacing:2px"><div class="err" id="ce"></div><div class="actions"><button class="btn pri" id="co">تفعيل</button><button class="btn" id="cx">إلغاء</button></div>' + (waLink(window.SITE_SET) ? '<p class="ui" style="font-size:13px;color:var(--muted);margin:16px 0 0">معندكش كود؟ <a href="' + esc(waLink(window.SITE_SET)) + '" target="_blank" rel="noopener" style="color:var(--accent);font-weight:500">اطلبه على واتساب</a></p>' : '') + '</div>';
  document.body.appendChild(ov);
  $('#cx', ov).onclick = () => ov.remove();
  $('#co', ov).onclick = async () => {
    const e = $('#ce', ov); e.textContent = ''; $('#co', ov).disabled = true;
    try { await DB.redeem($('#cd', ov).value); toast('تم تفعيل الاشتراك'); setTimeout(() => location.reload(), 600); }
    catch (x) { e.textContent = x.message === 'anon-off' ? 'الاشتراك لسه مش متفعّل على الموقع.' : 'الكود غير صحيح أو موقوف أو منتهي.'; $('#co', ov).disabled = false; }
  };
  setTimeout(() => $('#cd', ov).focus(), 50);
}
function sponsorHtml(S) {
  if (!S || S.sponsorOn !== '1' || !S.sponsorName) return '';
  const url = /^https?:\/\//i.test(S.sponsorUrl || '') ? S.sponsorUrl : '';
  const img = /^https?:\/\//i.test(S.sponsorImage || '') ? `<img src="${esc(S.sponsorImage)}" alt="" class="spimg">` : '';
  const inner = `${img}<div><span class="sptag">برعاية</span><b>${esc(S.sponsorName)}</b>${S.sponsorText ? `<span class="sptx">${esc(S.sponsorText)}</span>` : ''}</div>`;
  return url ? `<a class="sponsor" href="${esc(url)}" target="_blank" rel="noopener sponsored">${inner}</a>` : `<div class="sponsor">${inner}</div>`;
}

// رابط واتساب لطلب كود اشتراك (الرقم والرسالة من إعدادات الموقع)
function waLink(S) {
  let p = String((S && S.contactPhone) || '').replace(/\D/g, '').replace(/^00/, '');
  if (p.length < 8) return '';
  return 'https://wa.me/' + p + '?text=' + encodeURIComponent((S && S.contactText) || '');
}

const readText = (p) => p.title + '\n\n' + shownBody(p.title, p.body);
// ============ قراءة الخاطرة بصوت ============
// 1) لو البوست ليه ملف صوتي: بيتشغل. 2) غير كده: صوت الجهاز (Web Speech) من غير أي سيرفر.
let LSN = null;
function stopListen() {
  if (LSN) { const s = LSN; LSN = null; s.stop(); return; }
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) {}
}
addEventListener('pagehide', () => { try { stopListen(); } catch (e) {} });
function speechChunks(t) {
  const out = [];
  String(t).split(/\n+/).forEach(par => {
    let cur = '';
    par.split(/(?<=[.!؟?،؛:])\s+/).forEach(sn => {
      while (sn.length > 170) { let k = sn.lastIndexOf(' ', 170); if (k < 60) k = 170; if (cur) { out.push(cur); cur = ''; } out.push(sn.slice(0, k).trim()); sn = sn.slice(k).trim(); }
      if ((cur + ' ' + sn).length > 170) { if (cur) out.push(cur); cur = sn; } else cur = (cur ? cur + ' ' : '') + sn;
    });
    if (cur.trim()) out.push(cur.trim());
  });
  return out.filter(x => x.trim());
}
const NO_AR = 'مفيش صوت عربي على جهازك. نزّله من: إعدادات الموبايل ‹ اللغة والإدخال ‹ تحويل النص إلى كلام ‹ تثبيت بيانات الصوت ‹ العربية. وبعدها جرّب تاني.';
// خريطة الملفات الصوتية المتولدة (audio/index.json) — بتتحمّل مرة واحدة. فشلها مش مشكلة: بنقرأ بصوت الجهاز.
let AUDIO_MAP = null, AUDIO_P = null;
function audioHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }
function loadAudioMap() {
  if (!AUDIO_P) AUDIO_P = fetch(new URL('audio/index.json', document.baseURI || location.href), { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(m => { AUDIO_MAP = m && typeof m === 'object' ? m : {}; });
  return AUDIO_P;
}
// اختيار الصوت (f نسائي = الافتراضي | m رجالي) محفوظ في الجهاز
const lsVoice = () => { try { return localStorage.getItem('khawater_voice') === 'm' ? 'm' : 'f'; } catch (e) { return 'f'; } };
function genAudioUrl(id, text) {
  if (!AUDIO_MAP || !/^[A-Za-z0-9_-]+$/.test(String(id || ''))) return '';
  const o = AUDIO_MAP[id], k = lsVoice(), h = audioHash(text);
  return o && typeof o === 'object' && o[k] === h ? new URL('audio/' + id + '.' + k + '.mp3', document.baseURI || location.href).href : '';
}
function genAudioBoth(id, text) { const o = AUDIO_MAP && AUDIO_MAP[id], h = audioHash(text); return !!(o && typeof o === 'object' && o.f === h && o.m === h); }
function listenInit(btn, getText, getAudio, pid) {
  if (!btn) return;
  const note = document.createElement('div'); note.className = 'lsnote'; note.hidden = true; note.setAttribute('role', 'status');
  btn.parentElement.insertAdjacentElement('afterend', note);
  const say = (t) => { note.textContent = t || ''; note.hidden = !t; };
  const reset = () => { btn.textContent = '🔊 استمع'; btn.setAttribute('aria-pressed', 'false'); };
  btn.setAttribute('aria-pressed', 'false');
  // زرار اختيار الصوت: بيظهر بس لما الصوتين موجودين للخاطرة دي
  const vb = document.createElement('button'); vb.type = 'button'; vb.className = 'btn'; vb.id = 'lv'; vb.hidden = true;
  const vlabel = () => { vb.textContent = lsVoice() === 'm' ? '🎙 الصوت: رجالي' : '🎙 الصوت: نسائي'; };
  vlabel(); btn.insertAdjacentElement('afterend', vb);
  vb.onclick = () => { try { localStorage.setItem('khawater_voice', lsVoice() === 'm' ? 'f' : 'm'); } catch (e) {} vlabel(); stopListen(); };
  loadAudioMap().then(() => { try { vb.hidden = !(btn.isConnected && pid && genAudioBoth(pid, getText())); } catch (e) {} });
  btn.onclick = () => {
    if (LSN) { stopListen(); return; }
    say('');
    const url = getAudio(), me = {};
    const done = () => { if (LSN === me) LSN = null; reset(); };
    if (url) {
      const a = new Audio(url); let fell = false;
      const fallback = () => { if (fell || LSN !== me) return; fell = true; try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {} LSN = null; deviceVoice(); };
      me.stop = () => { fell = true; try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {} done(); }; LSN = me;
      btn.textContent = '⏹ إيقاف'; btn.setAttribute('aria-pressed', 'true');
      a.onended = () => { fell = true; done(); }; a.onerror = fallback;
      const pr = a.play(); if (pr && pr.catch) pr.catch(fallback);
      return;
    }
    deviceVoice();
    function deviceVoice() {
      const me = {}; const done = () => { if (LSN === me) LSN = null; reset(); };
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') { say('متصفحك مش بيدعم القراءة بالصوت.'); return; }
    // كل الأصوات العربية المتاحة (ar-*) بالترتيب: مصري، بعدين أي حاجة. لو مفيش ولا واحد نجرب اللغة بس قبل ما نعلن الفشل
    const vs = speechSynthesis.getVoices() || [], ar = vs.filter(v => /^ar([-_]|$)/i.test(v.lang));
    ar.sort((x, y) => (/^ar[-_]EG/i.test(y.lang) ? 1 : 0) - (/^ar[-_]EG/i.test(x.lang) ? 1 : 0) || (y.localService ? 1 : 0) - (x.localService ? 1 : 0));
    const cands = ar.length ? ar.slice() : [null];
    const parts = speechChunks(getText()); let i = 0, started = false, ci = 0, wd = null;
    me.stop = () => { clearTimeout(wd); try { speechSynthesis.cancel(); } catch (e) {} done(); }; LSN = me;
    btn.textContent = '⏹ إيقاف'; btn.setAttribute('aria-pressed', 'true');
    const fail = (msg) => { if (LSN !== me) return; me.stop(); say(msg); };
    const failNoVoice = () => fail(NO_AR);
    // لو الصوت الحالي فشل قبل ما يبدأ: جرّب اللي بعده
    const retryOrFail = () => { if (started) { fail('توقفت القراءة.'); return; } try { speechSynthesis.cancel(); } catch (e) {} if (++ci < cands.length) { i = 0; setTimeout(next, 60); } else failNoVoice(); };
    const next = () => {
      if (LSN !== me) return;
      if (i >= parts.length) { clearTimeout(wd); done(); return; }
      const v = cands[ci], u = new SpeechSynthesisUtterance(parts[i++]);
      u.lang = v ? v.lang.replace('_', '-') : 'ar-SA'; if (v) u.voice = v; u.rate = 0.92;
      u.onstart = () => { started = true; clearTimeout(wd); };
      u.onend = next;
      u.onerror = (e) => { if (e.error === 'interrupted' || e.error === 'canceled') return; retryOrFail(); };
      if (!started) { clearTimeout(wd); wd = setTimeout(() => { if (LSN === me && !started) retryOrFail(); }, 4000); }
      speechSynthesis.speak(u);
    };
    try { speechSynthesis.cancel(); } catch (e) {}
    setTimeout(next, 60);
    }
  };
}

// ============ ابعت خاطرتك + اشتراك الإيميل ============
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const cool = (k, ms) => { try { return Date.now() - (+localStorage.getItem(k) || 0) < ms; } catch (e) { return false; } };
const markCool = (k) => { try { localStorage.setItem(k, String(Date.now())); } catch (e) {} };
function sendDialog() {
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = '<div class="login"><h2>ابعت خاطرتك</h2><p>اكتب خاطرتك وهتوصلنا. مش بتتنشر غير بعد ما نراجعها ونوافق عليها.</p><label>اسمك (هيظهر تحت الخاطرة)</label><input id="sn" maxlength="60"><label>الخاطرة (٢٠ حرف على الأقل)</label><textarea id="st" maxlength="3000"></textarea><label>إيميلك (اختياري، للتواصل معاك فقط ومش بيظهر)</label><input id="se" type="email" dir="ltr" maxlength="120"><input id="shh" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="err" id="sr"></div><div class="actions"><button class="btn pri" id="sg">إرسال</button><button class="btn" id="sx">إلغاء</button></div></div>';
  document.body.appendChild(ov);
  const $$ = (s) => ov.querySelector(s); $$('#sx').onclick = () => ov.remove();
  $$('#sg').onclick = async () => {
    const n = $$('#sn').value.trim(), t = $$('#st').value.trim(), e = $$('#se').value.trim().toLowerCase(), er = $$('#sr'); er.textContent = '';
    if (!n) { er.textContent = 'اكتب اسمك.'; return; }
    if (t.length < 20) { er.textContent = 'الخاطرة قصيرة جدا (٢٠ حرف على الأقل).'; return; }
    if (e && (!EMAIL_RE.test(e) || e.length > 120)) { er.textContent = 'الإيميل غير صحيح.'; return; }
    if (cool('khawater_sub_t', 600000)) { er.textContent = 'ابعت خاطرة واحدة كل ١٠ دقايق. جرب بعد شوية.'; return; }
    $$('#sg').disabled = true;
    if ($$("#shh").value) { ov.remove(); toast('وصلتنا خاطرتك، شكرا ليك'); return; }
    try { await DB.submit({ name: n, text: t, email: e }); markCool('khawater_sub_t'); ov.remove(); toast('وصلتنا خاطرتك، شكرا ليك'); }
    catch (x) { er.textContent = (x && x.message === 'pending') ? 'عندك خاطرة قيد المراجعة بالفعل. استنى موافقتنا وبعدها ابعت تانية.' : 'تعذر الإرسال دلوقتي. جرب بعد شوية.'; $$('#sg').disabled = false; }
  };
  setTimeout(() => $$('#sn').focus(), 50);
}
(function () {
  const sl = document.getElementById('sendLink'); if (sl) sl.onclick = sendDialog;
  const sb = document.getElementById('sendBtn'); if (sb) sb.onclick = sendDialog;
  const f = document.getElementById('emailForm'); if (!f) return;
  const m = document.getElementById('emM'), say = (t, bad) => { m.textContent = t; m.style.color = bad ? 'var(--danger)' : 'var(--accent)'; };
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const e = document.getElementById('emE').value.trim().toLowerCase();
    if (!EMAIL_RE.test(e) || e.length > 120) { say('اكتب إيميل صحيح.', 1); return; }
    if (document.getElementById('emH').value) { say('تم الاشتراك، شكرا ليك.'); return; }
    if (cool('khawater_em_t', 60000)) { say('استنى دقيقة وجرب تاني.', 1); return; }
    const b = document.getElementById('emB'); b.disabled = true;
    try { await DB.subscribe(e); markCool('khawater_em_t'); say('تم الاشتراك، شكرا ليك.'); document.getElementById('emE').value = ''; }
    catch (x) { say('الإيميل ده مسجل قبل كده، أو تعذر الاشتراك دلوقتي.', 1); }
    b.disabled = false;
  });
})();
