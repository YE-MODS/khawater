/* طبقة البيانات: فايربيز Realtime Database أو وضع تجريبي ببيانات وهمية */
(function () {
  const cfg = window.FIREBASE_CONFIG || {};
  const DEMO = !cfg.apiKey || cfg.apiKey.indexOf('PASTE_') === 0;
  const DAY = 86400000, now = Date.now();
  const SEED = {
    settings: { siteName: 'خواطر', tagline: 'كلمات تُقرأ على مهل', about: 'مساحة هادئة للكلمات الطيبة، من القلب إلى القلب.' },
    categories: {
      islami: { name: 'إسلامي', order: 1 }, jomaa: { name: 'بوستات يوم الجمعة', order: 2 },
      adha: { name: 'عيد أضحى', order: 3 }, love: { name: 'عيد حب', order: 4 }, mother: { name: 'عيد أم', order: 5 }
    },
    posts: {
      p1: { title: 'جمعة مباركة', categoryId: 'jomaa', createdAt: now - 1 * DAY, body: 'اللهم اجعل لنا في هذا اليوم نصيباً من رحمتك، وفرجاً قريباً لكل مهموم، وراحةً لكل قلب أتعبه الطريق.\n\nأكثروا من الصلاة على النبي ﷺ، وادعوا بما في قلوبكم، فهذه ساعة لا تُرَدّ فيها الدعوات.', cover: 'demo:1' },
      p2: { title: 'إن مع العسر يسرا', categoryId: 'islami', createdAt: now - 2 * DAY, body: 'لا تحزن على ما فاتك، فربّ تأخيرٍ كان في طيّاته خير لا تراه الآن.\n\nثق بالله، فهو أعلم بما يصلحك منك، وأرحم بك من نفسك.', cover: '' },
      p3: { title: 'يا أمي', categoryId: 'mother', createdAt: now - 4 * DAY, body: 'كل عام وأنتِ الدعاء المستجاب في حياتي، والدار التي أعود إليها مهما ابتعدت.\n\nلا تكفي الكلمات لشكرك، لكن يكفي أن أقول: الحمد لله أنك أمي.', cover: 'demo:2' },
      p4: { title: 'أيام العشر', categoryId: 'adha', createdAt: now - 6 * DAY, body: 'ما من أيامٍ العملُ الصالحُ فيها أحبُّ إلى الله من هذه الأيام. فاغتنموها بالذكر والصيام والصدقة وصلة الرحم.\n\nعيدكم مبارك، وتقبل الله منا ومنكم.', cover: '' },
      p5: { title: 'الحب الصادق', categoryId: 'love', createdAt: now - 8 * DAY, body: 'الحب ليس كلمة تُقال في يوم واحد، بل موقفٌ يتكرر كل يوم، ويدٌ تمتد حين يضيق الحال.\n\nكن لمن تحب سنداً، قبل أن تكون وعداً.', cover: 'demo:3' },
      p6: { title: 'صباح الخير', categoryId: 'islami', createdAt: now - 9 * DAY, body: 'أصبحنا وأصبح الملك لله. اللهم ما أصبح بنا من نعمة فمنك وحدك لا شريك لك، فلك الحمد ولك الشكر.', cover: '' }
    },
    views: { p1: 128, p2: 340, p3: 57, p4: 91, p5: 214, p6: 33 },
    drafts: { d1: { title: 'مسودة: خاطرة عن الصبر', categoryId: 'islami', createdAt: now - 3600000, body: 'الصبر جميل، وما بعده أجمل.', cover: '' } }
  };
  const LS = 'khawater_demo_v1';
  const demoLoad = () => { try { return JSON.parse(localStorage.getItem(LS)) || JSON.parse(JSON.stringify(SEED)); } catch (e) { return JSON.parse(JSON.stringify(SEED)); } };
  const demoSave = (d) => { try { localStorage.setItem(LS, JSON.stringify(d)); } catch (e) {} };
  const toList = (o) => Object.keys(o || {}).map(k => Object.assign({ id: k }, o[k]));
  let fdb = null, fauth = null;
  if (!DEMO) { firebase.initializeApp(cfg); fdb = firebase.database(); fauth = firebase.auth ? firebase.auth() : null; }
  const uid = () => 'x' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

  async function read(path) {
    if (DEMO) { const d = demoLoad(); return d[path] || {}; }
    const s = await fdb.ref(path).once('value'); return s.val() || {};
  }
  async function write(path, val) {
    if (DEMO) { const d = demoLoad(); const [a, b] = path.split('/'); d[a] = d[a] || {}; if (val === null) delete d[a][b]; else d[a][b] = val; demoSave(d); return; }
    return fdb.ref(path).set(val);
  }
  async function writeSettings(obj) {
    if (DEMO) { const d = demoLoad(); d.settings = obj; demoSave(d); return; }
    return fdb.ref('settings').set(obj);
  }

  window.DB = {
    DEMO,
    async settings() { return Object.assign({ siteName: 'خواطر', tagline: '', about: '' }, await read('settings')); },
    async categories() { return toList(await read('categories')).sort((a, b) => a.order - b.order); },
    async posts() { return toList(await read('posts')).sort((a, b) => b.createdAt - a.createdAt); },
    async drafts() { return toList(await read('drafts')).sort((a, b) => b.createdAt - a.createdAt); },
    async views() { try { return await read('views'); } catch (e) { return {}; } },
    // عدّاد المشاهدات: زيادة واحدة بس (القواعد ترفض أي قيمة تانية)
    async hit(id) {
      if (DEMO) { const d = demoLoad(); d.views = d.views || {}; d.views[id] = (d.views[id] || 0) + 1; demoSave(d); return d.views[id]; }
      const r = await fdb.ref('views/' + id).transaction(c => (c || 0) + 1);
      return r.snapshot.val();
    },
    newId() { return DEMO ? uid() : fdb.ref('posts').push().key; },
    // نشر = يتكتب في posts ويتمسح من drafts. مسودة = العكس.
    async savePost(p, publish) {
      const rec = { title: p.title, body: p.body, categoryId: p.categoryId || '', cover: p.cover || '', createdAt: p.createdAt, sort: -p.createdAt };
      await write((publish ? 'posts/' : 'drafts/') + p.id, rec);
      await write((publish ? 'drafts/' : 'posts/') + p.id, null);
    },
    async deletePost(id) { await write('posts/' + id, null); await write('drafts/' + id, null); try { await write('views/' + id, null); } catch (e) {} },
    async saveCategory(c) { await write('categories/' + c.id, { name: c.name, order: c.order }); },
    async deleteCategory(id) { await write('categories/' + id, null); },
    saveSettings: writeSettings,
    resetDemo() { localStorage.removeItem(LS); },
    // الدخول
    onAuth(cb) { if (DEMO) { cb(sessionStorage.getItem('khawater_demo_in') ? { email: 'demo@example.com' } : null); } else fauth.onAuthStateChanged(cb); },
    async login(email, pass) {
      if (DEMO) { sessionStorage.setItem('khawater_demo_in', '1'); return; }
      await fauth.signInWithEmailAndPassword(email, pass);
    },
    async logout() { if (DEMO) { sessionStorage.removeItem('khawater_demo_in'); location.reload(); } else await fauth.signOut(); }
  };
})();
