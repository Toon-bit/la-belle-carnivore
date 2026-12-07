/* shared/nom-botanique/nom-botanique.ts — nom botanique : genre et épithète en italique,
   le reste (cultivar, codes) en romain. Ex. : <lbc-nom [genre]="p.genre" [nom]="p.nom"/> */
import { Component, computed, input } from '@angular/core';
import { decouperNom } from '../texte';

@Component({
  selector: 'lbc-nom',
  template: `@if (nomDecoupe().genre) {<i>{{ nomDecoupe().genre }}</i>&ngsp;}@if (nomDecoupe().epithete) {<i>{{ nomDecoupe().epithete }}</i>{{ nomDecoupe().reste }}}@else{<ng-container>{{ nomDecoupe().nom }}</ng-container>}`,
})
export class NomBotanique {
  readonly genre = input<string | undefined>('');
  readonly nom = input<string | undefined>('');
  protected readonly nomDecoupe = computed(() => decouperNom(this.genre(), this.nom()));
}
