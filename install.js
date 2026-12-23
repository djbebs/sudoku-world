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
// rests for 10 minutes once it was closed; its small button (#add-icon) brings it back at any time.
(() => {
  if (inHub) return;
  const { name, hub } = document.currentScript.dataset, key = 'icon-' + name;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), phone = ios || /Android/i.test(navigator.userAgent);
  // Samsung Internet (since version 27), Firefox and the small windows inside other apps never give the direct button: Chrome does.
  // Chrome itself gives it only after one touch and about 30 seconds on the site.
  const android = phone && !ios, never = android && /SamsungBrowser|Firefox|; wv\)|FBAN|FBAV|Instagram/.test(navigator.userAgent);
  const sent = new URLSearchParams(location.search).has('add'), inApp = document.referrer.startsWith('android-app:');
  const safari = ios && !/CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram/.test(navigator.userAgent);
  const samsung = /SamsungBrowser/.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lang = () => [read('sudoku-lang'), (navigator.language || '').slice(0, 2)].find(l => TEXT[l]) || 'en';
  const TEXT = {
    en: { ask: 'Put the icon on your phone?', yes: 'Add', install: 'Install', wait: 'Getting ready… a few seconds', no: 'Later', ok: 'OK', already: '✓ This icon is already on your phone', done: ['To add the icon of a game, tap it below', 'Then tap “Add”'], android: ['Tap ⋮ at the top right', 'If you see “Open in Chrome”, tap it, then tap ⋮ again', 'Tap “Add to Home screen”'], samsung: ['Tap ≡ at the bottom right', 'Tap “Add to” or “Add page to”', 'Choose “Home screen”'], ios: ['Open this page in Safari', 'Tap the Share button', 'Choose “Add to Home Screen”'] },
    fr: { ask: 'Mettre l’icône sur votre téléphone' + '\u00a0?', yes: 'Ajouter', install: 'Installer', wait: 'Préparation… quelques secondes', no: 'Plus tard', ok: 'OK', already: '✓ Cette icône est déjà sur votre téléphone', done: ['Pour ajouter l’icône d’un jeu, touchez-la ci-dessous', 'Puis touchez « Ajouter »'], android: ['Touchez ⋮ en haut à droite', 'Si vous voyez « Ouvrir dans Chrome », touchez-le, puis touchez encore ⋮', 'Touchez « Ajouter à l’écran d’accueil »'], samsung: ['Touchez ≡ en bas à droite', 'Touchez « Ajouter à » ou « Ajouter page à »', 'Choisissez « Écran d’accueil »'], ios: ['Ouvrez cette page dans Safari', 'Touchez le bouton Partager', 'Choisissez « Sur l’écran d’accueil »'] },
    pl: { ask: 'Dodać ikonę na telefon?', yes: 'Dodaj', install: 'Zainstaluj', wait: 'Przygotowuję… kilka sekund', no: 'Później', ok: 'OK', already: '✓ Ta ikona jest już na telefonie', done: ['Aby dodać ikonę gry, dotknij jej poniżej', 'Potem dotknij „Dodaj”'], android: ['Dotknij ⋮ w prawym górnym rogu', 'Jeśli widzisz „Otwórz w Chrome”, dotknij, a potem znów ⋮', 'Dotknij „Dodaj do ekranu głównego”'], samsung: ['Dotknij ≡ w prawym dolnym rogu', 'Dotknij „Dodaj do” lub „Dodaj stronę do”', 'Wybierz „Ekran główny”'], ios: ['Otwórz tę stronę w Safari', 'Dotknij przycisku Udostępnij', 'Wybierz „Do ekranu początkowego”'] },
  };
  let prompt = null, card = null, waiting = 0;
  const hide = () => { clearInterval(waiting); waiting = 0; card?.remove(); card = null; };
  const save = v => { try { if (v) localStorage.setItem(key, v); else localStorage.removeItem(key); } catch (_) { /* storage blocked */ } };
  // Opened from its own icon: this page is an app of its own. (Reached from another page of the site, it only runs inside that page's app.)
  if (standalone && !document.referrer.startsWith(new URL('./', location).href)) save('added');
  const added = () => read(key) === 'added';
  const button = () => { const b = document.getElementById('add-icon'); if (b) b.hidden = !phone; };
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
  function show(asked) {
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
    yes.onclick = () => prompt ? install() : !android ? steps(t) : (never || inApp) && !sent ? toChrome(t) : never ? steps(t) : wait(t);
    no.onclick = close;
    document.body.append(card);
    if (added()) steps(t, t.done);
    if (hub !== undefined && asked === true) {      // the small button of the landing page: the icons of the games too, each on its own page
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;width:100%;padding:' + (added() ? '0 4px 14px' : '4px 4px 0');
      row.innerHTML = [['sudoku', 'favicon-192', 'Sudoku'], ['2048', 'icon-2048-192', '2048'], ['minesweeper', 'icon-mines-192', 'Minesweeper'], ['spectrum-flux', 'icon-flux-192', 'Spectrum Flux'], ['tictactoe', 'icon-ttt-192', 'Tic-Tac-Toe'], ['piano', 'icon-piano-192', 'Piano']]
        .map(([page, icon, label]) => `<a href="${page}.html" aria-label="${label}"><img src="assets/${icon}.png" alt="" width="46" height="46" style="display:block;border-radius:12px"></a>`).join('');
      card.style.flexWrap = 'wrap';
      if (added()) card.insertBefore(row, card.querySelector('button')); else card.append(row);
    }
  }
  function steps(t, list = ios ? (safari ? t.ios.slice(1) : t.ios) : samsung ? t.samsung : t.android) {
    card.style.display = 'block';
    card.innerHTML = '<b style="display:block;font-size:17px;margin:2px 4px 10px"></b><ol style="margin:0 0 14px;padding-left:28px;display:grid;gap:9px;font-size:16px"></ol><button type="button" style="width:100%;min-height:46px;border:0;border-radius:12px;background:linear-gradient(135deg,#7700ff,#ff00aa);color:#fff;font:800 16px system-ui;cursor:pointer"></button>';
    card.querySelector('b').textContent = list === t.done ? t.already : name;
    card.querySelector('ol').append(...list.map(s => { const li = document.createElement('li'); li.textContent = s; return li; }));
    const ok = card.querySelector('button');
    ok.textContent = t.ok;
    ok.onclick = close;
  }
  const begin = () => { button(); if (phone) setTimeout(() => show(sent && !added() ? 'sent' : undefined), Math.max(900, splashTime + 600 - performance.now())); };
  addEventListener('load', begin);
  addEventListener('pageshow', e => { if (e.persisted) begin(); });   // back to a page the browser kept
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    prompt = e;
    if (read(key) === 'added') save('');   // the browser offers it again: the icon was removed from the phone
    if (document.readyState === 'complete' && !document.getElementById('splash')) { button(); show(); }
  });
  addEventListener('appinstalled', () => { save('added'); hide(); button(); });
  document.addEventListener('click', e => { if (e.target.closest('#add-icon')) show(true); });
  // playing makes it go away until the next opening
  addEventListener('pointerdown', e => { if (card && !card.contains(e.target) && !e.target.closest('#add-icon')) close(); }, true);
})();

// A browser may show a page it kept in memory for up to 10 minutes. If the site has a newer one, load it at once, before the player starts.
(async () => {
  let touched = false;
  addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
  try {
    const answer = await fetch(location.pathname, { cache: 'no-cache' }), stamp = answer.headers.get('last-modified');
    if (!answer.ok || !stamp || touched || Date.parse(stamp) <= Date.parse(document.lastModified) + 1000) return;
    if (sessionStorage.getItem('fresh') === location.pathname + stamp) return;   // never twice for the same version
    sessionStorage.setItem('fresh', location.pathname + stamp);
    splashAgain = true;
    location.reload();
  } catch (_) { /* offline: the page in memory is fine */ }
})();
