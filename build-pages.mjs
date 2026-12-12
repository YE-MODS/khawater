// بيولّد صفحة حقيقية لكل بوست (p/<id>/index.html) + sitemap.xml من قاعدة بيانات فايربيز.
// بيشتغل أوتوماتيك من GitHub Actions (ملف .github/workflows/build-pages.yml). مفيش حاجة تتعمل بإيدك.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.env.SITE_ROOT || '.';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const index = read('index.html');
const SITE = (process.env.SITE_URL || (index.match(/property="og:url" content="([^"]+)"/) || [])[1] || '').replace(/\/?$/, '/');
const DB = (process.env.DB_URL || (read('js/config.js').match(/databaseURL:\s*"([^"]+)"/) || [])[1] || '').replace(/\/$/, '');
if (!SITE || !DB || /PASTE_/.test(DB)) { console.error('مش لاقي رابط الموقع أو قاعدة البيانات (js/config.js)'); process.exit(1); }

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = async (p) => {
  if (process.env.TEST_DATA) { const d = JSON.parse(fs.readFileSync(process.env.TEST_DATA, 'utf8')); return d[p] || null; }
  const r = await fetch(`${DB}/${p}.json`); if (!r.ok) throw new Error(p + ' → ' + r.status); return r.json();
};
const posts = (await get('posts')) || {}, cats = (await get('categories')) || {}, set = (await get('settings')) || {};
if (typeof posts !== 'object' || Array.isArray(posts)) throw new Error('شكل البيانات غير متوقع');
const siteName = (set.siteName || 'خواطر').toString();
// قسم «من المستخدمين»: ليه صفحته الخاصة users/ (مش c/users/) عشان ميبقاش فيه نسختين من نفس القسم
const USERS_ID = 'users', USERS_NAME = 'من المستخدمين';
const fmt = (ms) => new Date(ms).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Africa/Cairo' });
const iso = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const paragraphs = (t) => String(t).split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const clip = (t, n) => { const s = String(t).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };

const deriveTitle = (body, max = 60) => { const line = String(body == null ? '' : body).split(/\n/).map((x) => x.trim()).find((x) => x) || ''; let t = line.replace(/^[\s"'«»“”\-–—•*#>✦✿❁]+/, '').replace(/\s+/g, ' ').trim(); if (t.length > max) { const k = t.lastIndexOf(' ', max); t = t.slice(0, k > max * 0.5 ? k : max).replace(/[\s.,،؛:؟?!]+$/, '') + '…'; } return t; };
const shownBody = (title, body) => { const b = String(body == null ? '' : body), lines = b.split('\n'), i = lines.findIndex((x) => x.trim()); if (i < 0) return b; const clean = lines[i].trim().replace(/^[\s"'«»“”\-–—•*#>✦✿❁]+/, '').replace(/\s+/g, ' ').trim(); if (clean.length > 60 || String(title == null ? '' : title).trim() !== clean) return b; const rest = lines.slice(i + 1).join('\n').replace(/^\s+/, ''); return rest.trim() ? rest : b; };
const list = Object.entries(posts)
  .filter(([id, p]) => /^[A-Za-z0-9_-]{1,60}$/.test(id) && p && typeof p.title === 'string' && Number.isFinite(p.createdAt))
  .map(([id, p]) => ({ id, ...p, title: String(p.title).trim() || deriveTitle(p.body) || 'خاطرة' })).sort((a, b) => b.createdAt - a.createdAt);


// نضّف الصفحات القديمة المتولدة (اللي اتمسحت من قاعدة البيانات)، وسيب غيرها
const gen = (rel) => path.join(ROOT, rel);
const wipe = (dir, keepNames) => {
  fs.mkdirSync(gen(dir), { recursive: true });
  for (const d of fs.readdirSync(gen(dir), { withFileTypes: true })) if (d.isDirectory() && !keepNames.has(d.name)) fs.rmSync(path.join(gen(dir), d.name), { recursive: true, force: true });
};
const unlocked = list.filter((p) => p.locked !== true);
const catList = Object.entries(cats).filter(([id, c]) => /^[A-Za-z0-9_-]{1,60}$/.test(id) && id !== USERS_ID && c && typeof c.name === 'string').map(([id, c]) => ({ id, ...c })).sort((a, b) => (a.order || 0) - (b.order || 0));
wipe('p', new Set(list.map((p) => p.id)));
wipe('c', new Set(catList.map((c) => c.id)));
fs.writeFileSync(gen('p/.gitkeep'), '');

// صفحة واحدة: نسخة من index.html (فيها الموقع كامل) + SEO + محتوى جاهز للقراءة من غير JS
function emit(rel, o) {
  const depth = rel.split('/').length, url = SITE + rel + '/';
  const base = '../'.repeat(depth);
  const desc = o.desc, img = o.img || SITE + 'og.png';
  let h = index;
  h = h.replace('<head>', `<head>\n<base href="${base}">\n<link rel="canonical" href="${esc(url)}">\n<meta name="robots" content="${o.noindex ? 'noindex,follow' : 'index,follow'}">`);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(o.title)}</title>`);
  h = h.replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}">`);
  h = h.replace(/<meta property="og:type"[^>]*>/, `<meta property="og:type" content="${o.type || 'website'}">`);
  h = h.replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(o.ogTitle || o.title)}">`);
  h = h.replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}">`);
  h = h.replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(url)}">`);
  h = h.replace(/<meta property="og:image" content="[^"]*">(<meta property="og:image:width"[^>]*><meta property="og:image:height"[^>]*>)?/, `<meta property="og:image" content="${esc(img)}">`);
  h = h.replace(/<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${esc(img)}">`);
  h = h.replace('</head>', (o.ld || '') + '</head>');
  h = h.replace('<main class="wrap" id="app"></main>', `<main class="wrap" id="app">${o.pre}</main>`);
  fs.mkdirSync(gen(rel), { recursive: true });
  fs.writeFileSync(gen(rel + '/index.html'), h);
}
const hero = (h1, extra = '') => `<section class="hero"><h1>${esc(h1)}</h1>${extra}<div class="orn">✦ ✦ ✦</div></section>`;
const links = (arr) => arr.length ? `<ul class="pre-list">${arr.map((p) => `<li><a href="p/${p.id}/">${esc(p.title)}</a> <small>${fmt(p.createdAt)}</small></li>`).join('')}</ul>` : '';

const urls = [];
const addUrl = (loc, ms) => urls.push(`  <url><loc>${esc(loc)}</loc>${ms ? `<lastmod>${iso(ms)}</lastmod>` : ''}</url>`);
addUrl(SITE, list.length ? list[0].createdAt : Date.now());

// البوستات
for (const p of list) {
  const cat = p.categoryId === USERS_ID ? USERS_NAME : ((cats[p.categoryId] || {}).name || '');
  const locked = p.locked === true, url = `${SITE}p/${p.id}/`;
  const img = /^https:\/\//.test(p.shareImg || '') ? p.shareImg : /^https:\/\//.test(p.cover || '') ? p.cover : SITE + 'og.png';
  const ld = locked ? '' : `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: p.title, inLanguage: 'ar', datePublished: new Date(p.createdAt).toISOString(), mainEntityOfPage: url, image: img, publisher: { '@type': 'Organization', name: siteName }, ...(p.author ? { author: { '@type': 'Person', name: String(p.author) } } : {}) }).replace(/</g, '\\u003c')}</script>`;
  const body = locked ? `<div class="lockbox"><div class="lk">🔒</div><b>محتوى حصري للمشتركين</b></div>` : `<div class="body">${paragraphs(shownBody(p.title, p.body))}</div>`;
  emit('p/' + p.id, {
    title: `${p.title} | ${siteName}`, ogTitle: p.title, type: 'article', img, ld, noindex: locked,
    desc: locked ? 'محتوى حصري للمشتركين في ' + siteName : clip(shownBody(p.title, p.body), 155),
    pre: `<article class="post"><a class="back" href="./">← ${esc(cat || siteName)}</a><span class="tag">${esc(cat)}${cat ? ' | ' : ''}<bdi>${fmt(p.createdAt)}</bdi></span><h1>${esc(p.title)}</h1>${p.author ? `<div class="by" style="font-family:var(--f-ui);font-size:14px;color:var(--muted);margin:2px 0 0">✍ بقلم <b style="color:var(--accent);font-weight:500">${esc(p.author)}</b></div>` : ''}<div class="orn">✦ ✦ ✦</div>${body}</article>`,
  });
  if (!locked) addUrl(url, p.createdAt);
}

// الأقسام (القسم الحصري: صفحته موجودة بس noindex ومش في sitemap)
for (const c of catList) {
  const inCat = unlocked.filter((p) => p.categoryId === c.id), ex = c.exclusive === true;
  emit('c/' + c.id, {
    title: `${c.name} | ${siteName}`, noindex: ex,
    desc: ex ? 'قسم حصري للمشتركين في ' + siteName : `بوستات ${c.name} على ${siteName}` + (inCat.length ? `: ${inCat.slice(0, 3).map((p) => p.title).join('، ')}` : ''),
    pre: hero(c.name) + (ex ? '' : links(inCat)),
  });
  if (!ex) addUrl(`${SITE}c/${c.id}/`, inCat.length ? inCat[0].createdAt : 0);
}

// من نحن
const aboutTxt = (set.about || 'خواطر مساحة هادئة للكلمات الطيبة، من القلب إلى القلب.').toString();
emit('about', { title: `من نحن | ${siteName}`, desc: clip(aboutTxt, 155), pre: `${hero('من نحن')}<article class="post" style="padding-top:6px"><div class="body">${paragraphs(aboutTxt)}</div></article>` });
addUrl(SITE + 'about/', 0);

// أحدث / الأكثر قراءة / المفضلة: موجودة عشان الرفرش والرجوع يشتغلوا، بس noindex ومش في sitemap
// (أحدث = نفس الرئيسية، الأكثر قراءة بتتغير مع المشاهدات، المفضلة شخصية لصاحب الجهاز)
emit('latest', { title: `أحدث البوستات | ${siteName}`, desc: `أحدث بوستات ${siteName}`, noindex: true, pre: hero('أحدث البوستات') });
emit('top', { title: `الأكثر قراءة | ${siteName}`, desc: `الأكثر قراءة في ${siteName}`, noindex: true, pre: hero('الأكثر قراءة') });
emit('fav', { title: `المفضلة | ${siteName}`, desc: `بوستاتك المفضلة في ${siteName}`, noindex: true, pre: hero('المفضلة') });

// من المستخدمين: البوستات اللي في قسم users + الخواطر اللي جت من القراء (اسم صاحبها محفوظ في author)
const fromUsers = unlocked.filter((p) => p.categoryId === USERS_ID || String(p.author || '').trim());
emit('users', { title: `من المستخدمين | ${siteName}`, desc: `خواطر وصلت من قراء ${siteName}`, noindex: true, pre: hero('من المستخدمين') + links(fromUsers) });

fs.writeFileSync(gen('sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n');
console.log(`تم: ${list.length} بوست، ${catList.length} قسم، + about/latest/top/fav/users، و ${urls.length} رابط في sitemap.xml`);
