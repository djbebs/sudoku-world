// levels.js — the Easy / Medium / Hard selector of the Sudoku, one per look (the drawing is in looks.css):
//   neon: buttons that widen, the blob jumps on the chosen one · paper: a sharp inverted band · clear: signal bars · calm: an elastic drop
// The buttons, what they do and the 'active' class belong to sudoku.html. Here: what moves, and sliding from one level to another.
(() => {
  const box = document.getElementById('diff-btns'), btns = [...box.querySelectorAll('.diff-btn')], still = matchMedia('(prefers-reduced-motion: reduce)');
  const FACE = '<g><path d="M270 330C300 385 365 370 380 308"/></g><g><path d="M285 345L375 326"/></g><g><path d="M190 212L268 226M360 196L436 160M280 362C300 325 360 312 384 340"/><path class="drop" d="M488 150C520 190 524 222 496 226 466 226 466 190 488 150Z"/></g>';
  const add = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true'); e.innerHTML = html; box.append(e); return e; };
  add('i', 'lv-th');
  const copy = add('div', 'lv-cp', '<span></span><span></span><span></span>');
  const blob = add('div', 'lv-bb', '<svg viewBox="50 55 530 475"><defs><linearGradient id="lvb" x1=".42" y1="0" x2=".56" y2="1"><stop offset="0" stop-color="#c4f0ff"/><stop offset=".5" stop-color="#77c5f8"/><stop offset="1" stop-color="#3b86dc"/></linearGradient></defs><path fill="url(#lvb)" d="M285 62C345 62 400 95 450 148 500 200 545 240 565 285 582 325 585 350 572 385 555 430 525 462 490 472L250 522C180 535 120 520 85 475 55 440 50 400 55 360 65 290 85 220 130 155 175 90 230 62 285 62Z"/><circle cx="235" cy="265" r="36" fill="#151a4d"/><circle cx="396" cy="230" r="36" fill="#151a4d"/><circle cx="247" cy="252" r="12" fill="#fff"/><circle cx="408" cy="217" r="12" fill="#fff"/>' + FACE + '</svg>');
  box.classList.add('lv');

  // a and b: the left and right edges of the moving part, x: its middle. From 0 (first level) to 2
  const s = { a: 0, b: 0, x: 0, va: 0, vb: 0, vx: 0, to: 0, t: 0, run: 0 };
  let at = -1;                                                            // the level on, -1 during the Daily
  const set = (k, v) => box.style.setProperty(k, v);
  function paint() {
    const x = Math.max(0, Math.min(2, s.x)), i = Math.min(1, Math.floor(x));
    set('--a', s.a.toFixed(4)); set('--b', s.b.toFixed(4)); set('--x', s.x.toFixed(4));
    set('--h', s.x <= 0 || s.x >= 2 ? 0 : Math.abs(Math.sin(Math.PI * s.x)).toFixed(3));
    set('--c', `color-mix(in srgb, var(--l${i + 2}) ${Math.round((x - i) * 100)}%, var(--l${i + 1}))`);
  }
  const spring = (p, v, k, d, dt) => { v += (-k * (p - s.to) - d * v) * dt; return [p + v * dt, v]; };
  function tick(now) {
    const dt = Math.min(.032, (now - s.t) / 1000) / 2, right = s.to >= s.x, look = document.body.dataset.look, slow = look === 'calm' ? 235 : 520;
    s.t = now;
    for (let n = 0; n < 2; n++) {                                         // the front edge leaves first, the other one catches up
      [s.a, s.va] = spring(s.a, s.va, right ? slow : 620, right && look === 'calm' ? 22 : 34, dt);
      [s.b, s.vb] = spring(s.b, s.vb, right ? 620 : slow, !right && look === 'calm' ? 22 : 34, dt);
      [s.x, s.vx] = spring(s.x, s.vx, look ? 480 : 230, look ? 33 : 25, dt);
    }
    if (Math.abs(s.a - s.to) + Math.abs(s.b - s.to) + Math.abs(s.x - s.to) + Math.abs(s.va) + Math.abs(s.vb) + Math.abs(s.vx) > .004) s.run = requestAnimationFrame(tick);
    else { s.a = s.b = s.x = s.to; s.va = s.vb = s.vx = s.run = 0; }
    paint();
  }
  function go(to, now) {
    s.to = to;
    if (now || still.matches) { cancelAnimationFrame(s.run); s.a = s.b = s.x = to; s.va = s.vb = s.vx = s.run = 0; paint(); return; }
    if (!s.run) { s.t = performance.now(); s.run = requestAnimationFrame(tick); }
  }
  const face = i => blob.querySelectorAll('g').forEach((g, n) => g.classList.toggle('on', n === i));
  function look() {
    btns.forEach((b, i) => { if (copy.children[i].textContent !== b.textContent) copy.children[i].textContent = b.textContent; });
    const was = at;
    at = btns.findIndex(b => b.classList.contains('active'));
    box.classList.toggle('off', at < 0);
    if (at < 0 || at === was) return;
    face(at);
    go(at, was < 0);                                                      // back from the Daily: it appears in its place
  }
  new MutationObserver(look).observe(box, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  look();
  // another look is not as high (room for the blob)
  let was = document.body.dataset.look;
  new MutationObserver(() => { if (was !== document.body.dataset.look) { was = document.body.dataset.look; fitScreen(); } }).observe(document.body, { attributes: true, attributeFilter: ['data-look'] });

  // ── sliding ── the game changes when the finger leaves, once
  let from = null, slid = false, near = 0;
  box.addEventListener('pointerdown', e => { slid = false; if (at >= 0 && e.isPrimary && !e.button) from = e.clientX; });
  box.addEventListener('pointermove', e => {
    if (from === null || (!slid && Math.abs(e.clientX - from) < 10)) return;
    if (!slid) { slid = true; box.setPointerCapture(e.pointerId); }
    const r = box.getBoundingClientRect(), x = Math.max(-.06, Math.min(2.06, (e.clientX - r.left) / r.width * 3 - .5)), i = Math.max(0, Math.min(2, Math.round(x)));
    if (i !== near) { near = i; face(i); }
    go(x);
  });
  const end = keep => { if (from === null) return; from = null; if (!slid) return; if (keep && near !== at) btns[near].click(); else { face(at); go(at); } };
  box.addEventListener('pointerup', () => end(true));
  box.addEventListener('pointercancel', () => end(false));
  box.addEventListener('click', e => { if (slid && e.isTrusted) { slid = false; e.stopPropagation(); e.preventDefault(); } }, true);
  box.addEventListener('pointerdown', () => { near = at; });
})();
