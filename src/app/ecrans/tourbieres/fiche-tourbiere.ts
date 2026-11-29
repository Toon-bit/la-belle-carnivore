/* ecrans/tourbieres/fiche-tourbiere.ts — fiche d'une tourbière (#/tourbieres/ID)
   Bouton « Ajouter une photo » et grille des photos datées, de la plus récente
   à la plus ancienne, pour voir la tourbière évoluer. */
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Entete } from '../../partage/entete';
import { IcoAppareil } from '../../partage/icones';
import { Separateur } from '../../partage/separateur';
import { dateCourte } from '../../outils/dates';
import { dateDePhoto, photosDe } from '../../outils/fiches';
import { DonneesService } from '../../services/donnees.service';
import { PhotosService } from '../../services/photos.service';
import { ToastService } from '../../services/toast.service';
import { VisionneuseService } from '../../services/visionneuse.service';

@Component({
  selector: 'lbc-fiche-tourbiere',
  imports: [Entete, IcoAppareil, Separateur],
  templateUrl: './fiche-tourbiere.html',
})
export class FicheTourbiere {
  private readonly donnees = inject(DonneesService);
  private readonly photos = inject(PhotosService);
  private readonly toast = inject(ToastService);
  private readonly visionneuse = inject(VisionneuseService);
  /** Identifiant de la tourbière, pris dans l'adresse */
  readonly id = input.required<string>();

  // (recalculée à chaque enregistrement, même si c'est la même fiche modifiée sur place)
  protected readonly tourbiere = computed(() => this.donnees.tourbieres().find(x => x.id === this.id()) || null, { equal: () => false });
  protected readonly sousTitre = computed(() => {
    const t = this.tourbiere();
    if (!t) return '';
    const ph = photosDe(t);
    const premiere = ph.length ? dateDePhoto(t, ph[0]) : '';
    return ph.length ? `${ph.length} photo${ph.length > 1 ? 's' : ''}${premiere ? ` depuis le ${dateCourte(premiere)}` : ''}` : 'tourbière';
  });

  /** Grille du suivi photo (null tant qu'elle n'est pas chargée) */
  protected readonly suivi = signal<{ i: number; url: string; date: string }[] | null>(null);
  protected readonly indisponible = signal(false);
  private urls: (string | null)[] = [];

  constructor() {
    effect(() => { const t = this.tourbiere(); if (t) untracked(() => this.chargerSuivi()); });
    inject(DestroyRef).onDestroy(() => this.photos.liberer(this.urls));
  }

  /* Photos de la plus récente à la plus ancienne, chacune avec sa date */
  async chargerSuivi(): Promise<void> {
    const t = this.tourbiere();
    if (!t) return;
    const ids = photosDe(t);
    try {
      const urls = await this.photos.urls(ids);
      this.photos.liberer(this.urls);
      this.urls = urls;
    } catch (e) { this.indisponible.set(true); return; }
    this.suivi.set(ids.map((id, i) => i).reverse().filter(i => this.urls[i]).map(i => {
      const d = dateDePhoto(t, ids[i]);
      return { i, url: this.urls[i] as string, date: d ? dateCourte(d) : '' };
    }));
  }

  // Photos choisies : sans « capture », l'iPhone propose lui-même Prendre une photo / Photothèque / Fichiers
  async choisir(e: Event): Promise<void> {
    const t = this.tourbiere();
    const champ = e.target as HTMLInputElement;
    const fichiers = [...(champ.files || [])];
    champ.value = '';
    if (!t || !fichiers.length) return;
    this.toast.afficher(fichiers.length > 1 ? `Ajout de ${fichiers.length} photos…` : 'Ajout de la photo…');
    const n = await this.photos.ajouter(t, fichiers, true, m => this.toast.afficher(m));
    if (!n) return;
    this.donnees.sauverTourb();
    this.toast.afficher(n > 1 ? `${n} photos ajoutées` : 'Photo ajoutée');
  }

  ouvrir(i: number): void {
    const t = this.tourbiere();
    if (t) this.visionneuse.ouvrir({ fiche: t, sorte: 'tourbiere', depart: i, urls: this.urls, dates: true, apres: () => this.chargerSuivi() });
  }
}
