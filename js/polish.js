/* خواطر — M3 ripple + micro-interactions (اختياري، ~1KB) */
(function () {
  var SEL = '.chip,.btn,.icon-btn,.send-btn,.fav';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('pointerdown', function (e) {
    var el = e.target.closest && e.target.closest(SEL);
    if (!el || reduce) return;
    var r = el.getBoundingClientRect();
    var d = Math.max(r.width, r.height) * 2;
    var s = document.createElement('span');
    s.style.cssText = 'position:absolute;pointer-events:none;border-radius:50%;background:currentColor;opacity:.16;transform:scale(0);' +
      'left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px;' +
      'width:' + d + 'px;height:' + d + 'px;transition:transform .45s cubic-bezier(.2,0,0,1),opacity .5s cubic-bezier(.2,0,0,1)';
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(s);
    requestAnimationFrame(function () { s.style.transform = 'scale(1)'; s.style.opacity = '0'; });
    setTimeout(function () { s.remove(); }, 520);
  }, { passive: true });

  /* stagger بسيط لكروت الجريد أول ما تظهر */
  if (!reduce) {
    var mo = new MutationObserver(function () {
      document.querySelectorAll('.grid .card').forEach(function (c, i) {
        if (c.dataset.m3) return;
        c.dataset.m3 = '1';
        c.style.animationDelay = Math.min(i, 8) * 35 + 'ms';
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 8000);
  }

  /* شريط الفلتر: تدرّج على الجنب اللي فيه محتوى مخفي + عجلة أفقي على الديسكتوب */
  function updStrip() {
    var el = document.getElementById('chips');
    if (!el) return;
    var max = el.scrollWidth - el.clientWidth;
    var x = Math.abs(el.scrollLeft);
    /* RTL: البداية على اليمين، فالمحتوى المخفي في الأول على الشمال */
    el.classList.toggle('f-left', max > 2 && x < max - 2);
    el.classList.toggle('f-right', max > 2 && x > 2);
  }

  /* ---- صف ثابت فوق: الكل/أحدث/الأكثر قراءة/المفضلة/من نحن، والباقي شريط بيتسحب ---- */
  function buildRows() {
    var el = document.getElementById('chips');
    if (!el || rowsBusy) return;
    var all = [].slice.call(el.children).filter(function (k) {
      return k.classList && k.classList.contains('chip');
    });
    if (all.length < 6) return;
    var href = function (a) { return a.getAttribute('href') || ''; };
    var pick = function (re) { for (var i = 0; i < all.length; i++) if (re.test(href(all[i]))) return all[i]; return null; };
    var home = null;
    for (var i = 0; i < all.length; i++) {
      if (!/\/(c|latest|top|users|fav|about)\//.test(href(all[i]))) { home = all[i]; break; }
    }
    var five = [home, pick(/\/latest\/?$/), pick(/\/top\/?$/), pick(/\/fav\/?$/), pick(/\/about\/?$/)];
    if (five.some(function (x) { return !x; })) return;
    var row = document.querySelector('.f-row');
    if (five.every(function (x) { return x.parentNode === row; })) return;
    rowsBusy = true;
    if (!row) {
      row = document.createElement('nav');
      row.className = 'f-row';
      el.parentNode.insertBefore(row, el);
    }
    while (row.firstChild) row.removeChild(row.firstChild);
    five.forEach(function (x) { row.appendChild(x); });
    rowsBusy = false;
    updStrip();
    centerActive();
  }
  var rowsBusy = false;
  var rowsWatch = null;
  var rowsTimer = setInterval(function () {
    var el = document.getElementById('chips');
    if (!el) return;
    clearInterval(rowsTimer);
    buildRows();
    rowsWatch = new MutationObserver(buildRows);
    rowsWatch.observe(el, { childList: true });
    updStrip();
  }, 200);
  setTimeout(function () { clearInterval(rowsTimer); }, 8000);
  document.addEventListener('scroll', function (e) {
    if (e.target && e.target.id === 'chips') updStrip();
  }, true);
  window.addEventListener('resize', updStrip);
  window.addEventListener('load', updStrip);
  document.addEventListener('DOMContentLoaded', updStrip);

  /* خلّي القسم النشِط في نص الشريط أول ما تفتح صفحة قسم */
  function centerActive() {
    var el = document.getElementById('chips');
    if (!el) return;
    var on = el.querySelector('.chip.on');
    if (!on) return;
    var free = el.clientWidth;
    var r = on.getBoundingClientRect(), cr = el.getBoundingClientRect();
    var left = r.left - cr.left;
    var target = (free - r.width) / 2;
    el.scrollBy({ left: left - target, behavior: 'instant' });
    updStrip();
  }
  window.addEventListener('load', centerActive);
  document.addEventListener('wheel', function (e) {
    var el = e.target.closest && e.target.closest('#chips');
    if (!el || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    el.scrollLeft -= e.deltaY;
    e.preventDefault();
  }, { passive: false });
  var stripWatch = setInterval(function () {
    var el = document.getElementById('chips');
    if (el) { clearInterval(stripWatch); new MutationObserver(updStrip).observe(el, { childList: true }); updStrip(); }
  }, 300);
  setTimeout(function () { clearInterval(stripWatch); }, 6000);
})();
