// بيبعت إشعارات المتابعين للخواطر اللي الأدمن ضغط عليها "بلّغ". بيشتغل من GitHub Actions (push.yml) من غير سيرفر.
// محتاج Secret اسمه FIREBASE_SERVICE_ACCOUNT (محتوى ملف المفتاح من فايربيز). من غيره بيخرج بهدوء من غير ما يعمل حاجة.
import fs from 'node:fs';
import crypto from 'node:crypto';

const SA_RAW = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!SA_RAW || !SA_RAW.trim()) { console.log('مفيش FIREBASE_SERVICE_ACCOUNT في Secrets، مفيش حاجة تتبعت.'); process.exit(0); }
let SA; try { SA = JSON.parse(SA_RAW); } catch (e) { console.error('FIREBASE_SERVICE_ACCOUNT مش JSON صحيح'); process.exit(1); }
if (!SA.client_email || !SA.private_key || !SA.project_id) { console.error('ملف المفتاح ناقص (client_email / private_key / project_id)'); process.exit(1); }

const read = (f) => fs.readFileSync(f, 'utf8');
const index = read('index.html');
const SITE = (process.env.SITE_URL || (index.match(/property="og:url" content="([^"]+)"/) || [])[1] || '').replace(/\/?$/, '/');
const DB = (process.env.DB_URL || (read('js/config.js').match(/databaseURL:\s*"([^"]+)"/) || [])[1] || '').replace(/\/$/, '');
const OAUTH = process.env.OAUTH_URL || SA.token_uri || 'https://oauth2.googleapis.com/token';
const FCM = (process.env.FCM_BASE || 'https://fcm.googleapis.com') + `/v1/projects/${SA.project_id}/messages:send`;
if (!SITE || !DB) { console.error('مش لاقي رابط الموقع أو قاعدة البيانات'); process.exit(1); }

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'RS256', typ: 'JWT' });
  const claim = b64({ iss: SA.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email', aud: OAUTH, iat: now, exp: now + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(SA.private_key).toString('base64url');
  const r = await fetch(OAUTH, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('تعذر الحصول على تصريح جوجل: ' + (j.error_description || j.error || r.status));
  return j.access_token;
}
const TOKEN = await accessToken();
const db = async (method, p, body) => {
  const r = await fetch(`${DB}/${p}.json?access_token=${TOKEN}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${p} → ${r.status}`);
  return r.json();
};
const deriveTitle = (body, max = 60) => { const line = String(body == null ? '' : body).split(/\n/).map((x) => x.trim()).find((x) => x) || ''; let t = line.replace(/^[\s"'«»“”\-–—•*#>✦✿❁]+/, '').replace(/\s+/g, ' ').trim(); if (t.length > max) { const k = t.lastIndexOf(' ', max); t = t.slice(0, k > max * 0.5 ? k : max).replace(/[\s.,،؛:؟?!]+$/, '') + '…'; } return t; };
const shownBody = (title, body) => { const b = String(body == null ? '' : body), lines = b.split('\n'), i = lines.findIndex((x) => x.trim()); if (i < 0) return b; const clean = lines[i].trim().replace(/^[\s"'«»“”\-–—•*#>✦✿❁]+/, '').replace(/\s+/g, ' ').trim(); if (clean.length > 60 || String(title == null ? '' : title).trim() !== clean) return b; const rest = lines.slice(i + 1).join('\n').replace(/^\s+/, ''); return rest.trim() ? rest : b; };
const clip = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };

const queue = (await db('GET', 'pushQueue')) || {};
const ids = Object.keys(queue).filter((id) => /^[A-Za-z0-9_-]{1,60}$/.test(id));
if (!ids.length) { console.log('مفيش إشعارات في الدور.'); process.exit(0); }
const tokens = Object.keys((await db('GET', 'pushTokens')) || {});
console.log(`في الدور: ${ids.length} خاطرة، المتابعين: ${tokens.length}`);
let failed = false;

async function sendOne(token, data) {
  const r = await fetch(FCM, { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ message: { token, data, webpush: { headers: { TTL: '86400', Urgency: 'high' } } } }) });
  if (r.ok) return 'ok';
  const t = await r.text(); let st = ''; try { st = JSON.parse(t).error.status || ''; } catch (e) {}
  if (r.status === 404 || st === 'NOT_FOUND' || st === 'UNREGISTERED' || (r.status === 400 && /registration token|not a valid FCM/i.test(t))) return 'dead';
  return 'err:' + r.status + ' ' + st;
}

for (const id of ids) {
  const age = Date.now() - Number(queue[id] || 0);
  const p = await db('GET', 'posts/' + id);
  if (!p || typeof p.title !== 'string') { console.log('البوست مش موجود، بشيله من الدور:', id); await db('DELETE', 'pushQueue/' + id); continue; }
  if (age > 3 * 86400000) { console.log('الطلب قديم (أكتر من ٣ أيام)، بشيله من الدور:', id); await db('DELETE', 'pushQueue/' + id); continue; }
  const data = { title: clip(String(p.title).trim() || deriveTitle(p.body) || 'خاطرة', 90), body: p.locked ? 'خاطرة جديدة في قسم حصري للمشتركين' : clip(shownBody(String(p.title).trim() || deriveTitle(p.body), p.body), 110), url: `${SITE}p/${id}/`, icon: SITE + 'img/icon-192.png', tag: 'post-' + id };
  let ok = 0, dead = [], errs = [];
  for (let i = 0; i < tokens.length; i += 10) {
    const res = await Promise.all(tokens.slice(i, i + 10).map((t) => sendOne(t, data).catch((e) => 'err:' + e.message)));
    res.forEach((x, k) => { const t = tokens[i + k]; if (x === 'ok') ok++; else if (x === 'dead') dead.push(t); else errs.push(x); });
  }
  for (const t of dead) { try { await db('DELETE', 'pushTokens/' + t); } catch (e) {} }
  console.log(`${id}: وصل ${ok}، توكن ميت اتشال ${dead.length}، أخطاء ${errs.length}${errs[0] ? ' (' + errs[0] + ')' : ''}`);
  if (tokens.length && ok === 0 && errs.length) { failed = true; console.error('ما وصلش ولا إشعار بسبب خطأ، الطلب فاضل في الدور وهيتعاد.'); continue; }
  await db('PUT', 'pushSent/' + id, { at: Date.now(), ok, dead: dead.length, err: errs.length });
  await db('DELETE', 'pushQueue/' + id);
}
process.exit(failed ? 1 : 0);
