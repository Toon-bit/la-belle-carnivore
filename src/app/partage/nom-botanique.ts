/* partage/nom-botanique.ts — nom botanique : genre et épithète en italique,
   le reste (cultivar, codes) en romain. Ex. : <lbc-nom [genre]="p.genre" [nom]="p.nom"/> */
import { Component, computed, input } from '@angular/core';
import { decouperNom } from '../outils/texte';

@Component({
  selector: 'lbc-nom',
  template: `@if (n().genre) {<i>{{ n().genre }}</i> }@if (n().epithete) {<i>{{ n().epithete }}</i>{{ n().reste }}}@else{<ng-container>{{ n().nom }}</ng-container>}`,
})
export class NomBotanique {
  readonly genre = input<string | undefined>('');
  readonly nom = input<string | undefined>('');
  protected readonly n = computed(() => decouperNom(this.genre(), this.nom()));
}
