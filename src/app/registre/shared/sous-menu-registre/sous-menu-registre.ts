/* registre/shared/sous-menu-registre/sous-menu-registre.ts — les trois sous-menus de l'onglet Registre :
   « Cultivars ICPS » (#/registre), « Espèces » (#/registre/especes) et « En vente » (#/registre/en-vente).
   Utilisation : <nav lbc-sous-menu-registre actif="icps"></nav> */
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'nav[lbc-sous-menu-registre]',
  imports: [RouterLink],
  host: { class: 'sous-menu', 'aria-label': 'Partie du registre' },
  template: `<a routerLink="/registre" [class.actif]="actif() === 'icps'" [attr.aria-current]="actif() === 'icps' ? 'page' : null">Cultivars ICPS</a><a routerLink="/registre/especes" [class.actif]="actif() === 'especes'" [attr.aria-current]="actif() === 'especes' ? 'page' : null">Espèces de Sarracenia</a><a routerLink="/registre/en-vente" [class.actif]="actif() === 'vente'" [attr.aria-current]="actif() === 'vente' ? 'page' : null">En vente</a>`,
})
export class SousMenuRegistre {
  /** Sous-menu affiché : « icps », « especes » ou « vente » */
  readonly actif = input<'icps' | 'especes' | 'vente'>('icps');
}
