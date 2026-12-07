/* main.ts — point de départ : lance l'app Angular, puis le mode hors connexion. */
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';

bootstrapApplication(App, appConfig).catch(erreur => console.error(erreur));

// Service worker (sw.js) : permet d'ouvrir l'app sans connexion et de recevoir les mises à jour.
if ('serviceWorker' in navigator) {
  // Une nouvelle version installée prend la main : on recharge une fois pour l'afficher
  const avaitControleur = !!navigator.serviceWorker.controller;
  let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (avaitControleur && !recharge) { recharge = true; location.reload(); }
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(enregistrement => enregistrement.update()).catch(() => {}));
}
