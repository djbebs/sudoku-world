// slow.js — "See 3 slow moves": at the end of a Sudoku, the moves that took the player the longest, explained on their own grid.
//
// Loaded by sudoku.html when a game ends. The explanations come from coach.js. Shows a window of its own: the game, its scores and its
// clock are never touched. The only thing written is 'sudoku-daily-<date>-seen': the answers of today's Daily have been shown, so its
// result does not count any more that day (the player is told before).
const TEXT = {
  en: {
    open: n => n > 1 ? `See ${n} slow moves` : 'See 1 slow move', title: n => n > 1 ? `${n} slow moves` : '1 slow move',
    see: 'See', next: 'Next', back: 'Back', more: 'Next move', end: 'Done', yes: 'Yes!', close: 'Close', retry: 'Try again',
    ask: 'See the answers?', lost: 'Today’s result will no longer count.', won: 'Today’s time will no longer change.', level: { g: 'Easy', o: 'Medium', r: 'Hard' },
    name: { last: 'Last square', place: 'Only one place', cell: 'Only one number', way: 'The corridor', pair: 'The pair', trio: 'The trio', try: 'Let’s try' },
    step: {
      last: () => 'Only one square left here.', left: v => `Only ${v} is left. Place it!`, what: () => 'Which number goes here?', around: () => 'The 8 others are already around.',
      where_box: v => `Where does ${v} go in this box?`, where_row: v => `Where does ${v} go in this row?`, where_col: v => `Where does ${v} go in this column?`,
      block: v => `These ${v} block the rest.`, block1: v => `This ${v} blocks the rest.`, place: v => `Only one place for ${v}. Place it!`,
      way_box_row: v => `Here, ${v} is in this row.`, way_box_col: v => `Here, ${v} is in this column.`, way_row_box: v => `Here, ${v} is in this box.`, way_col_box: v => `Here, ${v} is in this box.`, wayout: v => `So no ${v} elsewhere.`,
      only2: (a, b) => `These 2 squares: only ${a} or ${b}.`, only3: (a, b, c) => `These 3 squares: only ${a}, ${b}, ${c}.`, onlyout: (...l) => l.length > 2 ? `So no ${l.join(', ')} elsewhere.` : `So no ${l.join(' or ')} elsewhere.`,
      both2: (a, b) => `${a} and ${b}: only these 2 squares.`, both3: (a, b, c) => `${a}, ${b}, ${c}: only these 3 squares.`, bothout: () => 'So nothing else here.',
      two_box: v => `${v}: 2 places in this box.`, two_row: v => `${v}: 2 places in this row.`, two_col: v => `${v}: 2 places in this column.`, or: (a, b) => `Here: ${a} or ${b}.`,
      try: v => `Let’s try ${v} here.`, then: v => `Then ${v} goes here.`, and: v => `And ${v} goes there.`, more: () => 'And so on…',
      stuck_box: v => `No place left for ${v} here!`, stuck_row: v => `No place left for ${v} here!`, stuck_col: v => `No place left for ${v} here!`, stuck: () => 'No number fits here any more!',
      so: v => `So it is ${v}. Place it!`, other: v => `So ${v} goes there. Place it!`,
    },
  },
  fr: {
    open: n => n > 1 ? `Revoir ${n} coups lents` : 'Revoir 1 coup lent', title: n => n > 1 ? `${n} coups lents` : '1 coup lent',
    see: 'Voir', next: 'Suivant', back: 'Retour', more: 'Coup suivant', end: 'Terminer', yes: 'Oui !', close: 'Fermer', retry: 'Réessayer',
    ask: 'Voir les réponses ?', lost: 'Le résultat du jour ne comptera plus.', won: 'Le temps du jour ne changera plus.', level: { g: 'Facile', o: 'Moyen', r: 'Difficile' },
    name: { last: 'Dernière case', place: 'Une seule place', cell: 'Un seul chiffre', way: 'Le couloir', pair: 'La paire', trio: 'Le trio', try: 'Essayons' },
    step: {
      last: () => 'Il ne reste qu’une case ici.', left: v => `Il reste ${v}. À poser !`, what: () => 'Quel chiffre va ici ?', around: () => 'Les 8 autres sont déjà autour.',
      where_box: v => `Où va le ${v} dans ce carré ?`, where_row: v => `Où va le ${v} dans cette ligne ?`, where_col: v => `Où va le ${v} dans cette colonne ?`,
      block: v => `Ces ${v} bloquent le reste.`, block1: v => `Ce ${v} bloque le reste.`, place: v => `Une seule place pour ${v}. À poser !`,
      way_box_row: v => `Ici, le ${v} est dans cette ligne.`, way_box_col: v => `Ici, le ${v} est dans cette colonne.`, way_row_box: v => `Ici, le ${v} est dans ce carré.`, way_col_box: v => `Ici, le ${v} est dans ce carré.`, wayout: v => `Donc pas de ${v} ailleurs.`,
      only2: (a, b) => `Ces 2 cases : seulement ${a} ou ${b}.`, only3: (a, b, c) => `Ces 3 cases : seulement ${a}, ${b}, ${c}.`, onlyout: (...l) => l.length > 2 ? `Donc pas de ${l.join(', ')} ailleurs.` : `Donc ni ${l.join(' ni ')} ailleurs.`,
      both2: (a, b) => `${a} et ${b} : seulement ces 2 cases.`, both3: (a, b, c) => `${a}, ${b}, ${c} : seulement ces 3 cases.`, bothout: () => 'Donc rien d’autre ici.',
      two_box: v => `Le ${v} : 2 places dans ce carré.`, two_row: v => `Le ${v} : 2 places dans cette ligne.`, two_col: v => `Le ${v} : 2 places dans cette colonne.`, or: (a, b) => `Ici : ${a} ou ${b}.`,
      try: v => `Essayons ${v} ici.`, then: v => `Alors ${v} va ici.`, and: v => `Et ${v} va là.`, more: () => 'Et ainsi de suite…',
      stuck_box: v => `Plus de place pour ${v} ici !`, stuck_row: v => `Plus de place pour ${v} ici !`, stuck_col: v => `Plus de place pour ${v} ici !`, stuck: () => 'Plus aucun chiffre possible ici !',
      so: v => `Donc c’est ${v}. À poser !`, other: v => `Donc le ${v} va là. À poser !`,
    },
  },
  pl: {
    open: n => n === 1 ? 'Zobacz 1 wolny ruch' : n < 5 ? `Zobacz ${n} wolne ruchy` : `Zobacz ${n} wolnych ruchów`, title: n => n === 1 ? '1 wolny ruch' : n < 5 ? `${n} wolne ruchy` : `${n} wolnych ruchów`,
    see: 'Zobacz', next: 'Dalej', back: 'Wróć', more: 'Następny ruch', end: 'Koniec', yes: 'Tak!', close: 'Zamknij', retry: 'Spróbuj jeszcze raz',
    ask: 'Pokazać odpowiedzi?', lost: 'Dzisiejszy wynik nie będzie się już liczył.', won: 'Dzisiejszy czas już się nie zmieni.', level: { g: 'Łatwy', o: 'Średni', r: 'Trudny' },
    name: { last: 'Ostatnie pole', place: 'Jedno miejsce', cell: 'Jedna cyfra', way: 'Korytarz', pair: 'Para', trio: 'Trójka', try: 'Spróbujmy' },
    step: {
      last: () => 'Zostało tu tylko jedno pole.', left: v => `Zostaje ${v}. Wpisz!`, what: () => 'Jaka cyfra tu pasuje?', around: () => 'Pozostałe 8 jest już wokół.',
      where_box: v => `Gdzie jest ${v} w tym kwadracie?`, where_row: v => `Gdzie jest ${v} w tym wierszu?`, where_col: v => `Gdzie jest ${v} w tej kolumnie?`,
      block: v => `Te ${v} blokują resztę.`, block1: v => `To ${v} blokuje resztę.`, place: v => `Jedno miejsce dla ${v}. Wpisz!`,
      way_box_row: v => `Tutaj ${v} jest w tym wierszu.`, way_box_col: v => `Tutaj ${v} jest w tej kolumnie.`, way_row_box: v => `Tutaj ${v} jest w tym kwadracie.`, way_col_box: v => `Tutaj ${v} jest w tym kwadracie.`, wayout: v => `Więc ${v} nigdzie indziej.`,
      only2: (a, b) => `Te 2 pola: tylko ${a} lub ${b}.`, only3: (a, b, c) => `Te 3 pola: tylko ${a}, ${b}, ${c}.`, onlyout: (...l) => `Więc ${l.join(l.length > 2 ? ', ' : ' i ')} nigdzie indziej.`,
      both2: (a, b) => `${a} i ${b}: tylko te 2 pola.`, both3: (a, b, c) => `${a}, ${b}, ${c}: tylko te 3 pola.`, bothout: () => 'Więc nic innego tutaj.',
      two_box: v => `${v}: 2 miejsca w tym kwadracie.`, two_row: v => `${v}: 2 miejsca w tym wierszu.`, two_col: v => `${v}: 2 miejsca w tej kolumnie.`, or: (a, b) => `Tutaj: ${a} lub ${b}.`,
      try: v => `Spróbujmy ${v} tutaj.`, then: v => `Wtedy ${v} jest tutaj.`, and: v => `A ${v} jest tam.`, more: () => 'I tak dalej…',
      stuck_box: v => `Brak miejsca dla ${v} tutaj!`, stuck_row: v => `Brak miejsca dla ${v} tutaj!`, stuck_col: v => `Brak miejsca dla ${v} tutaj!`, stuck: () => 'Żadna cyfra tu nie pasuje!',
      so: v => `Więc to ${v}. Wpisz!`, other: v => `Więc ${v} jest tam. Wpisz!`,
    },
  },
};
const T = () => TEXT[document.documentElement.lang] || TEXT.en, nb = s => s.replace(/ ([:!?])/g, '\u00a0$1');
const MOST = 5, LEAST = 8;                                               // moves shown · seconds under which no move is slow
const long = s => s < 60 ? s + ' s' : Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + String(s % 60).padStart(2, '0') : '');
const face = v => `<b class="sl-v">${symbolHTML(v)}</b>`;

// The slow moves, the longest first. game: { puzzle: [81], moves: [[square, number, seconds]…] (number 0: erased), tail: seconds after the last one }
export function slowest({ puzzle, moves, tail }) {
  const g = [...puzzle], all = [];
  moves.forEach(([i, v, s]) => { if (v) all.push({ s, g: [...g], want: i }); g[i] = v; });
  const times = all.map(m => m.s).sort((a, b) => a - b), usual = times.length ? times[times.length >> 1] : 0;
  if (tail) all.push({ s: tail, g, want: undefined });                    // lost while looking for this one
  return all.filter(m => m.s >= Math.max(LEAST, 2 * usual)).sort((a, b) => b.s - a.s).slice(0, MOST);
}
function explainAll(list) {
  const input = list.map(m => [m.g, m.want]), here = async () => { const { explain } = await import('./coach.js?v=1'); return input.map(([g, w]) => explain(g, w)); };
  return new Promise((done, fail) => {
    let w;
    const plan = () => { w?.terminate(); here().then(done, fail); };
    try { w = new Worker(new URL('./coach.js?v=1', import.meta.url), { type: 'module' }); w.onmessage = e => { w.terminate(); done(e.data); }; w.onerror = plan; w.postMessage(input); } catch { plan(); }
  });
}

let game, list = [], move = 0, step = 0, placed = false, modal, card, wanted = 0;
const seenKey = () => 'sudoku-daily-' + game.daily + '-seen', store = k => { try { return localStorage.getItem(k); } catch { return null; } };
const mustAsk = () => !!game.daily && game.daily === getDailyDateStr() && !store(seenKey());
const el = (html, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; return d; };

function board(m, x, ok) {
  const u = x || {}, focus = !ok && !!(u.on || u.ghost || u.mark || u.no || u.ask), at = m.x.at;
  return `<div class="sl-wrap${focus ? ' focus' : ''}"><div class="sl-grid">` + m.g.map((v, i) => {
    const c = [], h = u.ghost?.[i], k = u.cand?.[i];
    if (game.puzzle[i]) c.push('given'); if (i % 9 === 2 || i % 9 === 5) c.push('x3'); if ((i / 9 | 0) === 2 || (i / 9 | 0) === 5) c.push('y3');
    for (const n of ['on', 'beam', 'src', 'no']) if (u[n]?.includes(i)) c.push(n);
    if (h) c.push('ghost'); if (u.mark?.includes(i) || (u.ask && i === at && !ok)) c.push('tgt'); if (ok && i === at) c.push('ok');
    const n = h || (ok && i === at ? m.x.v : v);
    return `<div class="${c.join(' ')}">${n ? symbolHTML(n) : k ? `<span class="sl-k n${Math.min(k.length, 5)}">${k.map(d => d < 0 ? `<s>${symbolHTML(-d)}</s>` : `<i>${symbolHTML(d)}</i>`).join('')}</span>` : ''}</div>`;
  }).join('') + '</div>' + arrows(ok ? [] : u.arr) + '</div>';
}
function arrows(arr) {
  if (!arr || !arr.length) return '';
  const p = i => [i % 9 + .5, (i / 9 | 0) + .5];
  return '<svg viewBox="0 0 9 9" aria-hidden="true"><defs><marker id="sl-h" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4.500" markerHeight="4.500" orient="auto"><path d="M0 0 6 3 0 6z" fill="context-stroke"/></marker></defs>' + arr.map(([a, b]) => {
    const [x, y] = p(a), [X, Y] = p(b), l = Math.hypot(X - x, Y - y), e = .44 / l;
    return `<path d="M${x + (X - x) * e} ${y + (Y - y) * e}L${X - (X - x) * e} ${Y - (Y - y) * e}" marker-end="url(#sl-h)"/>`;
  }).join('') + '</svg>';
}
const row = (...b) => `<div class="sl-row">${b.map(([id, text, ghost]) => `<button type="button" class="ov-btn${ghost ? ' ghost' : ''}" id="${id}">${text}</button>`).join('')}</div>`;
const on = (id, f) => { const b = card.querySelector('#' + id); if (b) b.onclick = f; };
function draw(html, title) {
  card.querySelector('#sl-body').innerHTML = html;
  card.querySelector('#sl-title').innerHTML = title;
  card.scrollTop = 0;
}

function showList() {
  draw('<div class="sl-list">' + list.map((m, i) => `<button type="button" data-i="${i}" style="--c:var(--sl-${m.x.level})"><b>${long(m.s)}</b><i class="dot"></i>${T().level[m.x.level]}<span aria-hidden="true">›</span></button>`).join('') + '</div>' + row(['sl-no', T().close, 1], ['sl-go', T().see]), T().title(list.length));
  card.querySelectorAll('.sl-list button').forEach(b => { b.onclick = () => begin(+b.dataset.i); });
  on('sl-go', () => begin(0)); on('sl-no', close);
}
function begin(i) {
  wanted = i;
  if (!mustAsk()) return start(i);
  draw(`<p>${game.won ? T().won : T().lost}</p>` + row(['sl-yes', T().see, 1], ['sl-not', game.won ? T().back : T().retry]), nb(T().ask));
  on('sl-yes', () => { try { localStorage.setItem(seenKey(), '1'); } catch { /* storage blocked */ } start(wanted); });
  on('sl-not', () => { if (game.won) return showList(); close(); startDailyChallenge(); });
}
function start(i) { move = i; step = 0; showStep(); }
function showStep() {
  const m = list[move], x = m.x.steps[step];
  placed = false;
  card.style.setProperty('--c', `var(--sl-${m.x.level})`);
  draw(board(m, x) + '<div class="sl-bars">' + m.x.steps.map((_, i) => `<i${i <= step ? ' class="d"' : ''}></i>`).join('') + `</div><div id="sl-say" aria-live="polite"><span>${nb(T().step[x.say](...(x.a || []).map(face)))}</span></div>` +
    (x.ask ? '<div class="sl-pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => `<button type="button" data-v="${v}" aria-label="${symbolName(v)}">${symbolHTML(v)}</button>`).join('') + '</div>' + row(['sl-prev', T().back, 1]) : row(['sl-prev', T().back, 1], ['sl-next', T().next])),
    `<i class="dot"></i>${T().name[m.x.name]} · ${long(m.s)}`);
  on('sl-prev', () => { if (step) { step--; showStep(); } else showList(); });
  on('sl-next', () => { step++; showStep(); });
  card.querySelectorAll('.sl-pad button').forEach(b => { b.onclick = () => put(+b.dataset.v); });
}
function put(v) {
  const m = list[move], say = card.querySelector('#sl-say');
  if (placed || !m.x.steps[step].ask) return;
  if (v !== m.x.v) { playError(); say.classList.remove('oops'); void say.offsetWidth; say.classList.add('oops'); return; }
  placed = true;
  playPlace();
  const last = move === list.length - 1;
  draw(board(m, null, true) + '<div class="sl-bars">' + m.x.steps.map(() => '<i class="d"></i>').join('') + `</div><div id="sl-say"><span>${nb(T().yes)}</span></div>` + row(['sl-prev', T().back, 1], ['sl-next', last ? T().end : T().more]), card.querySelector('#sl-title').innerHTML);
  on('sl-prev', showStep);
  on('sl-next', () => { if (last) close(); else start(move + 1); });
}

const CSS = `#slow{--sl-g:#3ee08f;--sl-o:#ffb02e;--sl-r:#ff5573;--sl-bg:#12102b;--sl-given:#1f1c3f;--sl-ink:#fff;--sl-own:#8fb8ff;--sl-line:rgba(255,255,255,.13);--sl-bold:#a9a1dc;--sl-dim:rgba(255,255,255,.65)}
body.day #slow{--sl-g:#0a8f50;--sl-o:#b86a00;--sl-r:#d1264a;--sl-bg:#faf6ee;--sl-given:#ece4d6;--sl-ink:#2c1f0e;--sl-own:#5b2fc9;--sl-line:rgba(80,50,20,.2);--sl-bold:#8a7558;--sl-dim:rgba(44,31,14,.7)}
#slow-card{width:min(430px,100%,calc(100dvh - 250px));min-width:min(290px,100%);max-height:100%;overflow-y:auto;overscroll-behavior:contain;padding:14px;gap:10px;outline:none}
.sl-head{display:flex;align-items:center;justify-content:space-between;gap:10px}#sl-title{display:flex;align-items:center;margin:0;font-size:1.05rem;letter-spacing:0}#sl-x{flex:none;width:44px;height:44px;margin:-8px -8px -8px 0;border:0;background:none;color:inherit;font-size:1.1rem;cursor:pointer;opacity:.7}
#slow .dot{display:inline-block;flex:none;width:12px;height:12px;margin-right:8px;border-radius:50%;background:var(--c)}#slow p{margin:0;font-size:.95rem;color:var(--sl-dim)}
.sl-list{display:flex;flex-direction:column}.sl-list button{display:flex;align-items:center;min-height:48px;padding:0 4px;border:0;border-bottom:1px solid var(--sl-line);background:none;color:inherit;font:inherit;font-size:1rem;text-align:left;cursor:pointer}.sl-list b{flex:0 0 96px;font-weight:800;font-variant-numeric:tabular-nums}.sl-list span{margin-left:auto;font-size:1.4rem;opacity:.5}
.sl-row{display:flex;gap:10px;margin-top:10px}.sl-row .ov-btn{flex:1;min-height:46px;padding:10px 8px}
.sl-wrap{position:relative;border:3px solid var(--sl-bold);border-radius:12px;overflow:hidden;background:var(--sl-bg);container-type:inline-size}.sl-wrap svg:not(.symbol-icon){position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.sl-wrap svg>path{stroke:var(--sl-ink);stroke-width:.09;fill:none}
.sl-grid{display:grid;grid-template-columns:repeat(9,minmax(0,1fr))}.sl-grid>div{position:relative;aspect-ratio:1;display:grid;place-items:center;min-width:0;overflow:hidden;border-right:1px solid var(--sl-line);border-bottom:1px solid var(--sl-line);font-size:6.300cqw;font-weight:700;line-height:1;color:var(--sl-own)}
.sl-grid>.given{color:var(--sl-ink);background:var(--sl-given)}.sl-grid>.x3{border-right:2px solid var(--sl-bold)}.sl-grid>.y3{border-bottom:2px solid var(--sl-bold)}
.focus .sl-grid>div>*{opacity:.4}.focus .sl-grid>div:not(:has(*)){color:color-mix(in srgb,currentColor 40%,transparent)}.focus .sl-grid>div{color:color-mix(in srgb,var(--sl-own) 42%,transparent)}.focus .sl-grid>.given{color:color-mix(in srgb,var(--sl-ink) 42%,transparent)}
.focus .sl-grid>:is(.on,.beam,.tgt,.src,.ghost){color:var(--sl-own)}.focus .sl-grid>.given:is(.on,.beam,.tgt,.src){color:var(--sl-ink)}.focus .sl-grid>:is(.on,.beam,.tgt,.src,.ghost,.no)>*{opacity:1}
.sl-grid>.beam{background:color-mix(in srgb,var(--c) 13%,var(--sl-bg))}.sl-grid>.on{background:color-mix(in srgb,var(--c) 26%,var(--sl-bg))}.focus .sl-grid>.src{background:var(--c);color:#0c0a1d}.focus .sl-grid>.ghost{background:#5a4b9e;color:#fff;outline:2px dashed #fff;outline-offset:-4px}
.sl-grid>.no::after{content:"";position:absolute;width:36%;height:36%;background:linear-gradient(45deg,transparent 44%,var(--c) 44% 56%,transparent 56%),linear-gradient(-45deg,transparent 44%,var(--c) 44% 56%,transparent 56%)}
.sl-grid>.tgt{box-shadow:inset 0 0 0 3px var(--sl-ink);animation:sl-p 1.1s infinite alternate}.sl-grid>.ok{background:var(--sl-g);color:#0c0a1d;animation:sl-pop .35s}
@keyframes sl-p{to{box-shadow:inset 0 0 0 3px var(--sl-ink),inset 0 0 14px var(--sl-ink)}}@keyframes sl-pop{0%{transform:scale(.4)}70%{transform:scale(1.15)}}
.sl-k{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 .14em;font-size:4.700cqw;font-weight:800;color:var(--sl-ink)}.sl-k.n3{font-size:3.400cqw}.sl-k.n4,.sl-k.n5{font-size:3.200cqw;gap:.1em .2em}.sl-k i{font-style:normal}.sl-k s{color:var(--sl-r);text-decoration-thickness:2px;position:relative}.sl-k s:has(*)::after{content:"";position:absolute;left:-5%;right:-5%;top:48%;height:2px;background:var(--sl-r);transform:rotate(-35deg)}
#slow .symbol-icon{width:1.25em;height:1.25em}#slow .season-art{position:relative;display:inline-block;width:1.35em;height:1.35em;overflow:hidden;vertical-align:-.3em}#slow .season-art img{position:absolute;max-width:none}
.sl-bars{display:flex;gap:5px;margin-top:12px}.sl-bars i{flex:1;height:5px;border-radius:9px;background:var(--sl-line)}.sl-bars .d{background:var(--c)}
#sl-say{display:grid;place-items:center;min-height:56px;margin-top:4px;text-align:center;font-size:1.2rem;font-weight:800;line-height:1.25;text-wrap:balance}#sl-say .symbol-icon{display:inline-block;vertical-align:-.25em}#sl-say.oops{animation:sl-no .3s}@keyframes sl-no{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}
.sl-pad{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:5px}.sl-pad button{display:grid;place-items:center;height:48px;padding:0;border:0;border-radius:10px;background:color-mix(in srgb,var(--sl-ink) 13%,transparent);color:inherit;font:inherit;font-size:1.25rem;font-weight:700;cursor:pointer}#slow button:focus-visible{outline:3px solid var(--sl-ink);outline-offset:1px}
@media (prefers-reduced-motion:reduce){#slow *{animation:none!important}}`;
function build() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  modal = el('<div id="slow-card" class="modal-card" role="dialog" aria-modal="true" aria-labelledby="sl-title" tabindex="-1"><div class="sl-head"><h3 id="sl-title"></h3><button type="button" id="sl-x">✕</button></div><div id="sl-body"></div></div>', 'modal');
  modal.id = 'slow'; modal.hidden = true;
  document.body.append(modal);
  card = modal.firstChild;
  on('sl-x', close);
  popups.unshift([modal, close]);                                         // Back and Esc close it, like the other windows
  document.addEventListener('keydown', e => { if (!modal.hidden && /^[1-9]$/.test(e.key) && card.querySelector('.sl-pad')) put(+e.key); });
  new MutationObserver(() => { label(); if (!modal.hidden) { if (card.querySelector('.sl-list')) showList(); else if (card.querySelector('.sl-bars') && !placed) showStep(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
}
function close() { if (modal && !modal.hidden) hidePopup(modal); }
function label() { document.getElementById('ov-slow').textContent = T().open(list.length); }

// The end of a game: finds its slow moves and shows the button under the result. Nothing slow, nothing shown
export async function offer(g, still) {
  const slow = slowest(g), said = slow.length ? await explainAll(slow) : [];
  if (!still()) return;                                                    // another game has started
  const found = slow.map((m, i) => ({ ...m, x: said[i] })).filter(m => m.x);
  if (!found.length) return;
  game = g; list = found;
  if (!modal) build();
  const b = document.getElementById('ov-slow');
  label();
  b.hidden = false;
  b.onclick = () => { showPopup(modal, card); showList(); };
}
