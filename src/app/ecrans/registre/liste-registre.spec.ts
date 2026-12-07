/* Tests de l'écran Registre → Cultivars ICPS (#/registre) : ce qu'affiche la
   liste selon la recherche, la puce de genre et la case « Seulement ceux que j'ai ». */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CultivarBrut, Plante } from '../../core/modeles';
import { DonneesService } from '../../core/donnees.service';
import { ListeRegistre } from './liste-registre';

const REGISTRE: CultivarBrut[] = [
  { genre: 'Sarracenia', cultivar: "'Bella'", annee: '2006', auteur: 'B.Rice' },
  { genre: 'Drosera', cultivar: "'Albino'", annee: '1999', auteur: 'X.Y' },
  { genre: 'Sarracenia', cultivar: "'Adrian Slack'", annee: '1990', auteur: 'R.Hanrahan', commentaire: 'synonyme Kumquat' },
  { genre: 'Dionaea', cultivar: "'Bella'", auteur: 'Z.Z' },
  { genre: 'Pinguicula', cultivar: "'Weser'", annee: '1985' },
];

async function afficher(plantes: Plante[] = []): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.inject(DonneesService).plantes.set(plantes);
  const fixture = TestBed.createComponent(ListeRegistre);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}
const lignes = (racine: HTMLElement): string[] =>
  [...racine.querySelectorAll('#liste li .nom')].map(element => (element.textContent ?? '').replace(/\s+/g, ' ').trim());
const sousTitres = (racine: HTMLElement): string[] =>
  [...racine.querySelectorAll('#liste li .sous')].map(element => (element.textContent ?? '').trim());
async function stable(): Promise<void> { await new Promise(resultat => setTimeout(resultat)); }

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(structuredClone(REGISTRE)))));
  // jsdom ne sait pas faire défiler la page (restauration de la position de défilement)
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe('Registre → Cultivars ICPS', () => {
  it('liste tous les cultivars par ordre alphabétique du nom, puis par genre en cas d’égalité', async () => {
    const racine = await afficher();
    expect(lignes(racine)).toEqual([
      "Sarracenia 'Adrian Slack'",
      "Drosera 'Albino'",
      "Dionaea 'Bella'",
      "Sarracenia 'Bella'",
      "Pinguicula 'Weser'",
    ]);
  });

  it('affiche l’obtenteur et l’année sous chaque nom, quand ils sont connus', async () => {
    const racine = await afficher();
    expect(sousTitres(racine)).toEqual(['R.Hanrahan · 1990', 'X.Y · 1999', 'Z.Z', 'B.Rice · 2006', '1985']);
  });

  it('compte les cultivars affichés, le total et ceux de ma collection', async () => {
    const racine = await afficher([{ id: 'P001', genre: 'Sarracenia', nom: "'Bella'", icps_nom: "Sarracenia 'Bella'" }]);
    expect(racine.querySelector('#compteur')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('5 cultivars sur 5 · 1 dans ma collection');
  });

  it('avec la puce d’un genre, ne garde que les cultivars de ce genre', async () => {
    const racine = await afficher();
    const puce = [...racine.querySelectorAll<HTMLButtonElement>('.puce')].find(bouton => bouton.textContent?.startsWith('Sarracenia'));
    puce?.click();
    await stable();
    expect(lignes(racine)).toEqual(["Sarracenia 'Adrian Slack'", "Sarracenia 'Bella'"]);
  });

  it('cherche dans le genre, le nom, les remarques et l’obtenteur, sans tenir compte des accents ni des majuscules', async () => {
    const racine = await afficher();
    const champ = racine.querySelector<HTMLInputElement>('#q');
    for (const [recherche, attendu] of [
      ['KUMQUAT', ["Sarracenia 'Adrian Slack'"]],
      ['b.rice', ["Sarracenia 'Bella'"]],
      ['dionaéa', ["Dionaea 'Bella'"]],
    ] as const) {
      if (champ) { champ.value = recherche; champ.dispatchEvent(new Event('input')); }
      await stable();
      expect(lignes(racine)).toEqual(attendu);
    }
  });

  it('avec « Seulement ceux que j’ai », ne garde que les cultivars de ma collection, marqués d’une pastille', async () => {
    const racine = await afficher([{ id: 'P001', genre: 'Sarracenia', nom: "'Bella'", icps_nom: "Sarracenia 'Bella'" }]);
    expect(racine.querySelectorAll('#liste .pastille').length).toBe(1);
    const caseACocher = racine.querySelector<HTMLInputElement>('#possede');
    if (caseACocher) { caseACocher.checked = true; caseACocher.dispatchEvent(new Event('change')); }
    await stable();
    expect(lignes(racine)).toEqual(["Sarracenia 'Bella'"]);
  });
});
