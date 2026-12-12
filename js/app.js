// رابط تحميل التطبيق: بيتقرا من إعدادات الموقع (downloadUrl)، وده الرابط الاحتياطي لو الخانة فاضية.
const DOWNLOAD_FALLBACK = 'app/khawater.apk';
let CATS = [], POSTS = [], SET = {}, VIEWS = {}, MP = null, PERMS = { vip: false, noWatermark: false, noSignature: false, download: true, subName: false };
// المفضلة: محفوظة على الجهاز بس
const favs = () => { try { return JSON.parse(localStorage.getItem('khawater_favs')) || []; } catch (e) { return []; } };
const isFav = (id) => favs().includes(id);
function toggleFav(id) { let f = favs(); f = f.includes(id) ? f.filter(x => x !== id) : [id, ...f]; localStorage.setItem('khawater_favs', JSON.stringify(f.slice(0, 500))); return f.includes(id); }
const MEMBER = () => !!(MP && MP.kind === 'member');
function upsellHtml() { const w = waLink(SET); return `<p class="upsell">${MEMBER() ? 'حفظ البوست كصورة مش في خطة اشتراكك.' : 'حفظ البوست كصورة للمشتركين.'} ${w ? `<a href="${esc(w)}" target="_blank" rel="noopener">اطلب كود الاشتراك على واتساب</a>` : ''}${MEMBER() ? '' : ' <a id="upb" style="cursor:pointer">عندي كود</a>'}</p>`; }
const ENDED = () => !!localStorage.getItem('khawater_code');
const isEx = (id) => !!(CATS.find(c => c.id === id) || {}).exclusive;
// «من المستخدمين» بقى قسم حقيقي في قاعدة البيانات (id = users) وبيختاره من محرر البوست في لوحة الأدمن،
// وكمان أي خاطرة قارئ عليها author بتفضل تظهر فيه زي الأول (الفلتر القديم شغال).
// الشيب بتاعه ثابت تحت في الأول، فمش بيتكرر جوه شريط الأقسام.
const USERS_ID = 'users', USERS_NAME = 'من المستخدمين';
const isUsersCat = (id) => String(id == null ? '' : id) === USERS_ID;
const catName = (id) => isUsersCat(id) ? USERS_NAME : ((CATS.find(c => c.id === id) || {}).name || 'بدون قسم');
// رابط القسم: «من المستخدمين» ليه صفحته الخاصة /users/ مش /c/users/
const catHref = (id) => isUsersCat(id) ? '#/users' : '#/c/' + id;
// بوستات «من المستخدمين»: أي بوست في قسم users + أي خاطرة قارئ عليها author
const fromUsers = (p) => !!p && (isUsersCat(p.categoryId) || !!String(p.author || '').trim());
const userPosts = () => POSTS.filter(fromUsers);
function card(p) {
  const ex = shownBody(p.title, p.body).replace(/\s+/g, ' ').slice(0, 160);
  return `<a class="card" href="${esc(L('#/p/' + p.id))}"><button class="fav ${isFav(p.id) ? 'on' : ''}" data-f="${esc(p.id)}" aria-label="المفضلة">${isFav(p.id) ? '♥' : '♡'}</button>${coverHtml(p.cover)}<div class="in"><span class="tag">${p.locked ? '🔒 ' : ''}${esc(catName(p.categoryId))}</span><h3>${esc(p.title)}</h3><p>${esc(ex)}</p><div class="meta">${p.author ? `✍ ${esc(p.author)} | ` : ''}<bdi>${fmtDate(p.createdAt)}</bdi>${VIEWS[p.id] ? ` | <bdi>${nAr(VIEWS[p.id])} مشاهدة</bdi>` : ''}</div></div></a>`;
}
const catCount = (id) => POSTS.filter(p => p.categoryId === id).length;
// الإعلانات: أعلى الرئيسية، وبعد أول فقرة في الخاطرة، وكل ٥ بوستات، وقبل الفوتر
function gridWithAds(list) {
  if (!adsReady('list')) return `<div class="grid">${list.map(card).join('')}</div>`;
  let out = '';
  for (let i = 0; i < list.length; i += 5) {
    out += `<div class="grid">${list.slice(i, i + 5).map(card).join('')}</div>`;
    if (i + 5 < list.length) out += adSlotHtml('list');
  }
  return out;
}
function adAfterFirst(html, key) {
  const ad = adSlotHtml(key);
  if (!ad || html.indexOf('</p>') < 0) return html;
  return html.replace('</p>', '</p>' + ad);
}
function adsDecorate() {
  if (!adsReady()) return;
  const host = $('#app'); if (!host) return;
  if (!curRoute()) { const t = adSlotHtml('top'); if (t) { const w = document.createElement('div'); w.innerHTML = t; host.insertBefore(w.firstElementChild, host.firstChild); } }
  const b = adSlotHtml('bottom');
  if (b) { const w2 = document.createElement('div'); w2.innerHTML = b; host.appendChild(w2.firstElementChild); }
  adsFill();
}
function chips(active) {
  const ch = (k, href, txt) => `<a class="chip ${active === k ? 'on' : ''}" href="${esc(L(href))}">${txt}</a>`;
  $('#chips').innerHTML = `<a class="chip ${!active ? 'on' : ''}" href="${L('#/')}">الكل</a>` + ch('latest', '#/latest', 'أحدث') + ch('top', '#/top', 'الأكثر قراءة') + ch('users', '#/users', 'من المستخدمين') +
    CATS.filter(c => !isUsersCat(c.id)).map(c => ch(c.id, '#/c/' + c.id, (c.exclusive ? '🔒 ' : '') + esc(c.name) + `<span class="cn">${nAr(catCount(c.id))}</span>`)).join('') +
    ch('fav', '#/fav', '♥ المفضلة') + ch('about', '#/about', 'من نحن');
}
// بوستات مشابهة: ٣ من نفس القسم (الأحدث أولا)، ولو أقل من ٣ نكمل بأحدث بوستات الموقع
// ---------- تنقل نضيف: كل صفحة ليها رابط حقيقي (/about/ /c/<id>/ /p/<id>/ ...) من غير # ومن غير reload ----------
const CLEAN = /^https?:/.test(location.protocol);
const ROUTE_RE = /^(?:(p|c)\/([^/]+)|(about|latest|top|fav|users))$/;
const BASE = CLEAN ? location.origin + location.pathname.replace(/(\/(?:p|c)\/[^/]*\/?|\/(?:about|latest|top|fav|users)\/?)?(index\.html)?$/, '').replace(/\/?$/, '/') : '';
// '#/p/x' أو 'p/x' → رابط نضيف (والرئيسية = BASE)
function urlFor(route) {
  route = String(route).replace(/^#\/?/, '').replace(/\/$/, '');
  return route && ROUTE_RE.test(route) ? BASE + route + '/' : BASE;
}
const L = (hash) => CLEAN ? urlFor(hash) : hash;
// الصفحة الحالية: من الـ hash (رابط قديم) أو من المسار
function curRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  if (h) return h;
  if (!CLEAN) return '';
  const rel = location.pathname.slice(new URL(BASE).pathname.length).replace(/index\.html$/, '').replace(/\/$/, '');
  return ROUTE_RE.test(rel) ? rel : '';
}
let LAST = '';
function go(force) { if (!force && LAST === location.href) return; LAST = location.href; route(); adsDecorate(); }
function initNav() {
  if (CLEAN) {
    // لازم الـ base يكون مطلق، عشان بعد pushState أي مسار نسبي (صور وغيره) يفضل شغال
    let b = document.querySelector('base'); if (!b) { b = document.createElement('base'); document.head.prepend(b); } b.href = BASE;
    // رابط قديم #/...: ننضفه في الشريط من غير reload
    if (location.hash) { const r = location.hash.replace(/^#\/?/, '').replace(/\/$/, ''); if (!r || ROUTE_RE.test(r)) history.replaceState(null, '', urlFor(r)); }
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank') return;
      let u; try { u = new URL(a.href); } catch (x) { return; }
      if (u.origin !== location.origin) return;
      let r = null;
      if (u.hash.indexOf('#/') === 0 || u.hash === '#') r = u.hash.replace(/^#\/?/, '').replace(/\/$/, '');
      else if (u.pathname.indexOf(new URL(BASE).pathname) === 0) { const rel = u.pathname.slice(new URL(BASE).pathname.length).replace(/index\.html$/, '').replace(/\/$/, ''); if (!rel || ROUTE_RE.test(rel)) r = rel; }
      if (r === null || (r && !ROUTE_RE.test(r))) return;
      e.preventDefault(); history.pushState(null, '', urlFor(r)); go(true);
    });
    addEventListener('popstate', () => go());
  }
  addEventListener('hashchange', () => go());
  go(true);
}
// رابط حقيقي للبوست (للمشاركة)
function postUrl(id) { return CLEAN ? BASE + 'p/' + encodeURIComponent(id) + '/' : location.href; }
function relatedHtml(p) {
  let r = POSTS.filter(x => x.id !== p.id && x.categoryId === p.categoryId).slice(0, 3);
  if (r.length < 3) r = r.concat(POSTS.filter(x => x.id !== p.id && !r.includes(x)).slice(0, 3 - r.length));
  return r.length ? `<section class="rel"><h2>اقرأ كمان</h2><div class="grid">${r.map(card).join('')}</div></section>` : '';
}
// ---------- تطبيق خواطر: شريط التحميل وقسم التحميل ----------
function dlHref() {
  const u = String((SET && SET.downloadUrl) || '').trim() || DOWNLOAD_FALLBACK;
  try { return new URL(u, location.href).href; } catch (e) { return u; }
}
function dlStyles() {
  if (document.getElementById('dl-css')) return;
  const st = document.createElement('style');
  st.id = 'dl-css';
  st.textContent = [
    '.dlbar{background:#1F5C4D;color:#F8F2E6;font-family:var(--f-ui);padding:10px 0}',
    '.dlbar .wrap{display:flex;align-items:center;gap:10px}',
    '.dlbar-tile{flex:none;width:30px;height:30px;border-radius:8px;background:#F8F2E6;display:flex;align-items:center;justify-content:center}',
    '.dlbar-ic{width:24px;height:24px;display:block;border-radius:6px}',
    '.dlbar-t{flex:1;font-size:12.5px;line-height:1.55}',
    '.dlbar-btn{flex:none;background:#F8F2E6;color:#1F5C4D;border:0;border-radius:9px;padding:7px 14px;font-family:var(--f-ui);font-size:12.5px;font-weight:600;text-decoration:none}',
    '.dlbar-x{flex:none;background:none;border:0;color:#F8F2E6;font-size:14px;opacity:.8;padding:2px 4px;cursor:pointer;line-height:1}',
    '.dl{max-width:720px;margin:30px auto 8px;padding:26px 20px 22px;border:1px solid var(--line);border-radius:18px;background:var(--card);text-align:center}',
    '.dl h2{font-family:var(--f-head);font-size:28px;line-height:1.5;margin:0 0 6px;color:var(--accent)}',
    '.dl p{font-family:var(--f-ui);font-size:13.5px;color:var(--muted);margin:0 0 18px;line-height:1.9}',
    '.dl-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}',
    '.dl-btn{display:inline-block;font-family:var(--f-ui);font-size:15px;padding:12px 30px;border-radius:12px;background:var(--accent);color:var(--accent-ink);text-decoration:none;font-weight:600}',
    '.dl-note{display:block;margin-top:12px;font-family:var(--f-ui);font-size:11.5px;color:var(--muted)}'
  ].join('');
  document.head.appendChild(st);
}
function dlIconUrl() {
  try { return new URL('img/icon.svg', location.href).href; } catch (e) { return 'img/icon.svg'; }
}
function dlBarHtml() {
  if (!/Android/i.test(navigator.userAgent) || /iPhone|iPad|iPod/i.test(navigator.userAgent)) return '';
  try { if (localStorage.getItem('khawater_dlbar') === '1') return ''; } catch (e) {}
  return '<div class="dlbar"><div class="wrap"><span class="dlbar-tile"><img class="dlbar-ic" src="' + dlIconUrl() + '" alt=""></span><span class="dlbar-t">تطبيق خواطر بقى على أندرويد</span><a class="dlbar-btn" href="' + esc(dlHref()) + '">تحميل</a><button class="dlbar-x" type="button" aria-label="إغلاق">✕</button></div></div>';
}
function dlSectionHtml() {
  return '<section class="dl"><h2>حمّل تطبيق خواطر</h2><p>كل الخواطر في جيبك، وإشعار أول ما تنزل خاطرة جديدة.<br>قراءة مريحة، ومفضلة محفوظة على جهازك.</p><div class="dl-row"><a class="dl-btn" href="' + esc(dlHref()) + '">تحميل التطبيق</a></div><span class="dl-note">أندرويد · مجاني</span></section>';
}
function route() {
  const h = curRoute();
  let [t, id] = h.split('/'); try { if (id) id = decodeURIComponent(id); } catch (e) {}
  // /c/users/ هو نفس صفحة /users/، بنحوّله عشان القسم يبقى ليه رابط واحد بس
  if (t === 'c' && isUsersCat(id)) { t = 'users'; id = undefined; try { history.replaceState(null, '', urlFor('users')); } catch (e) {} }
  const app = $('#app'); window.scrollTo(0, 0); stopListen();
  if (t === 'p') {
    const p = POSTS.find(x => x.id === id); chips(p && p.categoryId);
    if (!p) { app.innerHTML = '<div class="empty">المنشور غير موجود.<br><a class="back" href="' + esc(L('#/')) + '">← الرئيسية</a></div>'; return; }
    document.title = p.title + ' | ' + SET.siteName;
    app.innerHTML = `<article class="post"><a class="back" href="${esc(L(catHref(p.categoryId)))}">← ${esc(catName(p.categoryId))}</a>${coverHtml(p.cover)}<span class="tag">${esc(catName(p.categoryId))} | <bdi>${fmtDate(p.createdAt)}</bdi> | <bdi><span id="vc">${nAr(VIEWS[p.id])}</span> مشاهدة</bdi></span><h1>${esc(p.title)}</h1>${p.author ? `<div class="by" style="font-family:var(--f-ui);font-size:14px;color:var(--muted);margin:2px 0 0">✍ بقلم <b style="color:var(--accent);font-weight:500">${esc(p.author)}</b></div>` : ''}<div class="orn">✦ ✦ ✦</div><div class="body" id="bd">${p.locked ? '<p class="ui" style="color:var(--muted)">...</p>' : adAfterFirst(paragraphs(shownBody(p.title, p.body)), 'post')}</div>
    <div class="actions"><button class="btn pri" id="cp">نسخ النص</button>${PERMS.download ? '<button class="btn" id="im">حفظ كصورة</button>' : ''}<button class="btn" id="sh">مشاركة الرابط</button><button class="btn" id="ls">🔊 استمع</button><button class="btn" id="fv">${isFav(p.id) ? '♥ في المفضلة' : '♡ أضف للمفضلة'}</button></div>${PERMS.download ? '' : upsellHtml()}${sponsorHtml(SET)}</article>${relatedHtml(p)}`;
    let full = p;
    listenInit($('#ls'), () => readText(full), () => full.audio || (DB.vipAudio || {})[p.id] || (full.locked ? '' : genAudioUrl(p.id, readText(full))), p.id);
    $('#fv').onclick = () => { $('#fv').textContent = toggleFav(p.id) ? '♥ في المفضلة' : '♡ أضف للمفضلة'; };
    if ($('#im')) $('#im').onclick = () => openShareImage(full, catName(p.categoryId), SET.siteName, { noWatermark: PERMS.noWatermark, noSignature: PERMS.noSignature, subName: PERMS.subName ? subDisplayName(MP) : '' });
    { const ub = $('#upb'); if (ub) ub.onclick = codeDialog; }
    if (p.locked) {
      $('.actions', app).hidden = true;
      DB.vipBody(p.id).then(b => { full = Object.assign({}, p, { body: b, locked: false }); $('#bd').innerHTML = paragraphs(shownBody(p.title, b)); $('.actions', app).hidden = false; })
        .catch(() => { $('#bd').innerHTML = '<div class="lockbox"><div class="lk">🔒</div><b>' + (MEMBER() ? 'خطتك لا تشمل الأقسام الحصرية' : ENDED() ? 'انتهى اشتراكك' : 'محتوى حصري للمشتركين') + '</b><p>' + (MEMBER() ? 'اطلب ترقية اشتراكك عشان تقرأ الخاطرة كاملة.' : ENDED() ? 'جدّد اشتراكك أو اكتب كود جديد عشان تكمل قراءة الأقسام الحصرية.' : 'اكتب كود الاشتراك عشان تقرأ الخاطرة كاملة.') + '</p><button class="btn pri" id="lkb">' + (ENDED() || MEMBER() ? 'كود جديد' : 'عندي كود') + '</button>' + ((ENDED() || MEMBER()) && waLink(SET) ? ' <a class="btn" href="' + esc(waLink(SET)) + '" target="_blank" rel="noopener">جدّد على واتساب</a>' : '') + '</div>'; $('#lkb').onclick = codeDialog; });
    }
    // مشاهدة واحدة لكل زائر لكل بوست في الجلسة الواحدة (تتصفر لما يقفل المتصفح)
    // مشاهدة واحدة لكل جهاز لكل بوست (زي التطبيق): علامة دائمة في localStorage، مش لكل تاب
    const k = 'kv_' + p.id;
    let seen = false;
    try { seen = !!localStorage.getItem(k); if (!seen) localStorage.setItem(k, '1'); }
    catch (e) { try { seen = !!sessionStorage.getItem(k); if (!seen) sessionStorage.setItem(k, '1'); } catch (e2) {} }
    if (!seen) DB.hit(p.id).then(n => { VIEWS[p.id] = n; const e = $('#vc'); if (e) e.textContent = nAr(n); }).catch(() => {});
    const txt = () => readText(full);
    $('#cp').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(txt()) : Promise.reject()).then(() => toast('تم النسخ'), () => toast('تعذر النسخ')); };
    $('#sh').onclick = () => navigator.share ? navigator.share({ title: p.title, text: txt(), url: postUrl(p.id) }).catch(() => {}) : (navigator.clipboard && navigator.clipboard.writeText(postUrl(p.id)), toast('تم نسخ الرابط'));
    return;
  }
  if (t === 'latest' || t === 'top' || t === 'fav' || t === 'users' || t === 'about') {
    chips(t); document.title = ({ latest: 'أحدث البوستات', top: 'الأكثر قراءة', fav: 'المفضلة', users: 'من المستخدمين', about: 'من نحن' })[t] + ' | ' + SET.siteName;
    if (t === 'about') {
      const w = waLink(SET);
      app.innerHTML = `<section class="hero"><h1>من نحن</h1><div class="orn">✦ ✦ ✦</div></section><article class="post" style="padding-top:6px"><div class="body">${paragraphs(SET.about || 'خواطر مساحة هادئة للكلمات الطيبة، من القلب إلى القلب.')}</div><div class="actions"><a class="btn pri" href="https://whatsapp.com/channel/0029Vb9Lnvu1CYoMaX3CC22C" target="_blank" rel="noopener">تابعنا على واتساب</a>${w ? `<a class="btn" href="${esc(w)}" target="_blank" rel="noopener">تواصل معنا على واتساب</a>` : ''}</div>${sponsorHtml(SET)}</article>`;
      return;
    }
    const f = favs();
    const ranked = POSTS.filter(p => VIEWS[p.id] > 0).sort((a, b) => (VIEWS[b.id] - VIEWS[a.id]) || (b.createdAt - a.createdAt)).slice(0, 20);
    const noData = t === 'top' && !ranked.length;
    const list = t === 'latest' ? POSTS.slice(0, 20) : t === 'top' ? (noData ? POSTS.slice(0, 20) : ranked) : t === 'users' ? userPosts() : POSTS.filter(p => f.includes(p.id));
    const head = t === 'top' ? `<h1>الأكثر قراءة</h1><p>${noData ? 'لسه مفيش مشاهدات كفاية، دي أحدث البوستات لحد ما الأرقام تتجمع' : 'أعلى ' + nAr(list.length) + ' بوست من حيث المشاهدات'}</p>` : t === 'latest' ? `<h1>أحدث البوستات</h1><p>آخر ${list.length} منشور</p>` : t === 'users' ? `<h1>من المستخدمين</h1><p>${list.length ? nAr(list.length) + ' خاطرة وصلتنا من القراء' : 'الخواطر اللي بتوصلنا من القراء'}</p>` : `<h1>المفضلة</h1><p>${list.length} محفوظ على جهازك</p>`;
    app.innerHTML = `<section class="hero">${head}<div class="orn">✦ ✦ ✦</div></section>` + (list.length ? `${gridWithAds(list)}` : `<div class="empty">${t === 'fav' ? 'لسه مفيش بوستات في المفضلة.<br>دوس على ♡ في أي بوست.' : t === 'users' ? 'لسه مفيش خواطر من المستخدمين. أول خاطرة توصلنا وتتوافق هتظهر هنا.' : 'لا توجد منشورات بعد.'}</div>`);
    return;
  }
  const cid = t === 'c' ? id : null; chips(cid); document.title = cid ? catName(cid) + ' | ' + SET.siteName : SET.siteName;
  const list = cid ? POSTS.filter(p => p.categoryId === cid) : POSTS;
  const head = cid ? `<h1>${esc(catName(cid))}</h1><p>${nAr(catCount(cid))} منشور</p>` : `<h1>${esc(SET.tagline || SET.siteName)}</h1>`;
  const isHome = !cid;
  if (isHome) dlStyles();
  app.innerHTML = (isHome ? dlBarHtml() : '') + `<section class="hero">${head}<div class="orn">✦ ✦ ✦</div></section>` +
    sponsorHtml(SET) + (list.length ? `${gridWithAds(list)}` : '<div class="empty">لا توجد منشورات في هذا القسم بعد.</div>') + (isHome ? dlSectionHtml() : '');
  const dlx = app.querySelector('.dlbar-x');
  if (dlx) dlx.onclick = () => { try { localStorage.setItem('khawater_dlbar', '1'); } catch (e) {} const b = app.querySelector('.dlbar'); if (b) b.remove(); };
}
(async function () {
  $('#themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾';
  try {
    [SET, CATS, POSTS, VIEWS, MP] = await Promise.all([DB.settings(), DB.categories(), DB.posts(), DB.views(), DB.myPlan()]);
    PERMS = planPerms(MP, SET);
  } catch (e) { $('#app').innerHTML = '<div class="empty">تعذر تحميل البيانات. تأكد من إعدادات فايربيز.</div>'; return; }
  $('#siteName').textContent = SET.siteName; $('#about').textContent = (SET.about || '').length > 110 ? SET.about.slice(0, 110).replace(/\s+\S*$/, '') + '…' : (SET.about || ''); window.SITE_SET = SET; renderFooter(SET); renderNotice(SET); { const w = $('#waLink'), l = waLink(SET); if (w && l) { w.href = l; w.hidden = false; } } { const v = MP && MP.kind !== 'free'; if (v && $('#waLink')) $('#waLink').hidden = true; const f = $('#subLink'); if (f) { f.textContent = v ? 'اشتراكك مفعّل ✓' : (ENDED() ? 'انتهى اشتراكك، جدّد' : 'تفعيل الاشتراك'); if (!v) f.onclick = codeDialog; } }
  $('#app').addEventListener('click', (e) => {
    const b = e.target.closest('.fav'); if (!b) return; e.preventDefault(); e.stopPropagation();
    const on = toggleFav(b.dataset.f); b.classList.toggle('on', on); b.textContent = on ? '♥' : '♡';
    if (curRoute() === 'fav') route();
  });
  initNav();
})();
