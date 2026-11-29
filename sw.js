/* Service worker : l'app fonctionne hors connexion une fois ouverte une première fois.
   Il garde une copie des fichiers de l'app sur le téléphone et la sert à la place d'internet. */

// Nom de la copie. À changer à chaque version (avec VERSION dans js/commun.js) :
// c'est ce qui fait télécharger la nouvelle version aux téléphones.
const CACHE = 'lbc-v1.9.0';
// Fichiers copiés sur le téléphone à l'installation (penser à ajouter ici tout nouveau fichier).
const FICHIERS = [
  './', 'index.html', 'manifest.webmanifest',
  'style.css', 'css/photos.css', 'css/collection.css', 'css/semis.css', 'css/tourbieres.css', 'css/registre.css', 'css/sauvegarde.css',
  'js/commun.js', 'js/navigation.js', 'js/photos.js', 'js/collection.js', 'js/semis.js', 'js/tourbieres.js',
  'js/registre.js', 'js/sauvegarde.js', 'js/demarrage.js',
  'data/collection.json', 'data/registre.json', 'data/conseils.json',
  'icons/logo.jpg', 'icons/orn.png', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/CormorantGaramond-500.woff2', 'fonts/CormorantGaramond-500i.woff2',
  'fonts/EBGaramond-400.woff2', 'fonts/EBGaramond-400i.woff2',
];
// Installation : télécharge tous les fichiers et prend la main tout de suite.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Activation : efface les copies des anciennes versions.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Chaque demande de fichier : on répond avec la copie si elle existe, sinon par internet.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
