/* partage/sous-menu-registre.ts — les deux sous-menus de l'onglet Registre :
   « Cultivars ICPS » (#/registre) et « Espèces » (#/registre/especes).
   Utilisation : <nav lbc-sous-menu-registre actif="icps"></nav> */
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'nav[lbc-sous-menu-registre]',
  imports: [RouterLink],
  host: { class: 'sous-menu', 'aria-label': 'Partie du registre' },
  template: `<a routerLink="/registre" [class.actif]="actif() === 'icps'" [attr.aria-current]="actif() === 'icps' ? 'page' : null">Cultivars ICPS</a><a routerLink="/registre/especes" [class.actif]="actif() === 'especes'" [attr.aria-current]="actif() === 'especes' ? 'page' : null">Espèces de Sarracenia</a>`,
})
export class SousMenuRegistre {
  /** Sous-menu affiché : « icps » ou « especes » */
  readonly actif = input<'icps' | 'especes'>('icps');
}
