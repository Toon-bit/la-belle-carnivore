/* partage/puces.ts — les puces de filtre qui dépassent à droite s'estompent,
   pour montrer qu'il y en a d'autres : <div class="puces" lbcPuces>… */
import { Directive, ElementRef, afterNextRender, inject } from '@angular/core';

@Directive({
  selector: '[lbcPuces]',
  host: { '(scroll)': 'maj()' },
})
export class Puces {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  constructor() { afterNextRender(() => this.maj()); }
  // « au-bout » : on a fait défiler les puces jusqu'à la dernière
  maj(): void { this.el.classList.toggle('au-bout', this.el.scrollLeft + this.el.clientWidth >= this.el.scrollWidth - 2); }
}
