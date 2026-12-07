/* ecrans/semis/liste-semis.ts — écran « Semis » → « Semis » (#/semis)
   L'autre sous-menu de l'onglet, « Pollinisation », est dans ecrans/pollinisations/.
   Liste des semis, la plus récente date de semis en premier, avec recherche. */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron, IcoLoupe, IcoPlus, IcoPot } from '../../partage/icones';
import { Mini } from '../../partage/mini';
import { NomBotanique } from '../../partage/nom-botanique';
import { Separateur } from '../../partage/separateur';
import { SousMenuSemis } from '../../partage/sous-menu-semis';
import { dateCourte } from '../../outils/dates';
import { datesDe, derniereDate, photosDe } from '../../outils/fiches';
import { comparateurFrancais, nomComplet, texteSimplifie } from '../../outils/texte';
import { AffichageService } from '../../services/affichage.service';
import { DonneesService } from '../../services/donnees.service';

@Component({
  selector: 'lbc-liste-semis',
  imports: [RouterLink, IcoChevron, IcoLoupe, IcoPlus, IcoPot, Mini, NomBotanique, Separateur, SousMenuSemis],
  templateUrl: './liste-semis.html',
})
export class ListeSemis {
  protected readonly donnees = inject(DonneesService);
  private readonly preferences = inject(AffichageService).preferences;
  /** Recherche (gardée quand on change d'écran) */
  protected readonly recherche = signal(this.preferences.rechercheSemis);

  protected readonly lignes = computed(() => {
    const rechercheSimplifiee = texteSimplifie(this.recherche()).trim();
    return this.donnees.semis()
      .filter(semis => !rechercheSimplifiee || texteSimplifie([nomComplet(semis), semis.code, semis.fournisseur, semis.notes].join(' ')).includes(rechercheSimplifiee))
      .sort((semisA, semisB) => derniereDate(semisB).localeCompare(derniereDate(semisA)) || comparateurFrancais.compare(nomComplet(semisA), nomComplet(semisB)))
      .map(semis => {
        const dates = datesDe(semis), photos = photosDe(semis);
        return {
          semis,
          // la miniature est la photo la plus récente
          photo: photos.length ? photos[photos.length - 1] : undefined,
          quand: dates.length > 1 ? `${dates.length} semis · dernier le ${dateCourte(dates[dates.length - 1])}` : dates.length ? `semé le ${dateCourte(dates[0])}` : 'pas encore semé',
        };
      });
  });

  chercher(evenement: Event): void { const texte = (evenement.target as HTMLInputElement).value; this.recherche.set(texte); this.preferences.rechercheSemis = texte; }
}
