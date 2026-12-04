const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (ms) => new Date(ms).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
// رابط الغلاف: بس http/https. demo:N للوضع التجريبي
function coverStyle(c) {
  if (!c) return null;
  if (/^demo:\d$/.test(c)) return { cls: 'g' + c.slice(5), style: '' };
  if (/^https?:\/\//i.test(c)) return { cls: '', style: `background-image:url('${encodeURI(c).replace(/'/g, '%27')}')` };
  return null;
}
function coverHtml(c) { const v = coverStyle(c); return v ? `<div class="cover ${v.cls}" style="${v.style}"></div>` : ''; }
function paragraphs(t) { return String(t).split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''); }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }
// وضع القراءة: فاتح / داكن
(function () {
  const saved = localStorage.getItem('khawater_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = saved;
})();
function toggleTheme() {
  const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = n; localStorage.setItem('khawater_theme', n);
  const b = $('#themeBtn'); if (b) b.textContent = n === 'dark' ? '☀' : '☾';
}
