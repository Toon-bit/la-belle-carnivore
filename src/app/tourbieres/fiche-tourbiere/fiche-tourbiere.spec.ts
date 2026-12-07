/* Tests de la fiche d'une tourbière (#/tourbieres/ID) : ajout de photos datées et
   suppression dans la visionneuse. Chaque modification est enregistrée et la grille
   du suivi photo se redessine. Les images (IndexedDB) sont simulées. */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Tourbiere } from '../../core/modeles';
import { CLE_TOURBIERES } from '../../core/constantes';
import { Visionneuse } from '../../shared/visionneuse/visionneuse';
import { DonneesService } from '../../core/donnees.service';
import { PhotosService } from '../../core/photos.service';
import { ToastService } from '../../core/toast.service';
import { FicheTourbiere } from './fiche-tourbiere';

async function afficher(tourbiere: Tourbiere): Promise<{ racine: HTMLElement; visionneuse: HTMLElement; donnees: DonneesService; stabiliser: () => Promise<void> }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const donnees = TestBed.inject(DonneesService);
  const photos = TestBed.inject(PhotosService);
  vi.spyOn(photos, 'urls').mockImplementation(async ids => ids.map(id => `blob:${id}`));
  vi.spyOn(photos, 'liberer').mockImplementation(() => undefined);
  vi.spyOn(photos, 'enregistrer').mockResolvedValue(undefined);
  donnees.tourbieres.set([tourbiere]);
  const fixture = TestBed.createComponent(FicheTourbiere);
  fixture.componentRef.setInput('id', tourbiere.id);
  const fixtureVisionneuse = TestBed.createComponent(Visionneuse);
  const stabiliser = async (): Promise<void> => { await fixture.whenStable(); await fixtureVisionneuse.whenStable(); };
  await stabiliser();
  return { racine: fixture.nativeElement, visionneuse: fixtureVisionneuse.nativeElement, donnees, stabiliser };
}

const texteDe = (element: Element | null): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
// Grille du suivi : de la plus récente à la plus ancienne, « adresse date »
const grille = (racine: HTMLElement): string[] => [...racine.querySelectorAll<HTMLButtonElement>('#suivi button.vignette')]
  .map(vignette => `${vignette.querySelector('img')?.getAttribute('src')} ${texteDe(vignette.querySelector('.badge-principale'))}`);
const sousTitre = (racine: HTMLElement): string => texteDe(racine.querySelector('.fiche-tete .capitales'));
const tourbieresEnregistrees = (): Tourbiere[] => JSON.parse(localStorage.getItem(CLE_TOURBIERES) || '[]');
const photoDu = (nom: string, jour: number): File => new File([''], nom, { type: 'image/jpeg', lastModified: new Date(2026, 4, jour, 12).getTime() });

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe('Fiche tourbière, suivi photo', () => {
  it('photos choisies sont ajoutées par date, enregistrées, et la grille se redessine', async () => {
    const { racine, donnees, stabiliser } = await afficher({ id: 'T001', nom: 'Bac', photos: ['phA'], datesPhotos: { phA: '2026-05-10' } });
    await vi.waitFor(async () => { await stabiliser(); expect(grille(racine)).toEqual(['blob:phA 10 mai 2026']); });
    const champ = racine.querySelector<HTMLInputElement>('#t-photo');
    if (!champ) throw new Error('Pas de champ de photo');
    Object.defineProperty(champ, 'files', { value: [photoDu('recente.jpg', 20), photoDu('ancienne.jpg', 2)], configurable: true });
    champ.dispatchEvent(new Event('change'));
    await vi.waitFor(async () => { await stabiliser(); expect(grille(racine)).toHaveLength(3); });
    const tourbiere = donnees.tourbieres()[0];
    const photos = Array.isArray(tourbiere.photos) ? tourbiere.photos : [];
    expect(photos.map(photo => tourbiere.datesPhotos?.[photo])).toEqual(['2026-05-02', '2026-05-10', '2026-05-20']);
    expect(tourbieresEnregistrees()).toEqual(donnees.tourbieres());
    expect(grille(racine)).toEqual([`blob:${photos[2]} 20 mai 2026`, 'blob:phA 10 mai 2026', `blob:${photos[0]} 2 mai 2026`]);
    expect(sousTitre(racine)).toBe('3 photos depuis le 2 mai 2026');
    expect(TestBed.inject(ToastService).message()).toBe('2 photos ajoutées');
  });

  it('photo supprimée dans la visionneuse quitte la grille, puis revient avec « Annuler »', async () => {
    const { racine, visionneuse, donnees, stabiliser } = await afficher({ id: 'T001', nom: 'Bac', photos: ['phA', 'phB'], datesPhotos: { phA: '2026-05-01', phB: '2026-05-02' } });
    await vi.waitFor(async () => { await stabiliser(); expect(grille(racine)).toHaveLength(2); });
    // (la plus récente est en premier dans la grille)
    racine.querySelector<HTMLButtonElement>('#suivi button.vignette')?.click();
    await stabiliser();
    visionneuse.querySelector<HTMLButtonElement>('#v-suppr')?.click();
    await stabiliser();
    visionneuse.querySelector<HTMLButtonElement>('#v-suppr')?.click();
    await vi.waitFor(async () => { await stabiliser(); expect(grille(racine)).toEqual(['blob:phA 1 mai 2026']); });
    expect(donnees.tourbieres()[0].photos).toEqual(['phA']);
    expect(tourbieresEnregistrees()).toEqual(donnees.tourbieres());
    expect(sousTitre(racine)).toBe('1 photo depuis le 1 mai 2026');

    TestBed.inject(ToastService).agir();
    await vi.waitFor(async () => { await stabiliser(); expect(grille(racine)).toEqual(['blob:phB 2 mai 2026', 'blob:phA 1 mai 2026']); });
    expect(donnees.tourbieres()[0].photos).toEqual(['phA', 'phB']);
    expect(tourbieresEnregistrees()).toEqual(donnees.tourbieres());
  });
});
