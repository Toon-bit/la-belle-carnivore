/* partage/bande-photos.ts — bandeau de photos d'une fiche (plante ou semis), avec le
   bouton « Ajouter une photo ». Toucher une photo l'ouvre en plein écran (visionneuse).
   Photos datées (semis) : la date s'affiche sur chaque vignette ;
   sinon la première photo porte la mention « principale ». */
import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Fiche, IdPhoto, SorteFiche } from '../modeles';
import { dateCourte } from '../outils/dates';
import { dateDePhoto, photosDe } from '../outils/fiches';
import { DonneesService } from '../services/donnees.service';
import { PhotosService } from '../services/photos.service';
import { ToastService } from '../services/toast.service';
import { VisionneuseService } from '../services/visionneuse.service';
import { IcoAppareil } from './icones';

/** Une vignette du bandeau */
interface Vignette { i: number; url: string; etiquette: string; badge: string }

@Component({
  selector: 'lbc-bande-photos',
  imports: [IcoAppareil],
  templateUrl: './bande-photos.html',
})
export class BandePhotos {
  private readonly photos = inject(PhotosService);
  private readonly donnees = inject(DonneesService);
  private readonly toast = inject(ToastService);
  private readonly visionneuse = inject(VisionneuseService);

  /** La fiche dont on montre les photos */
  readonly fiche = input.required<Fiche>();
  /** Liste à enregistrer après un ajout */
  readonly sorte = input<SorteFiche>('plante');
  /** Photos datées, dans l'ordre chronologique (semis) */
  readonly dates = input(false);

  protected readonly vignettes = signal<Vignette[]>([]);
  protected readonly nbPhotos = signal(0);
  /** Vrai si la base de photos est inaccessible sur cet appareil */
  protected readonly indisponible = signal(false);
  // Adresses temporaires des photos affichées, rendues en changeant d'écran.
  private urls: (string | null)[] = [];

  constructor() {
    effect(() => { this.fiche(); untracked(() => this.charger()); });
    inject(DestroyRef).onDestroy(() => this.photos.liberer(this.urls));
  }

  // (Re)dessine le bandeau à partir des photos de la fiche.
  async charger(): Promise<void> {
    const p = this.fiche();
    const ids = photosDe(p);
    try {
      const urls = await this.photos.urls(ids);
      this.photos.liberer(this.urls);
      this.urls = urls;
    } catch (e) { this.indisponible.set(true); return; }
    const dateDe = (id: IdPhoto): string => dateDePhoto(p, id);
    // (les photos introuvables dans la base sont sautées)
    this.vignettes.set(ids.flatMap((id, i) => {
      const url = this.urls[i];
      if (!url) return [];
      return [this.dates()
        ? { i, url, etiquette: `Voir la photo ${i + 1}${dateDe(id) ? ` du ${dateCourte(dateDe(id))}` : ''}`, badge: dateDe(id) ? dateCourte(dateDe(id)) : '' }
        : { i, url, etiquette: `Voir la photo ${i + 1}${i === 0 ? ', photo principale' : ''}`, badge: i === 0 && ids.length > 1 ? 'principale' : '' }];
    }));
    this.nbPhotos.set(ids.length);
  }

  // Photos choisies sur le téléphone (appareil photo, photothèque ou fichiers).
  async choisir(e: Event): Promise<void> {
    const champ = e.target as HTMLInputElement;
    const fichiers = [...(champ.files || [])];
    champ.value = '';
    if (!fichiers.length) return;
    this.toast.afficher(fichiers.length > 1 ? `Ajout de ${fichiers.length} photos…` : 'Ajout de la photo…');
    const n = await this.photos.ajouter(this.fiche(), fichiers, this.dates(), m => this.toast.afficher(m));
    if (!n) return;
    this.donnees.enregistrer(this.sorte());
    await this.charger();
    this.toast.afficher(n > 1 ? `${n} photos ajoutées` : 'Photo ajoutée');
  }

  // Photo touchée : plein écran.
  ouvrir(i: number): void {
    this.visionneuse.ouvrir({ fiche: this.fiche(), sorte: this.sorte(), depart: i, urls: this.urls, dates: this.dates(), apres: () => this.charger() });
  }
}
