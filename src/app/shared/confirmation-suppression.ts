/* Suppression en deux touchers : le premier demande confirmation, le second (dans les
   4 secondes) confirme. Utilisée par les formulaires, le journal et la visionneuse. */
import { signal } from '@angular/core';

const DELAI_CONFIRMATION = 4000;

export class ConfirmationSuppression {
  /** Vrai entre le premier toucher et la fin du délai : le bouton affiche « confirmer » */
  readonly demandee = signal(false);
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  /** À appeler à chaque toucher : vrai si c'est le second (on peut supprimer), sinon demande confirmation. */
  estConfirmee(): boolean {
    if (this.demandee()) return true;
    this.demandee.set(true);
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => this.demandee.set(false), DELAI_CONFIRMATION);
    return false;
  }

  /** Oublie un premier toucher (ex. on passe à une autre fiche). */
  oublier(): void {
    clearTimeout(this.minuteur);
    this.demandee.set(false);
  }
}
