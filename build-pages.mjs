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
const fmt = (ms) => new Date(ms).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Africa/Cairo' });
const iso = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const paragraphs = (t) => String(t).split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const clip = (t, n) => { const s = String(t).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };

const list = Object.entries(posts)
  .filter(([id, p]) => /^[A-Za-z0-9_-]{1,60}$/.test(id) && p && typeof p.title === 'string' && Number.isFinite(p.createdAt))
  .map(([id, p]) => ({ id, ...p })).sort((a, b) => b.createdAt - a.createdAt);

const outP = path.join(ROOT, 'p');
fs.mkdirSync(outP, { recursive: true });
fs.writeFileSync(path.join(outP, '.gitkeep'), '');
const keep = new Set(list.map((p) => p.id));
for (const d of fs.readdirSync(outP, { withFileTypes: true })) if (d.isDirectory() && !keep.has(d.name)) fs.rmSync(path.join(outP, d.name), { recursive: true, force: true });

const urls = [`  <url><loc>${esc(SITE)}</loc><lastmod>${iso(list.length ? list[0].createdAt : Date.now())}</lastmod></url>`];
for (const p of list) {
  const cat = (cats[p.categoryId] || {}).name || '';
  const locked = p.locked === true;
  const url = `${SITE}p/${p.id}/`;
  const title = `${p.title} | ${siteName}`;
  const desc = locked ? 'محتوى حصري للمشتركين في ' + siteName : clip(p.body, 155);
  const img = /^https:\/\//.test(p.shareImg || '') ? p.shareImg : /^https:\/\//.test(p.cover || '') ? p.cover : SITE + 'og.png';
  const head = [
    `<base href="../../">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta name="robots" content="${locked ? 'noindex,follow' : 'index,follow'}">`,
  ].join('\n');
  const ld = locked ? '' : `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: p.title, inLanguage: 'ar', datePublished: new Date(p.createdAt).toISOString(), mainEntityOfPage: url, image: img, publisher: { '@type': 'Organization', name: siteName } }).replace(/</g, '\\u003c')}</script>`;
  const body = locked
    ? `<div class="lockbox"><div class="lk">🔒</div><b>محتوى حصري للمشتركين</b></div>`
    : `<div class="body">${paragraphs(p.body)}</div>`;
  const pre = `<article class="post"><a class="back" href="#/">← ${esc(cat || siteName)}</a><span class="tag">${esc(cat)}${cat ? ' | ' : ''}<bdi>${fmt(p.createdAt)}</bdi></span><h1>${esc(p.title)}</h1><div class="orn">✦ ✦ ✦</div>${body}</article>`;
  let h = index;
  h = h.replace('<head>', '<head>\n' + head);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  h = h.replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}">`);
  h = h.replace(/<meta property="og:type"[^>]*>/, '<meta property="og:type" content="article">');
  h = h.replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(p.title)}">`);
  h = h.replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}">`);
  h = h.replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(url)}">`);
  h = h.replace(/<meta property="og:image" content="[^"]*">(<meta property="og:image:width"[^>]*><meta property="og:image:height"[^>]*>)?/, `<meta property="og:image" content="${esc(img)}">`);
  h = h.replace(/<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${esc(img)}">`);
  h = h.replace('</head>', ld + '</head>');
  h = h.replace('<main class="wrap" id="app"></main>', `<main class="wrap" id="app">${pre}</main>`);
  fs.mkdirSync(path.join(outP, p.id), { recursive: true });
  fs.writeFileSync(path.join(outP, p.id, 'index.html'), h);
  if (!locked) urls.push(`  <url><loc>${esc(url)}</loc><lastmod>${iso(p.createdAt)}</lastmod></url>`);
}
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n');
console.log(`تم: ${list.length} صفحة بوست، ${urls.length} رابط في sitemap.xml`);
