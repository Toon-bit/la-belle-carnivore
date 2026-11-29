/* ecrans/registre/fiche-cultivar.ts — fiche d'un cultivar du registre ICPS (#/registre/N),
   avec un lien vers mes plantes de ce cultivar, ou « Ajouter à ma collection ». */
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CultivarBrut, LigneFiche } from '../../modeles';
import { ChampFiche } from '../../partage/champ';
import { Entete } from '../../partage/entete';
import { IcoChevron } from '../../partage/icones';
import { NomBotanique } from '../../partage/nom-botanique';
import { Separateur } from '../../partage/separateur';
import { RegistreService } from '../../services/registre.service';

// Champs affichés, dans l'ordre (textes d'origine, en anglais)
const CHAMPS: [keyof CultivarBrut, string][] = [
  ['annee', 'Année'], ['obtenteur', 'Obtenteur'], ['deposant', 'Déposant'], ['date_enregistrement', 'Enregistré le'],
  ['parentage', 'Parentage'], ['commentaire', 'Synonymes et remarques'], ['multiplication', 'Multiplication'],
  ['etymologie', 'Étymologie'], ['distinctions', 'Distinctions'], ['publication', 'Publication'], ['description', 'Description'],
];

@Component({
  selector: 'lbc-fiche-cultivar',
  imports: [RouterLink, ChampFiche, Entete, IcoChevron, NomBotanique, Separateur],
  templateUrl: './fiche-cultivar.html',
})
export class FicheCultivar {
  private readonly registre = inject(RegistreService);
  /** Numéro du cultivar dans le registre, pris dans l'adresse */
  readonly i = input.required<string>();
  protected readonly erreur = signal('');

  constructor() {
    this.registre.charger().catch(err => this.erreur.set(err instanceof Error && err.message || 'erreur inconnue'));
  }

  protected readonly charge = computed(() => !!this.registre.registre());
  protected readonly vue = computed(() => {
    const reg = this.registre.registre();
    const e = reg ? reg[+this.i()] : undefined;
    if (!e) return null;
    return {
      e,
      miennes: this.registre.plantesDuCultivar(e).map(p => ({ p, sous: [p.fournisseur, p.id].filter(Boolean).join(' · ') })),
      champs: CHAMPS.filter(([k]) => e[k]).map(([k, label]): LigneFiche => ({ label, texte: String(e[k]) })),
      lienEnLigne: `https://cpnames.carnivorousplants.org/Cultivars.php?name=${encodeURIComponent(e.genre)}`,
    };
  });
}
