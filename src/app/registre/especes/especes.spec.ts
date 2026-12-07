/* Tests de l'écran Registre → Espèces : mes plantes rattachées à chaque espèce, puces et recherche. */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FichierEspeces } from '../../core/modeles';
import { DonneesService } from '../../core/donnees.service';
import { Especes } from './especes';

const FICHIER: FichierEspeces = {
  source: 'https://www.sarracenia.fr',
  especes: [
    { espece: 'flava', note: '', taxons: [{ nom: 'var. rubricorpora', description: 'urnes rouges' }, { nom: 'var. maxima', description: 'urnes vertes' }] },
    { espece: 'purpurea', note: 'Espèce rustique', taxons: [{ nom: 'ssp. venosa', description: 'trapue' }] },
  ],
};

async function afficher(): Promise<{ fixture: ComponentFixture<Especes>; element: HTMLElement }> {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(FICHIER))));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.inject(DonneesService).plantes.set([
    { id: 'P001', genre: 'Sarracenia', nom: "'Bella'", groupe: 'Flava' },
    { id: 'P002', genre: 'Sarracenia', nom: 'flava var. maxima' },
    { id: 'P003', genre: 'Drosera', nom: 'flava' },
  ]);
  const fixture = TestBed.createComponent(Especes);
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement };
}
const textes = (element: HTMLElement, selecteur: string): string[] => [...element.querySelectorAll(selecteur)].map(trouve => (trouve.textContent ?? '').replace(/\s+/g, ' ').trim());

afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe('Especes', () => {
  it('rattache à une espèce mes Sarracenia de ce groupe, ou dont le nom commence par l’espèce', async () => {
    const { element } = await afficher();
    expect(textes(element, '.groupe-titre')).toEqual(['Sarracenia flava 2', 'Sarracenia purpurea 1']);
    const liens = [...element.querySelectorAll('.possede-espece a')].map(lien => lien.getAttribute('href'));
    expect(liens).toEqual(['/plante/P001', '/plante/P002']);
  });

  it('la recherche ne garde que les taxons qui correspondent', async () => {
    const { fixture, element } = await afficher();
    const champ = element.querySelector<HTMLInputElement>('#q');
    if (!champ) throw new Error('Pas de recherche');
    champ.value = 'rouges';
    champ.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(textes(element, '.groupe-titre')).toEqual(['Sarracenia flava 2']);
    expect(element.querySelectorAll('.espece [lbc-champ]')).toHaveLength(1);
  });

  it('une puce d’espèce n’affiche que cette espèce', async () => {
    const { fixture, element } = await afficher();
    [...element.querySelectorAll<HTMLButtonElement>('.puce')].find(puce => puce.textContent?.trim() === 'purpurea')?.click();
    await fixture.whenStable();
    expect(textes(element, '.groupe-titre')).toEqual(['Sarracenia purpurea 1']);
  });
});
