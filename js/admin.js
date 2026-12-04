let CATS = [], PUB = [], DRF = [], SET = {}, VIEWS = {}, tab = 'posts', editing = null;
const app = $('#app');
const cname = (id) => (CATS.find(c => c.id === id) || {}).name || 'بدون قسم';
async function load() {
  [SET, CATS, PUB, DRF, VIEWS] = await Promise.all([DB.settings(), DB.categories(), DB.posts(), DB.drafts(), DB.views()]);
}
function tabs() {
  const t = [['posts', 'المنشورات'], ['edit', 'منشور جديد'], ['cats', 'الأقسام'], ['settings', 'إعدادات الموقع']];
  return `<div class="tabs">${t.map(([k, n]) => `<button class="chip ${tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
}
function show() {
  app.innerHTML = tabs() + `<div id="pane"></div>`;
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; if (tab === 'edit') editing = null; show(); });
  ({ posts: vPosts, edit: vEdit, cats: vCats, settings: vSettings })[tab]();
}
function vPosts() {
  const all = [...PUB.map(p => ({ ...p, pub: 1 })), ...DRF.map(p => ({ ...p, pub: 0 }))].sort((a, b) => b.createdAt - a.createdAt);
  $('#pane').innerHTML = `<div class="list">${all.map(p => `<div class="item"><div class="l"><b>${esc(p.title)}<span class="badge ${p.pub ? 'pub' : ''}">${p.pub ? 'منشور' : 'مسودة'}</span></b><span class="m">${esc(cname(p.categoryId))} · <bdi>${fmtDate(p.createdAt)}</bdi>${p.pub ? ' · <bdi>' + nAr(VIEWS[p.id]) + ' مشاهدة</bdi>' : ''}</span></div>
  <div class="row2" style="flex:none"><button class="btn sm" data-e="${esc(p.id)}">تعديل</button><button class="btn sm dng" data-d="${esc(p.id)}">حذف</button></div></div>`).join('') || '<div class="empty">لا توجد منشورات.</div>'}</div>`;
  $('#pane').querySelectorAll('[data-e]').forEach(b => b.onclick = () => { editing = all.find(p => p.id === b.dataset.e); tab = 'edit'; show(); });
  $('#pane').querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!confirm('حذف المنشور نهائياً؟')) return; await DB.deletePost(b.dataset.d); await load(); show(); toast('تم الحذف'); });
}
function vEdit() {
  const p = editing || { id: DB.newId(), title: '', body: '', categoryId: (CATS[0] || {}).id || '', cover: '', createdAt: Date.now(), pub: 0 };
  $('#pane').innerHTML = `<div class="panel"><label>العنوان</label><input id="t" maxlength="200" value="${esc(p.title)}">
  <div class="row2"><div><label>القسم</label><select id="c">${CATS.map(c => `<option value="${esc(c.id)}" ${c.id === p.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
  <div><label>رابط صورة الغلاف (اختياري)</label><input id="v" dir="ltr" placeholder="https://..." value="${esc(p.cover && p.cover.indexOf('demo:') ? p.cover : '')}"></div></div>
  <label>النص (سطر فاضي بين كل فقرتين)</label><textarea id="b" maxlength="20000">${esc(p.body)}</textarea>
  <div class="err" id="er"></div>
  <div class="actions"><button class="btn pri" id="pub">نشر</button><button class="btn" id="dr">حفظ كمسودة</button>${editing ? '<button class="btn" id="up">إلغاء النشر</button>' : ''}</div></div>`;
  const save = async (publish) => {
    const t = $('#t').value.trim(), b = $('#b').value.trim(), v = $('#v').value.trim(), er = $('#er');
    if (!t || !b) { er.textContent = 'العنوان والنص مطلوبين.'; return; }
    if (!$('#c').value) { er.textContent = 'اعمل قسم الأول من تبويب الأقسام.'; return; }
    if (v && !/^https?:\/\//i.test(v)) { er.textContent = 'رابط الصورة لازم يبدأ بـ https://'; return; }
    try { await DB.savePost({ ...p, title: t, body: b, cover: v || (p.cover && p.cover.indexOf('demo:') === 0 ? p.cover : ''), categoryId: $('#c').value }, publish); }
    catch (e) { er.textContent = 'فشل الحفظ: ' + e.message; return; }
    await load(); tab = 'posts'; editing = null; show(); toast(publish ? 'تم النشر' : 'تم حفظ المسودة');
  };
  $('#pub').onclick = () => save(true); $('#dr').onclick = () => save(false); if ($('#up')) $('#up').onclick = () => save(false);
}
function vCats() {
  $('#pane').innerHTML = `<div class="panel"><div class="list" style="margin-top:16px">${CATS.map(c => `<div class="item"><div class="l"><b>${esc(c.name)}</b><span class="m">الترتيب ${c.order} · ${PUB.filter(p => p.categoryId === c.id).length} منشور</span></div>
  <div class="row2" style="flex:none"><button class="btn sm" data-r="${esc(c.id)}">إعادة تسمية</button><button class="btn sm dng" data-x="${esc(c.id)}">حذف</button></div></div>`).join('')}</div>
  <label>قسم جديد</label><div class="row2"><input id="nc" maxlength="60" placeholder="مثال: رمضان"><button class="btn pri" id="add" style="flex:none">إضافة</button></div></div>`;
  $('#add').onclick = async () => {
    const n = $('#nc').value.trim(); if (!n) return;
    await DB.saveCategory({ id: DB.newId(), name: n, order: Math.max(0, ...CATS.map(c => c.order)) + 1 }); await load(); show();
  };
  $('#pane').querySelectorAll('[data-r]').forEach(b => b.onclick = async () => {
    const c = CATS.find(x => x.id === b.dataset.r), n = prompt('الاسم الجديد', c.name); if (n && n.trim()) { await DB.saveCategory({ ...c, name: n.trim() }); await load(); show(); }
  });
  $('#pane').querySelectorAll('[data-x]').forEach(b => b.onclick = async () => {
    const used = PUB.concat(DRF).filter(p => p.categoryId === b.dataset.x).length;
    if (!confirm(used ? `القسم فيه ${used} منشور، هيتحولوا لـ "بدون قسم". متأكد؟` : 'حذف القسم؟')) return;
    await DB.deleteCategory(b.dataset.x); await load(); show();
  });
}
function vSettings() {
  $('#pane').innerHTML = `<div class="panel"><label>اسم الموقع</label><input id="s1" maxlength="60" value="${esc(SET.siteName)}">
  <label>الوصف تحت الاسم</label><input id="s2" maxlength="120" value="${esc(SET.tagline)}">
  <label>نص أسفل الصفحة</label><textarea id="s3" style="min-height:90px;font-size:16px" maxlength="400">${esc(SET.about)}</textarea>
  <div class="actions"><button class="btn pri" id="ss">حفظ</button>${DB.DEMO ? '<button class="btn" id="rs">إعادة البيانات التجريبية</button>' : ''}</div></div>`;
  $('#ss').onclick = async () => { await DB.saveSettings({ siteName: $('#s1').value.trim() || 'خواطر', tagline: $('#s2').value.trim(), about: $('#s3').value.trim() }); await load(); toast('تم الحفظ'); };
  if ($('#rs')) $('#rs').onclick = () => { DB.resetDemo(); location.reload(); };
}
function loginView() {
  $('#outBtn').hidden = true;
  app.innerHTML = `<form class="login" id="lf"><h2>تسجيل الدخول</h2><label>البريد الإلكتروني</label><input type="email" id="em" dir="ltr" autocomplete="username" required>
  <label>كلمة المرور</label><input type="password" id="pw" dir="ltr" autocomplete="current-password" required><div class="err" id="er"></div>
  <button class="btn pri" style="width:100%;margin-top:10px">دخول</button></form>`;
  $('#lf').onsubmit = async (e) => { e.preventDefault(); try { await DB.login($('#em').value.trim(), $('#pw').value); if (DB.DEMO) start(); } catch (x) { $('#er').textContent = 'بيانات الدخول غير صحيحة.'; } };
}
async function start() {
  $('#outBtn').hidden = false; $('#outBtn').onclick = () => DB.logout();
  try { await load(); } catch (e) { app.innerHTML = '<div class="empty">تعذر تحميل البيانات. غالباً حسابك مش هو الأدمن المكتوب في القواعد.</div>'; return; }
  const h = location.hash.replace('#', ''); if (['posts', 'edit', 'cats', 'settings'].includes(h)) tab = h;
  show();
}
$('#themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾';
if (DB.DEMO) $('#demoBanner').hidden = false;
DB.onAuth(u => u ? start() : loginView());
