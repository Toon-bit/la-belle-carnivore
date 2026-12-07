/* =====================================================================
   services/photos.service.ts — photos des plantes, semis et tourbières
   =====================================================================
   Chaque fiche garde la liste de ses photos dans fiche.photos (identifiants) ;
   les images elles-mêmes sont dans la base IndexedDB « lbc-photos » du
   navigateur (trop lourdes pour le localStorage), avec pour chacune une
   miniature de 160 px (identifiant + « -m »). Même base qu'avant Angular. */
import { Injectable, inject } from '@angular/core';
import { Fiche, IdPhoto } from '../modeles';
import { CLE_AVANT_IMPORT, CLE_SEMIS_AVANT_IMPORT, CLE_TOURBIERES_AVANT_IMPORT } from '../outils/constantes';
import { datePrise } from '../outils/dates';
import { normaliserPhotos, nouvelIdPhoto, photosDe } from '../outils/fiches';
import { DonneesService } from './donnees.service';

@Injectable({ providedIn: 'root' })
export class PhotosService {
  private readonly donnees = inject(DonneesService);
  private base: Promise<IDBDatabase> | null = null;
  // Miniatures (160 px) des listes, gardées en mémoire pour aller vite.
  private readonly minis = new Map<IdPhoto, Promise<string | null>>();

  /* ---------- Base de photos ---------- */
  // Ouvre (ou crée) la base de photos « lbc-photos » du navigateur.
  private ouvrir(): Promise<IDBDatabase> {
    if (!this.base) this.base = new Promise<IDBDatabase>((ok, ko) => {
      const demande = indexedDB.open('lbc-photos', 1);
      demande.onupgradeneeded = () => demande.result.createObjectStore('photos');
      demande.onsuccess = () => ok(demande.result);
      demande.onerror = () => ko(demande.error);
    });
    return this.base;
  }
  // Lit, écrit ou efface une photo dans la base.
  private async operation<T = unknown>(mode: IDBTransactionMode, action: (magasin: IDBObjectStore) => IDBRequest | void): Promise<T> {
    const base = await this.ouvrir();
    return new Promise<T>((ok, ko) => {
      const transaction = base.transaction('photos', mode);
      const requete = action(transaction.objectStore('photos'));
      transaction.oncomplete = () => ok((requete ? requete.result : undefined) as T);
      transaction.onerror = () => ko(transaction.error);
    });
  }
  lire(id: string): Promise<Blob | undefined> { return this.operation<Blob | undefined>('readonly', magasin => magasin.get(id)); }
  private ecrire(id: string, blob: Blob): Promise<unknown> { return this.operation('readwrite', magasin => magasin.put(blob, id)); }
  private effacer(id: string): Promise<unknown> { return this.operation('readwrite', magasin => magasin.delete(id)); }
  private cles(): Promise<string[]> { return this.operation<string[]>('readonly', magasin => magasin.getAllKeys()); }

  /* Réduit la photo (1600 px de côté au plus, JPEG) pour ménager la place sur le téléphone */
  private async reduire(fichier: Blob, max: number, qualite: number): Promise<Blob> {
    const url = URL.createObjectURL(fichier);
    try {
      const image = await new Promise<HTMLImageElement>((ok, ko) => { const element = new Image(); element.onload = () => ok(element); element.onerror = () => ko(new Error('image illisible')); element.src = url; });
      const echelle = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
      const toile = document.createElement('canvas');
      toile.width = Math.round(image.naturalWidth * echelle); toile.height = Math.round(image.naturalHeight * echelle);
      (toile.getContext('2d') as CanvasRenderingContext2D).drawImage(image, 0, 0, toile.width, toile.height);
      // (toBlob ne renvoie null que pour une image vide, ce qui ne peut pas arriver ici)
      return await new Promise<Blob>(ok => toile.toBlob(resultat => ok(resultat as Blob), 'image/jpeg', qualite));
    } finally { URL.revokeObjectURL(url); }
  }

  /* Enregistre une photo et sa miniature (160 px) pour la liste */
  async enregistrer(id: IdPhoto, source: Blob): Promise<void> {
    await this.ecrire(id, await this.reduire(source, 1600, 0.82));
    await this.ecrire(id + '-m', await this.reduire(source, 160, 0.75));
  }

  /* Enregistre des photos choisies sur le téléphone pour une fiche. Chaque photo reçoit sa date
     de prise de vue (EXIF, sinon date du fichier). Renvoie une copie de la fiche avec ses
     nouvelles photos (la fiche reçue n'est pas modifiée) et le nombre de photos ajoutées.
     triParDate : photos datées (semis, tourbières), rangées de la plus ancienne à la plus récente. */
  async ajouter<T extends Fiche>(fiche: T, fichiers: File[], triParDate: boolean, erreur: (message: string) => void): Promise<{ fiche: T; nombreAjoutees: number }> {
    const nouveaux: IdPhoto[] = [];
    let datesPhotos = fiche.datesPhotos;
    for (const fichier of fichiers) {
      try {
        const id = nouvelIdPhoto();
        await this.enregistrer(id, fichier);
        nouveaux.push(id);
        datesPhotos = { ...(datesPhotos || {}), [id]: await datePrise(fichier) };
      } catch (erreurPhoto) { erreur(`Photo non ajoutée : ${(erreurPhoto as Error).message}`); }
    }
    if (!nouveaux.length) return { fiche, nombreAjoutees: 0 };
    const dateDe = (id: IdPhoto): string => (datesPhotos || {})[id] || '';
    const liste = [...photosDe(fiche), ...nouveaux];
    if (triParDate) liste.sort((photoA, photoB) => dateDe(photoA).localeCompare(dateDe(photoB)));
    return { fiche: { ...fiche, photos: liste, datesPhotos }, nombreAjoutees: nouveaux.length };
  }

  /* Adresses affichables des photos en grand (une par photo, null si introuvable).
     À rendre avec liberer() quand l'écran ne les affiche plus. */
  async urls(ids: IdPhoto[]): Promise<(string | null)[]> {
    return Promise.all(ids.map(async id => {
      const photo = await this.lire(id);
      return photo ? URL.createObjectURL(photo) : null;
    }));
  }
  liberer(urls: (string | null)[]): void { urls.forEach(url => { if (url) URL.revokeObjectURL(url); }); }

  // Adresse de la miniature d'une photo (fabriquée à partir de la grande si elle manque).
  urlMini(id: IdPhoto): Promise<string | null> {
    if (!this.minis.has(id)) this.minis.set(id, (async () => {
      let miniature = await this.lire(id + '-m');
      if (!miniature) {
        const grande = await this.lire(id);
        if (!grande) return null;
        miniature = await this.reduire(grande, 160, 0.75);
        this.ecrire(id + '-m', miniature).catch(() => {});
      }
      return URL.createObjectURL(miniature);
    })().catch(() => null));
    return this.minis.get(id) as Promise<string | null>;
  }

  /* Supprime les images qui ne sont plus rattachées à aucune fiche (ni à la copie d'avant import) */
  async nettoyer(): Promise<void> {
    const donnees = this.donnees;
    const utiles = new Set<IdPhoto>([...donnees.plantes(), ...donnees.semis(), ...donnees.tourbieres()].flatMap(photosDe));
    for (const cle of [CLE_AVANT_IMPORT, CLE_SEMIS_AVANT_IMPORT, CLE_TOURBIERES_AVANT_IMPORT]) {
      try { JSON.parse(localStorage.getItem(cle) || '[]').forEach((fiche: Fiche) => photosDe(normaliserPhotos(fiche)).forEach(id => utiles.add(id))); } catch (erreur) { /* copie illisible */ }
    }
    for (const id of await this.cles()) if (!utiles.has(id.replace(/-m$/, ''))) await this.effacer(id);
  }
}
