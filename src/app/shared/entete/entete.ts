/* shared/entete/entete.ts — barre du haut des écrans : <div lbc-entete …></div>
   À gauche : « ‹ Retour », ou « Annuler » si annuler est vrai (formulaires).
   Au milieu : le titre.
   À droite : lien « Modifier » (modifier = adresse de l'écran de modification) ou
   bouton « Enregistrer » (enregistrer = id du formulaire à envoyer) ; sinon un espace
   vide pour garder le titre centré. */
import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavigationService } from '../../core/navigation.service';

@Component({
  selector: 'div[lbc-entete]',
  imports: [RouterLink],
  host: { class: 'entete' },
  templateUrl: './entete.html',
})
export class Entete {
  protected readonly navigation = inject(NavigationService);
  readonly titre = input('');
  readonly annuler = input(false);
  readonly modifier = input<string | null>(null);
  readonly enregistrer = input<string | null>(null);
  /** Écran affiché par « Retour » quand il n'y a pas d'écran précédent */
  readonly retourDefaut = input('/');
  /** Bouton « Annuler » touché */
  readonly annule = output<void>();
}
