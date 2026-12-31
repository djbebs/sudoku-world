// splash: each time a game is opened, its icon stays for a moment with a loading bar. The bar is only
// decoration: nothing waits for it, no clock runs under it, and a tap skips it.
// The landing page has it too, except when the player comes back to it from a game.
// In the frame of the landing page: no loading screen of its own (the landing page shows it), no card, and the logo closes the game
const inHub = (() => { try { return !!window.frameElement && typeof parent.closeGame === 'function'; } catch (_) { return false; } })();
if (inHub) document.addEventListener('click', e => { if (e.target.closest?.('a[href="landing.html"]')) { e.preventDefault(); parent.closeGame(); } });

let splashAgain = false;   // true when the page loads a newer version of itself
const splashTime = (() => {
  const script = document.currentScript;
  // Android restores the page when an app is opened again: it then looks like a reload, or like a page reached from another one.
  // So the only sign that counts is a page of the site left less than a second ago.
  let left = 0;
  try { left = +localStorage.getItem('page-left') || 0; localStorage.removeItem('page-left'); } catch (_) { /* storage blocked */ }
  addEventListener('pagehide', () => { try { if (!splashAgain) localStorage.setItem('page-left', Date.now()); } catch (_) { /* storage blocked */ } });
  if (inHub || (script.dataset.hub !== undefined && location.hash.length > 1) || (script.dataset.hub !== undefined && Math.abs(Date.now() - left) < 700) || new URLSearchParams(location.search).has('emulator')) return 0;
  const time = 1900, icon = script.dataset.icon, box = document.createElement('div');
  box.id = 'splash';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<style>
#splash{position:fixed;inset:0;padding-top:38px;z-index:100;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0d0d1a;transition:opacity .3s,visibility .3s;touch-action:none}
#splash.end{opacity:0;visibility:hidden}
#splash img{width:min(44vw,190px);aspect-ratio:1;border-radius:${icon.includes('/icon-') ? '23%' : 0};transition:transform .3s ease-in;animation:splash-jelly 1.6s ease-in-out}
@media(display-mode:standalone){#splash img{animation:splash-settle .7s cubic-bezier(.3,.9,.25,1),splash-jelly 1s .7s ease-in-out}#splash div{animation:splash-late .7s ease-out}}
@keyframes splash-settle{from{transform:scale(1.28)}}@keyframes splash-late{0%,35%{opacity:0}}
#splash.end img{transform:scale(1.25)}
#splash div{width:min(44vw,190px);height:8px;margin-top:30px;border-radius:8px;background:rgba(255,255,255,.13);overflow:hidden}
#splash i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,#05d9e8,#7700ff,#ff00aa);transform-origin:left;animation:splash-bar ${time - 150}ms linear both}
@keyframes splash-bar{0%{transform:scaleX(.03)}18%{transform:scaleX(.3)}34%{transform:scaleX(.38)}52%{transform:scaleX(.7)}72%{transform:scaleX(.8)}90%{transform:scaleX(.97)}100%{transform:none}}
@keyframes splash-jelly{0%,30%,100%{transform:none}45%{transform:scale(1.09,.91)}60%{transform:scale(.95,1.06)}75%{transform:scale(1.03,.97)}88%{transform:scale(.99,1.01)}}
@media(prefers-reduced-motion:reduce){#splash img,#splash div{animation:none}#splash.end img{transform:none}}
</style><img alt="" src="${icon}"><div><i></i></div>`;
  document.documentElement.append(box);
  const end = () => { box.classList.add('end'); setTimeout(() => box.remove(), 320); };
  const timer = setTimeout(end, time);
  box.addEventListener('pointerdown', e => { e.stopPropagation(); clearTimeout(timer); end(); });
  return time;
})();

// install.js — "Add the icon" card of the landing page and of each game (Sudoku has its own, in sudoku.html).
// It comes back each time a page is opened, until the icon is added. Where the browser gives no direct button (small window inside
// another app, iPhone…), "Add" goes to Chrome, waits for the button, or explains the steps. The landing page (data-hub) is opened again after every game, so there the card
// rests for 10 minutes once it was closed. The small button (#add-icon) of the landing page and of every game brings it at any time.
// A game in the frame of the landing page cannot be installed from there: "Add" opens the game on its own page (?icon=1), which goes on.
(() => {
  const { name, hub } = document.currentScript.dataset, key = 'icon-' + name;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), phone = ios || /Android/i.test(navigator.userAgent);
  // Samsung Internet (since version 27), Firefox and the small windows inside other apps never give the direct button: Chrome does.
  // Chrome itself gives it only after one touch and about 30 seconds on the site.
  const android = phone && !ios, never = android && /SamsungBrowser|Firefox|; wv\)|FBAN|FBAV|Instagram/.test(navigator.userAgent);
  const sent = new URLSearchParams(location.search).has('add'), inApp = document.referrer.startsWith('android-app:'), carryOn = !inHub && new URLSearchParams(location.search).has('icon');
  const safari = ios && !/CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram/.test(navigator.userAgent);
  const samsung = /SamsungBrowser/.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lang = () => [read('sudoku-lang'), (navigator.language || '').slice(0, 2)].find(l => TEXT[l]) || 'en';
  const TEXT = {
    en: { ask: 'Put the icon on your phone?', yes: 'Add', install: 'Install', wait: 'Getting ready… a few seconds', no: 'Later', ok: 'OK', already: '✓ This icon is already on your phone', done: ['To add the icon of a game, tap it below', 'Then tap “Add”'], android: ['Tap ⋮ at the top right', 'If you see “Open in Chrome browser”, tap it, then tap ⋮ again', 'Further down, tap the line with this picture: ⤓ (“Install…” or “Add to Home screen”)', 'Tap the first line, “Install” (not the shortcut)'], samsung: ['Tap ≡ at the bottom right', 'Tap “Add to” or “Add page to”', 'Choose “Home screen”'], ios: ['Open this page in Safari', 'Tap the Share button', 'Choose “Add to Home Screen”'] },
    fr: { ask: 'Mettre l’icône sur votre téléphone' + '\u00a0?', yes: 'Ajouter', install: 'Installer', wait: 'Préparation… quelques secondes', no: 'Plus tard', ok: 'OK', already: '✓ Cette icône est déjà sur votre téléphone', done: ['Pour ajouter l’icône d’un jeu, touchez-la ci-dessous', 'Puis touchez « Ajouter »'], android: ['Touchez ⋮ en haut à droite', 'Si vous voyez « Ouvrir dans le navigateur Chrome », touchez-le, puis touchez encore ⋮', 'Plus bas, touchez la ligne avec ce dessin : ⤓ (« Installer… » ou « Ajouter à l’écran d’accueil »)', 'Touchez la première ligne, « Installer » (pas le raccourci)'], samsung: ['Touchez ≡ en bas à droite', 'Touchez « Ajouter à » ou « Ajouter page à »', 'Choisissez « Écran d’accueil »'], ios: ['Ouvrez cette page dans Safari', 'Touchez le bouton Partager', 'Choisissez « Sur l’écran d’accueil »'] },
    pl: { ask: 'Dodać ikonę na telefon?', yes: 'Dodaj', install: 'Zainstaluj', wait: 'Przygotowuję… kilka sekund', no: 'Później', ok: 'OK', already: '✓ Ta ikona jest już na telefonie', done: ['Aby dodać ikonę gry, dotknij jej poniżej', 'Potem dotknij „Dodaj”'], android: ['Dotknij ⋮ w prawym górnym rogu', 'Jeśli widzisz „Otwórz w przeglądarce Chrome”, dotknij, a potem znów ⋮', 'Niżej dotknij linii z tym obrazkiem: ⤓ („Zainstaluj…” lub „Dodaj do ekranu głównego”)', 'Dotknij pierwszej linii, „Zainstaluj” (nie skrótu)'], samsung: ['Dotknij ≡ w prawym dolnym rogu', 'Dotknij „Dodaj do” lub „Dodaj stronę do”', 'Wybierz „Ekran główny”'], ios: ['Otwórz tę stronę w Safari', 'Dotknij przycisku Udostępnij', 'Wybierz „Do ekranu początkowego”'] },
  };
  // The words of Chrome's menu change with its versions and languages, its picture does not
  const PICTURE = '<svg viewBox="0 0 24 24" width="22" height="22" style="vertical-align:-5px;margin:0 2px" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" role="img" aria-label="↓"><path d="M12 4H4v13h16v-4M8 20.500h8M17 3v7M13.500 7.500 17 11l3.500-3.500"/></svg>';
  let prompt = null, card = null, waiting = 0;
  const hide = () => { clearInterval(waiting); waiting = 0; card?.remove(); card = null; };
  const save = v => { try { if (v) localStorage.setItem(key, v); else localStorage.removeItem(key); } catch (_) { /* storage blocked */ } };
  // Opened from its own icon: this page is an app of its own. (Reached from another page of the site, it only runs inside that page's app.)
  if (standalone && !inHub && !document.referrer.startsWith(new URL('./', location).href)) save('added');
  const added = () => read(key) === 'added';
  const button = () => { const b = document.getElementById('add-icon'); if (b) { b.hidden = !phone; if (hub === undefined) b.setAttribute('aria-label', TEXT[lang()].ask); } };
  // closed by the player, whatever the way: later, OK, or a touch elsewhere
  const close = () => { hide(); if (hub !== undefined && !added()) save(String(Date.now())); };

  function install() { const p = prompt; prompt = null; hide(); p.prompt(); }
  // the same page in Chrome, where the direct button exists
  function toChrome(t) {
    const here = card;
    location.href = 'intent://' + location.host + location.pathname + '?add=1#Intent;scheme=https;action=android.intent.action.VIEW;package=com.android.chrome;end';
    setTimeout(() => { if (card === here && here && !document.hidden) never ? steps(t) : wait(t); }, 2000);   // still here: no Chrome on this phone
  }
  function wait(t) {
    if (waiting || !card) return;
    const yes = card.querySelector('button'), end = Math.max(performance.now() + 8000, 36000);
    card.querySelector('span').textContent = t.wait;
    yes.disabled = true; yes.style.opacity = .55; yes.textContent = '…';
    waiting = setInterval(() => {
      if (prompt) {
        clearInterval(waiting); waiting = 0;
        if (navigator.userActivation?.isActive) return install();
        yes.disabled = false; yes.style.opacity = 1; yes.textContent = t.install; card.querySelector('span').textContent = t.ask;
      } else if (performance.now() > end) { clearInterval(waiting); waiting = 0; steps(t); }
      else yes.textContent = Math.ceil((end - performance.now()) / 1000) + ' s';
    }, 250);
  }
  // The site has moved (move.js): the old address no longer offers its icon, the small button leads to the new one
  const moving = () => location.hostname === 'djbebs.github.io' && read('wobble-new-home');
  function show(asked) {
    if (moving()) { if (asked) import(new URL('move.js?v=6', location)).then(m => m.offer()); return; }
    if (!asked && (read('wobble-welcome') || document.getElementById('move-card'))) return;      // the welcome card offers it
    if (card || (hub !== undefined && location.hash.length > 1) || (added() && asked !== true) || (!asked && hub !== undefined && Date.now() - (+read(key) || 0) < 600000)) return;
    const t = TEXT[lang()];
    card = document.createElement('div');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', t.ask);
    card.style.cssText = 'position:fixed;z-index:70;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));max-width:430px;margin:auto;display:flex;align-items:center;gap:12px;padding:12px;border-radius:20px;background:#1d1a44;border:1px solid rgba(255,255,255,.22);box-shadow:0 14px 50px rgba(0,0,0,.65);color:#fff;font:650 15px/1.3 system-ui,sans-serif;touch-action:manipulation';
    card.innerHTML = '<img alt="" width="54" height="54" style="border-radius:14px;flex:none"><div style="flex:1;min-width:0"><b style="display:block;font-size:16px"></b><span style="opacity:.85;font-size:14px"></span></div>'
      + '<div style="display:grid;gap:4px;flex:none"><button type="button" style="min-height:42px;padding:0 18px;border:0;border-radius:12px;background:linear-gradient(135deg,#7700ff,#ff00aa);color:#fff;font:800 15px system-ui;cursor:pointer"></button><button type="button" style="min-height:30px;border:0;background:none;color:#fff;opacity:.75;font:600 13px system-ui;cursor:pointer"></button></div>';
    card.querySelector('img').src = document.querySelector('link[rel="icon"][sizes="192x192"]').href;
    card.querySelector('b').textContent = name;
    card.querySelector('span').textContent = t.ask;
    const [yes, no] = card.querySelectorAll('button');
    yes.textContent = t.yes;
    no.textContent = t.no;
    yes.onclick = () => inHub ? top.location.assign(location.pathname + '?icon=1') : prompt ? install() : !android ? steps(t) : (never || inApp) && !sent ? toChrome(t) : never ? steps(t) : wait(t);
    no.onclick = close;
    document.body.append(card);
    if (added()) steps(t, t.done);
    if (asked === true && (hub !== undefined || added())) {      // the small button: the icons of the games too, each on its own page
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;width:100%;padding:' + (added() ? '0 4px 14px' : '4px 4px 0');
      row.innerHTML = [['sudoku', 'favicon-192', 'Sudoku'], ['2048', 'icon-2048-192', '2048'], ['minesweeper', 'icon-mines-192', 'Minesweeper'], ['spectrum-flux', 'icon-flux-192', 'Spectrum Flux'], ['tictactoe', 'icon-ttt-192', 'Tic-Tac-Toe'], ['piano', 'icon-piano-192', 'Piano']]
        .map(([page, icon, label]) => `<a href="${page}.html?icon=1" target="_top" aria-label="${label}"><img src="assets/${icon}.png" alt="" width="46" height="46" style="display:block;border-radius:12px"></a>`).join('');
      card.style.flexWrap = 'wrap';
      if (added()) card.insertBefore(row, card.querySelector('button')); else card.append(row);
    }
  }
  function steps(t, list = ios ? (safari ? t.ios.slice(1) : t.ios) : samsung ? t.samsung : t.android) {
    card.style.display = 'block';
    card.innerHTML = '<b style="display:block;font-size:17px;margin:2px 4px 10px"></b><ol style="margin:0 0 14px;padding-left:28px;display:grid;gap:9px;font-size:16px"></ol><button type="button" style="width:100%;min-height:46px;border:0;border-radius:12px;background:linear-gradient(135deg,#7700ff,#ff00aa);color:#fff;font:800 16px system-ui;cursor:pointer"></button>';
    card.querySelector('b').textContent = list === t.done ? t.already : name;
    card.querySelector('ol').append(...list.map(s => { const li = document.createElement('li'); li.innerHTML = s.replace('⤓', PICTURE); return li; }));
    const ok = card.querySelector('button');
    ok.textContent = t.ok;
    ok.onclick = close;
  }
  // opened by "Add" in the frame, or by an icon of the row: no need to ask twice
  const goOn = () => { show(true); if (!card || added()) return; if (ios) steps(TEXT[lang()]); else if (!never && !inApp && !prompt) wait(TEXT[lang()]); };
  const begin = () => { button(); if (phone && !inHub) setTimeout(() => carryOn ? goOn() : show(sent && !added() ? 'sent' : undefined), Math.max(900, splashTime + 600 - performance.now())); };
  window.WobbleCanInstall = () => !!prompt;
  window.WobbleInstall = () => { if (prompt) install(); else goOn(); };
  addEventListener('load', begin);
  addEventListener('pageshow', e => { if (e.persisted) begin(); });   // back to a page the browser kept
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    prompt = e;
    dispatchEvent(new Event('wobble-can-install'));
    if (read(key) === 'added') save('');   // the browser offers it again: the icon was removed from the phone
    if (document.readyState === 'complete' && !document.getElementById('splash')) { button(); if (!carryOn) show(); }
  });
  addEventListener('appinstalled', () => { save('added'); hide(); button(); });
  document.addEventListener('click', e => { if (e.target.closest('#add-icon')) show(true); });
  // playing makes it go away until the next opening
  addEventListener('pointerdown', e => { if (card && !card.contains(e.target) && !e.target.closest('#add-icon')) close(); }, true);
})();

// ── a newer version of the site ──
// 1. A browser may show a page it kept in memory for up to 10 minutes: if the site has a newer one, it is loaded at once, before the player starts.
// 2. A game can stay open for hours or days. When it comes back on screen, and every 5 minutes, its files are compared with the site's:
//    if they changed, a small message offers "Update". The game saves itself when its page closes, so a grid in progress comes back.
(async () => {
  if (new URLSearchParams(location.search).has('emulator') || !/^https?:$/.test(location.protocol)) return;
  const WORDS = { en: ['A new version is ready', 'Update', 'Updating…', 'Close'], fr: ['Une nouvelle version est prête', 'Mettre à jour', 'Mise à jour…', 'Fermer'], pl: ['Nowa wersja jest gotowa', 'Aktualizuj', 'Aktualizuję…', 'Zamknij'] };
  const words = () => { let l; try { l = localStorage.getItem('sudoku-lang'); } catch (_) { /* storage blocked */ } return WORDS[l] || WORDS[(navigator.language || '').slice(0, 2)] || WORDS.en; };
  const files = w => [...new Set([w.location.pathname, ...w.performance.getEntriesByType('resource').map(r => new URL(r.name)).filter(u => u.origin === location.origin && /\.(js|css)$/.test(u.pathname)).map(u => u.pathname + u.search)])];
  const stampOf = async () => { const r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }); return r.ok ? Date.parse(r.headers.get('last-modified')) || r.headers.get('etag') || 0 : 0; };
  // the content itself: the site also gets a new date when nothing changed in this game
  const print = async (list, cache) => {
    const all = await Promise.all(list.map(async u => { const r = await fetch(u, { cache }); if (!r.ok) throw Error(r.status); return r.text(); }));
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(all.join('\n'))))].join();
  };
  let touched = false, stamp = 0, mine = null, list = null, old = false, last = 0, bar = null;
  addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });

  function tell() {
    if (bar) return;
    // not over a tune of Piano, the loading screen or another message: a little later
    const pn = document.getElementById('pn'), beat = document.getElementById('beat');
    if (document.hidden || document.getElementById('splash') || (pn && !pn.hidden) || (beat && !beat.hidden) || document.body.classList.contains('playing')) { setTimeout(tell, 4000); return; }
    const [text, go, going, close] = words();
    bar = document.createElement('div');
    bar.id = 'new-version';
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;z-index:72;left:12px;right:12px;top:max(12px,env(safe-area-inset-top));max-width:430px;margin:auto;display:flex;align-items:center;gap:10px;padding:10px 8px 10px 16px;border-radius:18px;background:#1d1a44;border:1px solid rgba(0,220,255,.6);color:#fff;font:700 15px/1.3 system-ui;box-shadow:0 14px 40px rgba(0,0,0,.55)';
    bar.innerHTML = '<span style="flex:1;min-width:0"></span><button type="button" style="flex:none;min-height:44px;padding:0 16px;border:0;border-radius:12px;background:linear-gradient(135deg,#7700ff,#ff00aa);color:#fff;font:800 15px system-ui;cursor:pointer"></button><button type="button" style="flex:none;width:40px;height:44px;border:0;background:none;color:inherit;font:16px system-ui;opacity:.75;cursor:pointer">✕</button>';
    const [yes, no] = bar.querySelectorAll('button');
    bar.firstChild.textContent = '✨ ' + text;
    yes.textContent = go;
    no.setAttribute('aria-label', close);
    no.onclick = () => bar.remove();                           // until the next opening
    yes.onclick = async () => {
      yes.disabled = no.disabled = true; yes.textContent = going;
      const all = inHub ? [...new Set([...files(window), ...files(parent)])] : files(window);
      await Promise.race([Promise.allSettled(all.map(u => fetch(u, { cache: 'reload' }))), new Promise(f => setTimeout(f, 6000))]);   // the new files take the place of the old ones
      splashAgain = true;
      (inHub ? parent : window).location.reload();              // the landing page opens the same game again
    };
    document.body.append(bar);
    bar.animate?.([{ transform: 'translateY(-130%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.9,.25,1)' });
  }
  async function look() {
    if (old || !mine || document.hidden || !navigator.onLine || Date.now() - last < 60000) return;
    last = Date.now();
    try {
      const now = await stampOf();
      if (!now || now === stamp) return;
      if (await print(list, 'no-cache') !== mine) { old = true; tell(); } else stamp = now;
    } catch (_) { /* offline: next time */ }
  }

  try {
    const answer = await fetch(location.pathname, { cache: 'no-cache' }), date = answer.headers.get('last-modified');
    if (!answer.ok) return;
    stamp = Date.parse(date) || answer.headers.get('etag');
    if (!stamp) return;
    if (date && stamp > Date.parse(document.lastModified) + 1000 && sessionStorage.getItem('fresh') !== location.pathname + date) {   // never twice for the same version
      if (touched) { old = true; tell(); return; }
      sessionStorage.setItem('fresh', location.pathname + date);
      splashAgain = true;
      location.reload();
      return;
    }
    await new Promise(f => setTimeout(f, 5000));
    list = files(window);
    mine = await print(list, 'default');
  } catch (_) { return; /* offline: the page in memory is fine */ }
  document.addEventListener('visibilitychange', look);
  addEventListener('pageshow', look);
  setInterval(look, 300000);
})();

// ── the way back to all the games ──
// The blue blob of the landing page sits on the name of the game: a tap on the name goes there. A small label says so for a
// few seconds: during the first visits until the player has used it once, and at the end of a game (at most every five minutes).
addEventListener('DOMContentLoaded', async () => {
  const link = document.getElementById('logo-link'), word = link?.querySelector('h1');
  if (!word) return;
  const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* storage blocked */ } };
  const css = document.createElement('style');
  css.textContent = `#logo-link{position:relative}
#home-blob{position:absolute;right:4%;width:calc(var(--h1,24px)*.86);bottom:calc(50% + var(--h1,24px)*.27);line-height:0;pointer-events:none;transform-origin:50% 100%}
#home-blob svg{width:100%;overflow:visible;display:block}
#home-tip{position:absolute;z-index:40;left:0;top:calc(50% + var(--h1,24px)*.75);padding:7px 12px;border-radius:12px;background:#77c5f8;color:#101545;font-size:13px;font-weight:800;line-height:1.2;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.4)}
#home-tip::before{content:'';position:absolute;left:18px;top:-5px;width:12px;height:12px;background:inherit;transform:rotate(45deg);border-radius:3px}`;
  document.head.append(css);
  const blob = document.createElement('span');
  blob.id = 'home-blob';
  blob.setAttribute('aria-hidden', 'true');
  blob.innerHTML = '<svg viewBox="50 55 530 475"><defs><linearGradient id="hb" x1=".42" y1="0" x2=".56" y2="1"><stop offset="0" stop-color="#c4f0ff"/><stop offset=".5" stop-color="#77c5f8"/><stop offset="1" stop-color="#3b86dc"/></linearGradient></defs><path fill="url(#hb)" d="M285 62C345 62 400 95 450 148 500 200 545 240 565 285 582 325 585 350 572 385 555 430 525 462 490 472L250 522C180 535 120 520 85 475 55 440 50 400 55 360 65 290 85 220 130 155 175 90 230 62 285 62Z"/><path d="M106 256C150 190 225 150 320 154" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="22" stroke-linecap="round"/><circle cx="235" cy="262" r="38" fill="#151a4d"/><circle cx="396" cy="226" r="39" fill="#151a4d"/><circle cx="247" cy="246" r="12" fill="#fff"/><circle cx="405" cy="209" r="12" fill="#fff"/><path d="M288 280Q330 318 360 266" fill="none" stroke="#2b2f86" stroke-width="16" stroke-linecap="round"/></svg>';
  link.append(blob);
  const size = () => link.style.setProperty('--h1', getComputedStyle(word).fontSize);
  size();
  new ResizeObserver(size).observe(word);
  link.addEventListener('click', () => write('home-used', '1'));

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(f => setTimeout(f, ms));
  const hop = () => { if (!calm && !document.hidden) blob.animate?.([[0, 1, 1], [0, 1.3, .68], [-7, .82, 1.25], [0, 1.22, .76], [0, .94, 1.08], [0, 1, 1]].map(([y, a, b]) => ({ transform: `translateY(${y}px) scale(${a},${b})`, easing: 'ease-in-out' })), { duration: 900 }); };
  while (document.getElementById('splash')) await wait(200);
  await wait(900);
  hop();
  let shown = false, last = 0;
  const say = async ms => {
    if (shown) return;
    shown = true; last = Date.now();
    const tip = document.createElement('span'), lang = document.documentElement.lang;
    tip.id = 'home-tip';
    tip.setAttribute('aria-hidden', 'true');
    tip.textContent = '‹ ' + ({ fr: 'Tous les jeux', pl: 'Wszystkie gry' }[lang] || 'All games');
    link.append(tip);
    if (!calm) tip.animate?.([{ transform: 'translateY(-6px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    await wait(1200); hop();
    await wait(ms - 1200);
    const end = calm ? null : tip.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
    if (end) await end.finished.catch(() => {});
    tip.remove();
    shown = false;
  };
  const windowOpen = () => document.hidden || document.querySelector('.modal:not([hidden]), dialog[open]');
  // A game is over: once the result has been read (and the star of a Daily has flown to the calendar), while it is still on screen
  const result = document.getElementById('overlay');
  let over = false;
  if (result) new MutationObserver(async () => {
    const now = result.classList.contains('on');
    if (now === over) return;
    over = now;
    if (!now || Date.now() - last < 300000) return;
    await wait(2800);
    while (over && windowOpen()) await wait(500);
    if (over) { hop(); say(7000); }
  }).observe(result, { attributes: true, attributeFilter: ['class'] });

  const seen = +read('home-tip') || 0;
  if (read('home-used') || seen >= 4) return;
  while (document.querySelector('.modal:not([hidden])')) await wait(500);   // the nickname first
  write('home-tip', seen + 1);
  await say(3800);
  last = 0;                                                                 // the first end of a game shows it again
});

// ── the new address ── see move.js
addEventListener('load', () => { if (!inHub && (/^(djbebs\.github\.io|play\.wobble-lab\.com)$/.test(location.hostname) || new URLSearchParams(location.search).has('move'))) import(new URL('move.js?v=6', location)).then(m => m.start()).catch(() => { /* offline */ }); });

// ── visits ── one record each time a page opens, for the owner's dashboard (wobble-lab.com/dashboard, "Games"). Nothing about how one plays.
// Sent as plain text on purpose: the browser then asks the other site no permission first. The visit number disappears with the tab.
if (location.hostname === 'play.wobble-lab.com') try {
  let sid = null;
  try { sid = sessionStorage.getItem('wobble_sid'); if (!sid) sessionStorage.setItem('wobble_sid', sid = crypto.randomUUID()); } catch (_) { /* storage blocked */ }
  navigator.sendBeacon('https://wobble-lab.com/event', JSON.stringify({ event: 'Pageview', page: location.pathname === '/' ? '/landing.html' : location.pathname, sid, auto: navigator.webdriver === true || undefined, extra: { referrer: document.referrer || null } }));
} catch (_) { /* never in the way of a game */ }
