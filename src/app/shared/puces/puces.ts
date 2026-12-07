/* shared/puces/puces.ts — les puces de filtre qui dépassent à droite s'estompent,
   pour montrer qu'il y en a d'autres : <div class="puces" lbcPuces>… */
import { Directive, ElementRef, afterNextRender, inject } from '@angular/core';

@Directive({
  selector: '[lbcPuces]',
  host: { '(scroll)': 'signalerBout()' },
})
export class Puces {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  constructor() { afterNextRender(() => this.signalerBout()); }
  // « au-bout » : on a fait défiler les puces jusqu'à la dernière
  signalerBout(): void { this.element.classList.toggle('au-bout', this.element.scrollLeft + this.element.clientWidth >= this.element.scrollWidth - 2); }
}
