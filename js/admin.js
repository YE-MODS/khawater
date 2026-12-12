let INBOX_ERR = '', SUBS_ERR = '', INBOX = [], SUBS = [], BLK = {}, SENT = {}, PCOUNT = null, CATS = [], PUB = [], DRF = [], SET = {}, VIEWS = {}, CODES = [], MEMB = {}, VIP = {}, PLANS = [], tab = 'posts', editing = null;
const app = $('#app');
// قسم «من المستخدمين»: قسم حقيقي ثابت (id = users) بيتضاف لوحده أول مرة، وبيتختار من محرر البوست
const USERS_ID = 'users', USERS_NAME = 'من المستخدمين';
const isUsersCat = (id) => String(id == null ? '' : id) === USERS_ID;
const cname = (id) => isUsersCat(id) ? USERS_NAME : ((CATS.find(c => c.id === id) || {}).name || 'بدون قسم');
// لستة أقسام المحرر: بتضمن إن القسم المسجل فيه البوست موجود في اللستة حتى لو مش في قاعدة البيانات
const catOptions = (sel) => {
  const l = CATS.slice();
  if (sel && !l.some(c => c.id === sel)) l.push({ id: sel, name: cname(sel) });
  return l.map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${c.exclusive ? '🔒 ' : ''}${esc(c.name)}</option>`).join('');
};
// بيتشغّل مع كل تحميل: لو قسم «من المستخدمين» مش موجود في قاعدة البيانات بيتضاف من هنا لوحده
async function ensureUsersCat() {
  if (CATS.some(c => isUsersCat(c.id))) return;
  const rec = { id: USERS_ID, name: USERS_NAME, order: Math.max(0, ...CATS.map(c => Number(c.order) || 0)) + 1 };
  try { await DB.saveCategory(rec); } catch (e) {}
  CATS = CATS.concat([rec]).sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

// ===== تشغيل الإرسال فورًا من زرار 🔔 =====
// التوكن بيتخزن في المتصفح ده بس (localStorage). مبيتحطش في قاعدة البيانات ولا في الكود ولا بيتطبع في أي لوج.
const GH_TOKEN_KEY = 'khawater_ghtok';
const GH_DISPATCH = 'https://api.github.com/repos/YE-MODS/khawater/actions/workflows/push.yml/dispatches';
const ghToken = () => { try { return (localStorage.getItem(GH_TOKEN_KEY) || '').trim(); } catch (e) { return ''; } };
async function ghDispatch() {
  const tok = ghToken();
  if (!tok) return { ok: false, code: 0 };
  try {
    const r = await fetch(GH_DISPATCH, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' }) });
    return { ok: r.status === 204, code: r.status };
  } catch (e) { return { ok: false, code: -1 }; }
}
async function load() {
  [SET, CATS, PUB, DRF, VIEWS, CODES, MEMB, VIP, PLANS] = await Promise.all([DB.settings(), DB.categories(), DB.posts(), DB.drafts(), DB.views(), DB.codes(), DB.members(), DB.vipAll(), DB.plans()]);
  await ensureUsersCat();
  INBOX_ERR = SUBS_ERR = '';
  [SENT, PCOUNT, INBOX, SUBS] = await Promise.all([DB.pushSent(), DB.pushCount(), DB.submissions(true).catch(e => { INBOX_ERR = String((e && e.message) || e); return []; }), DB.subscribers(true).catch(e => { SUBS_ERR = String((e && e.message) || e); return []; })]);
  try { BLK = await DB.blocked(); } catch (e) { BLK = {}; }
  const fp = PLANS.find(p => p.id === 'free');
  if (fp && fp.seeded) { try { await DB.savePlan(fp); fp.seeded = false; } catch (e) {} }
  PUB = PUB.map(p => p.locked ? Object.assign({}, p, { body: (VIP[p.id] || {}).body || '', audio: (VIP[p.id] || {}).audio || '' }) : p);
}
function tabs() {
  const t = [['posts', 'المنشورات'], ['edit', 'منشور جديد'], ['cats', 'الأقسام'], ['inbox', 'الواردة' + (INBOX.length ? ' (' + nAr(INBOX.length) + ')' : '')], ['subs', 'المشتركين'], ['plans', 'الخطط'], ['settings', 'إعدادات الموقع']];
  return `<div class="tabs">${t.map(([k, n]) => `<button class="chip ${tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
}
function statsHtml() {
  const vs = Object.values(VIEWS).filter(n => typeof n === 'number'), tv = vs.reduce((a, b) => a + b, 0);
  const used = new Set(Object.values(MEMB)), st = CODES.map(codeState);
  const act = st.filter(s => s.txt === 'مفعّل').length, exp = st.filter(s => s.txt === 'منتهي').length, u = CODES.filter(c => used.has(c.id)).length;
  const b = (n, l) => `<div class="stt"><b>${nAr(n)}</b><span>${l}</span></div>`;
  return `<div class="stats">${b(PUB.length, 'منشور')}${b(DRF.length, 'مسودة')}${b(tv, 'مشاهدة')}${b(MEMB ? Object.keys(MEMB).length : 0, 'عضو')}${b(act, 'كود مفعّل')}${b(u, 'كود مستخدم')}${b(exp, 'كود منتهي')}</div>`;
}
function show() {
  app.innerHTML = statsHtml() + tabs() + `<div id="pane"></div>`;
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; if (tab === 'edit') editing = null; show(); });
  ({ posts: vPosts, edit: vEdit, cats: vCats, inbox: vInbox, subs: vSubs, plans: vPlans, settings: vSettings })[tab]();
}
function vPosts() {
  const all = [...PUB.map(p => ({ ...p, pub: 1 })), ...DRF.map(p => ({ ...p, pub: 0 }))].sort((a, b) => b.createdAt - a.createdAt);
  $('#pane').innerHTML = `<div class="actions" style="margin:10px 0 0"><button class="btn sm" id="smap">تحميل sitemap.xml</button>${PCOUNT == null ? '' : `<span class="ui" style="font-size:13px;color:var(--muted);align-self:center">متابعين التنبيهات: <bdi>${nAr(PCOUNT)}</bdi></span>`}</div><div class="list">${all.map(p => `<div class="item"><div class="l"><b>${esc(p.title)}<span class="badge ${p.pub ? 'pub' : ''}">${p.pub ? 'منشور' : 'مسودة'}</span>${p.locked ? '<span class="badge">🔒 حصري</span>' : ''}</b><span class="m">${esc(cname(p.categoryId))} | <bdi>${fmtDate(p.createdAt)}</bdi>${p.pub ? ' | <bdi>' + nAr(VIEWS[p.id]) + ' مشاهدة</bdi>' : ''}</span></div>
  <div class="row2" style="flex:none"><button class="btn sm" data-e="${esc(p.id)}">تعديل</button>${p.pub ? `<button class="btn sm" data-n="${esc(p.id)}" title="ابعت إشعار للمتابعين">${SENT[p.id] ? '🔔 اتبلّغ' : '🔔 بلّغ'}</button>` : ''}${p.pub && VIEWS[p.id] ? `<button class="btn sm" data-z="${esc(p.id)}" title="تصفير المشاهدات">تصفير</button>` : ''}<button class="btn sm dng" data-d="${esc(p.id)}">حذف</button></div></div>`).join('') || '<div class="empty">لا توجد منشورات.</div>'}</div>`;
  $('#smap').onclick = () => {
    const base = location.origin + location.pathname.replace(/[^/]*$/, ''), d = ms => new Date(ms).toISOString().slice(0, 10);
    const u = (loc, ms) => `  <url><loc>${esc(loc)}</loc>${ms ? `<lastmod>${d(ms)}</lastmod>` : ''}</url>`;
    const posts = PUB.filter(p => !p.locked).sort((a, b) => b.createdAt - a.createdAt);
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + [u(base, posts.length ? posts[0].createdAt : Date.now())].concat(posts.map(p => u(base + 'p/' + p.id + '/', p.createdAt))).join('\n') + '\n</urlset>\n';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([xml], { type: 'application/xml' })); a.download = 'sitemap.xml'; a.click(); toast('نزل sitemap.xml (' + nAr(posts.length + 1) + ' رابط)');
  };
  $('#pane').querySelectorAll('[data-e]').forEach(b => b.onclick = () => { editing = all.find(p => p.id === b.dataset.e); tab = 'edit'; show(); });
  $('#pane').querySelectorAll('[data-z]').forEach(b => b.onclick = async () => { if (!confirm('تصفير عداد المشاهدات لهذا المنشور؟')) return; try { await DB.resetViews(b.dataset.z); delete VIEWS[b.dataset.z]; show(); toast('تم التصفير'); } catch (e) { toast('تعذر التصفير'); } });
  $('#pane').querySelectorAll('[data-n]').forEach(b => b.onclick = async () => {
    const id = b.dataset.n, p = PUB.find(x => x.id === id); if (!p) return;
    const who = PCOUNT ? 'لـ ' + nAr(PCOUNT) + ' متابع' : 'لكل المتابعين المسجلين (الموقع والتطبيق)';
    if (!confirm((SENT[id] ? 'المنشور ده اتبلّغ عنه قبل كده. ' : '') + 'هيتبعت إشعار "' + p.title + '" ' + who + ' خلال حوالي ١٠ إلى ٢٠ دقيقة. تمام؟')) return;
    try { await DB.queuePush(id); } catch (e) { toast('تعذر: ' + e.message); return; }
    if (!ghToken()) { toast('اتحط في الدور، بس مفيش توكن محفوظ فالإرسال ممكن يتأخر ساعات. حط التوكن من تبويب إعدادات الموقع'); return; }
    toast('اتحط في الدور، بنشغّل الإرسال...');
    const d = await ghDispatch();
    if (d.ok) toast('تمام، الإشعار في السكة وهيوصلك خلال دقيقة');
    else if (d.code === 401 || d.code === 403) toast('التوكن غلط أو صلاحيته خلصت. الإشعار محفوظ في الدور وهيتبعت مع أول تشغيل تلقائي');
    else if (d.code === 404) toast('مش لاقي الـ workflow في الريبو. الإشعار محفوظ في الدور وهيتبعت مع أول تشغيل تلقائي');
    else toast('الإشعار محفوظ في الدور، بس التشغيل الفوري ماجابش نتيجة (' + (d.code === -1 ? 'مشكلة إنترنت' : 'كود ' + d.code) + '). هيتبعت مع أول تشغيل تلقائي');
  });
  $('#pane').querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!confirm('حذف المنشور نهائياً؟')) return; await DB.deletePost(b.dataset.d); await load(); show(); toast('تم الحذف'); });
}
function vEdit() {
  const p = editing || { id: DB.newId(), title: '', body: '', categoryId: (CATS[0] || {}).id || '', cover: '', createdAt: Date.now(), pub: 0 };
  $('#pane').innerHTML = `<div class="panel">
  <div class="row2"><div><label>القسم</label><select id="c">${catOptions(p.categoryId)}</select></div>
  <div><label>رابط صورة الغلاف (اختياري)</label><input id="v" dir="ltr" placeholder="https://..." value="${esc(p.cover && p.cover.indexOf('demo:') ? p.cover : '')}"></div></div>
  <label>صورة مشاركة مخصصة (اختياري، لو موجودة بتتستخدم بدل الصورة اللي بتتولد تلقائي)</label><input id="si" dir="ltr" placeholder="https://..." value="${esc(p.shareImg || '')}">
  <label>ملف صوتي للقراءة (اختياري، رابط mp3 أو m4a. لو فاضي الموقع بيقرا النص بصوت الجهاز)</label><input id="au" dir="ltr" placeholder="https://..." value="${esc(p.audio || '')}">
  <label>النص (سطر فاضي بين كل فقرتين)</label><textarea id="b" maxlength="20000">${esc(p.body)}</textarea>
  <div class="err" id="er"></div>
  <div class="actions"><button class="btn pri" id="pub">نشر</button><button class="btn" id="dr">حفظ كمسودة</button>${editing ? '<button class="btn" id="up">إلغاء النشر</button>' : ''}</div></div>`;
  const save = async (publish) => {
    const b = $('#b').value.trim(), v = $('#v').value.trim(), si = $('#si').value.trim(), au = $('#au').value.trim(), er = $('#er');
    if (!b) { er.textContent = 'النص مطلوب.'; return; }
    // العنوان تلقائي من أول سطر. لو المنشور القديم عنوانه مكتوب بإيد (مش من أول سطر) بنسيبه زي ما هو
    const old = (p.title || '').trim(), t = (editing && old && old !== DB.deriveTitle(p.body || '')) ? old : (DB.deriveTitle(b) || 'خاطرة');
    if (!$('#c').value) { er.textContent = 'اعمل قسم الأول من تبويب الأقسام.'; return; }
    if (v && !/^https?:\/\//i.test(v)) { er.textContent = 'رابط الصورة لازم يبدأ بـ https://'; return; }
    if (si && !/^https:\/\//i.test(si)) { er.textContent = 'رابط صورة المشاركة لازم يبدأ بـ https://'; return; }
    if (au && !/^https:\/\//i.test(au)) { er.textContent = 'رابط الملف الصوتي لازم يبدأ بـ https://'; return; }
    try { await DB.savePost({ ...p, shareImg: si, audio: au, title: t, body: b, cover: v || (p.cover && p.cover.indexOf('demo:') === 0 ? p.cover : ''), categoryId: $('#c').value }, publish, !!(CATS.find(c => c.id === $('#c').value) || {}).exclusive); }
    catch (e) { er.textContent = 'فشل الحفظ: ' + e.message; return; }
    await load(); tab = 'posts'; editing = null; show(); toast(publish ? 'تم النشر. تقدر تبلّغ المتابعين من زرار 🔔 في القائمة' : 'تم حفظ المسودة');
  };
  $('#pub').onclick = () => save(true); $('#dr').onclick = () => save(false); if ($('#up')) $('#up').onclick = () => save(false);
}
function vInbox() {
  // القسم بيتحدد هنا وقت الموافقة — مفيش قسم مقترح من صاحب الخاطرة
  const catOpts = () => '<option value="">— اختار القسم —</option>' + catOptions('');
  // كشف التكرار: بنقارن النص من غير تشكيل ولا علامات ولا فروق بين الألف والهمزة والياء والتاء المربوطة
  const norm = (t) => String(t == null ? '' : t).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\u0600-\u06FFA-Za-z0-9]/g, '').toLowerCase();
  const pubNorm = PUB.concat(DRF).map(p => ({ title: p.title, n: norm(p.body) }));
  const inboxNorm = INBOX.map(x => norm(x.text));
  const dupNote = (i) => {
    const n = inboxNorm[i];
    if (n.length < 25) return '';
    if (inboxNorm.some((x, k) => k !== i && x === n)) return 'نفس النص موجود في الواردة كمان.';
    const hit = pubNorm.find(p => p.n && (p.n === n || (p.n.length > 40 && (p.n.indexOf(n) >= 0 || n.indexOf(p.n) >= 0))));
    return hit ? 'قريب من منشور منشور بالفعل: ' + hit.title : '';
  };
  const item = (x, i) => {
    const dup = dupNote(i), app = x.source === 'app';
    return `<div class="inbox-item">
      <div class="m"><b>${esc(x.name)}</b> <span class="badge ${app ? 'pub' : ''}">${app ? 'من التطبيق' : 'من الموقع'}</span>${x.adWatched ? '<span class="badge">شاف إعلان</span>' : ''} | <bdi>${fmtDate(x.createdAt)}</bdi>${x.email ? ' | <bdi dir="ltr">' + esc(x.email) + '</bdi>' : ''}</div>
      ${dup ? '<div class="err" style="display:block;margin:8px 0 0">⚠ ' + esc(dup) + '</div>' : ''}
      <div class="tx">${esc(x.text)}</div>
      <div class="pickcat" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px"><span style="font-family:var(--f-ui);font-size:13px;color:var(--muted)">القسم — انت اللي بتختاره:</span><select data-cs="${esc(x.id)}" style="width:auto;display:inline-block;padding:6px 8px;font-size:14px">${catOpts()}</select></div>
      <div class="actions" style="margin-top:8px;gap:6px"><button class="btn sm pri" data-ok="${esc(x.id)}">موافقة ونشر</button><button class="btn sm" data-dr="${esc(x.id)}">موافقة (مسودة)</button><button class="btn sm dng" data-no="${esc(x.id)}">رفض</button>${app ? `<button class="btn sm dng" data-blk="${esc(x.id)}" title="منع الجهاز ده من إرسال خواطر تانية">رفض وحظر الجهاز</button>` : ''}</div>
    </div>`;
  };
  $('#pane').innerHTML = `<h3 style="font-family:var(--f-head);margin:6px 0 10px">خواطر وصلت من القراء (${nAr(INBOX.length)})</h3>
    <p class="ui" style="font-size:13px;color:var(--muted);margin:0 0 12px">مفيش حاجة بتظهر على الموقع غير لما توافق. القسم بتختاره انت من اللستة اللي جنب كل خاطرة قبل الموافقة (مفيش قسم مقترح من صاحب الخاطرة)، وبعد الموافقة بتظهر في القسم ده وفي «من المستخدمين»، واسم صاحبها بيظهر تحتها. لو اخترت «من المستخدمين» بالذات، الخاطرة بتنزل في «من المستخدمين» بس ومش بتنزل في أي قسم تاني.</p>` +
    (INBOX_ERR ? `<div class="err" style="display:block">تعذر قراءة الواردة من قاعدة البيانات، فمش معناها إن مفيش خواطر. غالبا قواعد فايربيز (Rules) لسه القديمة: الصق ملف database.rules.json الجديد في Realtime Database ثم Rules واضغط Publish، وتأكد إنك داخل بحساب الأدمن.<br><bdi dir="ltr" style="font-size:12px">${esc(INBOX_ERR)}</bdi></div>` : '') +
    (INBOX.length ? INBOX.map(item).join('') : '<div class="empty">مفيش خواطر واردة.</div>') +
    `<h3 style="font-family:var(--f-head);margin:26px 0 10px">المشتركين بالإيميل (${nAr(SUBS.length)})</h3>
    <div class="actions" style="margin-top:0"><button class="btn sm pri" id="csv" ${SUBS.length ? '' : 'disabled'}>تصدير الإيميلات CSV</button></div>
    ${SUBS_ERR ? '<div class="err" style="display:block">تعذر قراءة المشتركين (نفس سبب الـ Rules). <bdi dir="ltr" style="font-size:12px">' + esc(SUBS_ERR) + '</bdi></div>' : ''}<p class="ui" style="font-size:12px;color:var(--muted)">لما تبعت لهم، حط الإيميلات في خانة BCC عشان محدش يشوف إيميل التاني.</p>
    ${Object.keys(BLK).length ? `<h3 style="font-family:var(--f-head);margin:26px 0 10px">أجهزة محظورة (${nAr(Object.keys(BLK).length)})</h3><p class="ui" style="font-size:12px;color:var(--muted);margin:0 0 8px">الأجهزة دي مش قادرة تبعت خواطر.</p><div class="list">${Object.keys(BLK).map(k => `<div class="item"><div class="l"><span class="m"><bdi dir="ltr">${esc(k)}</bdi></span></div><div class="row2" style="flex:none"><button class="btn sm" data-unb="${esc(k)}">فك الحظر</button></div></div>`).join('')}</div>` : ''}`;
  const approve = async (btn, publish) => {
    const x = INBOX.find(y => y.id === btn.dataset.ok || y.id === btn.dataset.dr); if (!x) return;
    const sel = $('#pane').querySelector('[data-cs="' + x.id + '"]');
    const cat = sel ? sel.value : '';
    if (!cat) {
      if (sel) { sel.style.outline = '2px solid var(--danger)'; sel.focus(); }
      toast('اختار القسم الأول، بعدها وافق');
      return;
    }
    const ex = !!(CATS.find(c => c.id === cat) || {}).exclusive;
    btn.disabled = true;
    try {
      await DB.approveSubmission(x, cat, publish, ex);
      await load(); show();
      toast(publish ? 'اتنشرت باسم ' + x.name : 'اتحولت لمسودة. افتحها من المنشورات وراجعها وانشرها');
    } catch (e) { btn.disabled = false; toast('تعذر: ' + e.message); }
  };
  $('#pane').querySelectorAll('[data-ok]').forEach(b => b.onclick = () => approve(b, true));
  $('#pane').querySelectorAll('[data-dr]').forEach(b => b.onclick = () => approve(b, false));
  $('#pane').querySelectorAll('[data-no]').forEach(b => b.onclick = async () => { if (!confirm('رفض وحذف الخاطرة دي نهائيا؟')) return; try { await DB.deleteSubmission(b.dataset.no); await load(); show(); toast('اتحذفت'); } catch (e) { toast('تعذر: ' + e.message); } });
  $('#pane').querySelectorAll('[data-blk]').forEach(b => b.onclick = async () => {
    if (!confirm('رفض الخاطرة ومنع الجهاز ده من إرسال خواطر تانية؟ (مفيد لو ده سبام)')) return;
    try { await DB.blockDevice(b.dataset.blk); await DB.deleteSubmission(b.dataset.blk); await load(); show(); toast('اتحظر الجهاز واتحذفت الخاطرة'); } catch (e) { toast('تعذر: ' + e.message); }
  });
  $('#pane').querySelectorAll('[data-unb]').forEach(b => b.onclick = async () => { try { await DB.unblockDevice(b.dataset.unb); await load(); show(); toast('اتفك الحظر'); } catch (e) { toast('تعذر: ' + e.message); } });
  if ($('#csv')) $('#csv').onclick = () => {
    const q = (t) => { t = String(t); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
    const rows = ['email,date'].concat(SUBS.map(x => q(x.e) + ',' + new Date(x.t).toISOString().slice(0, 10)));
    const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' })); x.download = 'khawater-subscribers.csv'; x.click(); toast('نزل الملف (' + nAr(SUBS.length) + ' إيميل)');
  };
}
function vCats() {
  const row = (c) => isUsersCat(c.id)
    ? `<div class="item"><div class="l"><b>${esc(c.name)}<span class="badge pub">قسم ثابت</span></b><span class="m">الترتيب ${c.order} | ${PUB.filter(p => p.categoryId === c.id).length} منشور</span><br><span class="m">ده قسم «من المستخدمين» اللي في الموقع: أي بوست تحطه فيه بينزل فيه بس ومش في أي قسم تاني، ومينفعش يتمسح ولا يتغيّر اسمه.</span></div></div>`
    : `<div class="item"><div class="l"><b>${c.exclusive ? '🔒 ' : ''}${esc(c.name)}${c.exclusive ? '<span class="badge">حصري للمشتركين</span>' : ''}</b><span class="m">الترتيب ${c.order} | ${PUB.filter(p => p.categoryId === c.id).length} منشور</span></div>
  <div class="row2" style="flex:none"><button class="btn sm" data-k="${esc(c.id)}">${c.exclusive ? 'خليه عادي' : '🔒 خليه حصري'}</button><button class="btn sm" data-r="${esc(c.id)}">إعادة تسمية</button><button class="btn sm dng" data-x="${esc(c.id)}">حذف</button></div></div>`;
  $('#pane').innerHTML = `<div class="panel"><div class="list" style="margin-top:16px">${CATS.map(row).join('')}</div>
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

const PERM_INFO = [['vip', 'يفتح الخواطر الحصرية', 'الأقسام والبوستات المقفولة'], ['noWatermark', 'يشيل العلامة المائية', 'من صورة المشاركة'], ['noSignature', 'يشيل الاسم والتوقيع', 'السطرين اللي أسفل صورة المشاركة'], ['download', 'تنزيل البوست كصورة', 'زرار "حفظ كصورة"'], ['subName', 'اسم المشترك على الصورة', 'بدل توقيع الموقع (الاسم من الكود)']];
const planCodes = (id) => CODES.filter(c => c.planId === id).length;
const legacyCodes = () => CODES.filter(c => !c.planId).length;
const swHtml = (p, k, t, d) => p.id === 'free' && k === 'download' ? `<label class="sw"><input type="checkbox" checked disabled><i></i><span>${t}<small>مفتوح دايماً للزائر من غير اشتراك</small></span></label>` : `<label class="sw"><input type="checkbox" data-p="${esc(p.id)}" data-k="${k}" ${p.perms[k] ? 'checked' : ''}><i></i><span>${t}<small>${d}</small></span></label>`;
function vPlans() {
  const free = PLANS.find(p => p.id === 'free'), paid = PLANS.filter(p => p.id !== 'free');
  const item = (p, i) => `<div class="item"><div class="l"><b>${esc(p.name)}${p.id === 'free' ? '<span class="badge">للزائر من غير كود</span>' : `<span class="badge pub"><bdi>${nAr(planCodes(p.id))}</bdi> كود</span>`}</b></div>
  <div style="flex:1 1 100%">${PERM_INFO.map(([k, t, d]) => swHtml(p, k, t, d)).join('')}</div>
  <div class="row2">${p.id === 'free' ? '' : `<button class="btn sm" data-up="${esc(p.id)}" ${i === 0 ? 'disabled' : ''}>▲</button><button class="btn sm" data-dn="${esc(p.id)}" ${i === paid.length - 1 ? 'disabled' : ''}>▼</button><button class="btn sm" data-rn="${esc(p.id)}">إعادة تسمية</button><button class="btn sm dng" data-dl="${esc(p.id)}">حذف</button>`}</div></div>`;
  $('#pane').innerHTML = `<div class="panel"><p class="ui" style="font-size:13px;color:var(--muted)">الخطة مجموعة مفاتيح. اعمل خطط بقدر ما تحب، وكل كود اشتراك بتختار له خطة. الزائر من غير كود بياخد خطة "الزائر". أي تغيير في مفتاح بيتحفظ فوراً وبيسري على الكل.</p>
  ${legacyCodes() ? `<p class="ui" style="font-size:13px;color:var(--muted)"><bdi>${nAr(legacyCodes())}</bdi> كود قديم من غير خطة، شغالين زي ما كانوا (يفتحوا الحصري، وينزّلوا الصورة من غير اسم ولا علامة). اختار لهم خطة من تبويب المشتركين لما تحب.</p>` : ''}
  <div class="list" style="margin-top:16px">${[free].filter(Boolean).concat(paid).map((p, i) => item(p, p.id === 'free' ? 0 : i - 1)).join('')}</div>
  <label>خطة جديدة</label><div class="row2"><input id="np" maxlength="40" placeholder="مثال: بدون علامة مائية"><button class="btn pri" id="addp" style="flex:none">إضافة</button></div></div>`;
  const P = (id) => PLANS.find(x => x.id === id), rf = async () => { await load(); show(); };
  $('#pane').querySelectorAll('input[data-k]').forEach(i => i.onchange = async () => { const p = P(i.dataset.p); p.perms[i.dataset.k] = i.checked; try { await DB.savePlan(p); toast('تم الحفظ'); } catch (e) { i.checked = !i.checked; toast('فشل الحفظ'); } });
  $('#addp').onclick = async () => {
    const n = $('#np').value.trim(); if (!n) { toast('اكتب اسم الخطة'); return; }
    await DB.savePlan({ id: DB.newId(), name: n, order: Math.max(0, ...paid.map(c => c.order)) + 1, perms: { vip: true, noWatermark: false, noSignature: false, download: true, subName: false } }); await rf(); toast('تم إضافة الخطة');
  };
  $('#pane').querySelectorAll('[data-rn]').forEach(b => b.onclick = async () => { const p = P(b.dataset.rn), n = prompt('الاسم الجديد', p.name); if (n && n.trim()) { await DB.savePlan({ ...p, name: n.trim() }); await rf(); } });
  const mv = (id, d) => async () => { const i = paid.findIndex(x => x.id === id), j = i + d; if (j < 0 || j >= paid.length) return; const a = paid[i], b = paid[j], o = a.order; await DB.savePlan({ ...a, order: b.order === a.order ? b.order + d : b.order }); await DB.savePlan({ ...b, order: o }); await rf(); };
  $('#pane').querySelectorAll('[data-up]').forEach(b => b.onclick = mv(b.dataset.up, -1));
  $('#pane').querySelectorAll('[data-dn]').forEach(b => b.onclick = mv(b.dataset.dn, 1));
  $('#pane').querySelectorAll('[data-dl]').forEach(b => b.onclick = async () => {
    const p = P(b.dataset.dl), used = CODES.filter(c => c.planId === p.id), others = paid.filter(x => x.id !== p.id);
    if (used.length) {
      if (!others.length) { alert(`في ${used.length} كود على الخطة دي ومفيش خطة تانية تنقلهم لها. اعمل خطة جديدة الأول.`); return; }
      const r = prompt(`في ${used.length} كود على خطة "${p.name}". اكتب رقم الخطة اللي تنقلهم لها:\n` + others.map((x, i) => `${i + 1}) ${x.name}`).join('\n') + '\n\n(اضغط إلغاء عشان متحذفش)');
      const t = others[(parseInt(r, 10) || 0) - 1]; if (!t) return;
      for (const c of used) await DB.saveCode({ ...c, planId: t.id });
    } else if (!confirm(`حذف خطة "${p.name}"؟`)) return;
    await DB.deletePlan(p.id); await rf(); toast('تم الحذف');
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
const planOpts = (sel, legacy) => (legacy ? '<option value="">قديم (بدون خطة)</option>' : '') + PLANS.filter(p => p.id !== 'free').map(p => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
function vSubs() {
  const dev = (id) => Object.values(MEMB).filter(v => v === id).length;
  $('#pane').innerHTML = `<div class="panel"><p class="ui" style="font-size:13px;color:var(--muted)">كل مشترك ليه كود وخطة. ابعت الكود له، وصلاحياته بتيجي من الخطة اللي اخترتها (الخطط في تبويب الخطط). عدد الأجهزة بيبان جنب كل كود، ولو لقيت كود اتشارك اوقفه.</p>
  <label>اسم المشترك (ليك انت بس)</label><input id="nl" maxlength="60" placeholder="مثال: أحمد">
  <label>الخطة</label><select id="npl">${planOpts('')}</select>
  <label>الاسم على صورة المشترك (اختياري، لو الخطة فيها مفتاح الاسم، الافتراضي اسم المشترك)</label><input id="nn" maxlength="60" placeholder="اتركه فاضي لاستخدام الاسم أعلاه">
  <label>مدة الاشتراك بالأيام</label><div class="row2"><input id="nd" type="number" min="1" max="3650" value="30" dir="ltr"><button class="btn pri" id="nk" style="flex:none">إنشاء كود</button></div>
  <div class="list" style="margin-top:18px">${CODES.map(c => { const st = codeState(c); return `<div class="item"><div class="l"><b>${esc(c.label)}<span class="badge ${st.cls}">${st.txt}</span></b><span class="m"><bdi dir="ltr" style="letter-spacing:1px">${esc(c.id)}</bdi> | <bdi>${nAr(dev(c.id))} جهاز</bdi></span><br><span class="m">${st.end}</span><br><span class="m">الاسم على الصورة: ${esc(c.displayName || c.label)}</span><br><select class="plansel" data-pl="${esc(c.id)}">${planOpts(c.planId || '', !c.planId)}</select></div>
  <div class="row2" style="flex:none"><button class="btn sm" data-cp="${esc(c.id)}">نسخ</button><button class="btn sm" data-d="${esc(c.id)}">المدة</button><button class="btn sm" data-nm="${esc(c.id)}">الاسم</button><button class="btn sm" data-t="${esc(c.id)}">${c.active ? 'إيقاف' : 'تفعيل'}</button><button class="btn sm dng" data-x="${esc(c.id)}">حذف</button></div></div>`; }).join('') || '<div class="empty">لا يوجد مشتركين بعد.</div>'}</div></div>`;
  $('#nk').onclick = async () => {
    const l = $('#nl').value.trim(); if (!l) { toast('اكتب اسم المشترك'); return; }
    if (!$('#npl').value) { toast('اعمل خطة الأول من تبويب الخطط'); return; }
    const days = Math.max(1, Math.min(3650, parseInt($('#nd').value, 10) || 30)), id = DB.genCode(); await DB.saveCode({ id, label: l, planId: $('#npl').value, displayName: $('#nn').value.trim(), active: true, createdAt: Date.now(), expiresAt: Date.now() + days * 86400000 }); await load(); show(); toast('الكود: ' + id);
  };
  $('#pane').querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(b.dataset.cp); toast('تم نسخ الكود'); });
  $('#pane').querySelectorAll('[data-d]').forEach(b => b.onclick = async () => {
    const c = CODES.find(x => x.id === b.dataset.d), r = prompt('اكتب عدد الأيام من النهاردة (مثلاً 30).\nأو اكتب +30 عشان تزوّد على المدة الحالية.', '30'); if (!r) return;
    const n = parseInt(r.replace('+', ''), 10); if (!n || n < 1 || n > 3650) { toast('رقم غير صحيح'); return; }
    const base = r.trim().startsWith('+') ? Math.max(Date.now(), c.expiresAt || 0) : Date.now();
    await DB.saveCode({ ...c, expiresAt: base + n * 86400000 }); await load(); show(); toast('تم تحديث المدة');
  });
  $('#pane').querySelectorAll('[data-pl]').forEach(b => b.onchange = async () => { const c = CODES.find(x => x.id === b.dataset.pl); if (!b.value) return; await DB.saveCode({ ...c, planId: b.value }); await load(); show(); toast('تم تغيير الخطة'); });
  $('#pane').querySelectorAll('[data-nm]').forEach(b => b.onclick = async () => { const c = CODES.find(x => x.id === b.dataset.nm), n = prompt('الاسم اللي يظهر على صورة المشترك (سيبه فاضي لاستخدام اسم الكود)', c.displayName || ''); if (n === null) return; await DB.saveCode({ ...c, displayName: n.trim() }); await load(); show(); });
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
  <label>رابط تحميل التطبيق (APK) — لو فاضي بيستخدم app/khawater.apk</label><input id="d1" dir="ltr" maxlength="300" placeholder="app/khawater.apk" value="${esc(SET.downloadUrl || '')}">
  <p class="ui" style="font-size:12px;color:var(--muted);line-height:1.8;margin:6px 0 14px">ده اللي بيظهر في زرار «حمّل تطبيق خواطر» وفي الشريط اللي فوق في الموبايل. يقبل مسار في الريبو زي app/khawater.apk أو رابط كامل يبدأ بـ https://.</p>
  <label>إعلانات جوجل أدسنس</label><div class="chk"><select id="a0"><option value="">متوقفة</option><option value="1" ${SET.adsOn === '1' ? 'selected' : ''}>شغالة</option></select></div>
  <label>AdSense publisher ID (بيبدأ بـ ca-pub-)</label><input id="a1" dir="ltr" maxlength="40" placeholder="ca-pub-0000000000000000" value="${esc(SET.adsClient || '')}">
  <label>Slot ID - إعلان تحت الهيدر في الرئيسية</label><input id="a2" dir="ltr" maxlength="20" placeholder="1234567890" value="${esc(SET.adsSlotTop || '')}">
  <label>Slot ID - إعلان بعد أول فقرة في الخاطرة</label><input id="a3" dir="ltr" maxlength="20" placeholder="1234567890" value="${esc(SET.adsSlotPost || '')}">
  <label>Slot ID - إعلان بين البوستات (كل ٥)</label><input id="a4" dir="ltr" maxlength="20" placeholder="1234567890" value="${esc(SET.adsSlotList || '')}">
  <label>Slot ID - إعلان قبل الفوتر</label><input id="a5" dir="ltr" maxlength="20" placeholder="1234567890" value="${esc(SET.adsSlotBottom || '')}">
  <p class="ui" style="font-size:12px;color:var(--muted);line-height:1.8;margin:6px 0 0">لو الإعلانات متوقفة أو الـ ID فاضي، مفيش أي كود أدسنس بيتحمّل وأماكن الإعلانات مش بتظهر خالص.</p>
  <div class="actions"><button class="btn pri" id="ss">حفظ</button>${DB.DEMO ? '<button class="btn" id="rs">إعادة البيانات التجريبية</button>' : ''}</div></div>
  <div class="panel"><label>تشغيل إرسال الإشعارات فورًا (اختياري)</label>
  <p class="ui" style="font-size:12px;color:var(--muted);line-height:1.9;margin:0 0 8px">زرار 🔔 بيحط الخاطرة في الدور، والإرسال بيطلع مع أول تشغيل تلقائي، وممكن يتأخر ساعات. لو حطيت توكن جيتهاب هنا، الإرسال هيطلع في ثواني بعد ما تدوس 🔔.<br>التوكن بيتخزن في المتصفح ده بس. مش بيتبعت لقاعدة البيانات ولا بيتكتب في الكود ولا في أي لوج.</p>
  <input id="gh1" type="password" dir="ltr" autocomplete="off" spellcheck="false" maxlength="200" placeholder="github_pat_...">
  <div class="actions" style="margin-top:10px"><button class="btn pri" id="gh2">حفظ التوكن</button><button class="btn" id="gh3">مسح التوكن</button></div>
  <p class="ui" id="gh4" style="font-size:12px;color:var(--muted);margin:8px 0 0"></p></div>`;
  $('#ss').onclick = async () => { { const o = { siteName: $('#s1').value.trim() || 'خواطر', tagline: $('#s2').value.trim(), about: $('#s3').value.trim(), contactPhone: $('#w1').value.replace(/\D/g, ''), contactText: $('#w2').value.trim(), sponsorOn: $('#p0').value, sponsorName: $('#p1').value.trim(), sponsorText: $('#p2').value.trim(), sponsorUrl: $('#p3').value.trim(), sponsorImage: $('#p4').value.trim() }; const uu = $('#u6').value.trim(); if (uu && !/^https?:\/\//i.test(uu)) return toast('رابط التحديث لازم يبدأ بـ https://'); if ($('#u0').value === '1' && !$('#u2').value.trim() && !$('#u5').value.trim()) return toast('اكتب عنوان أو نص للإشعار'); Object.assign(o, { updOn: $('#u0').value, updStyle: $('#u1').value, updTitle: $('#u2').value.trim(), updVersion: $('#u3').value.trim(), updDate: $('#u4').value, updBody: $('#u5').value.trim(), updUrl: uu }); const g1 = $('#g1').value.trim(), g2 = $('#g2').value.trim(); if (g1 !== o.siteName) o.sigLine1 = g1; if (g2 !== siteUrl()) o.sigLine2 = g2; const m1 = $('#m1').value.trim(), m2 = $('#m2').value; if (m1 !== o.siteName) o.wmText = m1; if (m2 !== 'light') o.wmLevel = m2; const fd = footDefaults(o), f1 = $('#f1').value.trim(), f2 = $('#f2').value.trim(); if (f1 !== fd.footerLine) o.footerLine = f1; if (f2 !== fd.copyright) o.copyright = f2; Object.assign(o, { downloadUrl: $('#d1').value.trim(), adsOn: $('#a0').value, adsClient: $('#a1').value.trim(), adsSlotTop: $('#a2').value.trim(), adsSlotPost: $('#a3').value.trim(), adsSlotList: $('#a4').value.trim(), adsSlotBottom: $('#a5').value.trim() }); await DB.saveSettings(o); } await load(); toast('تم الحفظ'); };
  if ($('#rs')) $('#rs').onclick = () => { DB.resetDemo(); location.reload(); };
  const ghStatus = () => { const el = $('#gh4'); if (el) el.textContent = ghToken() ? 'التوكن محفوظ على المتصفح ده ✓' : 'مفيش توكن محفوظ. الإرسال هيمشي مع التشغيل التلقائي بس، وممكن يتأخر ساعات.'; };
  ghStatus();
  $('#gh2').onclick = () => { const t = ($('#gh1').value || '').trim(); if (t.length < 20) return toast('التوكن قصير أوي، اتأكد إنك لزقت التوكن كله'); try { localStorage.setItem(GH_TOKEN_KEY, t); } catch (e) { return toast('المتصفح مش سامح بالحفظ'); } $('#gh1').value = ''; ghStatus(); toast('اتحفظ على المتصفح ده'); };
  $('#gh3').onclick = () => { try { localStorage.removeItem(GH_TOKEN_KEY); } catch (e) {} $('#gh1').value = ''; ghStatus(); toast('اتمسح من المتصفح'); };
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
  const h = location.hash.replace('#', ''); if (['posts', 'edit', 'cats', 'inbox', 'subs', 'plans', 'settings'].includes(h)) tab = h;
  show();
}
$('#themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾';
if (DB.DEMO) $('#demoBanner').hidden = false;
DB.onAuth(u => (u && !u.isAnonymous) ? start() : loginView());
