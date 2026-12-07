/* semis/liste-semis/liste-semis.ts — écran « Semis » → « Semis » (#/semis)
   L'autre sous-menu de l'onglet, « Pollinisation », est dans semis/liste-pollinisations/.
   Liste des semis, la plus récente date de semis en premier, avec recherche. */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron, IcoLoupe, IcoPlus, IcoPot } from '../../shared/icones/icones';
import { Mini } from '../../shared/mini/mini';
import { NomBotanique } from '../../shared/nom-botanique/nom-botanique';
import { Separateur } from '../../shared/separateur/separateur';
import { SousMenuSemis } from '../shared/sous-menu-semis/sous-menu-semis';
import { dateCourte } from '../../shared/dates';
import { datesDe, derniereDate, photosDe } from '../../shared/fiches';
import { comparateurFrancais, nomComplet, texteSimplifie } from '../../shared/texte';
import { AffichageService } from '../../core/affichage.service';
import { DonneesService } from '../../core/donnees.service';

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
