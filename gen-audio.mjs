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
const MAX_NEW = +process.env.AUDIO_MAX_PER_RUN || 40;   // أقصى عدد ملفات جديدة في الـ run الواحد (الباقي في الـ run اللي بعده)
const MAX_CHARS = +process.env.AUDIO_MAX_CHARS || 5000;  // الخاطرة الأطول من كده بتتقرا بصوت الجهاز
const posts = (await get('posts')) || {}, cats = (await get('categories')) || {}, set = (await get('settings')) || {};
const VOICE = /^ar-[A-Za-z]+-[A-Za-z]+Neural$/.test(String(set.ttsVoice || '')) ? set.ttsVoice : (process.env.TTS_VOICE || 'ar-EG-SalmaNeural');

// نفس دالة البصمة اللي في الموقع (common.js → audioHash)
const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };

const dir = path.join(ROOT, 'audio'); fs.mkdirSync(dir, { recursive: true });
let old = {}; try { old = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')) || {}; } catch (e) {}
const want = [];
for (const [id, p] of Object.entries(posts)) {
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(id) || !p || typeof p.title !== 'string' || typeof p.body !== 'string') continue;
  if (p.locked === true || (cats[p.categoryId] || {}).exclusive === true) continue;
  const text = p.title + '\n\n' + p.body;
  if (text.length > MAX_CHARS) continue;
  want.push({ id, text, h: hash(text), t: p.createdAt || 0 });
}
want.sort((a, b) => b.t - a.t); // الأحدث الأول
const next = {}; let made = 0, fails = 0, skipped = 0;
for (const w of want) {
  const f = path.join(dir, w.id + '.mp3');
  if (old[w.id] === w.h && fs.existsSync(f)) { next[w.id] = w.h; continue; }
  if (made >= MAX_NEW || fails >= 3) { skipped++; if (old[w.id] && fs.existsSync(f)) { /* قديم: الموقع هيتجاهله لحد ما يتحدّث */ } continue; }
  const tmp = path.join(dir, '.tmp-' + w.id + '.txt'), out = path.join(dir, '.tmp-' + w.id + '.mp3');
  fs.writeFileSync(tmp, w.text);
  let ok = false;
  for (let k = 0; k < 2 && !ok; k++) {
    const r = spawnSync('python3', ['-m', 'edge_tts', '--voice', VOICE, '--file', tmp, '--write-media', out], { timeout: 120000, encoding: 'utf8' });
    ok = r.status === 0 && fs.existsSync(out) && fs.statSync(out).size > 2000;
    if (!ok) console.error('فشل توليد', w.id, (r.stderr || '').slice(-200));
  }
  fs.rmSync(tmp, { force: true });
  if (ok) { fs.renameSync(out, f); next[w.id] = w.h; made++; fails = 0; console.log('اتولّد', w.id, fs.statSync(f).size, 'بايت'); }
  else { fs.rmSync(out, { force: true }); fails++; }
}
// امسح ملفات الخواطر المحذوفة/اللي بقت حصرية
const keep = new Set(want.map((w) => w.id));
for (const n of fs.readdirSync(dir)) {
  const m = n.match(/^(.+)\.mp3$/); if (m && !keep.has(m[1])) fs.rmSync(path.join(dir, n), { force: true });
  if (n.startsWith('.tmp-')) fs.rmSync(path.join(dir, n), { force: true });
}
const json = JSON.stringify(next);
if (!fs.existsSync(path.join(dir, 'index.json')) || fs.readFileSync(path.join(dir, 'index.json'), 'utf8') !== json) fs.writeFileSync(path.join(dir, 'index.json'), json);
console.log(`صوت: جديد ${made} | موجود ${Object.keys(next).length - made} | مؤجّل ${skipped} | الصوت ${VOICE}`);
if (fails >= 3) console.error('تحذير: التوليد فشل 3 مرات ورا بعض (ممكن الخدمة مش متاحة دلوقتي). هيحاول تاني في الـ run الجاي.');
