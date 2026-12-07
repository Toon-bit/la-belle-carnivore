/* app.config.ts — réglages de démarrage d'Angular */
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { DonneesService } from './services/donnees.service';
import { NavigationService } from './services/navigation.service';
import { PhotosService } from './services/photos.service';
import { RegistreService } from './services/registre.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Adresses après le « # » (#/plante/P012) : les mêmes qu'avant, et pas de réglage
    // particulier à faire sur GitHub Pages. Les paramètres d'adresse (:id…) arrivent
    // directement dans les entrées (input) des écrans.
    provideRouter(routes, withHashLocation(), withComponentInputBinding()),
    // Avant le premier écran : charger les données du téléphone. Ensuite, sans attendre :
    // préparer le registre et ranger les photos qui ne servent plus.
    provideAppInitializer(async () => {
      inject(NavigationService); // suit les changements d'écran dès le premier
      const donnees = inject(DonneesService), registre = inject(RegistreService), photos = inject(PhotosService);
      try {
        await donnees.charger();
        registre.charger().catch(() => {});
        photos.nettoyer().catch(() => {});
      } catch (erreur) {
        donnees.erreurDemarrage.set(erreur instanceof Error ? erreur.message : String(erreur));
      }
    }),
  ],
};
