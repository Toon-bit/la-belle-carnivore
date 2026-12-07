/* ecrans/tourbieres/fiche-tourbiere.ts — fiche d'une tourbière (#/tourbieres/ID)
   Bouton « Ajouter une photo » et grille des photos datées, de la plus récente
   à la plus ancienne, pour voir la tourbière évoluer ; puis la liste des plantes
   de la collection qui y sont (choisies dans Modifier), chacune ouvrant sa fiche. */
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Entete } from '../../partage/entete';
import { IcoAppareil, IcoChevron, IcoFeuille } from '../../partage/icones';
import { Mini } from '../../partage/mini';
import { NomBotanique } from '../../partage/nom-botanique';
import { Separateur } from '../../partage/separateur';
import { dateCourte } from '../../outils/dates';
import { dateDePhoto, photosDe, plantesDe } from '../../outils/fiches';
import { comparateurFrancais, nomComplet } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { PhotosService } from '../../services/photos.service';
import { ToastService } from '../../services/toast.service';
import { VisionneuseService } from '../../services/visionneuse.service';

@Component({
  selector: 'lbc-fiche-tourbiere',
  imports: [RouterLink, Entete, IcoAppareil, IcoChevron, IcoFeuille, Mini, NomBotanique, Separateur],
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
  protected readonly tourbiere = computed(() => this.donnees.tourbieres().find(candidate => candidate.id === this.id()) || null, { equal: () => false });
  protected readonly sousTitre = computed(() => {
    const tourbiere = this.tourbiere();
    if (!tourbiere) return '';
    const photos = photosDe(tourbiere);
    const premiere = photos.length ? dateDePhoto(tourbiere, photos[0]) : '';
    return photos.length ? `${photos.length} photo${photos.length > 1 ? 's' : ''}${premiere ? ` depuis le ${dateCourte(premiere)}` : ''}` : 'tourbière';
  });

  /** Plantes de la collection qui sont dans la tourbière, par ordre alphabétique */
  protected readonly plantes = computed(() => {
    const tourbiere = this.tourbiere();
    if (!tourbiere) return [];
    const ids = new Set(plantesDe(tourbiere));
    return this.donnees.plantes().filter(plante => ids.has(plante.id))
      .sort((planteA, planteB) => comparateurFrancais.compare(nomComplet(planteA), nomComplet(planteB)))
      .map(plante => ({ id: plante.id, photo: photosDe(plante)[0], genre: plante.genre || '', nom: plante.nom, sous: plante.groupe && plante.groupe !== plante.nom ? plante.groupe : '' }));
  });

  /** Grille du suivi photo (null tant qu'elle n'est pas chargée) */
  protected readonly suivi = signal<{ rang: number; url: string; date: string }[] | null>(null);
  protected readonly indisponible = signal(false);
  private urls: (string | null)[] = [];

  constructor() {
    effect(() => { const tourbiere = this.tourbiere(); if (tourbiere) untracked(() => this.chargerSuivi()); });
    inject(DestroyRef).onDestroy(() => this.photos.liberer(this.urls));
  }

  /* Photos de la plus récente à la plus ancienne, chacune avec sa date */
  async chargerSuivi(): Promise<void> {
    const tourbiere = this.tourbiere();
    if (!tourbiere) return;
    const ids = photosDe(tourbiere);
    try {
      const urls = await this.photos.urls(ids);
      this.photos.liberer(this.urls);
      this.urls = urls;
    } catch (erreur) { this.indisponible.set(true); return; }
    this.suivi.set(ids.map((id, rang) => rang).reverse().filter(rang => this.urls[rang]).map(rang => {
      const date = dateDePhoto(tourbiere, ids[rang]);
      return { rang, url: this.urls[rang] as string, date: date ? dateCourte(date) : '' };
    }));
  }

  // Photos choisies : sans « capture », l'iPhone propose lui-même Prendre une photo / Photothèque / Fichiers
  async choisir(evenement: Event): Promise<void> {
    const tourbiere = this.tourbiere();
    const champ = evenement.target as HTMLInputElement;
    const fichiers = [...(champ.files || [])];
    champ.value = '';
    if (!tourbiere || !fichiers.length) return;
    this.toast.afficher(fichiers.length > 1 ? `Ajout de ${fichiers.length} photos…` : 'Ajout de la photo…');
    const nombreAjoutees = await this.photos.ajouter(tourbiere, fichiers, true, message => this.toast.afficher(message));
    if (!nombreAjoutees) return;
    this.donnees.sauverTourbieres();
    this.toast.afficher(nombreAjoutees > 1 ? `${nombreAjoutees} photos ajoutées` : 'Photo ajoutée');
  }

  ouvrir(rang: number): void {
    const tourbiere = this.tourbiere();
    if (tourbiere) this.visionneuse.ouvrir({ fiche: tourbiere, sorte: 'tourbiere', depart: rang, urls: this.urls, dates: true, apres: () => this.chargerSuivi() });
  }
}
