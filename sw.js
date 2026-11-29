/* Service worker : l'app fonctionne hors connexion une fois ouverte une première fois. */
const CACHE = 'lbc-v1.6.0';
const FICHIERS = [
  './', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'data/collection.json', 'data/registre.json', 'data/conseils.json',
  'icons/logo.jpg', 'icons/orn.png', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/CormorantGaramond-500.woff2', 'fonts/CormorantGaramond-500i.woff2',
  'fonts/EBGaramond-400.woff2', 'fonts/EBGaramond-400i.woff2',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
