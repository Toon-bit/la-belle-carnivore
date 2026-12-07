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
  protected readonly confirmeSup = signal(false);
  private minuteurSup: ReturnType<typeof setTimeout> | undefined;

  protected readonly etat = this.service.etat;
  protected readonly ids = computed(() => { const e = this.etat(); return e ? photosDe(e.fiche) : []; });
  protected readonly nom = computed(() => { const e = this.etat(); return e ? nomComplet(e.fiche) : ''; });
  // Date de la photo affichée et « 2 / 5 »
  protected readonly position = computed(() => {
    const e = this.etat(), ids = this.ids(), i = this.courant();
    if (!e) return '';
    const d = dateDePhoto(e.fiche, ids[i]);
    return [d ? dateCourte(d) : '', ids.length > 1 ? `${i + 1} / ${ids.length}` : ''].filter(Boolean).join(' · ');
  });

  constructor() {
    // À l'ouverture : on se place sur la photo touchée
    effect(() => {
      const e = this.etat();
      if (!e) return;
      untracked(() => { this.courant.set(e.depart); this.confirmeSup.set(false); });
      afterNextRender(() => { const d = this.defile()?.nativeElement; if (d) d.scrollLeft = e.depart * d.clientWidth; }, { injector: this.injector });
    });
  }

  // La photo affichée change quand on fait glisser.
  defiler(): void {
    const d = this.defile()?.nativeElement;
    if (d) this.courant.set(Math.round(d.scrollLeft / d.clientWidth));
  }

  // Ferme la visionneuse, enregistre la fiche et redessine les photos de l'écran.
  private terminer(e: OuvertureVisionneuse): void {
    this.donnees.enregistrer(e.sorte);
    this.service.fermer();
    e.apres();
  }

  definirPrincipale(): void {
    const e = this.etat(), i = this.courant();
    if (!e || i === 0) return;
    const l = this.ids().slice(); const [ph] = l.splice(i, 1); l.unshift(ph);
    e.fiche.photos = l;
    this.terminer(e);
    this.toast.afficher('Photo principale choisie : elle apparaît dans la liste');
  }

  supprimer(): void {
    const e = this.etat();
    if (!e) return;
    if (!this.confirmeSup()) {
      this.confirmeSup.set(true);
      clearTimeout(this.minuteurSup);
      this.minuteurSup = setTimeout(() => this.confirmeSup.set(false), 4000);
      return;
    }
    const ids = this.ids(), i = this.courant(), retiree = ids[i];
    e.fiche.photos = ids.filter((_, j) => j !== i);
    if (!e.fiche.photos.length) delete e.fiche.photos;
    this.terminer(e);
    this.toast.afficher('Photo supprimée', { label: 'Annuler', executer: () => {
      const l = photosDe(e.fiche); l.splice(i, 0, retiree); e.fiche.photos = l;
      this.donnees.enregistrer(e.sorte);
      e.apres();
    } });
  }
}
