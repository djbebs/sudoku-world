// install.js — "Add the icon" card of the landing page and of each game (Sudoku has its own, in sudoku.html).
// On a game it shows when the browser says that this very page can be installed. On the landing page (data-always) it shows on
// every phone: where the browser gives no direct button (small window inside another app, iPhone…), "Add" explains the steps.
(() => {
  const { name, always } = document.currentScript.dataset, key = 'install-later-' + name;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), phone = ios || /Android/i.test(navigator.userAgent);
  const app = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lang = () => [read('sudoku-lang'), (navigator.language || '').slice(0, 2)].find(l => TEXT[l]) || 'en';
  const TEXT = {
    en: { ask: 'Put the icon on your phone?', yes: 'Add', no: 'Later', ok: 'OK', android: ['Tap ⋮ at the top right', 'If you see “Open in Chrome”, tap it, then tap ⋮ again', 'Tap “Add to Home screen”'], ios: ['Open this page in Safari', 'Tap the Share button', 'Choose “Add to Home Screen”'] },
    fr: { ask: 'Mettre l’icône sur votre téléphone' + '\u00a0?', yes: 'Ajouter', no: 'Plus tard', ok: 'OK', android: ['Touchez ⋮ en haut à droite', 'Si vous voyez « Ouvrir dans Chrome », touchez-le, puis touchez encore ⋮', 'Touchez « Ajouter à l’écran d’accueil »'], ios: ['Ouvrez cette page dans Safari', 'Touchez le bouton Partager', 'Choisissez « Sur l’écran d’accueil »'] },
    pl: { ask: 'Dodać ikonę na telefon?', yes: 'Dodaj', no: 'Później', ok: 'OK', android: ['Dotknij ⋮ w prawym górnym rogu', 'Jeśli widzisz „Otwórz w Chrome”, dotknij, a potem znów ⋮', 'Dotknij „Dodaj do ekranu głównego”'], ios: ['Otwórz tę stronę w Safari', 'Dotknij przycisku Udostępnij', 'Wybierz „Do ekranu początkowego”'] },
  };
  let prompt = null, card = null;
  const hide = () => { card?.remove(); card = null; };
  const later = days => { try { localStorage.setItem(key, Date.now() + days * 86400000); } catch (_) { /* asked again next time */ } };

  function show() {
    if (card || app || +read(key) > Date.now()) return;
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
    yes.onclick = () => { if (!prompt) return steps(t); const p = prompt; prompt = null; hide(); p.prompt(); };
    no.onclick = () => { later(7); hide(); };
    document.body.append(card);
  }
  function steps(t) {
    card.style.display = 'block';
    card.innerHTML = '<b style="display:block;font-size:17px;margin:2px 4px 10px"></b><ol style="margin:0 0 14px;padding-left:28px;display:grid;gap:9px;font-size:16px"></ol><button type="button" style="width:100%;min-height:46px;border:0;border-radius:12px;background:linear-gradient(135deg,#7700ff,#ff00aa);color:#fff;font:800 16px system-ui;cursor:pointer"></button>';
    card.querySelector('b').textContent = name;
    card.querySelector('ol').append(...t[ios ? 'ios' : 'android'].map(s => { const li = document.createElement('li'); li.textContent = s; return li; }));
    const ok = card.querySelector('button');
    ok.textContent = t.ok;
    ok.onclick = hide;
  }
  if (always !== undefined && phone) addEventListener('load', () => setTimeout(show, 900));
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (document.body) show(); else addEventListener('DOMContentLoaded', show); });
  addEventListener('appinstalled', () => { later(3650); hide(); });
  // playing makes it go away until the next visit
  addEventListener('pointerdown', e => { if (card && !card.contains(e.target)) hide(); }, true);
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
    location.reload();
  } catch (_) { /* offline: the page in memory is fine */ }
})();
