// move.js — the move from djbebs.github.io/sudoku-world to play.wobble-lab.com, without losing anything.
//
// Everything a player has (stars, records, games, nickname, settings) lives in the browser, for one address only. So:
//   old address  as soon as the new one answers, a card offers "Update my shortcut". A tap packs the results into the link itself
//                (after the #: it never reaches a server), and opens move.html at the new address. Nothing is changed or erased here,
//                and the old address goes on working. Both addresses are then linked like two devices of one player (link.js).
//   move.html    unpacks the results. An empty browser takes everything; one that already has results only gets the better ones.
//   new address  a welcome card: install the new icon, switch the bell on again, and remove the old icon by hand.
import { merge, pack, prepare, totals, starCount, newDevice } from './link-core.js?v=2';

const local = ['localhost', '127.0.0.1'].includes(location.hostname), test = local && new URLSearchParams(location.search).get('move');      // tests: ?move=<the other address>
const OLD = local ? null : 'https://djbebs.github.io/sudoku-world/', NEW = local ? test : 'https://play.wobble-lab.com/';
const here = location.href.split(/[?#]/)[0], onOld = local ? !!test : here.startsWith(OLD);
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage blocked */ } };
const wait = ms => new Promise(f => setTimeout(f, ms)), parse = s => { try { return JSON.parse(s); } catch { return null; } };
const inHub = (() => { try { return !!window.frameElement; } catch { return true; } })();
const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), ios = phone && !/Android/i.test(navigator.userAgent);
const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const FOUR_DAYS = 4 * 86400000, HOME = 'wobble-new-home', LATER = 'wobble-move-later', MOVED = 'wobble-moved', WELCOME = 'wobble-welcome', BELL = 'wobble-old-bell', SHOWN = 'wobble-move-shown', INSTALLED = 'wobble-installed', THERE = 'wobble-installed-there';

const NB = '\u00a0', TEXT = {
  en: { title: 'We have a new home!', body: 'Your stars, records and scores come with you. Nothing is erased.', go: phone ? 'Update my shortcut' : 'Go to the new address', later: 'Later', work: 'Packing your results…',
    again: 'One step left: install the new icon. Your results are already there.', open: 'Install the new icon', gone: 'The new icon is on your phone. You can delete this one: hold it down, and choose “Remove”.', see: 'Open the new address', off: 'No connection. Try again in a moment.',
    hi: n => n ? `Welcome home, ${n}!` : 'Welcome home!', all: s => s ? `Everything is here: ⭐ ${s}` : 'Everything is here.', install: 'Install the new icon', bell: '🔔 Keep my notifications', belled: '🔔 Notifications on ✓', nobell: 'Notifications are blocked in the phone settings.',
    del: 'Then delete the old icon: hold it down, and choose “Remove”.', done: 'All done! You can delete the old icon now: hold it down, and choose “Remove”.', book: 'If you had a bookmark, replace it with this page.', ok: 'OK',
    menu: ([a, b]) => ['To get the new icon:', '1. Tap ⋮ at the top right.', `2. If you see “${a}”, tap it, then ⋮ again.`, '3. Further down, tap the line with this picture: ⤓', `4. Tap the first line, “${b}” (not the shortcut).`],
    ask: (n, s) => `Bring the results of ${n || 'your old address'} (${s} ⭐) here?`, yes: 'Yes, bring them', no: 'No', bad: 'This link is incomplete. Please open the game from your old icon again.' },
  fr: { title: 'On a déménagé' + NB + '!', body: 'Vos étoiles, vos records et vos scores vous suivent. Rien n’est effacé.', go: phone ? 'Mettre à jour mon raccourci' : 'Aller à la nouvelle adresse', later: 'Plus tard', work: 'Je prépare vos résultats…',
    again: 'Il reste une étape' + NB + ': installer la nouvelle icône. Vos résultats y sont déjà.', open: 'Installer la nouvelle icône', gone: `La nouvelle icône est sur votre téléphone. Vous pouvez supprimer celle-ci${NB}: appuyez longtemps dessus, et choisissez «${NB}Supprimer${NB}».`, see: 'Ouvrir la nouvelle adresse', off: 'Pas de connexion. Réessayez dans un instant.',
    hi: n => n ? `Bienvenue, ${n}${NB}!` : `Bienvenue${NB}!`, all: s => s ? `Tout est là${NB}: ⭐ ${s}` : 'Tout est là.', install: 'Installer la nouvelle icône', bell: '🔔 Garder mes notifications', belled: '🔔 Notifications activées ✓', nobell: 'Les notifications sont bloquées dans les réglages du téléphone.',
    del: `Puis supprimez l’ancienne icône${NB}: appuyez longtemps dessus, et choisissez «${NB}Supprimer${NB}».`, done: `C’est fini${NB}! Vous pouvez supprimer l’ancienne icône${NB}: appuyez longtemps dessus, et choisissez «${NB}Supprimer${NB}».`, book: 'Si vous aviez un favori, remplacez-le par cette page.', ok: 'OK',
    menu: ([a, b]) => [`Pour avoir la nouvelle icône${NB}:`, '1. Touchez ⋮ en haut à droite.', `2. Si vous voyez «${NB}${a}${NB}», touchez-le, puis de nouveau ⋮.`, `3. Plus bas, touchez la ligne avec ce dessin${NB}: ⤓`, `4. Touchez la première ligne, «${NB}${b}${NB}» (pas le raccourci).`],
    ask: (n, s) => `Apporter ici les résultats de ${n || 'votre ancienne adresse'} (${s} ⭐)${NB}?`, yes: 'Oui, apporter', no: 'Non', bad: 'Ce lien est incomplet. Ouvrez de nouveau le jeu avec votre ancienne icône.' },
  pl: { title: 'Mamy nowy adres!', body: 'Twoje gwiazdki, rekordy i wyniki idą z Tobą. Nic nie zostanie usunięte.', go: phone ? 'Zaktualizuj mój skrót' : 'Przejdź na nowy adres', later: 'Później', work: 'Pakuję Twoje wyniki…',
    again: 'Został jeden krok: zainstaluj nową ikonę. Twoje wyniki już tam są.', open: 'Zainstaluj nową ikonę', gone: 'Nowa ikona jest już na telefonie. Możesz usunąć tę: przytrzymaj ją i wybierz „Usuń”.', see: 'Otwórz nowy adres', off: 'Brak połączenia. Spróbuj za chwilę.',
    hi: n => n ? `Witaj, ${n}!` : 'Witaj!', all: s => s ? `Wszystko jest na miejscu: ⭐ ${s}` : 'Wszystko jest na miejscu.', install: 'Zainstaluj nową ikonę', bell: '🔔 Zachowaj powiadomienia', belled: '🔔 Powiadomienia włączone ✓', nobell: 'Powiadomienia są zablokowane w ustawieniach telefonu.',
    del: 'Potem usuń starą ikonę: przytrzymaj ją i wybierz „Usuń”.', done: 'Gotowe! Możesz usunąć starą ikonę: przytrzymaj ją i wybierz „Usuń”.', book: 'Jeśli strona była w zakładkach, zapisz tę nową.', ok: 'OK',
    menu: ([a, b]) => ['Aby mieć nową ikonę:', '1. Dotknij ⋮ w prawym górnym rogu.', `2. Jeśli widzisz „${a}”, dotknij, a potem znowu ⋮.`, '3. Niżej dotknij linii z tym obrazkiem: ⤓', `4. Dotknij pierwszej linii, „${b}” (nie skrótu).`],
    ask: (n, s) => `Przenieść tu wyniki: ${n || 'stary adres'} (${s} ⭐)?`, yes: 'Tak, przenieś', no: 'Nie', bad: 'Ten link jest niepełny. Otwórz grę jeszcze raz ze starej ikony.' },
};
// The words of Chrome's menu, in the language of the phone (not of the game); its picture (⤓) is the same in every version and language
const MENU = { en: ['Open in Chrome browser', 'Install'], fr: ['Ouvrir dans le navigateur Chrome', 'Installer'], pl: ['Otwórz w przeglądarce Chrome', 'Zainstaluj'] };
const PICTURE = '<svg viewBox="0 0 24 24" width="22" height="22" style="vertical-align:-5px;margin:0 2px" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" role="img" aria-label="↓"><path d="M12 4H4v13h16v-4M8 20.500h8M17 3v7M13.500 7.500 17 11l3.500-3.500"/></svg>';
const t = k => (TEXT[read('sudoku-lang')] || TEXT[(navigator.language || '').slice(0, 2)] || TEXT.en)[k];

// ── the parcel ──
const MINE = /^(sudoku|g2048|2048|mines|ms|flux|piano|ttt2?|games)-/;                                        // what belongs to the player…
const STAYS = /^sudoku-(online|push|ahead|count|flag-sent|games-online)|-sent\d*$|^sudoku-daily-count/;      // …but not what belongs to the old address or its identity
const flow = async (bytes, by) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());
async function zip(o) { const b = await flow(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('gzip')); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
const unzip = async z => JSON.parse(new TextDecoder().decode(await flow(Uint8Array.from(atob(z.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('gzip'))));
const mineKeys = () => { const out = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (MINE.test(k) && !STAYS.test(k)) out[k] = localStorage.getItem(k); } return out; };

async function parcel() {
  try { window.saveProgress?.(); } catch { /* the grid saved a moment ago is there */ }
  let g = null;
  try { g = await Promise.race([import('./link.js?v=4').then(m => m.offer()), wait(9000).then(() => null)]); } catch { /* not linked: the results travel all the same */ }
  prepare(localStorage);
  let bell = null;
  try { if (read('sudoku-push') && Notification.permission === 'granted') bell = (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.toJSON().keys.auth || '1'; } catch { /* no bell */ }
  const s = parse(read('wobble-link')), from = read('wobble-from') || newDevice();
  write('wobble-from', from);
  const all = { v: 1, from, g, bell, keys: mineKeys() };
  let z = await zip(all);
  if (z.length > 250000 && g) {                                            // a very long history: the lists of games follow through the link
    for (const k in all.keys) if (/-scores-/.test(k)) delete all.keys[k];
    z = await zip(all);
  }
  return z;
}

// ── at the new address: unpack ──
export function unpack(p, store = localStorage) {
  if (!p || p.v !== 1 || !p.keys || typeof p.keys !== 'object') throw Error('unreadable');
  const keys = Object.fromEntries(Object.entries(p.keys).filter(([k, v]) => MINE.test(k) && !STAYS.test(k) && typeof v === 'string' && k.length < 80));
  if (keys['sudoku-player-name']) keys['sudoku-player-name'] = keys['sudoku-player-name'].replace(/[<>\u0000-\u001f]/g, '').slice(0, 14);
  const old = { length: 0, m: Object.entries(keys), key(i) { return this.m[i]?.[0] ?? null; }, getItem(k) { return keys[k] ?? null; } }; old.length = old.m.length;
  const theirs = pack(old), empty = !Object.keys(pack(store)).length, g = /^[A-HJKMNP-Z2-9]{32}$/.test(p.g || '') ? p.g : null, link = parse(store.getItem('wobble-link')), writes = [];
  if (empty) {
    for (const [k, v] of Object.entries(keys)) {
      let text = v;
      if (/-scores-/.test(k)) { const l = parse(v); if (Array.isArray(l)) text = JSON.stringify(l.map(s => s && typeof s === 'object' ? { ...s, via: 1 } : s)); }      // already in the world rankings
      writes.push([k, text]);
    }
    if (g) writes.push(['wobble-link', JSON.stringify({ g, d: newDevice(), added: totals(old), n: 1 })]);
  } else {
    prepare(store);
    const same = link && link.g === g, again = store.getItem('wobble-from') === p.from && !same;
    if (!same) {                                                           // already linked with the old address: the link brings the news by itself
      const r = merge(store, [theirs], {});
      for (const w of r.writes) if (!(again && /-stats|ttt2-won/.test(w[0]))) writes.push(w);
      if (g) writes.push(['wobble-link', JSON.stringify({ g, d: newDevice(), added: again ? totals(old) : r.added, n: 1 })]);
    }
    for (const [k, v] of Object.entries(keys)) if (store.getItem(k) === null && !writes.some(w => w[0] === k)) writes.push([k, v]);      // settings, a grid in progress
  }
  writes.push(['wobble-from', String(p.from).slice(0, 12)]);
  const before = writes.map(([k]) => [k, store.getItem(k)]);
  try { writes.forEach(([k, v]) => store.setItem(k, v)); } catch (e) { before.forEach(([k, v]) => { try { v === null ? store.removeItem(k) : store.setItem(k, v); } catch { /* nothing more to do */ } }); throw e; }
  return { stars: starCount(pack(store)), name: keys['sudoku-player-name'] || '' };
}
const PAGES = ['landing', 'sudoku', '2048', 'minesweeper', 'spectrum-flux', 'tictactoe', 'piano'];
export async function receive(box) {
  const q = new URLSearchParams(location.hash.slice(1)), page = PAGES.includes(q.get('to')) ? q.get('to') : 'landing', tail = local ? '?move=&emulator=1' : '';
  const go = () => location.replace(page + '.html' + tail);
  const show = (text, ...buttons) => { box.replaceChildren(Object.assign(document.createElement('p'), { textContent: text }), ...buttons.map(([label, act]) => Object.assign(document.createElement('button'), { textContent: label, onclick: act }))); };
  let p;
  try { p = await unzip(q.get('z') || ''); if (TEXT[p.keys['sudoku-lang']] && !read('sudoku-lang')) write('sudoku-lang', p.keys['sudoku-lang']); }
  catch { show(t('bad'), [t('ok'), go]); return; }
  history.replaceState(null, '', location.pathname + location.search);
  const finish = () => {
    try { const r = unpack(p); write(WELCOME, JSON.stringify({ ...r, bell: p.bell ? 1 : 0, at: Date.now() })); if (typeof p.bell === 'string' && p.bell.length > 10) write(BELL, p.bell.slice(0, 40)); go(); }
    catch (e) { console.warn('[move]', e); show(t('bad'), [t('ok'), go]); }
  };
  // straight from the old address: no question. From elsewhere (or when the browser does not say), the player confirms
  if (local ? !q.get('ask') : document.referrer.startsWith('https://djbebs.github.io')) return finish();
  const stars = Object.keys(p.keys).filter(k => /-done$/.test(k)).length;
  show(t('ask')(String(p.keys['sudoku-player-name'] || '').slice(0, 14), stars), [t('yes'), finish], [t('no'), go]);
}

// ── cards ──
const GO = 'min-height:46px;padding:0 18px;border:0;border-radius:13px;background:linear-gradient(135deg,#7700ff,#ff00aa);color:#fff;font:800 16px system-ui;cursor:pointer', SOFT = 'min-height:42px;padding:0 14px;border:0;border-radius:13px;background:rgba(255,255,255,.12);color:#fff;font:700 15px system-ui;cursor:pointer';
let card = null;
function draw(title, lines, buttons) {
  card?.remove();
  card = document.createElement('div');
  card.id = 'move-card';
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', title);
  card.style.cssText = 'position:fixed;z-index:74;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));max-width:430px;margin:auto;display:grid;gap:10px;padding:16px;border-radius:22px;background:#1d1a44;border:1px solid rgba(255,255,255,.22);box-shadow:0 14px 50px rgba(0,0,0,.65);color:#fff;font:15px/1.4 system-ui';
  const top = document.createElement('div');
  top.style.cssText = 'display:flex;align-items:center;gap:12px';
  top.innerHTML = '<img src="assets/icon-wobble-192.png" alt="" width="48" height="48" style="border-radius:13px;flex:none"><b style="font-size:18px;line-height:1.2"></b>';
  top.lastChild.textContent = title;
  card.append(top, ...lines.filter(Boolean).map(x => Object.assign(document.createElement('div'), { textContent: x, style: 'opacity:.9' })), ...buttons.filter(Boolean).map(([label, act, soft]) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, style: soft ? SOFT : GO, onclick: act })));
  for (const e of card.children) if (e.textContent.endsWith('⤓')) { e.textContent = e.textContent.slice(0, -1); e.insertAdjacentHTML('beforeend', PICTURE); }
  document.body.append(card);
  card.animate?.([{ transform: 'translateY(120%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.9,.25,1)' });
}
const close = () => { card?.remove(); card = null; };
const calmMoment = async () => { while (document.hidden || document.getElementById('splash') || document.querySelector('.modal:not([hidden])') || document.body.classList.contains('playing') || (document.getElementById('pn') && !document.getElementById('pn').hidden)) await wait(1500); };

async function alive() {
  try { const r = await fetch(NEW + 'alive', { cache: 'no-store', signal: AbortSignal.timeout(6000) }); const a = r.ok && await r.json(); return a && Date.now() - a.at < 86400000 && (a.move || local || read('wobble-try') === '1'); } catch { return false; }
}
const pageName = () => { const p = location.pathname.split('/').pop().replace('.html', ''); return PAGES.includes(p) ? p : 'landing'; };
// From an installed icon, Android opens a link to another address in a small window that cannot install anything: straight to Chrome instead
function leaveTo(url) {
  if (/Android/i.test(navigator.userAgent) && (standalone || /SamsungBrowser|; wv\)/.test(navigator.userAgent)) && !local && url.length < 120000) {
    location.href = url.replace(/^https:/, 'intent:') + '#Intent;scheme=https;action=android.intent.action.VIEW;package=com.android.chrome;end';
    setTimeout(() => { if (!document.hidden) location.href = url; close(); }, 2500);      // still here: no Chrome on this phone
  } else { location.href = url; setTimeout(close, 3000); }
}
// the card of the old address; also behind its small "add the icon" button
export function offer() {
  // packed before the tap: Android opens Chrome only in the instant that follows a tap
  const moved = read(MOVED), there = moved && read(THERE);
  let ready = null, packing = null;
  const pack1 = () => packing ||= parcel().then(z => { ready = z; }).finally(() => { packing = null; });
  const go = async e => {
    const b = e.currentTarget, label = b.textContent;
    try {
      if (!ready) { b.disabled = true; b.textContent = t('work'); b.style.opacity = .6; await pack1(); b.disabled = false; b.style.opacity = 1; b.textContent = label; if (navigator.userActivation && !navigator.userActivation.isActive) return; }
      const z = ready; write(MOVED, String(Date.now())); leaveTo(NEW + 'move.html' + (local ? '?move=&emulator=1' : '') + '#to=' + pageName() + '&z=' + z); }
    catch (err) { console.warn('[move]', err); b.disabled = false; b.style.opacity = 1; b.textContent = t('go'); if (card) card.children[1].textContent = t('off'); }
  };
  draw(t('title'), [there ? t('gone') : moved && phone ? t('again') : t('body'), NEW.replace(/^https?:\/\/|\/$/g, '')], [[there ? t('see') : moved && phone ? t('open') : t('go'), go], [t('later'), () => { write(LATER, String(Date.now())); close(); }, true]]);
  pack1().catch(() => { /* again at the tap */ });
}
async function bell(b) {
  b.disabled = true;
  try {
    if (!window.SudokuOnline) await import('./online.js?v=4');
    if (!await navigator.serviceWorker.getRegistration()) await navigator.serviceWorker.register('./sudoku-sw.js');
    const r = await window.SudokuOnline.pushOn();
    b.textContent = r === 'on' ? t('belled') : r === 'denied' ? t('nobell') : t('bell');
    b.disabled = r === 'on';
    if (r === 'on') { const w = parse(read(WELCOME)); if (w) write(WELCOME, JSON.stringify({ ...w, bell: 0 })); }
  } catch { b.disabled = false; }
}
function welcome(w) {
  const canBell = w.bell && (!ios || standalone) && 'Notification' in window, end = () => { write(WELCOME, null); close(); };
  if (canBell && !window.SudokuOnline && !location.pathname.endsWith('/sudoku.html')) import('./online.js?v=4').catch(() => {});      // ready before the tap: the browser asks only just after one
  const ring = canBell && [t('bell'), e => bell(e.currentTarget), true];
  if (standalone) draw(t('hi')(w.name), [t('done')], [ring, [t('ok'), end]]);                                                          // opened from the new icon
  else if (phone && (ios || window.WobbleCanInstall?.())) draw(t('hi')(w.name), [t('all')(w.stars), t('del')], [[t('install'), () => { close(); window.WobbleInstall?.(); }], ring, [t('later'), close, true]]);
  else if (phone) {
    // No direct button here (a small window opened from the old icon) or not yet: the menu of the browser always works. The button comes by itself.
    draw(t('hi')(w.name), [t('all')(w.stars), ...t('menu')(MENU[(navigator.language || '').slice(0, 2)] || MENU.en)], [ring, [t('later'), close, true]]);
    addEventListener('wobble-can-install', () => { if (card) welcome(w); }, { once: true });
  }
  else draw(t('hi')(w.name), [t('all')(w.stars), t('book')], [ring, [t('ok'), end]]);
  // iPhone: the icon opens in a memory of its own, empty. The address saved in the icon carries the name of the link, which fills it again
  const s = parse(read('wobble-link'));
  if (ios && !standalone && s?.g) {
    document.querySelector('link[rel=manifest]')?.remove();
    if (!document.querySelector('meta[name=apple-mobile-web-app-capable]')) document.head.append(Object.assign(document.createElement('meta'), { name: 'apple-mobile-web-app-capable', content: 'yes' }));
    history.replaceState(history.state, '', location.pathname + '?home=' + s.g + (w.bell ? '&bell=1' : ''));
  }
}

export async function start() {
  if (inHub || (navigator.webdriver && !local)) return;
  if (onOld) {
    if (/[?&]move=try/.test(location.search)) { write('wobble-try', '1'); [LATER, MOVED, SHOWN, THERE].forEach(k => write(k, null)); }      // the owner tries it before everybody (MOVE in cloudflare/wrangler.jsonc)
    if (read(HOME) || await alive()) { write(HOME, '1'); if (Date.now() - Math.max(+read(LATER) || 0, read(MOVED) ? +read(SHOWN) || 0 : 0) < FOUR_DAYS || !await alive()) return;
      if (read(MOVED) && read('wobble-link')) await Promise.race([import('./link.js?v=4').then(m => m.offer()).catch(() => {}), wait(6000)]);      // is the new icon there?
      await wait(2500); await calmMoment();
      if (!card) { write(SHOWN, String(Date.now())); offer(); }      // after the move: once every four days, no more
    }
    return;
  }
  const q = new URLSearchParams(location.search), g = q.get('home');
  if (g && navigator.standalone && !read('wobble-link') && /^[A-HJKMNP-Z2-9]{32}$/.test(g)) {
    try { await (await import('./link.js?v=4')).join(g); write(WELCOME, JSON.stringify({ name: read('sudoku-player-name') || '', stars: starCount(pack(localStorage)), bell: q.get('bell') ? 1 : 0, at: Date.now() })); location.reload(); return; } catch { /* offline: at the next opening */ }
  }
  if (standalone && !read(INSTALLED)) { write(INSTALLED, '1'); if (read('wobble-link')) import('./link.js?v=4').then(m => m.offer()).catch(() => {}); }      // the old address is told
  const w = parse(read(WELCOME));
  if (!w || Date.now() - w.at > 14 * 86400000) return;
  await wait(1200); await calmMoment();
  welcome(w);
}
