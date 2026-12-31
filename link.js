// link.js — "Link another device": the same stars, records and games on the phone and on the tablet of one player.
//
// Loaded by Sudoku and by every game. One device shows a six-letter code for ten minutes, the other one types it: from then on both
// belong to the same secret group, and each sends its results there (compressed) and adds those of the others. No account, no password.
// The joining itself is in link-core.js: it never erases anything. The game in progress and the settings stay on each device.
// Firestore: pair/{code} and sync/{group}/devices/{uid}_{device}. The button stays hidden until the Firestore rules know them.
import { firebaseConfig as cfg } from './firebase-config.js';
import { pack, merge, prepare, raw, starCount, newCode, newGroup, newDevice, readCode } from './link-core.js?v=3';

const KEY = 'wobble-link', OPEN = 'wobble-link-open', NAME = 'sudoku-player-name', FLAG = 'sudoku-flag';
const local = ['localhost', '127.0.0.1'].includes(location.hostname), emulator = local && new URLSearchParams(location.search).has('emulator');
const possible = (!local || emulator) && !(navigator.webdriver && !emulator) && /^https?:$/.test(location.protocol) && 'CompressionStream' in window;
const $ = id => document.getElementById(id), read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const wait = ms => new Promise(done => setTimeout(done, ms));

const NB = '\u00a0', TEXT = {
  en: { button: 'Link another device', title: 'Link two devices', intro: 'Same stars, same records and same scores on your phone and your tablet. Nothing is erased: the results are added together.', show: 'Show a code', typed: 'I have a code', here: 'Code from the other device', go: 'OK', back: 'Back',
    code: 'On the other device, open 👤 “Your nickname”, then “Link another device”, and type this code:', soon: 'It works for 10 minutes. Leave this window open.', wrong: 'This code is wrong or too old. Show a new one on the other device.', self: 'These two devices are already linked.', off: 'No connection. Try again in a moment.', work: 'One moment…',
    sure: (n, s) => `Link with ${n ? `“${n}”` : 'this device'} (${s} ⭐)?`, sure2: 'The results of both devices will be added together. They cannot be separated afterwards.', yes: 'Link', done: 'Linked! Your results are now the same everywhere.', on: n => `Linked with ${n} other device${n > 1 ? 's' : ''} ✓`, leave: 'Stop linking this device', left: 'This device is no longer linked. It keeps all its results.' },
  fr: { button: 'Relier un autre appareil', title: 'Relier deux appareils', intro: 'Les mêmes étoiles, les mêmes records et les mêmes scores sur le téléphone et la tablette. Rien n’est effacé' + NB + ': les résultats s’ajoutent.', show: 'Afficher un code', typed: 'J’ai un code', here: 'Code de l’autre appareil', go: 'OK', back: 'Retour',
    code: 'Sur l’autre appareil, ouvrez 👤 «' + NB + 'Votre pseudo' + NB + '», puis «' + NB + 'Relier un autre appareil' + NB + '», et tapez ce code' + NB + ':', soon: 'Il marche pendant 10 minutes. Laissez cette fenêtre ouverte.', wrong: 'Ce code est faux ou trop ancien. Affichez-en un nouveau sur l’autre appareil.', self: 'Ces deux appareils sont déjà reliés.', off: 'Pas de connexion. Réessayez dans un instant.', work: 'Un instant…',
    sure: (n, s) => `Relier avec ${n ? `«${NB}${n}${NB}»` : 'cet appareil'} (${s} ⭐)${NB}?`, sure2: 'Les résultats des deux appareils seront réunis. On ne pourra plus les séparer ensuite.', yes: 'Relier', done: 'C’est relié' + NB + '! Vos résultats sont maintenant les mêmes partout.', on: n => `Relié à ${n} autre${n > 1 ? 's' : ''} appareil${n > 1 ? 's' : ''} ✓`, leave: 'Ne plus relier cet appareil', left: 'Cet appareil n’est plus relié. Il garde tous ses résultats.' },
  pl: { button: 'Połącz inne urządzenie', title: 'Połącz dwa urządzenia', intro: 'Te same gwiazdki, rekordy i wyniki na telefonie i na tablecie. Nic nie zostanie usunięte: wyniki się sumują.', show: 'Pokaż kod', typed: 'Mam kod', here: 'Kod z drugiego urządzenia', go: 'OK', back: 'Wróć',
    code: 'Na drugim urządzeniu otwórz 👤 „Twój pseudonim”, potem „Połącz inne urządzenie” i wpisz ten kod:', soon: 'Działa przez 10 minut. Zostaw to okno otwarte.', wrong: 'Ten kod jest błędny lub za stary. Pokaż nowy na drugim urządzeniu.', self: 'Te dwa urządzenia są już połączone.', off: 'Brak połączenia. Spróbuj za chwilę.', work: 'Chwileczkę…',
    sure: (n, s) => `Połączyć z ${n ? `„${n}”` : 'tym urządzeniem'} (${s} ⭐)?`, sure2: 'Wyniki obu urządzeń zostaną połączone. Później nie da się ich rozdzielić.', yes: 'Połącz', done: 'Połączono! Twoje wyniki są teraz wszędzie takie same.', on: n => `Połączone urządzenia: ${n} ✓`, leave: 'Odłącz to urządzenie', left: 'To urządzenie nie jest już połączone. Zachowuje wszystkie wyniki.' },
};
const t = k => (TEXT[document.documentElement.lang] || TEXT.en)[k];

// ── memory of this device: { g: group, d: this device, added: what the totals hold for the others, n: other devices, sent: last pack } ──
const state = () => { try { const s = JSON.parse(read(KEY)); return s && s.g ? s : null; } catch { return null; } };
const keep = s => localStorage.setItem(KEY, JSON.stringify(s));

// ── packs on the network ──
const flow = async (bytes, by) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());
async function zip(o) {
  const b = await flow(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}
async function unzip(z) { return JSON.parse(new TextDecoder().decode(await flow(Uint8Array.from(atob(z), c => c.charCodeAt(0)), new DecompressionStream('gzip')))); }
async function connect() {
  if (!location.pathname.endsWith('/sudoku.html')) return (await import('./games-online.js?v=5')).connect();
  if (!window.SudokuOnline) await new Promise(done => addEventListener('sudoku-online-ready', done, { once: true }));
  return window.SudokuOnline.connection();
}
const print = o => { const s = JSON.stringify(o); let h = 5381; for (let i = 0; i < s.length; i++) h = Math.imul(h, 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36) + s.length; };
async function devices(S, g) {
  const snap = await S.fs.getDocsFromServer(S.fs.query(S.fs.collection(S.db, 'sync', g, 'devices'), S.fs.limit(12)));
  const all = [];
  for (const d of snap.docs) try { all.push({ id: d.id, ...await unzip(d.data().z) }); } catch { /* unreadable: ignored */ }
  return all;
}

// ── the exchange ──
let running = null, lastRaw = null, lastRun = 0;
const sync = () => running ||= exchange().finally(() => { running = null; });
async function exchange() {
  const first = state();
  if (!first) return 0;
  lastRun = Date.now();
  const S = await connect(), others = (await devices(S, first.g)).filter(x => x.id.split('_')[1] !== first.d);
  // From here to the end of the writes nothing else can run: the game cannot save a result in between
  const s = state();
  if (!s || s.g !== first.g || s.d !== first.d) return 0;
  const { added, writes } = merge(localStorage, others.map(x => x.k), s.added || {});
  const name = others.map(x => x.n).find(n => typeof n === 'string' && n.trim());
  if (!read(NAME) && name) writes.push([NAME, name.replace(/[<>\u0000-\u001f]/g, '').slice(0, 14)]);
  const flag = others.map(x => x.f).find(c => /^[A-Z]{2}$/.test(c));
  if (!read(FLAG) && flag) writes.push([FLAG, flag]);
  if (read('wobble-from') && !read('wobble-installed-there') && others.some(x => x.i === read('wobble-from'))) writes.push(['wobble-installed-there', '1']);      // the icon of the new address is on the phone (move.js)
  const old = writes.map(([k]) => [k, localStorage.getItem(k)]);
  try {
    writes.forEach(([k, v]) => localStorage.setItem(k, v));
    keep({ ...s, added, n: others.length });
  } catch (err) {                                                          // storage full: everything as before
    old.forEach(([k, v]) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* nothing more to do */ } });
    throw err;
  }
  const mine = { n: read(NAME) || '', f: read(FLAG) || '', ...(read('wobble-installed') && read('wobble-from') ? { i: read('wobble-from') } : {}), k: pack(localStorage, added) }, mark = print(mine);
  lastRaw = raw(localStorage);
  if (writes.length) dispatchEvent(new CustomEvent('wobble-synced'));
  if (mark !== s.sent) {
    const z = await zip(mine);
    try {
      await S.fs.setDoc(S.fs.doc(S.db, 'sync', s.g, 'devices', S.uid + '_' + s.d), { z, at: S.fs.serverTimestamp() });
    } catch (err) { lastRaw = null; throw err; }                           // sent again a little later
    const now = state();
    if (now && now.g === s.g && now.d === s.d) keep({ ...now, sent: mark });
  }
  return others.length;
}
const quiet = () => { if (state() && navigator.onLine) sync().catch(() => {}); };

// ── joining ──
async function showCode() {
  const S = await connect();
  if (!state()) { prepare(localStorage); keep({ g: newGroup(), d: newDevice(), added: {}, n: 0 }); }
  await sync();
  const code = newCode();
  await S.fs.setDoc(S.fs.doc(S.db, 'pair', code), { uid: S.uid, g: state().g, at: S.fs.serverTimestamp() });
  return code;
}
// The name of the group of this device, made if needed, with its results already there (move.js)
export async function offer() {
  if (!possible || !await isOpen()) return null;
  if (!state()) { prepare(localStorage); keep({ g: newGroup(), d: newDevice(), added: {}, n: 0 }); }
  await sync();
  return state().g;
}
async function lookUp(code) {
  const S = await connect();
  let doc;
  try { doc = await S.fs.getDocFromServer(S.fs.doc(S.db, 'pair', code)); } catch (err) { if (err.code === 'permission-denied') return null; throw err; }   // refused: too old
  if (!doc.exists()) return null;
  const g = doc.data().g, s = state();
  if (s && s.g === g) return { self: true };
  const all = await devices(S, g);
  return all.length ? { g, name: all.map(x => x.n).find(Boolean) || '', stars: Math.max(...all.map(x => starCount(x.k))) } : null;
}
export async function join(g) {
  const before = read(KEY), past = JSON.parse(read(KEY + '-past') || 'null');
  if (running) await running.catch(() => {});
  prepare(localStorage);
  keep(past && past.g === g ? past : { g, d: newDevice(), added: {}, n: 0 });      // back in a group it had left: its totals are not added twice
  try { await sync(); } catch (err) { if (!state()?.sent) before === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, before); throw err; }
}
function leave() { const s = state(); if (s) localStorage.setItem(KEY + '-past', JSON.stringify(s)); localStorage.removeItem(KEY); }

// ── the window: a second card behind "Your nickname" ──
const CSS = `#link-open{align-self:center;padding:8px 10px;border:0;background:none;color:inherit;opacity:.85;font:inherit;font-size:.86rem;font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
#link-card{text-align:center}#link-card[hidden],#nick-form[hidden]{display:none}#link-card p{font-size:.86rem;line-height:1.5;opacity:.85;text-wrap:pretty}#link-card .big{font-size:1rem;font-weight:800;opacity:1}
#link-card .col{display:flex;flex-direction:column;gap:10px}#link-card .col .ov-btn{width:100%}#link-card .row{display:flex;gap:10px}#link-card .row>*{flex:1;min-width:0}
#link-code{font-size:2.1rem;font-weight:900;letter-spacing:.14em;padding:10px 0 10px .14em;border-radius:14px;background:rgba(127,127,160,.2);font-variant-numeric:tabular-nums;user-select:all}
#link-in{width:100%;height:52px;border-radius:12px;border:1px solid rgba(127,127,160,.55);background:rgba(127,127,160,.14);color:inherit;font:inherit;font-size:1.5rem;font-weight:800;letter-spacing:.14em;text-align:center;text-transform:uppercase}
#link-in::placeholder{opacity:.35}#link-say{min-height:1.5em}#link-say:empty{display:none}`;
let card, form, modal, watch = 0;
function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }
const button = (text, act, ghost) => el('button', { type: 'button', className: 'ov-btn' + (ghost ? ' ghost' : ''), textContent: text, onclick: act });
function page(...kids) {
  watch++;
  card.replaceChildren(el('h3', { id: 'link-title', textContent: t('title') }), ...kids);
}
const say = text => el('p', { id: 'link-say', textContent: text || '', role: 'status' });
const back = () => { watch++; card.hidden = true; form.hidden = false; };
function home(note) {
  const s = state(), n = s ? s.n || 0 : 0;
  page(...(n ? [el('p', { className: 'big', textContent: t('on')(n) })] : []), ...(note ? [say(note)] : [el('p', { textContent: t('intro') })]),
    el('div', { className: 'col' }, button(t('show'), codePage), button(t('typed'), typePage), ...(n ? [button(t('leave'), () => { leave(); home(t('left')); }, true)] : []), button(t('back'), back, true)));
}
async function codePage() {
  page(say(t('work')));
  const mine = watch, before = (state() || {}).n || 0;
  let code;
  try { code = await showCode(); } catch (err) { console.warn('[link]', err); if (mine === watch) home(t('off')); return; }
  if (mine !== watch) return;
  page(el('p', { textContent: t('code') }), el('div', { id: 'link-code', textContent: code.slice(0, 3) + ' ' + code.slice(3) }), el('p', { textContent: t('soon') }), el('div', { className: 'col' }, button(t('back'), () => home(), true)));
  const here = watch;
  for (let i = 0; i < 150 && here === watch; i++) {                        // ten minutes, one look every four seconds
    await wait(4000);
    if (here !== watch || document.hidden) continue;
    try { await sync(); } catch { continue; }
    if (here === watch && state()?.n > before) { success(); return; }
  }
  if (here === watch) home();
}
function success() { page(el('p', { className: 'big', textContent: '🎉 ' + t('done') }), el('div', { className: 'col' }, button('OK', () => { modal.hidden = true; }))); }
function typePage(note) {
  const input = el('input', { id: 'link-in', type: 'text', maxLength: 9, autocomplete: 'off', spellcheck: false, placeholder: 'ABC DEF', enterKeyHint: 'done' });
  input.setAttribute('autocapitalize', 'characters'); input.setAttribute('aria-label', t('here'));
  const go = async () => {
    const code = readCode(input.value);
    if (!code) return typePage(t('wrong'));
    page(say(t('work')));
    const mine = watch;
    let hit;
    try { hit = await lookUp(code); } catch (err) { console.warn('[link]', err); if (mine === watch) typePage(t('off')); return; }
    if (mine !== watch) return;
    if (!hit) return typePage(t('wrong'));
    if (hit.self) return home(t('self'));
    page(el('p', { className: 'big', textContent: t('sure')(hit.name, hit.stars) }), el('p', { textContent: t('sure2') }), el('div', { className: 'row' }, button(t('back'), () => home(), true), button(t('yes'), async () => {
      page(say(t('work')));
      const now = watch;
      try { await join(hit.g); } catch (err) { console.warn('[link]', err); if (now === watch) home(t('off')); return; }
      if (now === watch) success();
    })));
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  page(el('p', { textContent: t('here') }), input, say(typeof note === 'string' ? note : ''), el('div', { className: 'row' }, button(t('back'), () => home(), true), button(t('go'), go)));
  input.focus();
}

async function isOpen() {      // do the Firestore rules know this yet? One tiny request, until the answer is yes
  if (read(OPEN)) return true;
  const res = await fetch(`${emulator ? 'http://127.0.0.1:8080/v1/projects/demo-sudoku' : 'https://firestore.googleapis.com/v1/projects/' + cfg.projectId}/databases/(default)/documents/pair/AAAAAA?key=${cfg.apiKey}`);
  if (res.status !== 404 && !res.ok) return false;                         // 404: allowed to look, nothing there
  try { localStorage.setItem(OPEN, '1'); } catch { /* asked again next time */ }
  return true;
}
async function start() {
  if (!possible || !await isOpen()) return;
  modal = $('nick-modal'); form = $('nick-form');
  if (!form) return;                                                       // the page of all the games
  document.head.append(el('style', { textContent: CSS }));
  card = el('div', { id: 'link-card', className: 'modal-card', hidden: true });
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'link-title');
  modal.append(card);
  const open = el('button', { type: 'button', id: 'link-open', onclick: () => { form.hidden = true; card.hidden = false; home(); } });
  form.append(open);
  const label = () => { open.textContent = '🔗 ' + t('button'); };
  label();
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  new MutationObserver(() => { if (modal.hidden) back(); }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
  setTimeout(quiet, 1500);
  document.addEventListener('visibilitychange', () => { if (document.hidden ? lastRaw !== null && raw(localStorage) !== lastRaw : Date.now() - lastRun > 30000) quiet(); });
  addEventListener('online', quiet);
  setInterval(() => { if (state() && !document.hidden && Date.now() - lastRun > 25000 && (lastRaw === null || raw(localStorage) !== lastRaw)) quiet(); }, 5000);
}
start().catch(() => { /* offline: the next time the game opens */ });
