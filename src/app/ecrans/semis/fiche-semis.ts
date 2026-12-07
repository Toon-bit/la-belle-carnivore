/* ecrans/semis/fiche-semis.ts — fiche d'un semis (#/semis/ID)
   Dates de semis (avec ajout d'une date), photos datées, origine des graines
   (dont la pollinisation d'où elles viennent, avec un lien vers sa fiche). */
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LigneFiche } from '../../modeles';
import { BandePhotos } from '../../partage/bande-photos';
import { ChampFiche } from '../../partage/champ';
import { Entete } from '../../partage/entete';
import { IcoChevron } from '../../partage/icones';
import { NomBotanique } from '../../partage/nom-botanique';
import { Separateur } from '../../partage/separateur';
import { dateCourte, dateDuJour } from '../../outils/dates';
import { datesDe, remplacerFiche } from '../../outils/fiches';
import { parentsDe, resumeStatut } from '../../outils/pollinisations';
import { formatValeur, lienDe } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { ToastService } from '../../services/toast.service';

// Champs de l'encart « Origine des graines »
const AUTRES: [string, string][] = [['groupe', 'Espèce ou groupe'], ['fournisseur', 'Fournisseur'], ['canal', 'Canal d’achat'], ['date_acquisition', 'Date d’achat'],
  ['url', 'Lien vendeur'], ['notes', 'Notes']];

@Component({
  selector: 'lbc-fiche-semis',
  imports: [RouterLink, BandePhotos, ChampFiche, Entete, IcoChevron, NomBotanique, Separateur],
  templateUrl: './fiche-semis.html',
})
export class FicheSemis {
  private readonly donnees = inject(DonneesService);
  private readonly toast = inject(ToastService);
  /** Identifiant du semis, pris dans l'adresse */
  readonly id = input.required<string>();
  protected readonly aujourdhui = dateDuJour();

  protected readonly vue = computed(() => {
    const semis = this.donnees.semis().find(candidat => candidat.id === this.id());
    if (!semis) return null;
    const dates = datesDe(semis);
    const pollinisation = semis.id_pollinisation ? this.donnees.pollinisations().find(candidate => candidate.id === semis.id_pollinisation) : undefined;
    return {
      semis,
      pollinisation: pollinisation ? { id: pollinisation.id, ...parentsDe(pollinisation, this.donnees.plantes()), sous: resumeStatut(pollinisation) } : null,
      dates: dates.map((date, rang) => ({ date: formatValeur('date_semis', date), rang: dates.length > 1 ? rang + 1 : 0, suffixe: rang ? 'e' : 'er' })),
      autres: AUTRES.filter(([colonne]) => semis[colonne] && String(semis[colonne]).trim())
        .map(([colonne, intitule]): LigneFiche => ({ label: intitule, texte: formatValeur(colonne, String(semis[colonne])), lien: lienDe(colonne, String(semis[colonne])) })),
    };
  });

  // « Ajouter cette date »
  ajouterDate(evenement: Event, champ: HTMLInputElement): void {
    evenement.preventDefault();
    const vue = this.vue(), date = champ.value;
    if (!vue || !date) return;
    if (datesDe(vue.semis).includes(date)) { this.toast.afficher('Cette date est déjà notée'); return; }
    const semis = { ...vue.semis, dates: datesDe({ dates: [...datesDe(vue.semis), date] }) };
    this.donnees.semis.set(remplacerFiche(this.donnees.semis(), semis));
    this.donnees.sauver('semis');
    this.toast.afficher(`Semis du ${dateCourte(date)} ajouté`);
    champ.value = this.aujourdhui;
  }
}
