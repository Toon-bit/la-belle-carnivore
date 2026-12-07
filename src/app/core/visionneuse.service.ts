/* core/visionneuse.service.ts — ouvre et ferme la visionneuse plein écran des photos.
   La visionneuse elle-même est dessinée par shared/visionneuse/visionneuse.ts, dans app.html. */
import { Injectable, signal } from '@angular/core';
import { OuvertureVisionneuse } from './modeles';

@Injectable({ providedIn: 'root' })
export class VisionneuseService {
  /** Photos affichées en plein écran (null quand la visionneuse est fermée) */
  readonly etat = signal<OuvertureVisionneuse | null>(null);

  ouvrir(ouverture: OuvertureVisionneuse): void {
    this.etat.set(ouverture);
    document.body.classList.add('sans-defilement');
  }
  fermer(): void {
    if (!this.etat()) return;
    this.etat.set(null);
    document.body.classList.remove('sans-defilement');
  }
}
