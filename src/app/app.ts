/* =====================================================================
   La Belle Carnivore — app.ts : le cadre de l'app (composant racine)
   =====================================================================

   Comment ça marche, en bref
   --------------------------
   • L'app est écrite avec Angular. Chaque écran est un « composant » : un
     fichier .ts (ce que fait l'écran) et un fichier .html (ce qu'il affiche),
     rangés par onglet dans ecrans/.
   • app.html contient le cadre fixe : la zone <main id="view"> où s'affiche
     l'écran en cours, la barre d'onglets en bas, les messages temporaires et
     la visionneuse de photos.
   • La navigation passe par l'adresse après le « # » (ex. #/plante/P012) :
     app.routes.ts dit quel écran afficher pour chaque adresse.
   • Les données restent sur le téléphone (services/donnees.service.ts et
     services/photos.service.ts) : localStorage pour les fiches, IndexedDB
     pour les photos. data/*.json sont les données de départ (collection,
     registre ICPS, conseils de culture).

   Plan des dossiers
   -----------------
     modeles/ ..... forme des données (Plante, Semis, Tourbiere, Cultivar…)
     outils/ ...... réglages fixes et petites fonctions (textes, dates, CSV, zip)
     services/ .... données partagées par tous les écrans (fiches, photos,
                    registre, navigation, messages, sauvegarde)
     partage/ ..... morceaux réutilisés (barre du haut, photos, icônes…)
     ecrans/ ...... un dossier par onglet, un composant par écran
   ===================================================================== */
import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Visionneuse } from './partage/visionneuse';
import { DonneesService } from './services/donnees.service';
import { NavigationService } from './services/navigation.service';
import { ToastService } from './services/toast.service';

@Component({
  selector: 'lbc-racine',
  imports: [RouterOutlet, RouterLink, Visionneuse],
  templateUrl: './app.html',
  host: { '(window:scroll)': 'defilement()' },
})
export class App {
  protected readonly donnees = inject(DonneesService);
  protected readonly nav = inject(NavigationService);
  protected readonly toast = inject(ToastService);

  /** Message affiché à la place de l'app si les données n'ont pas pu être chargées */
  protected readonly erreur = this.donnees.erreurDemarrage;
  protected readonly fichierLocal = location.protocol === 'file:';

  // La barre de recherche prend un filet quand elle colle en haut.
  defilement(): void {
    const o = document.querySelector<HTMLElement>('.outils');
    if (o) o.classList.toggle('colle', window.scrollY > 0 && o.getBoundingClientRect().top <= 0.5);
  }
}
