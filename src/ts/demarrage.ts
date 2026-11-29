/* demarrage.ts (compilé en js/demarrage.js) — Démarrage de l'app
   Chargé en dernier : charge les données et affiche le premier écran.
*/
'use strict';

/* ---------- Démarrage : ce qui s'exécute à l'ouverture de l'app ---------- */
// À chaque changement d'adresse, on redessine l'écran.
window.addEventListener('hashchange', () => { sessionStorage.setItem('lbc.nav', '1'); route(); });
// Charge les données, affiche le premier écran, puis prépare le registre et range les photos orphelines.
charger().then(() => {
  route();
  chargerRegistre().catch(() => {});
  nettoyerPhotos().catch(() => {});
}).catch(err => {
  $('#view').innerHTML = location.protocol === 'file:'
    ? `<p class="alerte">Ouverte en double-clic, la page ne peut pas lire les fichiers de données (data/*.json) : le navigateur l’interdit. Ouvrez l’app depuis son adresse web, ou lancez un petit serveur local dans ce dossier (voir LISEZMOI.txt).</p>`
    : `<p class="alerte">Impossible de charger la collection : ${esc(err.message)}</p>`;
});
// Service worker (sw.js) : permet d'ouvrir l'app sans connexion et de recevoir les mises à jour.
if ('serviceWorker' in navigator) {
  // Une nouvelle version installée prend la main : on recharge une fois pour l'afficher
  const avaitControleur = !!navigator.serviceWorker.controller;
  let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (avaitControleur && !recharge) { recharge = true; location.reload(); }
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {}));
}
