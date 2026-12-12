/* طبقة البيانات: فايربيز Realtime Database أو وضع تجريبي ببيانات وهمية */
(function () {
  const cfg = window.FIREBASE_CONFIG || {};
  const DEMO = !cfg.apiKey || cfg.apiKey.indexOf('PASTE_') === 0;
  const DAY = 86400000, now = Date.now();
  const SEED = {
    settings: { siteName: 'خواطر', tagline: 'كلمات تُقرأ على مهل', about: 'مساحة هادئة للكلمات الطيبة، من القلب إلى القلب.' },
    categories: {
      islami: { name: 'إسلامي', order: 1 }, jomaa: { name: 'بوستات يوم الجمعة', order: 2 },
      adha: { name: 'عيد أضحى', order: 3 }, love: { name: 'عيد حب', order: 4 }, mother: { name: 'عيد أم', order: 5 },
      vip: { name: 'خواطر حصرية', order: 6, exclusive: true }
    },
    posts: {
      p1: { title: 'جمعة مباركة', categoryId: 'jomaa', createdAt: now - 1 * DAY, body: 'اللهم اجعل لنا في هذا اليوم نصيباً من رحمتك، وفرجاً قريباً لكل مهموم، وراحةً لكل قلب أتعبه الطريق.\n\nأكثروا من الصلاة على النبي ﷺ، وادعوا بما في قلوبكم، فهذه ساعة لا تُرَدّ فيها الدعوات.', cover: 'demo:1' },
      p2: { title: 'إن مع العسر يسرا', categoryId: 'islami', createdAt: now - 2 * DAY, body: 'لا تحزن على ما فاتك، فربّ تأخيرٍ كان في طيّاته خير لا تراه الآن.\n\nثق بالله، فهو أعلم بما يصلحك منك، وأرحم بك من نفسك.', cover: '' },
      p3: { title: 'يا أمي', categoryId: 'mother', createdAt: now - 4 * DAY, body: 'كل عام وأنتِ الدعاء المستجاب في حياتي، والدار التي أعود إليها مهما ابتعدت.\n\nلا تكفي الكلمات لشكرك، لكن يكفي أن أقول: الحمد لله أنك أمي.', cover: 'demo:2' },
      p4: { title: 'أيام العشر', categoryId: 'adha', createdAt: now - 6 * DAY, body: 'ما من أيامٍ العملُ الصالحُ فيها أحبُّ إلى الله من هذه الأيام. فاغتنموها بالذكر والصيام والصدقة وصلة الرحم.\n\nعيدكم مبارك، وتقبل الله منا ومنكم.', cover: '' },
      p5: { title: 'الحب الصادق', categoryId: 'love', createdAt: now - 8 * DAY, body: 'الحب ليس كلمة تُقال في يوم واحد، بل موقفٌ يتكرر كل يوم، ويدٌ تمتد حين يضيق الحال.\n\nكن لمن تحب سنداً، قبل أن تكون وعداً.', cover: 'demo:3' },
      v1: { title: 'سرّ الطمأنينة', categoryId: 'vip', createdAt: now - 12 * 3600000, body: 'محتوى حصري للمشتركين', locked: true, cover: '' },
      v2: { title: 'رسالة إلى قلب متعب', categoryId: 'vip', createdAt: now - 30 * 3600000, body: 'محتوى حصري للمشتركين', locked: true, cover: '' },
      p6: { title: 'صباح الخير', categoryId: 'islami', createdAt: now - 9 * DAY, body: 'أصبحنا وأصبح الملك لله. اللهم ما أصبح بنا من نعمة فمنك وحدك لا شريك لك، فلك الحمد ولك الشكر.', cover: '' }
    },
    codes: { 'KH7M-4QXR': { label: 'مشترك تجريبي', planId: 'gold', active: true, createdAt: now - 5 * DAY, expiresAt: now + 25 * DAY }, 'KHB2-9TWP': { label: 'أحمد', planId: 'read', active: false, createdAt: now - 9 * DAY, expiresAt: now + 21 * DAY }, 'KHEX-2222': { label: 'منتهي', active: true, createdAt: now - 40 * DAY, expiresAt: now - 10 * DAY } },
    plans: {
      free: { name: 'زائر (بدون كود)', order: 0, free: true, perms: { vip: false, noWatermark: false, noSignature: false, download: true, subName: false } },
      gold: { name: 'ذهبي', order: 1, perms: { vip: true, noWatermark: true, noSignature: true, download: true, subName: false } },
      read: { name: 'قراءة فقط', order: 2, perms: { vip: true, noWatermark: false, noSignature: false, download: false, subName: true } }
    },
    members: { m1: 'KH7M-4QXR', m2: 'KH7M-4QXR' },
    vip: { v1: { body: 'هذا نص حصري للمشتركين فقط.\n\nيظهر هنا النص الكامل للخاطرة بعد تفعيل الكود.' }, v2: { body: 'خاطرة ثانية حصرية.\n\nلا تظهر لغير المشتركين أبداً.' } },
    views: { p1: 128, p2: 340, p3: 57, p4: 91, p5: 214, p6: 33 },
    drafts: { d1: { title: 'مسودة: خاطرة عن الصبر', categoryId: 'islami', createdAt: now - 3600000, body: 'الصبر جميل، وما بعده أجمل.', cover: '' } }
  };
  const PERM_KEYS = ['vip', 'noWatermark', 'noSignature', 'download', 'subName'];
  const LS = 'khawater_demo_v1';
  const demoLoad = () => { try { return JSON.parse(localStorage.getItem(LS)) || JSON.parse(JSON.stringify(SEED)); } catch (e) { return JSON.parse(JSON.stringify(SEED)); } };
  const demoSave = (d) => { try { localStorage.setItem(LS, JSON.stringify(d)); } catch (e) {} };
// العنوان بيتاخد تلقائي من أول سطر في النص: أول سطر مش فاضي، من غير علامات في الأول، ومقصوص عند آخر كلمة كاملة لو طويل
  function deriveTitle(body, max) {
    max = max || 60;
    const line = String(body == null ? '' : body).split(/\n/).map(x => x.trim()).find(x => x) || '';
    let t = line.replace(/^[\s"'«»“”\-–—•*#>✦✿❁]+/, '').replace(/\s+/g, ' ').trim();
    if (t.length > max) { const k = t.lastIndexOf(' ', max); t = t.slice(0, k > max * 0.5 ? k : max).replace(/[\s.,،؛:؟?!]+$/, '') + '…'; }
    return t;
  }
// النص اللي بيتعرض/بيتقرا: لو العنوان مشتق من أول سطر (والسطر كله اتحط عنوان من غير قص) بنشيل السطر ده من أول النص. غير كده النص زي ما هو.
  function shownBody(title, body) {
    const b = String(body == null ? '' : body), lines = b.split('\n'), i = lines.findIndex(x => x.trim());
    if (i < 0) return b;
    const clean = lines[i].trim().replace(/^[\s"'«»“”\-–—•*#>✦✿❁]+/, '').replace(/\s+/g, ' ').trim();
    if (clean.length > 60 || String(title == null ? '' : title).trim() !== clean) return b;
    const rest = lines.slice(i + 1).join('\n').replace(/^\s+/, '');
    return rest.trim() ? rest : b;
  }
  const withTitle = (p) => (p.title && String(p.title).trim()) ? p : Object.assign({}, p, { title: deriveTitle(p.body) || 'خاطرة' });
  const toList = (o) => Object.keys(o || {}).map(k => Object.assign({ id: k }, o[k]));
  // فايربيز SDK: في الأدمن بيكون محمّل من الصفحة. في الصفحة العامة بيتحمّل بس لما يتحتاج (كتابة، عدّاد مشاهدات، دخول بكود)،
  // وقراءة المحتوى العام بتتم بطلب HTTPS واحد من غير ما ننتظر الـ SDK.
  let fdb = null, fauth = null, sdkP = null, authLoadP = null;
  const SDKV = '10.12.2';
  const loadJs = (names) => Promise.all(names.map((n) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://www.gstatic.com/firebasejs/' + SDKV + '/firebase-' + n + '-compat.js'; s.async = false; s.onload = ok; s.onerror = () => no(new Error('sdk-load')); document.head.appendChild(s); })));
  const initSdk = () => { firebase.initializeApp(cfg); fdb = firebase.database(); fauth = firebase.auth ? firebase.auth() : null; };
  if (!DEMO && window.firebase && firebase.database) initSdk();
  const sdk = async () => {
    if (DEMO) return null;
    if (!fdb) { sdkP = sdkP || (async () => { if (!window.firebase) await loadJs(['app', 'database']); else if (!firebase.database) await loadJs(['database']); initSdk(); })(); try { await sdkP; } catch (e) { sdkP = null; throw e; } }
    return fdb;
  };
  const ensureAuth = async () => { await sdk(); if (!fauth) { authLoadP = authLoadP || (firebase.auth ? Promise.resolve() : loadJs(['auth'])); try { await authLoadP; } catch (e) { authLoadP = null; throw e; } fauth = firebase.auth(); } return fauth; };
  // هل فيه جلسة دخول محفوظة (كود اشتراك أو أدمن)؟ لو لأ منحمّلش مكتبة الدخول خالص
  const hasAuthSession = () => new Promise((res) => {
    try {
      const r = indexedDB.open('firebaseLocalStorageDb');
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
      r.onerror = () => res(false);
      r.onsuccess = () => { try { const db = r.result; if (!db.objectStoreNames.contains('firebaseLocalStorage')) { db.close(); res(false); return; } const q = db.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').count(); q.onsuccess = () => { db.close(); res(q.result > 0); }; q.onerror = () => { db.close(); res(true); }; } catch (e) { res(true); } };
    } catch (e) { res(true); }
  });
  const LOCKED_TEXT = 'محتوى حصري للمشتركين';
  const onceUser = (a) => new Promise((r) => { const un = a.onAuthStateChanged((u) => { un(); r(u); }); });
  let authP = null;
  const authReadyFn = () => authP || (authP = DEMO ? Promise.resolve(null) : (fauth ? onceUser(fauth) : hasAuthSession().then((has) => has ? ensureAuth().then(onceUser) : null)));
  // جلسة مجهولة (Anonymous) للزائر: بندخل بيها مرة واحدة، وبيبقى ليه uid ثابت على الجهاز.
  // الكتابة في submissions مربوطة بالـ uid ده، فكل جهاز ليه مكان واحد بس في طابور المراجعة.
  const ensureAnon = async () => {
    let u = await authReadyFn();
    if (!u) { u = (await (await ensureAuth()).signInAnonymously()).user; authP = Promise.resolve(u); }
    return u;
  };
  const uid = () => 'x' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

  const PUBLIC_NODES = new Set(['settings', 'categories', 'posts', 'views', 'plans']), DBURL = String(cfg.databaseURL || '').replace(/\/$/, '');
  async function read(path) {
    if (DEMO) { const d = demoLoad(); return d[path] || {}; }
    if (!fdb && PUBLIC_NODES.has(path)) { const r = await fetch(DBURL + '/' + path + '.json'); if (!r.ok) throw new Error('read ' + path + ' ' + r.status); return (await r.json()) || {}; }
    const s = await (await sdk()).ref(path).once('value'); return s.val() || {};
  }
  async function write(path, val) {
    if (DEMO) { const d = demoLoad(); const [a, b] = path.split('/'); d[a] = d[a] || {}; if (val === null) delete d[a][b]; else d[a][b] = val; demoSave(d); return; }
    return (await sdk()).ref(path).set(val);
  }
  async function writeSettings(obj) {
    if (DEMO) { const d = demoLoad(); d.settings = obj; demoSave(d); return; }
    return (await sdk()).ref('settings').set(obj);
  }

  window.shownBody = shownBody;
  window.DB = {
    DEMO, PERM_KEYS, LOCKED_TEXT, vipAudio: {}, deriveTitle, shownBody, sdk,
    async settings() { return Object.assign({ siteName: 'خواطر', tagline: '', about: '', contactPhone: '201033838648', contactText: 'السلام عليكم، عايز أشترك في خواطر وآخد كود الاشتراك.', sponsorOn: '', sponsorName: '', sponsorText: '', sponsorUrl: '', sponsorImage: '' }, await read('settings')); },
    async categories() { return toList(await read('categories')).sort((a, b) => a.order - b.order); },
    async posts() { return toList(await read('posts')).map(withTitle).sort((a, b) => b.createdAt - a.createdAt); },
    async drafts() { return toList(await read('drafts')).map(withTitle).sort((a, b) => b.createdAt - a.createdAt); },
    async resetViews(id) { await write('views/' + id, null); },
    async views() { try { return await read('views'); } catch (e) { return {}; } },
    // عدّاد المشاهدات: زيادة واحدة بس (القواعد ترفض أي قيمة تانية)
    async hit(id) {
      if (DEMO) { const d = demoLoad(); d.views = d.views || {}; d.views[id] = (d.views[id] || 0) + 1; demoSave(d); return d.views[id]; }
      const r = await (await sdk()).ref('views/' + id).transaction(c => (c || 0) + 1);
      return r.snapshot.val();
    },
    newId() { return DEMO ? uid() : (fdb ? fdb.ref('posts').push().key : uid()); },
    // نشر = يتكتب في posts ويتمسح من drafts. مسودة = العكس.
    // نشر في قسم عادي: posts فيها كل حاجة. نشر في قسم حصري: posts فيها العنوان بس (وعلامة locked)،
    // والنص الحقيقي في vip (مقفول، يقراه المشتركين بس). مسودة: drafts.
    async savePost(p, publish, exclusive) {
      const rec = { title: p.title, body: p.body, categoryId: p.categoryId || '', cover: p.cover || '', createdAt: p.createdAt, sort: -p.createdAt, ...(p.shareImg ? { shareImg: p.shareImg } : {}), ...(p.audio ? { audio: p.audio } : {}), ...(p.author ? { author: String(p.author).slice(0, 40) } : {}) };
      if (!publish) { await write('drafts/' + p.id, rec); await write('posts/' + p.id, null); await write('vip/' + p.id, null); return; }
      if (exclusive) {
        await write('vip/' + p.id, Object.assign({ body: p.body }, p.audio ? { audio: p.audio } : {}));
        { const pub = Object.assign({}, rec, { body: LOCKED_TEXT, locked: true }); delete pub.audio; await write('posts/' + p.id, pub); }
      } else {
        await write('posts/' + p.id, rec); await write('vip/' + p.id, null);
      }
      await write('drafts/' + p.id, null);
    },
    async deletePost(id) { await write('posts/' + id, null); await write('drafts/' + id, null); try { await write('vip/' + id, null); await write('views/' + id, null); } catch (e) {} },
    async vipAll() { try { return await read('vip'); } catch (e) { return {}; } },
    // تحويل قسم لحصري أو عادي: بينقل نصوص بوستاته بين posts و vip
    async setExclusive(cat, flag, posts, vip) {
      await write('categories/' + cat.id, Object.assign({ name: cat.name, order: cat.order }, flag ? { exclusive: true } : {}));
      for (const p of posts.filter(x => x.categoryId === cat.id)) {
        const full = p.locked ? ((vip[p.id] || {}).body || '') : p.body;
        if (!full) continue;
        const au = p.audio || (vip[p.id] || {}).audio || '';
        const rec = { title: p.title, body: full, categoryId: p.categoryId, cover: p.cover || '', createdAt: p.createdAt, sort: -p.createdAt, ...(p.shareImg ? { shareImg: p.shareImg } : {}), ...(au ? { audio: au } : {}), ...(p.author ? { author: p.author } : {}) };
        if (flag) { await write('vip/' + p.id, Object.assign({ body: full }, au ? { audio: au } : {})); { const pub = Object.assign({}, rec, { body: LOCKED_TEXT, locked: true }); delete pub.audio; await write('posts/' + p.id, pub); } }
        else { await write('posts/' + p.id, rec); await write('vip/' + p.id, null); }
      }
    },
    async saveCategory(c) { await write('categories/' + c.id, Object.assign({ name: c.name, order: c.order }, c.exclusive ? { exclusive: true } : {})); },
    // ---- الاشتراكات (أكواد يصدرها الأدمن) ----
    async codes() { try { return toList(await read('codes')).sort((a, b) => b.createdAt - a.createdAt); } catch (e) { return []; } },
    async members() { try { return await read('members'); } catch (e) { return {}; } },
    genCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = new Uint32Array(8); crypto.getRandomValues(r); const t = Array.from(r, x => A[x % A.length]).join(''); return t.slice(0, 4) + '-' + t.slice(4); },
    async saveCode(c) { await write('codes/' + c.id, Object.assign({ label: c.label, active: !!c.active, createdAt: c.createdAt }, c.expiresAt ? { expiresAt: c.expiresAt } : {}, c.planId ? { planId: c.planId } : {}, c.displayName ? { displayName: c.displayName } : {})); },
    async deleteCode(id) { await write('codes/' + id, null); },
    normCode(t) { const x = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); return x.length === 8 ? x.slice(0, 4) + '-' + x.slice(4) : x; },
    // ---- الخطط: كل خطة ليها 5 مفاتيح (vip, noWatermark, noSignature, download, subName) ----
    FREE_PLAN: { id: 'free', name: 'زائر (بدون كود)', order: 0, free: true, perms: { vip: false, noWatermark: false, noSignature: false, download: true, subName: false } },
    async plans() {
      let l = []; try { l = toList(await read('plans')); } catch (e) {}
      l = l.map(p => Object.assign({}, p, { perms: Object.assign({ vip: false, noWatermark: false, noSignature: false, download: false, subName: false }, p.perms || {}) }));
      if (!l.some(p => p.id === 'free')) l.push(Object.assign({}, this.FREE_PLAN, { seeded: true }));
      return l.sort((a, b) => (a.id === 'free' ? -1 : b.id === 'free' ? 1 : a.order - b.order));
    },
    async savePlan(p) {
      const perms = {}; PERM_KEYS.forEach(k => perms[k] = !!p.perms[k]); if (p.id === 'free') perms.download = true;
      await write('plans/' + p.id, Object.assign({ name: p.name, order: p.order, perms }, p.id === 'free' ? { free: true } : {}));
    },
    async deletePlan(id) { await write('plans/' + id, null); },
    // خطة الزائر الحالي: أدمن، أو مشترك بكود (خطة الكود)، أو زائر عادي (الخطة المجانية)
    async myPlan() {
      const free = (await this.plans()).find(p => p.id === 'free') || this.FREE_PLAN;
      const out = { kind: 'free', code: '', plan: free, free };
      try {
        if (DEMO) {
          const c = localStorage.getItem('khawater_demo_sub'), d = demoLoad(), r = c && d.codes && d.codes[c];
          if (r && r.active && (!r.expiresAt || r.expiresAt > Date.now())) { out.kind = 'member'; out.code = c; out.rec = r; }
        } else {
          const u = await authReadyFn();
          if (u && !u.isAnonymous) { try { await fdb.ref('codes').once('value'); out.kind = 'admin'; return out; } catch (e) {} }
          if (u) {
            const m = await fdb.ref('members/' + u.uid).once('value');
            if (m.exists()) { out.code = m.val(); const r = await fdb.ref('codes/' + out.code).once('value'); if (r.exists()) { out.kind = 'member'; out.rec = r.val(); } }
          }
        }
        if (out.kind === 'member') {
          const pid = out.rec.planId;
          if (pid) { const pl = (await this.plans()).find(p => p.id === pid); out.plan = pl && pid !== 'free' ? pl : free; out.broken = !pl; }
          else out.plan = null; // كود قديم من غير خطة
        }
      } catch (e) {}
      return out;
    },
    // هل الزائر مشترك؟ (بيقرا حاجة مقفولة لا يقراها غير المشتركين)
    async isSubscriber() {
      if (DEMO) { const c = localStorage.getItem('khawater_demo_sub'); const d = demoLoad(); return !!(c && d.codes && d.codes[c] && d.codes[c].active && (!d.codes[c].expiresAt || d.codes[c].expiresAt > Date.now())); }
      const u = await authReadyFn(); if (!u) return false;
      try { const s = await fdb.ref('members/' + u.uid).once('value'); if (s.exists()) return true; } catch (e) {}
      if (!u.isAnonymous) { try { await fdb.ref('codes').once('value'); return true; } catch (e) {} }
      return false;
    },
    async vipBody(id) {
      if (DEMO) { if (!planPerms(await this.myPlan(), demoLoad().settings).vip) throw new Error('denied'); const v = (demoLoad().vip || {})[id] || {}; this.vipAudio[id] = v.audio || ''; return v.body || ''; }
      await authReadyFn(); const s = await (await sdk()).ref('vip/' + id).once('value'); const v = s.val() || {}; this.vipAudio[id] = v.audio || ''; return v.body || '';
    },
    async redeem(code) {
      code = this.normCode(code);
      if (DEMO) { const d = demoLoad(); if (d.codes && d.codes[code] && d.codes[code].active && (!d.codes[code].expiresAt || d.codes[code].expiresAt > Date.now())) { localStorage.setItem('khawater_demo_sub', code); localStorage.setItem('khawater_code', code); return; } throw new Error('invalid'); }
      let u = await authReadyFn();
      if (!u) { try { u = (await (await ensureAuth()).signInAnonymously()).user; } catch (e) { throw new Error('anon-off'); } }
      try { await fdb.ref('members/' + u.uid).set(code); } catch (e) { throw new Error('invalid'); }
      localStorage.setItem('khawater_code', code);
    },
    // ---- إشعارات المتابعين ----
    async savePushToken(t) { await write('pushTokens/' + t, Date.now()); },
    async dropPushToken(t) { await write('pushTokens/' + t, null); },
    async pushCount() { try { return Object.keys(await read('pushTokens')).length; } catch (e) { return null; } },
    async pushSent() { try { return await read('pushSent'); } catch (e) { return {}; } },
    async queuePush(id) { await write('pushQueue/' + id, Date.now()); },
    // ---- خواطر القراء + اشتراك الإيميل ----
    // إرسال خاطرة: بندخل بجلسة مجهولة، وبنكتب في مكان الجهاز نفسه (submissions/<uid>) مرة واحدة بس
    // القواعد بترفض أي كتابة تانية: مش ممكن تعدّل خاطرة تانية، ولا تبعت خاطرة تانية قبل ما اللي قبلها تتحل.
    async submit(o) {
      const rec = Object.assign({ name: o.name, text: o.text, createdAt: Date.now(), source: o.source || 'site' }, o.email ? { email: o.email } : {}, o.adWatched ? { adWatched: true } : {});
      if (DEMO) { const d = demoLoad(); d.submissions = d.submissions || {}; d.submissions[uid()] = rec; demoSave(d); return; }
      const u = await ensureAnon();
      const ref = (await sdk()).ref('submissions/' + u.uid);
      try { await ref.set(rec); }
      catch (e) {
        // لو الجهاز عنده خاطرة قيد المراجعة بالفعل، القواعد بترفض الكتابة التانية
        let pending = false;
        try { pending = (await ref.once('value')).exists(); } catch (e2) {}
        if (pending) throw new Error('pending');
        throw e;
      }
    },
    // خاطرة الجهاز ده لو لسه قيد المراجعة (null لو مفيش)
    async mySubmission() {
      if (DEMO) return null;
      try { const u = await authReadyFn(); if (!u) return null; const s = await (await sdk()).ref('submissions/' + u.uid).once('value'); return s.val() || null; } catch (e) { return null; }
    },
    async submissions(strict) { try { return toList(await read('submissions')).sort((a, b) => b.createdAt - a.createdAt); } catch (e) { if (strict) throw e; return []; } },
    async deleteSubmission(id) { await write('submissions/' + id, null); },
    // حظر جهاز (uid) من الإرسال: القواعد بترفض أي خاطرة جاية منه
    async blockDevice(id) { await write('blocked/' + id, Date.now()); },
    async blocked() { try { return await read('blocked'); } catch (e) { return {}; } },
    async unblockDevice(id) { await write('blocked/' + id, null); },
    // موافقة = تتحول لمسودة أو تتنشر على طول، واسم صاحبها بيتسجل في خانة author (مش جوه النص)
    async approveSubmission(s, categoryId, publish, exclusive) {
      const id = this.newId(), now = Date.now();
      const title = deriveTitle(s.text) || 'خاطرة من قارئ';
      const rec = { title, body: s.text, categoryId: categoryId || '', cover: '', createdAt: now, sort: -now, ...(String(s.name || '').trim() ? { author: String(s.name).trim().slice(0, 40) } : {}) };
      if (publish && exclusive) {
        await write('vip/' + id, { body: s.text });
        { const pub = Object.assign({}, rec, { body: LOCKED_TEXT, locked: true }); await write('posts/' + id, pub); }
      } else if (publish) { await write('posts/' + id, rec); }
      else { await write('drafts/' + id, rec); }
      await write('submissions/' + s.id, null);
      return id;
    },
    async subscribe(email) {
      email = String(email || '').trim().toLowerCase();
      await write('subscribers/' + email.replace(/\./g, ','), { e: email, t: Date.now() });
    },
    async subscribers(strict) { try { return toList(await read('subscribers')).sort((a, b) => b.t - a.t); } catch (e) { if (strict) throw e; return []; } },
    // قسم «من المستخدمين» ثابت: مينفعش يتمسح من أي مكان
    async deleteCategory(id) { if (String(id) === 'users') return; await write('categories/' + id, null); },
    saveSettings: writeSettings,
    resetDemo() { localStorage.removeItem(LS); },
    // الدخول
    onAuth(cb) { if (DEMO) { cb(sessionStorage.getItem('khawater_demo_in') ? { email: 'demo@example.com' } : null); } else ensureAuth().then((a) => a.onAuthStateChanged(cb)); },
    async login(email, pass) {
      if (DEMO) { sessionStorage.setItem('khawater_demo_in', '1'); return; }
      await (await ensureAuth()).signInWithEmailAndPassword(email, pass);
    },
    async logout() { if (DEMO) { sessionStorage.removeItem('khawater_demo_in'); location.reload(); } else await (await ensureAuth()).signOut(); }
  };
})();
