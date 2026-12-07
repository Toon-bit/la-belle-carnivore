/* shared/champ/champ.ts — une ligne « intitulé / valeur » d'une fiche : <div lbc-champ [ligne]="…"></div>
   Avec, au besoin, la mention « ❦ fournisseur » et la valeur du genre en repère. */
import { Component, input } from '@angular/core';
import { LigneFiche } from '../../core/modeles';

@Component({
  selector: 'div[lbc-champ]',
  host: { class: 'champ' },
  // (tout sur une ligne : la valeur garde ses espaces et retours à la ligne)
  template: `<dt>{{ ligne().label }}</dt><dd>@if (ligne().lien; as lien) {<a [href]="lien" target="_blank" rel="noopener">{{ ligne().texte }}</a>}@else{<ng-container>{{ ligne().texte }}</ng-container>}@if (ligne().marque) {<span class="f-marque" title="Repris de la fiche du fournisseur">❦ fournisseur</span>}@if (ligne().repere; as repere) {<span class="repere-genre">genre : {{ repere }}</span>}</dd>`,
})
export class ChampFiche {
  readonly ligne = input.required<LigneFiche>();
}
