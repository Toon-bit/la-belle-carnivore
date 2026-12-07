/* semis/shared/sous-menu-semis/sous-menu-semis.ts — les deux sous-menus de l'onglet Semis :
   « Semis » (#/semis) et « Pollinisation » (#/semis/pollinisations).
   Utilisation : <nav lbc-sous-menu-semis actif="semis"></nav> */
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'nav[lbc-sous-menu-semis]',
  imports: [RouterLink],
  host: { class: 'sous-menu', 'aria-label': 'Partie de l’onglet Semis' },
  template: `<a routerLink="/semis" [class.actif]="actif() === 'semis'" [attr.aria-current]="actif() === 'semis' ? 'page' : null">Semis</a><a routerLink="/semis/pollinisations" [class.actif]="actif() === 'pollinisation'" [attr.aria-current]="actif() === 'pollinisation' ? 'page' : null">Pollinisation</a>`,
})
export class SousMenuSemis {
  /** Sous-menu affiché : « semis » ou « pollinisation » */
  readonly actif = input<'semis' | 'pollinisation'>('semis');
}
