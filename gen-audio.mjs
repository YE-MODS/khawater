// بيولّد ملف صوت (mp3) لكل خاطرة عادية بصوت مايكروسوفت العربي (edge-tts) — مجاني وبدون أي مفتاح.
// بيشتغل أوتوماتيك من GitHub Actions بعد build-pages. بيولّد الجديد أو المتعدّل بس، وبيتخطى الباقي.
// الملفات: audio/<id>.mp3 + audio/index.json (فيه بصمة النص عشان الموقع يتأكد إن الصوت لسه مطابق للنص).
// الخاطرات الحصرية/المقفولة مبتتولّدلهاش صوت أبدًا (الملف علني).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.env.SITE_ROOT || '.';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const DB = (process.env.DB_URL || (read('js/config.js').match(/databaseURL:\s*"([^"]+)"/) || [])[1] || '').replace(/\/$/, '');
if (!DB || /PASTE_/.test(DB)) { console.error('مش لاقي قاعدة البيانات (js/config.js)'); process.exit(0); }
const get = async (p) => {
  if (process.env.TEST_DATA) { const d = JSON.parse(fs.readFileSync(process.env.TEST_DATA, 'utf8')); return d[p] || null; }
  const r = await fetch(`${DB}/${p}.json`); if (!r.ok) throw new Error(p + ' → ' + r.status); return r.json();
};
const MAX_NEW = +process.env.AUDIO_MAX_PER_RUN || 20;   // أقصى عدد خواطر جديدة في الـ run الواحد (كل خاطرة = ملفين) (الباقي في الـ run اللي بعده)
const MAX_CHARS = +process.env.AUDIO_MAX_CHARS || 5000;  // الخاطرة الأطول من كده بتتقرا بصوت الجهاز
const deriveTitle = (body, max = 60) => { const line = String(body == null ? '' : body).split(/\n/).map((x) => x.trim()).find((x) => x) || ''; let t = line.replace(/^[\s"'«»“”\-–—•*#>✦✿❁]+/, '').replace(/\s+/g, ' ').trim(); if (t.length > max) { const k = t.lastIndexOf(' ', max); t = t.slice(0, k > max * 0.5 ? k : max).replace(/[\s.,،؛:؟?!]+$/, '') + '…'; } return t; };
const shownBody = (title, body) => { const b = String(body == null ? '' : body), lines = b.split('\n'), i = lines.findIndex((x) => x.trim()); if (i < 0) return b; const clean = lines[i].trim().replace(/^[\s"'«»“”\-–—•*#>✦✿❁]+/, '').replace(/\s+/g, ' ').trim(); if (clean.length > 60 || String(title == null ? '' : title).trim() !== clean) return b; const rest = lines.slice(i + 1).join('\n').replace(/^\s+/, ''); return rest.trim() ? rest : b; };
const posts = (await get('posts')) || {}, cats = (await get('categories')) || {}, set = (await get('settings')) || {};
// صوتين لكل خاطرة: f = نسائي (سلمى)، m = رجالي (شاكر). الأصوات ثابتة (ar-EG)
const VOICES = { f: 'ar-EG-SalmaNeural', m: 'ar-EG-ShakirNeural' };

// نفس دالة البصمة اللي في الموقع (common.js → audioHash)
const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };

const dir = path.join(ROOT, 'audio'); fs.mkdirSync(dir, { recursive: true });
let old = {}; try { old = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')) || {}; } catch (e) {}
const want = [];
for (const [id, p] of Object.entries(posts)) {
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(id) || !p || typeof p.title !== 'string' || typeof p.body !== 'string') continue;
  if (p.locked === true || (cats[p.categoryId] || {}).exclusive === true) continue;
  const ti = String(p.title).trim() || deriveTitle(p.body) || 'خاطرة', text = ti + '\n\n' + shownBody(ti, p.body);
  if (text.length > MAX_CHARS) continue;
  want.push({ id, text, h: hash(text), t: p.createdAt || 0 });
}
want.sort((a, b) => b.t - a.t); // الأحدث الأول
const next = {}; let made = 0, fails = 0, skipped = 0;
const nap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); // استنى شوية بين الطلبات عشان الخدمة ما تحجبناش
const gen = (w, k) => {
  const f = path.join(dir, `${w.id}.${k}.mp3`), tmp = path.join(dir, '.tmp-' + w.id + '.txt'), out = path.join(dir, `.tmp-${w.id}.${k}.mp3`);
  fs.writeFileSync(tmp, w.text);
  let ok = false;
  for (let t = 0; t < 3 && !ok; t++) {
    if (t) nap(4000 * t); else nap(700);
    const r = spawnSync('python3', ['-m', 'edge_tts', '--voice', VOICES[k], '--file', tmp, '--write-media', out], { timeout: 120000, encoding: 'utf8' });
    ok = r.status === 0 && fs.existsSync(out) && fs.statSync(out).size > 2000;
    if (!ok) console.error('فشل توليد', w.id, k, (r.stderr || '').slice(-200));
  }
  fs.rmSync(tmp, { force: true });
  if (ok) { fs.renameSync(out, f); console.log('اتولّد', w.id, k, fs.statSync(f).size, 'بايت'); } else fs.rmSync(out, { force: true });
  return ok;
};
for (const w of want) {
  const o = (old[w.id] && typeof old[w.id] === 'object') ? old[w.id] : {}, cur = {};
  const todo = [];
  for (const k of Object.keys(VOICES)) {
    if (o[k] === w.h && fs.existsSync(path.join(dir, `${w.id}.${k}.mp3`))) cur[k] = w.h; else todo.push(k);
  }
  if (todo.length) {
    if (made >= MAX_NEW || fails >= 3) skipped++;
    else { let any = false; for (const k of todo) { if (gen(w, k)) { cur[k] = w.h; any = true; } else fails++; } if (any) { made++; fails = 0; } }
  }
  if (Object.keys(cur).length) next[w.id] = cur;
}
// امسح ملفات الخواطر المحذوفة/اللي بقت حصرية
const keep = new Set(want.map((w) => w.id));
for (const n of fs.readdirSync(dir)) {
  const m = n.match(/^(.+)\.[fm]\.mp3$/); if ((m && !keep.has(m[1])) || /^[^.].*\.mp3$/.test(n) && !m) fs.rmSync(path.join(dir, n), { force: true });
  if (n.startsWith('.tmp-')) fs.rmSync(path.join(dir, n), { force: true });
}
const json = JSON.stringify(next);
if (!fs.existsSync(path.join(dir, 'index.json')) || fs.readFileSync(path.join(dir, 'index.json'), 'utf8') !== json) fs.writeFileSync(path.join(dir, 'index.json'), json);
console.log(`صوت: خواطر اتولّدت ${made} | عندها صوت ${Object.keys(next).length} | مؤجّل ${skipped}`);
if (fails >= 3) console.error('تحذير: التوليد فشل 3 مرات ورا بعض (ممكن الخدمة مش متاحة دلوقتي). هيحاول تاني في الـ run الجاي.');
