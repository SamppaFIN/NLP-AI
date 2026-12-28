// Verkko ensin, välimuisti varalla: sovellus päivittyy heti ja toimii silti ilman verkkoa.
const CACHE = 'terapiaai-v4';
const FILES = ['./', 'css/style.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  ...['app', 'ai', 'cards', 'crisis', 'kalle', 'meaning', 'meaning-weights', 'payload', 'personas', 'safety', 'series', 'store', 'voice'].map((f) => `js/${f}.js`),
  ...['macondo-400', 'alegreya-sans-400', 'alegreya-sans-400-italic', 'alegreya-sans-500', 'alegreya-sans-700'].map((f) => `fonts/${f}.woff2`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Osoite on yhteinen muiden GitHub Pages -sivujen kanssa: poistetaan vain omat vanhat välimuistit.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('terapiaai-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.searchParams.has('code')) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit ?? (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
