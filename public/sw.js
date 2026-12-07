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
self.addEventListener('install', evenement => {
  evenement.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FICHIERS.map(adresse => new Request(adresse, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Activation : efface les copies des anciennes versions (dont celles d'avant Angular).
self.addEventListener('activate', evenement => {
  evenement.waitUntil(caches.keys().then(noms => Promise.all(noms.filter(nom => nom !== CACHE).map(nom => caches.delete(nom)))).then(() => self.clients.claim()));
});
// Chaque demande de fichier : on répond avec la copie si elle existe, sinon par internet.
self.addEventListener('fetch', evenement => {
  if (evenement.request.method !== 'GET' || new URL(evenement.request.url).origin !== location.origin) return;
  evenement.respondWith(caches.match(evenement.request, { ignoreSearch: true }).then(reponse => reponse || fetch(evenement.request)));
});
