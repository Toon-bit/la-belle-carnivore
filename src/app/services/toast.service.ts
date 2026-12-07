/* services/toast.service.ts — petit message en bas de l'écran (ex. « Photo ajoutée »),
   avec un bouton facultatif (ex. « Annuler »). Affiché par app.html (#toast). */
import { Injectable, signal } from '@angular/core';
import { ActionToast } from '../modeles';

@Injectable({ providedIn: 'root' })
export class ToastService {
  /** Texte du message en cours */
  readonly message = signal('');
  /** Bouton du message (ou null) */
  readonly action = signal<ActionToast | null>(null);
  /** Vrai pendant que le message est visible (il s'efface tout seul) */
  readonly visible = signal(false);
  // Minuteur qui fait disparaître le message
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  // Affiche un message ; avec un bouton, il reste un peu plus longtemps (6 s au lieu de 2,6 s).
  afficher(message: string, action?: ActionToast): void {
    this.message.set(message);
    this.action.set(action || null);
    this.visible.set(true);
    clearTimeout(this.minuteur);
    this.minuteur = setTimeout(() => this.visible.set(false), action ? 6000 : 2600);
  }

  // Bouton du message touché : on cache le message puis on fait l'action.
  agir(): void {
    const action = this.action();
    this.visible.set(false);
    if (action) action.executer();
  }
}
