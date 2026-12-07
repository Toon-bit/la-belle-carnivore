/* =====================================================================
   La Belle Carnivore — app.ts : le cadre de l'app (composant racine)
   =====================================================================

   Comment ça marche, en bref
   --------------------------
   • L'app est écrite avec Angular. Chaque écran est un « composant » : un
     fichier .ts (ce que fait l'écran) et un fichier .html (ce qu'il affiche),
     dans un dossier à son nom, rangé dans le dossier de son onglet.
   • app.html contient le cadre fixe : la zone <main id="view"> où s'affiche
     l'écran en cours, la barre d'onglets en bas, les messages temporaires et
     la visionneuse de photos.
   • La navigation passe par l'adresse après le « # » (ex. #/plante/P012) :
     app.routes.ts dit quel écran afficher pour chaque adresse.
   • Les données restent sur le téléphone (core/donnees.service.ts et
     core/photos.service.ts) : localStorage pour les fiches, IndexedDB
     pour les photos. data/*.json sont les données de départ (collection,
     registre ICPS, conseils de culture).

   Plan des dossiers
   -----------------
     core/ ........ services uniques de l'app (fiches, photos, registre ICPS,
                    navigation, messages), forme des données (modeles/)
                    et réglages fixes (constantes.ts)
     shared/ ...... morceaux réutilisés (barre du haut, photos, icônes…) et
                    petites fonctions (textes, dates, fiches)
     collection/, semis/, tourbieres/, registre/, sauvegarde/
                    un dossier par onglet : un sous-dossier par composant, et
                    shared/ pour ce que plusieurs écrans de l'onglet partagent
   ===================================================================== */
import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Visionneuse } from './shared/visionneuse/visionneuse';
import { DonneesService } from './core/donnees.service';
import { NavigationService } from './core/navigation.service';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'lbc-racine',
  imports: [RouterOutlet, RouterLink, Visionneuse],
  templateUrl: './app.html',
  host: { '(window:scroll)': 'defilement()' },
})
export class App {
  protected readonly donnees = inject(DonneesService);
  protected readonly navigation = inject(NavigationService);
  protected readonly toast = inject(ToastService);

  /** Message affiché à la place de l'app si les données n'ont pas pu être chargées */
  protected readonly erreur = this.donnees.erreurDemarrage;

  // La barre de recherche prend un filet quand elle colle en haut.
  defilement(): void {
    const barreOutils = document.querySelector<HTMLElement>('.outils');
    if (barreOutils) barreOutils.classList.toggle('colle', window.scrollY > 0 && barreOutils.getBoundingClientRect().top <= 0.5);
  }
}
