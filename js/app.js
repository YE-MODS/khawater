let CATS = [], POSTS = [], SET = {}, VIEWS = {}, SUB = false;
const isEx = (id) => !!(CATS.find(c => c.id === id) || {}).exclusive;
const catName = (id) => (CATS.find(c => c.id === id) || {}).name || 'بدون قسم';
function card(p) {
  const ex = p.body.replace(/\s+/g, ' ').slice(0, 160);
  return `<a class="card" href="#/p/${esc(p.id)}">${coverHtml(p.cover)}<div class="in"><span class="tag">${p.locked ? '🔒 ' : ''}${esc(catName(p.categoryId))}</span><h3>${esc(p.title)}</h3><p>${esc(ex)}</p><div class="meta"><bdi>${fmtDate(p.createdAt)}</bdi>${VIEWS[p.id] ? ` | <bdi>${nAr(VIEWS[p.id])} مشاهدة</bdi>` : ''}</div></div></a>`;
}
function chips(active) {
  $('#chips').innerHTML = `<a class="chip ${!active ? 'on' : ''}" href="#/">الكل</a>` +
    CATS.map(c => `<a class="chip ${active === c.id ? 'on' : ''}" href="#/c/${esc(c.id)}">${c.exclusive ? '🔒 ' : ''}${esc(c.name)}</a>`).join('');
}
function route() {
  const h = location.hash.replace(/^#\/?/, ''), [t, id] = h.split('/');
  const app = $('#app'); window.scrollTo(0, 0);
  if (t === 'p') {
    const p = POSTS.find(x => x.id === id); chips(p && p.categoryId);
    if (!p) { app.innerHTML = '<div class="empty">المنشور غير موجود.<br><a class="back" href="#/">← الرئيسية</a></div>'; return; }
    document.title = p.title + ' | ' + SET.siteName;
    app.innerHTML = `<article class="post"><a class="back" href="#/c/${esc(p.categoryId)}">← ${esc(catName(p.categoryId))}</a>${coverHtml(p.cover)}<span class="tag">${esc(catName(p.categoryId))} | <bdi>${fmtDate(p.createdAt)}</bdi> | <bdi><span id="vc">${nAr(VIEWS[p.id])}</span> مشاهدة</bdi></span><h1>${esc(p.title)}</h1><div class="orn">✦ ✦ ✦</div><div class="body" id="bd">${p.locked ? '<p class="ui" style="color:var(--muted)">...</p>' : paragraphs(p.body)}</div>
    <div class="actions"><button class="btn pri" id="cp">نسخ النص</button><button class="btn" id="im">حفظ كصورة</button><button class="btn" id="sh">مشاركة الرابط</button></div>${sponsorHtml(SET)}</article>`;
    let full = p;
    $('#im').onclick = () => openShareImage(full, catName(p.categoryId), SET.siteName, SUB);
    if (p.locked) {
      $('.actions', app).hidden = true;
      DB.vipBody(p.id).then(b => { full = Object.assign({}, p, { body: b, locked: false }); $('#bd').innerHTML = paragraphs(b); $('.actions', app).hidden = false; SUB = true; })
        .catch(() => { $('#bd').innerHTML = '<div class="lockbox"><div class="lk">🔒</div><b>محتوى حصري للمشتركين</b><p>اكتب كود الاشتراك عشان تقرأ الخاطرة كاملة.</p><button class="btn pri" id="lkb">عندي كود</button></div>'; $('#lkb').onclick = codeDialog; });
    }
    // مشاهدة واحدة لكل زائر لكل بوست في اليوم
    const k = 'kv_' + p.id, day = new Date().toDateString();
    if (localStorage.getItem(k) !== day) {
      localStorage.setItem(k, day);
      DB.hit(p.id).then(n => { VIEWS[p.id] = n; const e = $('#vc'); if (e) e.textContent = nAr(n); }).catch(() => localStorage.removeItem(k));
    }
    const txt = () => full.title + '\n\n' + full.body;
    $('#cp').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(txt()) : Promise.reject()).then(() => toast('تم النسخ'), () => toast('تعذر النسخ')); };
    $('#sh').onclick = () => navigator.share ? navigator.share({ title: p.title, text: txt(), url: location.href }).catch(() => {}) : (navigator.clipboard && navigator.clipboard.writeText(location.href), toast('تم نسخ الرابط'));
    return;
  }
  const cid = t === 'c' ? id : null; chips(cid); document.title = SET.siteName;
  const list = cid ? POSTS.filter(p => p.categoryId === cid) : POSTS;
  const head = cid ? `<h1>${esc(catName(cid))}</h1><p>${list.length} منشور</p>` : `<h1>${esc(SET.tagline || SET.siteName)}</h1>`;
  app.innerHTML = `<section class="hero">${head}<div class="orn">✦ ✦ ✦</div></section>` +
    sponsorHtml(SET) + (list.length ? `<div class="grid">${list.map(card).join('')}</div>` : '<div class="empty">لا توجد منشورات في هذا القسم بعد.</div>');
}
(async function () {
  $('#themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾';
  try {
    [SET, CATS, POSTS, VIEWS] = await Promise.all([DB.settings(), DB.categories(), DB.posts(), DB.views()]);
  } catch (e) { $('#app').innerHTML = '<div class="empty">تعذر تحميل البيانات. تأكد من إعدادات فايربيز.</div>'; return; }
  $('#siteName').textContent = SET.siteName; $('#about').textContent = SET.about; window.SITE_SET = SET; { const w = $('#waLink'), l = waLink(SET); if (w && l) { w.href = l; w.hidden = false; } } DB.isSubscriber().then(v => { SUB = v; if (v && $('#waLink')) $('#waLink').hidden = true; const f = $('#subLink'); if (f) f.textContent = v ? 'اشتراكك مفعّل ✓' : 'تفعيل الاشتراك'; if (!v && f) f.onclick = codeDialog; }).catch(() => {});
  addEventListener('hashchange', route); route();
})();
