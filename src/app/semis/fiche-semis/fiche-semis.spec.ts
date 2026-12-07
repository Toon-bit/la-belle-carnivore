/* Tests de la fiche d'un semis (#/semis/ID) : ajout d'une date de semis, ajout de photos
   datées et retouches dans la visionneuse. Chaque modification est enregistrée et
   l'écran se met à jour. Les images (IndexedDB) sont simulées. */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Semis } from '../../core/modeles';
import { CLE_SEMIS } from '../../core/constantes';
import { Visionneuse } from '../../shared/visionneuse/visionneuse';
import { DonneesService } from '../../core/donnees.service';
import { PhotosService } from '../../core/photos.service';
import { ToastService } from '../../core/toast.service';
import { FicheSemis } from './fiche-semis';

async function afficher(semis: Semis): Promise<{ racine: HTMLElement; visionneuse: HTMLElement; donnees: DonneesService; stabiliser: () => Promise<void> }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const donnees = TestBed.inject(DonneesService);
  const photos = TestBed.inject(PhotosService);
  vi.spyOn(photos, 'urls').mockImplementation(async ids => ids.map(id => `blob:${id}`));
  vi.spyOn(photos, 'liberer').mockImplementation(() => undefined);
  vi.spyOn(photos, 'enregistrer').mockResolvedValue(undefined);
  donnees.semis.set([semis]);
  const fixture = TestBed.createComponent(FicheSemis);
  fixture.componentRef.setInput('id', semis.id);
  const fixtureVisionneuse = TestBed.createComponent(Visionneuse);
  const stabiliser = async (): Promise<void> => { await fixture.whenStable(); await fixtureVisionneuse.whenStable(); };
  await stabiliser();
  return { racine: fixture.nativeElement, visionneuse: fixtureVisionneuse.nativeElement, donnees, stabiliser };
}

const texteDe = (element: Element | null): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
const datesAffichees = (racine: HTMLElement): string[] => [...racine.querySelectorAll('.dates-semis li')]
  .map(ligne => [...ligne.querySelectorAll('span')].map(texteDe).join(' · '));
const vignettes = (racine: HTMLElement): string[] => [...racine.querySelectorAll<HTMLButtonElement>('.bande-photos button.vignette')]
  .map(vignette => `${vignette.querySelector('img')?.getAttribute('src')} ${texteDe(vignette.querySelector('.badge-principale'))}`);
const semisEnregistres = (): Semis[] => JSON.parse(localStorage.getItem(CLE_SEMIS) || '[]');

function ajouterDate(racine: HTMLElement, date: string): void {
  const champ = racine.querySelector<HTMLInputElement>('#nouvelle-date');
  if (champ) champ.value = date;
  racine.querySelector('#ajout-date')?.dispatchEvent(new Event('submit', { cancelable: true }));
}
function choisirFichiers(racine: HTMLElement, fichiers: File[]): void {
  const champ = racine.querySelector<HTMLInputElement>('#photo-fichier');
  if (!champ) throw new Error('Pas de champ de photo');
  Object.defineProperty(champ, 'files', { value: fichiers, configurable: true });
  champ.dispatchEvent(new Event('change'));
}
const photoDu = (nom: string, jour: number): File => new File([''], nom, { type: 'image/jpeg', lastModified: new Date(2026, 4, jour, 12).getTime() });

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 5, 15, 12));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe('Fiche semis, ajout d’une date', () => {
  it('date nouvelle ajoutée est rangée parmi les autres, enregistrée et affichée', async () => {
    const { racine, donnees, stabiliser } = await afficher({ id: 'S001', nom: 'flava', dates: ['2026-03-01', '2026-05-01'] });
    ajouterDate(racine, '2026-04-01');
    await stabiliser();
    expect(donnees.semis()[0].dates).toEqual(['2026-03-01', '2026-04-01', '2026-05-01']);
    expect(semisEnregistres()).toEqual(donnees.semis());
    expect(datesAffichees(racine)).toEqual(['1 mars 2026 · 1er semis', '1 avril 2026 · 2e semis', '1 mai 2026 · 3e semis']);
    expect(TestBed.inject(ToastService).message()).toBe('Semis du 1 avr. 2026 ajouté');
  });

  it('date déjà notée ne change rien et le signale', async () => {
    const { racine, donnees, stabiliser } = await afficher({ id: 'S001', nom: 'flava', dates: ['2026-03-01'] });
    ajouterDate(racine, '2026-03-01');
    await stabiliser();
    expect(donnees.semis()).toEqual([{ id: 'S001', nom: 'flava', dates: ['2026-03-01'] }]);
    expect(localStorage.getItem(CLE_SEMIS)).toBeNull();
    expect(TestBed.inject(ToastService).message()).toBe('Cette date est déjà notée');
  });
});

describe('Fiche semis, photos', () => {
  it('photos choisies sont ajoutées avec leur date, rangées de la plus ancienne à la plus récente, enregistrées et affichées', async () => {
    const { racine, donnees, stabiliser } = await afficher({ id: 'S001', nom: 'flava', photos: ['phA'], datesPhotos: { phA: '2026-05-10' } });
    choisirFichiers(racine, [photoDu('recente.jpg', 20), photoDu('ancienne.jpg', 2)]);
    await vi.waitFor(async () => { await stabiliser(); expect(vignettes(racine)).toHaveLength(3); });
    const semis = donnees.semis()[0];
    const photos = Array.isArray(semis.photos) ? semis.photos : [];
    expect(photos).toHaveLength(3);
    expect(photos.map(photo => semis.datesPhotos?.[photo])).toEqual(['2026-05-02', '2026-05-10', '2026-05-20']);
    expect(semisEnregistres()).toEqual(donnees.semis());
    const badges = ['2 mai 2026', '10 mai 2026', '20 mai 2026'];
    expect(vignettes(racine)).toEqual(photos.map((photo, rang) => `blob:${photo} ${badges[rang]}`));
    expect(TestBed.inject(ToastService).message()).toBe('2 photos ajoutées');
  });

  it('photo supprimée dans la visionneuse disparaît de la fiche, puis revient à sa place avec « Annuler »', async () => {
    const { racine, visionneuse, donnees, stabiliser } = await afficher({ id: 'S001', nom: 'flava', photos: ['phA', 'phB', 'phC'], datesPhotos: { phA: '2026-05-01', phB: '2026-05-02', phC: '2026-05-03' } });
    await vi.waitFor(async () => { await stabiliser(); expect(vignettes(racine)).toHaveLength(3); });
    racine.querySelectorAll<HTMLButtonElement>('.bande-photos button.vignette')[1].click();
    await stabiliser();
    visionneuse.querySelector<HTMLButtonElement>('#v-suppr')?.click();
    await stabiliser();
    visionneuse.querySelector<HTMLButtonElement>('#v-suppr')?.click();
    await vi.waitFor(async () => { await stabiliser(); expect(vignettes(racine)).toEqual(['blob:phA 1 mai 2026', 'blob:phC 3 mai 2026']); });
    expect(donnees.semis()[0].photos).toEqual(['phA', 'phC']);
    expect(semisEnregistres()).toEqual(donnees.semis());
    expect(visionneuse.querySelector('.visionneuse')).toBeNull();

    TestBed.inject(ToastService).agir();
    await vi.waitFor(async () => { await stabiliser(); expect(vignettes(racine)).toHaveLength(3); });
    expect(donnees.semis()[0].photos).toEqual(['phA', 'phB', 'phC']);
    expect(semisEnregistres()).toEqual(donnees.semis());
  });

  it('dernière photo supprimée dans la visionneuse laisse la fiche sans photos', async () => {
    const { racine, visionneuse, donnees, stabiliser } = await afficher({ id: 'S001', nom: 'flava', photos: ['phA'], datesPhotos: { phA: '2026-05-01' } });
    await vi.waitFor(async () => { await stabiliser(); expect(vignettes(racine)).toHaveLength(1); });
    racine.querySelector<HTMLButtonElement>('.bande-photos button.vignette')?.click();
    await stabiliser();
    visionneuse.querySelector<HTMLButtonElement>('#v-suppr')?.click();
    await stabiliser();
    visionneuse.querySelector<HTMLButtonElement>('#v-suppr')?.click();
    await vi.waitFor(async () => { await stabiliser(); expect(vignettes(racine)).toEqual([]); });
    expect(donnees.semis()[0]).toEqual({ id: 'S001', nom: 'flava', datesPhotos: { phA: '2026-05-01' } });
    expect(semisEnregistres()).toEqual(donnees.semis());
  });
});
