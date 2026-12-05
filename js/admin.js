let CATS = [], PUB = [], DRF = [], SET = {}, VIEWS = {}, CODES = [], MEMB = {}, VIP = {}, tab = 'posts', editing = null;
const app = $('#app');
const cname = (id) => (CATS.find(c => c.id === id) || {}).name || 'بدون قسم';
async function load() {
  [SET, CATS, PUB, DRF, VIEWS, CODES, MEMB, VIP] = await Promise.all([DB.settings(), DB.categories(), DB.posts(), DB.drafts(), DB.views(), DB.codes(), DB.members(), DB.vipAll()]);
  PUB = PUB.map(p => p.locked ? Object.assign({}, p, { body: (VIP[p.id] || {}).body || '' }) : p);
}
function tabs() {
  const t = [['posts', 'المنشورات'], ['edit', 'منشور جديد'], ['cats', 'الأقسام'], ['subs', 'المشتركين'], ['settings', 'إعدادات الموقع']];
  return `<div class="tabs">${t.map(([k, n]) => `<button class="chip ${tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
}
function show() {
  app.innerHTML = tabs() + `<div id="pane"></div>`;
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; if (tab === 'edit') editing = null; show(); });
  ({ posts: vPosts, edit: vEdit, cats: vCats, subs: vSubs, settings: vSettings })[tab]();
}
function vPosts() {
  const all = [...PUB.map(p => ({ ...p, pub: 1 })), ...DRF.map(p => ({ ...p, pub: 0 }))].sort((a, b) => b.createdAt - a.createdAt);
  $('#pane').innerHTML = `<div class="list">${all.map(p => `<div class="item"><div class="l"><b>${esc(p.title)}<span class="badge ${p.pub ? 'pub' : ''}">${p.pub ? 'منشور' : 'مسودة'}</span>${p.locked ? '<span class="badge">🔒 حصري</span>' : ''}</b><span class="m">${esc(cname(p.categoryId))} | <bdi>${fmtDate(p.createdAt)}</bdi>${p.pub ? ' | <bdi>' + nAr(VIEWS[p.id]) + ' مشاهدة</bdi>' : ''}</span></div>
  <div class="row2" style="flex:none"><button class="btn sm" data-e="${esc(p.id)}">تعديل</button><button class="btn sm dng" data-d="${esc(p.id)}">حذف</button></div></div>`).join('') || '<div class="empty">لا توجد منشورات.</div>'}</div>`;
  $('#pane').querySelectorAll('[data-e]').forEach(b => b.onclick = () => { editing = all.find(p => p.id === b.dataset.e); tab = 'edit'; show(); });
  $('#pane').querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!confirm('حذف المنشور نهائياً؟')) return; await DB.deletePost(b.dataset.d); await load(); show(); toast('تم الحذف'); });
}
function vEdit() {
  const p = editing || { id: DB.newId(), title: '', body: '', categoryId: (CATS[0] || {}).id || '', cover: '', createdAt: Date.now(), pub: 0 };
  $('#pane').innerHTML = `<div class="panel"><label>العنوان</label><input id="t" maxlength="200" value="${esc(p.title)}">
  <div class="row2"><div><label>القسم</label><select id="c">${CATS.map(c => `<option value="${esc(c.id)}" ${c.id === p.categoryId ? 'selected' : ''}>${c.exclusive ? '🔒 ' : ''}${esc(c.name)}</option>`).join('')}</select></div>
  <div><label>رابط صورة الغلاف (اختياري)</label><input id="v" dir="ltr" placeholder="https://..." value="${esc(p.cover && p.cover.indexOf('demo:') ? p.cover : '')}"></div></div>
  <label>النص (سطر فاضي بين كل فقرتين)</label><textarea id="b" maxlength="20000">${esc(p.body)}</textarea>
  <div class="err" id="er"></div>
  <div class="actions"><button class="btn pri" id="pub">نشر</button><button class="btn" id="dr">حفظ كمسودة</button>${editing ? '<button class="btn" id="up">إلغاء النشر</button>' : ''}</div></div>`;
  const save = async (publish) => {
    const t = $('#t').value.trim(), b = $('#b').value.trim(), v = $('#v').value.trim(), er = $('#er');
    if (!t || !b) { er.textContent = 'العنوان والنص مطلوبين.'; return; }
    if (!$('#c').value) { er.textContent = 'اعمل قسم الأول من تبويب الأقسام.'; return; }
    if (v && !/^https?:\/\//i.test(v)) { er.textContent = 'رابط الصورة لازم يبدأ بـ https://'; return; }
    try { await DB.savePost({ ...p, title: t, body: b, cover: v || (p.cover && p.cover.indexOf('demo:') === 0 ? p.cover : ''), categoryId: $('#c').value }, publish, !!(CATS.find(c => c.id === $('#c').value) || {}).exclusive); }
    catch (e) { er.textContent = 'فشل الحفظ: ' + e.message; return; }
    await load(); tab = 'posts'; editing = null; show(); toast(publish ? 'تم النشر' : 'تم حفظ المسودة');
  };
  $('#pub').onclick = () => save(true); $('#dr').onclick = () => save(false); if ($('#up')) $('#up').onclick = () => save(false);
}
function vCats() {
  $('#pane').innerHTML = `<div class="panel"><div class="list" style="margin-top:16px">${CATS.map(c => `<div class="item"><div class="l"><b>${c.exclusive ? '🔒 ' : ''}${esc(c.name)}${c.exclusive ? '<span class="badge">حصري للمشتركين</span>' : ''}</b><span class="m">الترتيب ${c.order} | ${PUB.filter(p => p.categoryId === c.id).length} منشور</span></div>
  <div class="row2" style="flex:none"><button class="btn sm" data-k="${esc(c.id)}">${c.exclusive ? 'خليه عادي' : '🔒 خليه حصري'}</button><button class="btn sm" data-r="${esc(c.id)}">إعادة تسمية</button><button class="btn sm dng" data-x="${esc(c.id)}">حذف</button></div></div>`).join('')}</div>
  <label>قسم جديد</label><div class="row2"><input id="nc" maxlength="60" placeholder="مثال: رمضان"><button class="btn pri" id="add" style="flex:none">إضافة</button></div></div>`;
  $('#add').onclick = async () => {
    const n = $('#nc').value.trim(); if (!n) return;
    await DB.saveCategory({ id: DB.newId(), name: n, order: Math.max(0, ...CATS.map(c => c.order)) + 1 }); await load(); show();
  };
  $('#pane').querySelectorAll('[data-r]').forEach(b => b.onclick = async () => {
    const c = CATS.find(x => x.id === b.dataset.r), n = prompt('الاسم الجديد', c.name); if (n && n.trim()) { await DB.saveCategory({ ...c, name: n.trim() }); await load(); show(); }
  });
  $('#pane').querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
    const c = CATS.find(x => x.id === b.dataset.k), to = !c.exclusive, n = PUB.filter(p => p.categoryId === c.id).length;
    if (!confirm(to ? `القسم "${c.name}" هيبقى حصري. ${n} منشور فيه هيتقفلوا على غير المشتركين. متأكد؟` : `القسم "${c.name}" هيبقى عادي ومفتوح للكل. متأكد؟`)) return;
    try { await DB.setExclusive(c, to, PUB, VIP); } catch (e) { alert('فشل التغيير: ' + e.message); return; }
    await load(); show(); toast('تم');
  });
  $('#pane').querySelectorAll('[data-x]').forEach(b => b.onclick = async () => {
    const used = PUB.concat(DRF).filter(p => p.categoryId === b.dataset.x).length;
    if (!confirm(used ? `القسم فيه ${used} منشور، هيتحولوا لـ "بدون قسم". متأكد؟` : 'حذف القسم؟')) return;
    await DB.deleteCategory(b.dataset.x); await load(); show();
  });
}
function codeState(c) {
  const now = Date.now(), e = c.expiresAt;
  if (!e) return { cls: c.active ? 'pub' : '', txt: c.active ? 'مفعّل' : 'موقوف', end: 'بدون تاريخ انتهاء (دوس "المدة" وحدد مدة)' };
  const left = Math.ceil((e - now) / 86400000), when = '<bdi>' + fmtDate(e) + '</bdi>';
  if (e <= now) return { cls: 'end', txt: 'منتهي', end: 'انتهى في ' + when };
  if (!c.active) return { cls: '', txt: 'موقوف', end: 'كان هينتهي ' + when };
  return { cls: 'pub', txt: 'مفعّل', end: 'ينتهي ' + when + ' | باقي <bdi>' + nAr(left) + ' يوم</bdi>' };
}
function vSubs() {
  const dev = (id) => Object.values(MEMB).filter(v => v === id).length;
  $('#pane').innerHTML = `<div class="panel"><p class="ui" style="font-size:13px;color:var(--muted)">كل مشترك ليه كود. ابعت الكود له، ولما يكتبه في الموقع بتفتحله الأقسام الحصرية وحفظ الصورة من غير اسم الموقع. عدد الأجهزة بيبان جنب كل كود، ولو لقيت كود اتشارك اوقفه.</p>
  <label>اسم المشترك (ليك انت بس)</label><input id="nl" maxlength="60" placeholder="مثال: أحمد">
  <label>مدة الاشتراك بالأيام</label><div class="row2"><input id="nd" type="number" min="1" max="3650" value="30" dir="ltr"><button class="btn pri" id="nk" style="flex:none">إنشاء كود</button></div>
  <div class="list" style="margin-top:18px">${CODES.map(c => { const st = codeState(c); return `<div class="item"><div class="l"><b>${esc(c.label)}<span class="badge ${st.cls}">${st.txt}</span></b><span class="m"><bdi dir="ltr" style="letter-spacing:1px">${esc(c.id)}</bdi> | <bdi>${nAr(dev(c.id))} جهاز</bdi></span><br><span class="m">${st.end}</span></div>
  <div class="row2" style="flex:none"><button class="btn sm" data-cp="${esc(c.id)}">نسخ</button><button class="btn sm" data-d="${esc(c.id)}">المدة</button><button class="btn sm" data-t="${esc(c.id)}">${c.active ? 'إيقاف' : 'تفعيل'}</button><button class="btn sm dng" data-x="${esc(c.id)}">حذف</button></div></div>`; }).join('') || '<div class="empty">لا يوجد مشتركين بعد.</div>'}</div></div>`;
  $('#nk').onclick = async () => {
    const l = $('#nl').value.trim(); if (!l) { toast('اكتب اسم المشترك'); return; }
    const days = Math.max(1, Math.min(3650, parseInt($('#nd').value, 10) || 30)), id = DB.genCode(); await DB.saveCode({ id, label: l, active: true, createdAt: Date.now(), expiresAt: Date.now() + days * 86400000 }); await load(); show(); toast('الكود: ' + id);
  };
  $('#pane').querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(b.dataset.cp); toast('تم نسخ الكود'); });
  $('#pane').querySelectorAll('[data-d]').forEach(b => b.onclick = async () => {
    const c = CODES.find(x => x.id === b.dataset.d), r = prompt('اكتب عدد الأيام من النهاردة (مثلاً 30).\nأو اكتب +30 عشان تزوّد على المدة الحالية.', '30'); if (!r) return;
    const n = parseInt(r.replace('+', ''), 10); if (!n || n < 1 || n > 3650) { toast('رقم غير صحيح'); return; }
    const base = r.trim().startsWith('+') ? Math.max(Date.now(), c.expiresAt || 0) : Date.now();
    await DB.saveCode({ ...c, expiresAt: base + n * 86400000 }); await load(); show(); toast('تم تحديث المدة');
  });
  $('#pane').querySelectorAll('[data-t]').forEach(b => b.onclick = async () => { const c = CODES.find(x => x.id === b.dataset.t); await DB.saveCode({ ...c, active: !c.active }); await load(); show(); });
  $('#pane').querySelectorAll('[data-x]').forEach(b => b.onclick = async () => { if (!confirm('حذف الكود؟ كل أجهزته هتفقد الاشتراك.')) return; await DB.deleteCode(b.dataset.x); await load(); show(); });
}
function vSettings() {
  $('#pane').innerHTML = `<div class="panel"><label>اسم الموقع</label><input id="s1" maxlength="60" value="${esc(SET.siteName)}">
  <label>الوصف تحت الاسم</label><input id="s2" maxlength="120" value="${esc(SET.tagline)}">
  <label>نص من نحن (يظهر في صفحة من نحن، وجزء منه في أسفل الصفحة)</label><textarea id="s3" style="min-height:140px;font-size:16px" maxlength="590">${esc(SET.about)}</textarea>
  <label>توقيع صورة المشاركة، السطر الأول (الافتراضي اسم الموقع، سيبه فاضي لو عايز تخفيه)</label><input id="g1" maxlength="80" value="${esc(SET.sigLine1 !== undefined ? SET.sigLine1 : SET.siteName)}">
  <label>توقيع صورة المشاركة، السطر التاني (الافتراضي رابط الموقع، سيبه فاضي لو عايز تخفيه)</label><input id="g2" maxlength="80" value="${esc(SET.sigLine2 !== undefined ? SET.sigLine2 : siteUrl())}">
  <label>إشعار تحديث التطبيق</label><div class="chk"><select id="u0"><option value="">متوقف</option><option value="1" ${SET.updOn === '1' ? 'selected' : ''}>شغال</option></select></div>
  <label>طريقة العرض</label><div class="chk"><select id="u1"><option value="bar" ${(SET.updStyle || 'bar') === 'bar' ? 'selected' : ''}>شريط متحرك</option><option value="popup" ${SET.updStyle === 'popup' ? 'selected' : ''}>نافذة منبثقة</option><option value="both" ${SET.updStyle === 'both' ? 'selected' : ''}>الاتنين مع بعض</option></select></div>
  <label>عنوان الإشعار</label><input id="u2" maxlength="100" placeholder="مثلا: إصدار جديد من تطبيق خواطر" value="${esc(SET.updTitle || '')}">
  <div class="row2"><div><label>رقم الإصدار</label><input id="u3" dir="ltr" maxlength="20" placeholder="1.2.0" value="${esc(SET.updVersion || '')}"></div><div><label>التاريخ</label><input id="u4" type="date" dir="ltr" value="${esc(SET.updDate || '')}"></div></div>
  <label>إيه الجديد (سطر أو اتنين)</label><textarea id="u5" style="min-height:90px;font-size:16px" maxlength="400">${esc(SET.updBody || '')}</textarea>
  <label>رابط التحميل (اختياري، لازم يبدأ بـ https://)</label><input id="u6" dir="ltr" maxlength="300" placeholder="https://..." value="${esc(SET.updUrl || '')}">
  <label>علامة مائية على صورة المشاركة، النص (الافتراضي اسم الموقع، سيبه فاضي لو عايز تلغيها)</label><input id="m1" maxlength="60" value="${esc(SET.wmText !== undefined ? SET.wmText : SET.siteName)}">
  <label>درجة وضوح العلامة المائية</label><div class="chk"><select id="m2"><option value="light" ${(SET.wmLevel || 'light') === 'light' ? 'selected' : ''}>خفيفة</option><option value="medium" ${SET.wmLevel === 'medium' ? 'selected' : ''}>متوسطة</option></select></div>
  <label>سطر أسفل الموقع (اسمك كمطور مثلا، الافتراضي اسم الموقع، سيبه فاضي لو عايز تخفيه)</label><input id="f1" maxlength="120" value="${esc(SET.footerLine !== undefined ? SET.footerLine : footDefaults(SET).footerLine)}">
  <label>سطر حقوق النشر (اكتب {year} مكان السنة وهتتحط لوحدها، سيبه فاضي لو عايز تخفيه)</label><input id="f2" maxlength="160" value="${esc(SET.copyright !== undefined ? SET.copyright : footDefaults(SET).copyright)}">
  <label>رقم واتساب للتواصل (بالكود الدولي، بدون +)</label><input id="w1" dir="ltr" maxlength="20" placeholder="201033838648" value="${esc(SET.contactPhone)}">
  <label>الرسالة الجاهزة اللي تتبعت لك</label><input id="w2" maxlength="200" value="${esc(SET.contactText)}">
  <label>الراعي</label><div class="chk"><select id="p0"><option value="">متوقف</option><option value="1" ${SET.sponsorOn === '1' ? 'selected' : ''}>ظاهر في الموقع</option></select></div>
  <label>اسم الراعي</label><input id="p1" maxlength="80" value="${esc(SET.sponsorName)}">
  <label>سطر تعريفي</label><input id="p2" maxlength="160" value="${esc(SET.sponsorText)}">
  <div class="row2"><div><label>رابط الراعي (اختياري)</label><input id="p3" dir="ltr" placeholder="https://..." value="${esc(SET.sponsorUrl)}"></div><div><label>رابط شعار (اختياري)</label><input id="p4" dir="ltr" placeholder="https://..." value="${esc(SET.sponsorImage)}"></div></div>
  <div class="actions"><button class="btn pri" id="ss">حفظ</button>${DB.DEMO ? '<button class="btn" id="rs">إعادة البيانات التجريبية</button>' : ''}</div></div>`;
  $('#ss').onclick = async () => { { const o = { siteName: $('#s1').value.trim() || 'خواطر', tagline: $('#s2').value.trim(), about: $('#s3').value.trim(), contactPhone: $('#w1').value.replace(/\D/g, ''), contactText: $('#w2').value.trim(), sponsorOn: $('#p0').value, sponsorName: $('#p1').value.trim(), sponsorText: $('#p2').value.trim(), sponsorUrl: $('#p3').value.trim(), sponsorImage: $('#p4').value.trim() }; const uu = $('#u6').value.trim(); if (uu && !/^https?:\/\//i.test(uu)) return toast('رابط التحديث لازم يبدأ بـ https://'); if ($('#u0').value === '1' && !$('#u2').value.trim() && !$('#u5').value.trim()) return toast('اكتب عنوان أو نص للإشعار'); Object.assign(o, { updOn: $('#u0').value, updStyle: $('#u1').value, updTitle: $('#u2').value.trim(), updVersion: $('#u3').value.trim(), updDate: $('#u4').value, updBody: $('#u5').value.trim(), updUrl: uu }); const g1 = $('#g1').value.trim(), g2 = $('#g2').value.trim(); if (g1 !== o.siteName) o.sigLine1 = g1; if (g2 !== siteUrl()) o.sigLine2 = g2; const m1 = $('#m1').value.trim(), m2 = $('#m2').value; if (m1 !== o.siteName) o.wmText = m1; if (m2 !== 'light') o.wmLevel = m2; const fd = footDefaults(o), f1 = $('#f1').value.trim(), f2 = $('#f2').value.trim(); if (f1 !== fd.footerLine) o.footerLine = f1; if (f2 !== fd.copyright) o.copyright = f2; await DB.saveSettings(o); } await load(); toast('تم الحفظ'); };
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
  const h = location.hash.replace('#', ''); if (['posts', 'edit', 'cats', 'subs', 'settings'].includes(h)) tab = h;
  show();
}
$('#themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾';
if (DB.DEMO) $('#demoBanner').hidden = false;
DB.onAuth(u => (u && !u.isAnonymous) ? start() : loginView());
