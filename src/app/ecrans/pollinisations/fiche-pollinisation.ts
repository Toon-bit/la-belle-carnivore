/* ecrans/pollinisations/fiche-pollinisation.ts — fiche d'une pollinisation (#/semis/pollinisations/ID)
   La mère et le père (liens vers leurs fiches), les dates, les notes, un bouton pour
   passer à l'étape suivante, et les semis faits avec les graines de ce croisement
   (bouton « Semer ces graines » : nouveau semis relié à la pollinisation). */
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron } from '../../partage/icones';
import { Entete } from '../../partage/entete';
import { NomBotanique } from '../../partage/nom-botanique';
import { Separateur } from '../../partage/separateur';
import { dateCourte } from '../../outils/dates';
import { datesDe, remplacerFiche } from '../../outils/fiches';
import { parentDe, parentsDe, statutSuivant } from '../../outils/pollinisations';
import { dateDuJour } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'lbc-fiche-pollinisation',
  imports: [RouterLink, IcoChevron, Entete, NomBotanique, Separateur],
  templateUrl: './fiche-pollinisation.html',
})
export class FichePollinisation {
  private readonly donnees = inject(DonneesService);
  private readonly toast = inject(ToastService);
  /** Identifiant de la pollinisation, pris dans l'adresse */
  readonly id = input.required<string>();

  protected readonly vue = computed(() => {
    const pollinisation = this.donnees.pollinisations().find(candidate => candidate.id === this.id());
    if (!pollinisation) return null;
    const plantes = this.donnees.plantes();
    const mere = parentDe(pollinisation, 'mere', plantes), pere = parentDe(pollinisation, 'pere', plantes);
    const statut = pollinisation.statut || 'réalisée';
    return {
      pollinisation, mere, pere, statut,
      // (le genre du père n'est pas répété dans le titre quand c'est celui de la mère)
      pereTitre: parentsDe(pollinisation, plantes).pere.genre,
      date: dateCourte(pollinisation.date),
      libelleDate: statut === 'prévue' ? 'Prévue le' : 'Pollinisée le',
      recolte: dateCourte(pollinisation.date_recolte),
      suivant: statutSuivant(pollinisation),
      semis: this.donnees.semis().filter(unSemis => unSemis.id_pollinisation === pollinisation.id).map(unSemis => {
        const dates = datesDe(unSemis);
        return { semis: unSemis, quand: dates.length ? `semé le ${dateCourte(dates[0])}${dates.length > 1 ? ` (+${dates.length - 1})` : ''}` : 'pas encore semé' };
      }),
    };
  });

  // « Marquer réalisée » / « Graines récoltées » : passe à l'étape suivante, datée d'aujourd'hui.
  avancer(): void {
    const vue = this.vue();
    if (!vue || !vue.suivant) return;
    const pollinisation = { ...vue.pollinisation, statut: vue.suivant };
    if (vue.suivant === 'réalisée') pollinisation.date = dateDuJour();
    if (vue.suivant === 'graines récoltées' && !pollinisation.date_recolte) pollinisation.date_recolte = dateDuJour();
    this.donnees.pollinisations.set(remplacerFiche(this.donnees.pollinisations(), pollinisation));
    this.donnees.sauverPollinisations();
    this.toast.afficher(vue.suivant === 'réalisée' ? 'Pollinisation notée comme réalisée' : 'Graines récoltées');
  }
}
