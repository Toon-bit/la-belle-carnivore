/* shared/bande-photos/bande-photos.ts — bandeau de photos d'une fiche (plante ou semis), avec le
   bouton « Ajouter une photo ». Toucher une photo l'ouvre en plein écran (visionneuse).
   Photos datées (semis) : la date s'affiche sur chaque vignette ;
   sinon la première photo porte la mention « principale ». */
import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Fiche, IdPhoto, SorteFiche } from '../../core/modeles';
import { dateCourte } from '../dates';
import { dateDePhoto, photosDe } from '../fiches';
import { DonneesService } from '../../core/donnees.service';
import { PhotosService } from '../../core/photos.service';
import { ToastService } from '../../core/toast.service';
import { VisionneuseService } from '../../core/visionneuse.service';
import { IcoAppareil } from '../icones/icones';

/** Une vignette du bandeau */
interface Vignette { rang: number; url: string; etiquette: string; badge: string }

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
  /** Liste où remplacer la fiche après un ajout */
  readonly sorte = input<SorteFiche>('plantes');
  /** Photos datées, dans l'ordre chronologique (semis) */
  readonly dates = input(false);

  protected readonly vignettes = signal<Vignette[]>([]);
  protected readonly nombrePhotos = signal(0);
  /** Vrai si la base de photos est inaccessible sur cet appareil */
  protected readonly indisponible = signal(false);
  // Adresses temporaires des photos affichées, rendues en changeant d'écran.
  private urls: (string | null)[] = [];

  constructor() {
    effect(() => { this.fiche(); untracked(() => this.charger()); });
    inject(DestroyRef).onDestroy(() => this.photos.liberer(this.urls));
  }

  // (Re)dessine le bandeau à partir des photos de la fiche.
  private async charger(): Promise<void> {
    const fiche = this.fiche();
    const ids = photosDe(fiche);
    try {
      const urls = await this.photos.urls(ids);
      this.photos.liberer(this.urls);
      this.urls = urls;
    } catch (erreur) { this.indisponible.set(true); return; }
    const dateDe = (id: IdPhoto): string => dateDePhoto(fiche, id);
    // (les photos introuvables dans la base sont sautées)
    this.vignettes.set(ids.flatMap((id, rang) => {
      const url = this.urls[rang];
      if (!url) return [];
      return [this.dates()
        ? { rang, url, etiquette: `Voir la photo ${rang + 1}${dateDe(id) ? ` du ${dateCourte(dateDe(id))}` : ''}`, badge: dateDe(id) ? dateCourte(dateDe(id)) : '' }
        : { rang, url, etiquette: `Voir la photo ${rang + 1}${rang === 0 ? ', photo principale' : ''}`, badge: rang === 0 && ids.length > 1 ? 'principale' : '' }];
    }));
    this.nombrePhotos.set(ids.length);
  }

  // Photos choisies sur le téléphone (appareil photo, photothèque ou fichiers).
  async choisir(evenement: Event): Promise<void> {
    const champ = evenement.target as HTMLInputElement;
    const fichiers = [...(champ.files || [])];
    champ.value = '';
    if (!fichiers.length) return;
    this.toast.afficher(fichiers.length > 1 ? `Ajout de ${fichiers.length} photos…` : 'Ajout de la photo…');
    const { fiche, nombreAjoutees } = await this.photos.ajouter(this.fiche(), fichiers, this.dates(), message => this.toast.afficher(message));
    if (!nombreAjoutees) return;
    // (la fiche remplacée revient par l'entrée « fiche », et le bandeau se redessine)
    this.donnees.remplacer(this.sorte(), fiche);
    this.toast.afficher(nombreAjoutees > 1 ? `${nombreAjoutees} photos ajoutées` : 'Photo ajoutée');
  }

  // Photo touchée : plein écran.
  ouvrir(rang: number): void {
    this.visionneuse.ouvrir({ fiche: this.fiche(), sorte: this.sorte(), depart: rang, urls: this.urls, dates: this.dates() });
  }
}
