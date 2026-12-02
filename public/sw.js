/* Service worker : l'app fonctionne hors connexion une fois ouverte une première fois.
   Il garde une copie des fichiers de l'app sur le téléphone et la sert à la place d'internet.
   (Fichier JavaScript simple, copié tel quel par Angular puis complété par
   scripts/apres-compilation.mjs.) */

// Nom de la copie. Rempli à la compilation avec la version de package.json et la date du
// relevé des offres en vente : un changement de l'une ou de l'autre fait télécharger la mise à jour.
const CACHE = 'lbc-v__VERSION__';
// Fichiers copiés sur le téléphone à l'installation. La liste est fabriquée
// automatiquement à la compilation à partir du dossier dist/ :
// tout nouveau fichier y est donc ajouté sans rien faire.
const FICHIERS = __FICHIERS__;
// Installation : télécharge tous les fichiers et prend la main tout de suite.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Activation : efface les copies des anciennes versions (dont celles d'avant Angular).
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Chaque demande de fichier : on répond avec la copie si elle existe, sinon par internet.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
