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
import { datesDe } from '../../outils/fiches';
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
    const p = this.donnees.pollinisations().find(x => x.id === this.id());
    if (!p) return null;
    const plantes = this.donnees.plantes();
    const mere = parentDe(p, 'mere', plantes), pere = parentDe(p, 'pere', plantes);
    const statut = p.statut || 'réalisée';
    return {
      p, mere, pere, statut,
      // (le genre du père n'est pas répété dans le titre quand c'est celui de la mère)
      pereTitre: parentsDe(p, plantes).pere.genre,
      date: dateCourte(p.date),
      libelleDate: statut === 'prévue' ? 'Prévue le' : 'Pollinisée le',
      recolte: dateCourte(p.date_recolte),
      suivant: statutSuivant(p),
      semis: this.donnees.semis().filter(s => s.id_pollinisation === p.id).map(s => {
        const d = datesDe(s);
        return { s, quand: d.length ? `semé le ${dateCourte(d[0])}${d.length > 1 ? ` (+${d.length - 1})` : ''}` : 'pas encore semé' };
      }),
    };
  });

  // « Marquer réalisée » / « Graines récoltées » : passe à l'étape suivante, datée d'aujourd'hui.
  avancer(): void {
    const v = this.vue();
    if (!v || !v.suivant) return;
    const p = v.p;
    if (v.suivant === 'réalisée') p.date = dateDuJour();
    if (v.suivant === 'graines récoltées' && !p.date_recolte) p.date_recolte = dateDuJour();
    p.statut = v.suivant;
    this.donnees.sauverPollinisations();
    this.toast.afficher(v.suivant === 'réalisée' ? 'Pollinisation notée comme réalisée' : 'Graines récoltées');
  }
}
