/* registre/fiche-cultivar/fiche-cultivar.ts — fiche d'un cultivar du registre ICPS (#/registre/N),
   avec un lien vers mes plantes de ce cultivar, ou « Ajouter à ma collection ». */
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CultivarBrut, LigneFiche } from '../../core/modeles';
import { ChampFiche } from '../../shared/champ/champ';
import { Entete } from '../../shared/entete/entete';
import { IcoChevron } from '../../shared/icones/icones';
import { NomBotanique } from '../../shared/nom-botanique/nom-botanique';
import { Separateur } from '../../shared/separateur/separateur';
import { RegistreService } from '../../core/registre.service';
import { messageDErreur } from '../../shared/chargement';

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
  readonly position = input.required<string>();
  protected readonly erreur = signal('');

  constructor() {
    this.registre.charger().catch(erreur => this.erreur.set(messageDErreur(erreur)));
  }

  protected readonly charge = computed(() => !!this.registre.registre());
  protected readonly vue = computed(() => {
    const registre = this.registre.registre();
    const cultivar = registre ? registre[+this.position()] : undefined;
    if (!cultivar) return null;
    return {
      cultivar,
      miennes: this.registre.plantesDuCultivar(cultivar).map(plante => ({ plante, sous: [plante.fournisseur, plante.id].filter(Boolean).join(' · ') })),
      champs: CHAMPS.filter(([colonne]) => cultivar[colonne]).map(([colonne, label]): LigneFiche => ({ label, texte: String(cultivar[colonne]) })),
      lienEnLigne: `https://cpnames.carnivorousplants.org/Cultivars.php?name=${encodeURIComponent(cultivar.genre)}`,
    };
  });
}
