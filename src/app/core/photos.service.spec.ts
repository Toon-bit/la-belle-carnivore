/* Tests du service des photos. La base IndexedDB du navigateur est remplacée par une
   base en mémoire (jsdom n'en a pas) ; la réduction des images (canvas) n'est pas testée ici. */
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_AVANT_IMPORT, CLE_SEMIS_AVANT_IMPORT } from './constantes';
import { DonneesService } from './donnees.service';
import { Plante, Semis } from './modeles';
import { PhotosService } from './photos.service';

/** Base « lbc-photos » en mémoire : même fonctionnement asynchrone que IndexedDB, pour ce que le service utilise */
function baseEnMemoire(contenu: Map<string, Blob>): unknown {
  const reponse = (resultat: unknown): { result: unknown } => ({ result: resultat });
  const magasin = {
    get: (cle: string) => reponse(contenu.get(cle)),
    put: (image: Blob, cle: string) => { contenu.set(cle, image); return reponse(cle); },
    delete: (cle: string) => { contenu.delete(cle); return reponse(undefined); },
    getAllKeys: () => reponse([...contenu.keys()]),
  };
  const base = {
    transaction: () => {
      const transaction: { objectStore: () => typeof magasin; oncomplete: (() => void) | null; onerror: (() => void) | null } = { objectStore: () => magasin, oncomplete: null, onerror: null };
      setTimeout(() => transaction.oncomplete?.());
      return transaction;
    },
  };
  return {
    open: () => {
      const demande: { result: typeof base; onsuccess: (() => void) | null; onerror: (() => void) | null; onupgradeneeded: (() => void) | null } = { result: base, onsuccess: null, onerror: null, onupgradeneeded: null };
      setTimeout(() => demande.onsuccess?.());
      return demande;
    },
  };
}

let images: Map<string, Blob>;
let photos: PhotosService;
let donnees: DonneesService;
const image = (nom: string): Blob => new Blob([nom], { type: 'image/jpeg' });

beforeEach(() => {
  localStorage.clear();
  images = new Map();
  vi.stubGlobal('indexedDB', baseEnMemoire(images));
  URL.createObjectURL = vi.fn((objet: Blob | MediaSource) => `blob:${objet instanceof Blob ? objet.size : 0}`);
  photos = TestBed.inject(PhotosService);
  donnees = TestBed.inject(DonneesService);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe('PhotosService.nettoyer', () => {
  it('nettoyer efface les images et miniatures qui ne sont rattachées à aucune fiche', async () => {
    for (const id of ['ph1', 'ph1-m', 'ph2', 'ph2-m', 'ph3', 'ph4-m']) images.set(id, image(id));
    donnees.plantes.set([{ id: 'P001', nom: 'a', photos: ['ph1'] }]);
    await photos.nettoyer();
    expect([...images.keys()]).toEqual(['ph1', 'ph1-m']);
  });

  it('nettoyer garde les photos des semis et des tourbières', async () => {
    for (const id of ['ph1', 'ph2', 'ph3']) images.set(id, image(id));
    donnees.semis.set([{ id: 'S001', nom: 'a', photos: ['ph1'] }]);
    donnees.tourbieres.set([{ id: 'T001', nom: 'b', photos: ['ph2'] }]);
    await photos.nettoyer();
    expect([...images.keys()]).toEqual(['ph1', 'ph2']);
  });

  it('nettoyer garde les photos de la copie d’avant import, même écrites en texte « a|b »', async () => {
    for (const id of ['ph1', 'ph2', 'ph3', 'ph4']) images.set(id, image(id));
    localStorage.setItem(CLE_AVANT_IMPORT, JSON.stringify([{ id: 'P001', nom: 'a', photos: 'ph1|ph2' }]));
    localStorage.setItem(CLE_SEMIS_AVANT_IMPORT, JSON.stringify([{ id: 'S001', nom: 'a', photos: ['ph3'] }]));
    await photos.nettoyer();
    expect([...images.keys()]).toEqual(['ph1', 'ph2', 'ph3']);
  });

  it('nettoyer avec une copie d’avant import illisible garde les photos des fiches et efface les autres', async () => {
    for (const id of ['ph1', 'ph2']) images.set(id, image(id));
    localStorage.setItem(CLE_AVANT_IMPORT, '{pas du JSON');
    donnees.plantes.set([{ id: 'P001', nom: 'a', photos: ['ph1'] }]);
    await photos.nettoyer();
    expect([...images.keys()]).toEqual(['ph1']);
  });
});

describe('PhotosService.ajouter', () => {
  const fichier = (nom: string, date: string): File => new File([nom], `${nom}.png`, { lastModified: new Date(`${date}T12:00:00`).getTime() });
  beforeEach(() => vi.spyOn(photos, 'enregistrer').mockImplementation(async (id, source) => { images.set(id, source); }));

  it('ajouter met les nouvelles photos après les anciennes, avec leur date, sans modifier la fiche reçue', async () => {
    const fiche: Plante = { id: 'P001', nom: 'a', photos: ['ph0'] };
    const resultat = await photos.ajouter(fiche, [fichier('b', '2026-05-02'), fichier('c', '2026-05-01')], false, () => undefined);
    expect(resultat.nombreAjoutees).toBe(2);
    const [ancienne, idB, idC] = resultat.fiche.photos ?? [];
    expect(ancienne).toBe('ph0');
    expect(resultat.fiche.datesPhotos).toEqual({ [idB]: '2026-05-02', [idC]: '2026-05-01' });
    expect(fiche).toEqual({ id: 'P001', nom: 'a', photos: ['ph0'] });
  });

  it('ajouter avec tri par date range toutes les photos de la plus ancienne à la plus récente', async () => {
    const fiche: Semis = { id: 'S001', nom: 'a', photos: ['ph0'], datesPhotos: { ph0: '2026-05-10' } };
    const resultat = await photos.ajouter(fiche, [fichier('b', '2026-05-20'), fichier('c', '2026-05-01')], true, () => undefined);
    const dates = resultat.fiche.datesPhotos ?? {};
    expect((resultat.fiche.photos ?? []).map(id => dates[id])).toEqual(['2026-05-01', '2026-05-10', '2026-05-20']);
  });

  it('ajouter signale une photo qui n’a pas pu être enregistrée et garde les autres', async () => {
    vi.spyOn(photos, 'enregistrer').mockImplementationOnce(async () => { throw new Error('image illisible'); });
    const messages: string[] = [];
    const resultat = await photos.ajouter<Plante>({ id: 'P001', nom: 'a' }, [fichier('b', '2026-05-02'), fichier('c', '2026-05-01')], false, message => messages.push(message));
    expect(messages).toEqual(['Photo non ajoutée : image illisible']);
    expect(resultat.nombreAjoutees).toBe(1);
  });

  it('ajouter sans aucune photo enregistrée rend la fiche reçue telle quelle', async () => {
    vi.spyOn(photos, 'enregistrer').mockImplementationOnce(async () => { throw new Error('image illisible'); });
    const fiche: Plante = { id: 'P001', nom: 'a' };
    const resultat = await photos.ajouter(fiche, [fichier('b', '2026-05-02')], false, () => undefined);
    expect(resultat).toEqual({ fiche, nombreAjoutees: 0 });
    expect(resultat.fiche).toBe(fiche);
  });
});

describe('PhotosService.urlMini et urls', () => {
  it('urlMini rend l’adresse de la miniature enregistrée', async () => {
    images.set('ph1-m', image('mini'));
    expect(await photos.urlMini('ph1')).toBe('blob:4');
  });

  it('urlMini d’une photo absente rend null', async () => {
    expect(await photos.urlMini('ph9')).toBeNull();
  });

  it('urlMini demandée deux fois ne relit pas la base', async () => {
    images.set('ph1-m', image('mini'));
    const lire = vi.spyOn(photos, 'lire');
    await photos.urlMini('ph1');
    await photos.urlMini('ph1');
    expect(lire).toHaveBeenCalledTimes(1);
  });

  it('urls rend une adresse par photo, et null pour une photo introuvable', async () => {
    images.set('ph1', image('grande'));
    expect(await photos.urls(['ph1', 'ph9'])).toEqual(['blob:6', null]);
  });
});
