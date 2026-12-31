// flags.js — the flag of a country next to a nickname, in Sudoku and in every game.
//
// The player picks it in "Your nickname" (or from their own line of a ranking). It is kept on the device ('sudoku-flag') and in
// Firestore flags/{uid} = { c: 'CH', at }, readable by everyone, so it also shows next to the results already in the rankings.
// Pictures: assets/flags.webp, 20 by 10 (each 60 x 45 with an edge of 2 pixels), made from the free set flag-icons (MIT). Countries: the European flag, and the 195 states in the main table
// of Wikipedia's "List of national flags of sovereign states", nothing else. The names come from the browser.
import { firebaseConfig as cfg } from './firebase-config.js';

const CODES = 'ADAEAFAGALAMAOARATAUAZBABBBDBEBFBGBHBIBJBNBOBRBSBTBWBYBZCACDCFCGCHCICLCMCNCOCRCUCVCYCZDEDJDKDMDODZECEEEGERESETFIFJFMFRGAGBGDGEGHGMGNGQGRGTGWGYHNHRHTHUIDIEILINIQIRISITJMJOJPKEKGKHKIKMKNKPKRKWKZLALBLCLILKLRLSLTLULVLYMAMCMDMEMGMHMKMLMMMNMRMTMUMVMWMXMYMZNANENGNINLNONPNRNZOMPAPEPGPHPKPLPSPTPWPYQARORSRURWSASBSCSDSESGSISKSLSMSNSOSRSSSTSVSYSZTDTGTHTJTLTMTNTOTRTTTVTZUAUGUSUYUZVAVCVEVNVUWSYEZAZMZWEU'.match(/../g);
const LS = 'sudoku-flag', SENT = 'sudoku-flag-sent', OPEN = 'wobble-flags-open', CACHE = 'wobble-flags', NAME = 'sudoku-player-name', HOUR = 3600000;
const local = ['localhost', '127.0.0.1'].includes(location.hostname), emulator = local && new URLSearchParams(location.search).has('emulator');
const reachable = (!local || emulator) && /^https?:$/.test(location.protocol), robot = navigator.webdriver && !emulator;
const project = emulator ? 'demo-sudoku' : cfg.projectId, DOCS = `projects/${project}/databases/(default)/documents`, API = `${emulator ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'}/v1/${DOCS}`;
const $ = id => document.getElementById(id), read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage blocked */ } };
const known = c => typeof c === 'string' && CODES.includes(c), mine = () => { const c = read(LS); return known(c) ? c : null; };
// A player who has not chosen yet: the country of the connection is proposed in the nickname window, and kept only when the nickname is saved
const NONE = 'sudoku-flag-none';
let guess = null;
async function guessCountry() {
  if (mine() || read(NONE)) return;
  const { c } = await (await fetch((location.hostname === 'play.wobble-lab.com' ? '' : 'https://play.wobble-lab.com') + '/country')).json();
  if (known(c) && !mine() && !read(NONE)) { guess = c; face(); }
}
const plain = n => String(n || '').trim().toLowerCase();

const TEXT = {
  en: { title: 'Your flag', find: 'Find a country', none: 'No flag', back: 'Back', pick: 'Choose your flag' },
  fr: { title: 'Votre drapeau', find: 'Chercher un pays', none: 'Sans drapeau', back: 'Retour', pick: 'Choisir votre drapeau' },
  pl: { title: 'Twoja flaga', find: 'Szukaj kraju', none: 'Bez flagi', back: 'Wróć', pick: 'Wybierz flagę' },
};
const lang = () => TEXT[document.documentElement.lang] ? document.documentElement.lang : 'en', t = k => TEXT[lang()][k];
let named = {};
function nameOf(c) {
  const l = lang();
  try { named[l] ||= new Intl.DisplayNames([l === 'en' ? 'en-GB' : l], { type: 'region' }); return named[l].of(c) || c; } catch { return c; }
}

const CSS = `.flag{display:inline-block;width:1.35em;aspect-ratio:4/3;margin-right:.45em;vertical-align:-.12em;border-radius:.16em;background:url(${new URL('assets/flags.webp?v=4', import.meta.url).href}) 0 0/2133.333% 1088.889% no-repeat;box-shadow:0 0 0 1px rgba(127,127,150,.45)}
#flag-add{display:inline-grid;place-items:center;width:1.8em;height:1.3em;margin:0 .45em 0 0;padding:0;vertical-align:0;box-sizing:border-box;border:1.5px dashed currentColor;border-radius:.35em;background:none;color:inherit;opacity:.75;font:inherit;font-size:.8em;font-weight:800;line-height:1;cursor:pointer}
#nick-row{display:flex;gap:10px}#nick-row #nick-input{flex:1;min-width:0}
#flag-btn{flex:none;width:56px;height:44px;display:grid;place-items:center;padding:0;border:1px solid rgba(127,127,160,.5);border-radius:12px;background:rgba(127,127,160,.16);color:inherit;font-size:22px;cursor:pointer}#flag-add::after{content:'';position:absolute;margin:0;width:44px;height:44px}#flag-btn .flag{margin:0;vertical-align:0}
#flag-card[hidden],#nick-form[hidden]{display:none}#flag-card{max-height:min(620px,calc(100dvh - 40px))}
#flag-find{height:44px;padding:0 14px;border:1px solid rgba(127,127,160,.5);border-radius:12px;background:rgba(127,127,160,.14);color:inherit;font:inherit;font-size:1rem;flex:none}
#flag-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:2px;margin:0 -8px}
#flag-list button{flex:none;display:flex;align-items:center;gap:12px;min-height:44px;padding:6px 10px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;font-size:.95rem;font-weight:600;text-align:left;cursor:pointer}
#flag-list button:hover,#flag-list button[aria-pressed=true]{background:rgba(127,127,160,.22)}#flag-list .flag{flex:none;width:34px;margin:0;border-radius:4px}#flag-list hr{flex:none;width:calc(100% - 20px);margin:6px 10px;border:0;border-top:1px solid rgba(127,127,160,.35)}`;
function picture(code) {
  const i = CODES.indexOf(code), e = document.createElement('span');
  e.className = 'flag';
  e.style.backgroundPosition = `${(i % 20 * 64 + 2) / 12.2}% ${(Math.floor(i / 20) * 49 + 2) / 4.45}%`;
  e.title = nameOf(code);
  e.setAttribute('role', 'img'); e.setAttribute('aria-label', nameOf(code));
  return e;
}

// ── whose flag? By identity; and by name, because a player may have one identity per device ──
let cache = {}, byName = {}, ready = false;
try { cache = JSON.parse(read(CACHE)) || {}; } catch { /* unreadable: asked again */ }
const flagOf = name => { const n = plain(name), own = plain(read(NAME)); return n && n === own && mine() ? mine() : byName[n] || null; };
const changed = () => dispatchEvent(new CustomEvent('wobble-flags'));
function names(list) {
  const next = {};
  for (const e of list) { const c = cache[e.uid]?.[0], n = plain(e.name); if (known(c) && !next[n]) next[n] = c; }
  const news = Object.keys(next).some(n => byName[n] !== next[n]) || list.some(e => byName[plain(e.name)] && !next[plain(e.name)]);
  for (const e of list) delete byName[plain(e.name)];
  Object.assign(byName, next);
  return news;
}
// The players of a ranking, best first: [{ uid, name }]. Asks for the flags not known yet (or an hour old), then the page draws its list again
let asking = '';
async function learn(list) {
  if (!Array.isArray(list) || !list.length) return;
  names(list);
  if (!ready || !navigator.onLine) return;
  const old = [...new Set(list.map(e => e.uid))].filter(u => /^\w{5,40}$/.test(u) && !(cache[u] && Date.now() - cache[u][1] < HOUR)).slice(0, 60), key = old.join();
  if (!old.length || key === asking) return;
  asking = key;
  try {
    const res = await fetch(`${API}:batchGet?key=${cfg.apiKey}`, { method: 'POST', body: JSON.stringify({ documents: old.map(u => `${DOCS}/flags/${u}`) }) });
    if (!res.ok) return;
    for (const r of await res.json()) { const u = (r.found?.name || r.missing || '').split('/').pop(); if (u) cache[u] = [r.found?.fields?.c?.stringValue || '', Date.now()]; }
    const all = Object.entries(cache).sort((a, b) => b[1][1] - a[1][1]).slice(0, 300);
    write(CACHE, JSON.stringify(cache = Object.fromEntries(all)));
    if (names(list)) changed();
  } catch { /* offline: no flags this time */ } finally { asking = ''; }
}
// Puts the flag before a name in a list. `me`: the player's own line offers to choose one
function tag(el, name, me) {
  const c = flagOf(name);
  if (c) el.prepend(picture(c));
  else if (me && ready && !mine()) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'flag-add'; b.textContent = '+'; b.title = t('pick'); b.setAttribute('aria-label', t('pick'));
    b.onclick = () => { window.openNick(false); choose(); };
    el.prepend(b);
  }
}

// ── sending ──
async function connect() {
  if (typeof GAME !== 'undefined') return (await import('./games-online.js?v=5')).connect();
  if (!window.SudokuOnline) await new Promise(done => addEventListener('sudoku-online-ready', done, { once: true }));
  return window.SudokuOnline.connection();
}
let sending = null;
function send() {
  if (robot || !ready || !navigator.onLine) return;
  return sending ||= (async () => {
    const c = mine(), sent = read(SENT);
    if (!c && !sent) return;                                               // never had one
    if (sent && sent.split('|')[0] === (c || '')) return;
    const { db, fs, uid } = await connect(), ref = fs.doc(db, 'flags', uid);
    if (c) await fs.setDoc(ref, { c, at: fs.serverTimestamp() }); else await fs.deleteDoc(ref);
    write(SENT, c ? c + '|' + uid : null);
    cache[uid] = [c || '', Date.now()];
    write(CACHE, JSON.stringify(cache));
  })().catch(() => setTimeout(send, 5000)).finally(() => { sending = null; if ((read(SENT) || '').split('|')[0] !== (mine() || '')) setTimeout(send, 4000); });
}

// ── choosing: a card behind "Your nickname" ──
let card, form, btn, list, find;
const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[’']/g, ' ');
function face() { const c = mine() || guess; btn.replaceChildren(c ? picture(c) : '🌍'); btn.title = t('pick'); btn.setAttribute('aria-label', t('pick')); }
function row(c) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-pressed', String(c === (mine() || guess)));
  b.append(c ? picture(c) : '', c ? nameOf(c) : t('none'));
  b.onclick = () => { write(LS, c); write(NONE, c ? null : '1'); guess = null; face(); back(); changed(); send(); };
  return b;
}
function fill() {
  const q = flat(find.value.trim()), order = CODES.map(c => [c, nameOf(c)]).sort((a, b) => a[1].localeCompare(b[1], lang())).map(([c]) => c);
  if (q) { list.replaceChildren(...order.filter(c => flat(nameOf(c)).split(/[\s-]+/).some((_, i, w) => w.slice(i).join(' ').startsWith(q)) || flat(nameOf(c)).startsWith(q)).map(row)); return; }
  const near = [...new Set([mine() || guess, ...(navigator.languages || []).map(l => l.split('-')[1]), 'CH', 'FR', 'PL', 'GB', 'EU'])].filter(known).slice(0, 7);
  list.replaceChildren(...(mine() || guess ? [row(null)] : []), ...near.map(row), document.createElement('hr'), ...order.map(row));
  list.scrollTop = 0;
}
function choose() { form.hidden = true; card.hidden = false; card.querySelector('h3').textContent = t('title'); find.value = ''; find.placeholder = t('find'); find.setAttribute('aria-label', t('find')); card.lastChild.textContent = t('back'); fill(); }
function back() { card.hidden = true; form.hidden = false; }

async function isOpen() {      // do the Firestore rules know the flags yet? One tiny request, until the answer is yes
  if (read(OPEN)) return true;
  const res = await fetch(`${API}/flags/nobody?key=${cfg.apiKey}`);
  if (res.status !== 404 && !res.ok) return false;
  write(OPEN, '1');
  return true;
}
window.WobbleFlags = { tag, learn };
(async () => {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  if (!reachable || !await isOpen()) return;
  ready = true;
  const modal = $('nick-modal'), input = $('nick-input'), line = document.createElement('div');
  form = $('nick-form');
  line.id = 'nick-row';
  input.before(line);
  btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'flag-btn'; btn.onclick = choose;
  line.append(btn, input);
  card = document.createElement('div');
  card.id = 'flag-card'; card.className = 'modal-card'; card.hidden = true;
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
  find = Object.assign(document.createElement('input'), { id: 'flag-find', type: 'search', autocomplete: 'off', enterKeyHint: 'search', oninput: () => fill() });
  list = Object.assign(document.createElement('div'), { id: 'flag-list' });
  card.append(document.createElement('h3'), find, list, Object.assign(document.createElement('button'), { type: 'button', className: 'ov-btn ghost', onclick: back }));
  modal.append(card);
  face();
  new MutationObserver(() => { if (modal.hidden) back(); }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(face).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  addEventListener('wobble-synced', () => { face(); send(); });            // chosen on another device of the player (link.js)
  addEventListener('wobble-nick', () => { if (guess && !mine()) { write(LS, guess); guess = null; face(); changed(); send(); } });
  addEventListener('online', send);
  guessCountry().catch(() => { /* offline: no country proposed */ });
  setTimeout(send, 3000);
  changed();
})().catch(() => { /* offline: the next time the game opens */ });
