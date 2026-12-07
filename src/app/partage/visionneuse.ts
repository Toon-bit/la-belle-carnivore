/* partage/visionneuse.ts — photo en plein écran : date en haut, glisser pour passer
   à la suivante, boutons « Supprimer » et « Définir comme principale » (la miniature
   de la liste). Ouverte par VisionneuseService, dessinée dans app.html. */
import { Component, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild, Injector } from '@angular/core';
import { OuvertureVisionneuse } from '../modeles';
import { dateCourte } from '../outils/dates';
import { dateDePhoto, photosDe } from '../outils/fiches';
import { nomComplet } from '../outils/texte';
import { DonneesService } from '../services/donnees.service';
import { ToastService } from '../services/toast.service';
import { VisionneuseService } from '../services/visionneuse.service';
import { IcoEtoile } from './icones';

@Component({
  selector: 'lbc-visionneuse',
  imports: [IcoEtoile],
  templateUrl: './visionneuse.html',
  host: { '(document:keydown.escape)': 'service.fermer()' },
})
export class Visionneuse {
  protected readonly service = inject(VisionneuseService);
  private readonly donnees = inject(DonneesService);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);

  private readonly defile = viewChild<ElementRef<HTMLElement>>('defile');
  /** Position de la photo affichée */
  protected readonly courant = signal(0);
  /** Vrai après un premier toucher sur « Supprimer » (il faut confirmer) */
  protected readonly confirmeSuppression = signal(false);
  private minuteurSuppression: ReturnType<typeof setTimeout> | undefined;

  protected readonly etat = this.service.etat;
  protected readonly ids = computed(() => { const etat = this.etat(); return etat ? photosDe(etat.fiche) : []; });
  protected readonly nom = computed(() => { const etat = this.etat(); return etat ? nomComplet(etat.fiche) : ''; });
  // Date de la photo affichée et « 2 / 5 »
  protected readonly position = computed(() => {
    const etat = this.etat(), ids = this.ids(), rangCourant = this.courant();
    if (!etat) return '';
    const date = dateDePhoto(etat.fiche, ids[rangCourant]);
    return [date ? dateCourte(date) : '', ids.length > 1 ? `${rangCourant + 1} / ${ids.length}` : ''].filter(Boolean).join(' · ');
  });

  constructor() {
    // À l'ouverture : on se place sur la photo touchée
    effect(() => {
      const etat = this.etat();
      if (!etat) return;
      untracked(() => { this.courant.set(etat.depart); this.confirmeSuppression.set(false); });
      afterNextRender(() => { const defilement = this.defile()?.nativeElement; if (defilement) defilement.scrollLeft = etat.depart * defilement.clientWidth; }, { injector: this.injector });
    });
  }

  // La photo affichée change quand on fait glisser.
  defiler(): void {
    const defilement = this.defile()?.nativeElement;
    if (defilement) this.courant.set(Math.round(defilement.scrollLeft / defilement.clientWidth));
  }

  // Ferme la visionneuse, enregistre la fiche et redessine les photos de l'écran.
  private terminer(etat: OuvertureVisionneuse): void {
    this.donnees.enregistrer(etat.sorte);
    this.service.fermer();
    etat.apres();
  }

  definirPrincipale(): void {
    const etat = this.etat(), rangCourant = this.courant();
    if (!etat || rangCourant === 0) return;
    const ordre = this.ids().slice(); const [photo] = ordre.splice(rangCourant, 1); ordre.unshift(photo);
    etat.fiche.photos = ordre;
    this.terminer(etat);
    this.toast.afficher('Photo principale choisie : elle apparaît dans la liste');
  }

  supprimer(): void {
    const etat = this.etat();
    if (!etat) return;
    if (!this.confirmeSuppression()) {
      this.confirmeSuppression.set(true);
      clearTimeout(this.minuteurSuppression);
      this.minuteurSuppression = setTimeout(() => this.confirmeSuppression.set(false), 4000);
      return;
    }
    const ids = this.ids(), rangCourant = this.courant(), retiree = ids[rangCourant];
    etat.fiche.photos = ids.filter((photo, rang) => rang !== rangCourant);
    if (!etat.fiche.photos.length) delete etat.fiche.photos;
    this.terminer(etat);
    this.toast.afficher('Photo supprimée', { label: 'Annuler', executer: () => {
      const photos = photosDe(etat.fiche); photos.splice(rangCourant, 0, retiree); etat.fiche.photos = photos;
      this.donnees.enregistrer(etat.sorte);
      etat.apres();
    } });
  }
}
