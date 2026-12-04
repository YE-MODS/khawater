let CATS = [], POSTS = [], SET = {}, VIEWS = {};
const catName = (id) => (CATS.find(c => c.id === id) || {}).name || 'بدون قسم';
function card(p) {
  const ex = p.body.replace(/\s+/g, ' ').slice(0, 160);
  return `<a class="card" href="#/p/${esc(p.id)}">${coverHtml(p.cover)}<div class="in"><span class="tag">${esc(catName(p.categoryId))}</span><h3>${esc(p.title)}</h3><p>${esc(ex)}</p><div class="meta"><bdi>${fmtDate(p.createdAt)}</bdi>${VIEWS[p.id] ? ` · <bdi>${nAr(VIEWS[p.id])} مشاهدة</bdi>` : ''}</div></div></a>`;
}
function chips(active) {
  $('#chips').innerHTML = `<a class="chip ${!active ? 'on' : ''}" href="#/">الكل</a>` +
    CATS.map(c => `<a class="chip ${active === c.id ? 'on' : ''}" href="#/c/${esc(c.id)}">${esc(c.name)}</a>`).join('');
}
function route() {
  const h = location.hash.replace(/^#\/?/, ''), [t, id] = h.split('/');
  const app = $('#app'); window.scrollTo(0, 0);
  if (t === 'p') {
    const p = POSTS.find(x => x.id === id); chips(p && p.categoryId);
    if (!p) { app.innerHTML = '<div class="empty">المنشور غير موجود.<br><a class="back" href="#/">← الرئيسية</a></div>'; return; }
    document.title = p.title + ' | ' + SET.siteName;
    app.innerHTML = `<article class="post"><a class="back" href="#/c/${esc(p.categoryId)}">← ${esc(catName(p.categoryId))}</a>${coverHtml(p.cover)}<span class="tag">${esc(catName(p.categoryId))} · <bdi>${fmtDate(p.createdAt)}</bdi> · <bdi><span id="vc">${nAr(VIEWS[p.id])}</span> مشاهدة</bdi></span><h1>${esc(p.title)}</h1><div class="orn">✦ ✦ ✦</div><div class="body">${paragraphs(p.body)}</div>
    <div class="actions"><button class="btn pri" id="cp">نسخ النص</button><button class="btn" id="im">حفظ كصورة</button><button class="btn" id="sh">مشاركة الرابط</button></div></article>`;
    $('#im').onclick = () => openShareImage(p, catName(p.categoryId), SET.siteName);
    // مشاهدة واحدة لكل زائر لكل بوست في اليوم
    const k = 'kv_' + p.id, day = new Date().toDateString();
    if (localStorage.getItem(k) !== day) {
      localStorage.setItem(k, day);
      DB.hit(p.id).then(n => { VIEWS[p.id] = n; const e = $('#vc'); if (e) e.textContent = nAr(n); }).catch(() => localStorage.removeItem(k));
    }
    const txt = p.title + '\n\n' + p.body;
    $('#cp').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('تم النسخ'), () => toast('تعذر النسخ')); };
    $('#sh').onclick = () => navigator.share ? navigator.share({ title: p.title, text: txt, url: location.href }).catch(() => {}) : (navigator.clipboard && navigator.clipboard.writeText(location.href), toast('تم نسخ الرابط'));
    return;
  }
  const cid = t === 'c' ? id : null; chips(cid); document.title = SET.siteName;
  const list = cid ? POSTS.filter(p => p.categoryId === cid) : POSTS;
  const head = cid ? `<h1>${esc(catName(cid))}</h1><p>${list.length} منشور</p>` : `<h1>${esc(SET.tagline || SET.siteName)}</h1>`;
  app.innerHTML = `<section class="hero">${head}<div class="orn">✦ ✦ ✦</div></section>` +
    (list.length ? `<div class="grid">${list.map(card).join('')}</div>` : '<div class="empty">لا توجد منشورات في هذا القسم بعد.</div>');
}
(async function () {
  $('#themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾';
  try {
    [SET, CATS, POSTS, VIEWS] = await Promise.all([DB.settings(), DB.categories(), DB.posts(), DB.views()]);
  } catch (e) { $('#app').innerHTML = '<div class="empty">تعذر تحميل البيانات. تأكد من إعدادات فايربيز.</div>'; return; }
  $('#siteName').textContent = SET.siteName; $('#about').textContent = SET.about;
  addEventListener('hashchange', route); route();
})();
