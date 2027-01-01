// Only handle the Sudoku shell, never the other games, Firebase or external requests.
const base = self.registration.scope;
const prefix = 'sudoku-world:' + base + ':';
const version = prefix + '35';
const files = [
  ...['snow', 'love', 'spring', 'easter', 'flowers', 'lake', 'beach', 'swiss', 'harvest', 'halloween', 'night', 'christmas'].map(name => 'assets/seasons/' + name + '.webp'),
  './', 'index.html', 'sudoku.html', 'sudoku.webmanifest',
  'fr/', 'en/', 'pl/', 'online.js', 'online-core.js', 'firebase-config.js', 'slow.js', 'coach.js', 'nick.js', 'diary.js',
  'looks.css?v=2', 'levels.js?v=1', 'assets/fonts/atkinson-400.woff2', 'assets/fonts/atkinson-700.woff2', 'assets/fonts/atkinson-ext-400.woff2', 'assets/fonts/atkinson-ext-700.woff2', 'assets/fonts/baskerville-400.woff2', 'assets/fonts/baskerville-700.woff2',
  'assets/favicon-32.png', 'assets/favicon-192.png', 'assets/apple-touch-icon.png',
  'assets/sudoku-512.png', 'assets/logo-sudoku.png'
].map(path => new URL(path, base).href);

// Chrome refuses, for a page, an answer that came through a redirection: only its content is given
const clean = r => r && r.redirected ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }) : r;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(files)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== version) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
// "Someone beat you": sent by scripts/beaten.mjs, shown even when the game is closed
self.addEventListener('push', event => {
  let m = {};
  try { m = event.data.json(); } catch (_) { /* unreadable: the plain words below */ }
  event.waitUntil(self.registration.showNotification(m.title || 'Wobble Brain Games', {
    body: m.body || '', tag: m.tag || 'beaten', renotify: true, data: { url: m.url || 'sudoku.html' },
    icon: new URL('assets/icon-wobble-192.png', base).href, badge: new URL('assets/badge-96.png', base).href,
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  let url = new URL(event.notification.data?.url || 'sudoku.html', base);
  if (!url.href.startsWith(base)) url = new URL('sudoku.html', base);
  event.waitUntil((async () => {
    for (const w of await self.clients.matchAll({ type: 'window' })) if (w.frameType !== 'nested' && new URL(w.url).pathname === url.pathname) return w.focus();
    return self.clients.openWindow(url.href);
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.searchParams.has('emulator')) return;
  url.search = url.hash = '';
  if (!files.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    // The artwork is bundled with this cache version, including future seasons.
    if (url.href.startsWith(base + 'assets/seasons/')) {
      const art = await cache.match(url.href);
      if (art) return art;
    }
    try {
      const response = await fetch(request);
      if (response.ok) {
        if (!request.url.includes('?')) {
          try { await cache.put(url.href, response.clone()); } catch (_) { /* storage full */ }
        }
        return response;
      }
      return clean(await cache.match(url.href)) || response;
    } catch (error) {
      const cached = await cache.match(url.href);
      if (cached) return clean(cached);
      throw error;
    }
  })());
});
