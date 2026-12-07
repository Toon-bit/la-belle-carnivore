/* semis/fiche-pollinisation/fiche-pollinisation.ts — fiche d'une pollinisation (#/semis/pollinisations/ID)
   La mère et le père (liens vers leurs fiches), les dates, les notes, un bouton pour
   passer à l'étape suivante, et les semis faits avec les graines de ce croisement
   (bouton « Semer ces graines » : nouveau semis relié à la pollinisation). */
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron } from '../../shared/icones/icones';
import { Entete } from '../../shared/entete/entete';
import { NomBotanique } from '../../shared/nom-botanique/nom-botanique';
import { Separateur } from '../../shared/separateur/separateur';
import { dateCourte, dateDuJour } from '../../shared/dates';
import { datesDe, remplacerFiche } from '../../shared/fiches';
import { parentDe, parentsDe, statutSuivant } from '../shared/pollinisations';
import { DonneesService } from '../../core/donnees.service';
import { ToastService } from '../../core/toast.service';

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
    this.donnees.sauver('pollinisations');
    this.toast.afficher(vue.suivant === 'réalisée' ? 'Pollinisation notée comme réalisée' : 'Graines récoltées');
  }
}
