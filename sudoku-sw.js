// Only handle the Sudoku shell, never the other games, Firebase or external requests.
const base = self.registration.scope;
const prefix = 'sudoku-world:' + base + ':';
const version = prefix + '5';
const files = [
  ...['snow', 'love', 'spring', 'easter', 'flowers', 'lake', 'beach', 'swiss', 'harvest', 'halloween', 'night', 'christmas'].map(name => 'assets/seasons/' + name + '.webp'),
  './', 'index.html', 'sudoku.html', 'sudoku.webmanifest',
  'fr/', 'en/', 'pl/', 'online.js', 'online-core.js', 'firebase-config.js',
  'assets/favicon-32.png', 'assets/favicon-192.png', 'assets/apple-touch-icon.png',
  'assets/sudoku-512.png', 'assets/logo-sudoku.png'
].map(path => new URL(path, base).href);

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
      return (await cache.match(url.href)) || response;
    } catch (error) {
      const cached = await cache.match(url.href);
      if (cached) return cached;
      throw error;
    }
  })());
});
