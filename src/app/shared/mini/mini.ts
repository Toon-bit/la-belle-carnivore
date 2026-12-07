/* shared/mini/mini.ts — miniature d'une photo dans une liste : <span lbc-mini [photo]="id">dessin</span>
   Affiche le dessin (feuille, pot…) tant que la photo n'est pas chargée, ou s'il n'y en a pas. */
import { Component, effect, inject, input, signal } from '@angular/core';
import { PhotosService } from '../../core/photos.service';

@Component({
  selector: 'span[lbc-mini]',
  host: { class: 'mini', 'aria-hidden': 'true' },
  template: `@if (url(); as adresse) {<img [src]="adresse" alt="">}@else{<ng-content/>}`,
})
export class Mini {
  private readonly photos = inject(PhotosService);
  /** Identifiant de la photo (rien si la fiche n'a pas de photo) */
  readonly photo = input<string | undefined>();
  protected readonly url = signal<string | null>(null);

  constructor() {
    effect(() => {
      const id = this.photo();
      this.url.set(null);
      if (id) this.photos.urlMini(id).then(url => { if (this.photo() === id) this.url.set(url); });
    });
  }
}
