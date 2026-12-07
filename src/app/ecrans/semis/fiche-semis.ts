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
import { dateCourte } from '../../outils/dates';
import { datesDe } from '../../outils/fiches';
import { parentsDe, resumeStatut } from '../../outils/pollinisations';
import { dateDuJour, formatValeur, lienDe } from '../../outils/texte';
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
    const s = this.donnees.semis().find(x => x.id === this.id());
    if (!s) return null;
    const d = datesDe(s);
    const po = s.id_pollinisation ? this.donnees.pollinisations().find(x => x.id === s.id_pollinisation) : undefined;
    return {
      s,
      pollinisation: po ? { id: po.id, ...parentsDe(po, this.donnees.plantes()), sous: resumeStatut(po) } : null,
      dates: d.map((x, i) => ({ date: formatValeur('date_semis', x), rang: d.length > 1 ? i + 1 : 0, suffixe: i ? 'e' : 'er' })),
      autres: AUTRES.filter(([k]) => s[k] && String(s[k]).trim())
        .map(([k, l]): LigneFiche => ({ label: l, texte: formatValeur(k, String(s[k])), lien: lienDe(k, String(s[k])) })),
    };
  });

  // « Ajouter cette date »
  ajouterDate(e: Event, champ: HTMLInputElement): void {
    e.preventDefault();
    const v = this.vue(), val = champ.value;
    if (!v || !val) return;
    if (datesDe(v.s).includes(val)) { this.toast.afficher('Cette date est déjà notée'); return; }
    v.s.dates = datesDe({ dates: [...datesDe(v.s), val] });
    this.donnees.sauverSemis();
    this.toast.afficher(`Semis du ${dateCourte(val)} ajouté`);
    champ.value = this.aujourdhui;
  }
}
