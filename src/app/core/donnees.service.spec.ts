/* Tests du chargement des données au lancement : les colonnes « liste » (photos, dates de
   semis, plantes d'une tourbière) sont lues aussi bien en liste qu'en texte « a|b »
   (données enregistrées par une ancienne version), et ressortent « a|b » dans l'export. */
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_PLANTES, CLE_SEMIS, CLE_TOURBIERES } from './constantes';
import { versCSV, versCSVSemis, versCSVTourbieres } from '../sauvegarde/shared/csv';
import { datesDe, photosDe, plantesDe } from '../shared/fiches';
import { DonneesService } from './donnees.service';

// Ligne de données d'un CSV exporté (la première après les titres)
const premiereLigne = (csv: string): string => csv.split('\r\n')[1];

async function charger(enregistrees: Record<string, unknown[]>): Promise<DonneesService> {
  for (const [cle, liste] of Object.entries(enregistrees)) localStorage.setItem(cle, JSON.stringify(liste));
  const donnees = TestBed.inject(DonneesService);
  await donnees.charger();
  return donnees;
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
});
afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe('DonneesService.charger, colonnes « liste »', () => {
  it('photos enregistrées en liste ou en texte « a|b » sont lues comme une liste', async () => {
    const donnees = await charger({ [CLE_PLANTES]: [{ id: 'P001', nom: 'a', photos: ['ph1', 'ph2'] }, { id: 'P002', nom: 'b', photos: 'ph3|ph4' }, { id: 'P003', nom: 'c' }] });
    expect(donnees.plantes().map(photosDe)).toEqual([['ph1', 'ph2'], ['ph3', 'ph4'], []]);
    expect(versCSV(donnees.plantes()).split('\r\n')[2].endsWith(',photos/ph3.jpg|photos/ph4.jpg')).toBe(true);
  });

  it('dates de semis enregistrées en liste ou en texte sont lues triées, sans doublon', async () => {
    const donnees = await charger({ [CLE_SEMIS]: [{ id: 'S001', nom: 'a', dates: ['2026-05-01', '2026-03-01'] }, { id: 'S002', nom: 'b', dates: '2026-05-01|2026-03-01|2026-05-01' }] });
    expect(donnees.semis().map(datesDe)).toEqual([['2026-03-01', '2026-05-01'], ['2026-03-01', '2026-05-01']]);
    expect(premiereLigne(versCSVSemis(donnees.semis())).split(',')[4]).toBe('2026-03-01|2026-05-01');
  });

  it('plantes d’une tourbière enregistrées en texte « P002|P001 » sont lues comme une liste et exportées « P002|P001 »', async () => {
    const donnees = await charger({ [CLE_TOURBIERES]: [{ id: 'T001', nom: 'Bac', plantes: 'P002|P001', photos: ['ph1'] }] });
    expect(plantesDe(donnees.tourbieres()[0])).toEqual(['P002', 'P001']);
    expect(premiereLigne(versCSVTourbieres(donnees.tourbieres()))).toBe('T001,Bac,,,P002|P001,photos/ph1.jpg');
  });
});

describe('DonneesService.retirer', () => {
  it('retirer enlève la fiche et enregistre, puis la fonction rendue la remet à sa place et enregistre', async () => {
    const donnees = await charger({ [CLE_SEMIS]: [{ id: 'S001', nom: 'a' }, { id: 'S002', nom: 'b' }, { id: 'S003', nom: 'c' }] });
    const remettre = donnees.retirer('semis', donnees.semis()[1]);
    const enregistres = (): string[] => JSON.parse(localStorage.getItem(CLE_SEMIS) || '[]').map((semis: { id: string }) => semis.id);
    expect(donnees.semis().map(semis => semis.id)).toEqual(['S001', 'S003']);
    expect(enregistres()).toEqual(['S001', 'S003']);
    remettre();
    expect(donnees.semis().map(semis => semis.id)).toEqual(['S001', 'S002', 'S003']);
    expect(enregistres()).toEqual(['S001', 'S002', 'S003']);
  });
});

describe('DonneesService.remplacer', () => {
  const ENREGISTREES = {
    [CLE_PLANTES]: [{ id: 'P001', nom: 'a' }, { id: 'P002', nom: 'b' }],
    [CLE_SEMIS]: [{ id: 'S001', nom: 'a' }, { id: 'S002', nom: 'b' }],
    [CLE_TOURBIERES]: [{ id: 'T001', nom: 'a' }, { id: 'T002', nom: 'b' }],
  };
  const enregistres = (cle: string): unknown => JSON.parse(localStorage.getItem(cle) || 'null');

  for (const [sorte, cle, id] of [['plantes', CLE_PLANTES, 'P002'], ['semis', CLE_SEMIS, 'S002'], ['tourbieres', CLE_TOURBIERES, 'T002']] as const) {
    it(`remplacer dans les ${sorte} met la nouvelle fiche à la place de celle de même identifiant, enregistre, et ne touche pas aux autres listes`, async () => {
      const donnees = await charger(ENREGISTREES);
      const autres = Object.keys(ENREGISTREES).filter(autreCle => autreCle !== cle);
      const autresAvant = autres.map(enregistres);
      donnees.remplacer(sorte, { id, nom: 'b modifié' });
      const attendue = [ENREGISTREES[cle][0], { id, nom: 'b modifié' }];
      expect(donnees.liste(sorte)()).toEqual(attendue);
      expect(enregistres(cle)).toEqual(attendue);
      expect(autres.map(enregistres)).toEqual(autresAvant);
    });
  }

  it('remplacer une fiche absente laisse la liste telle quelle', async () => {
    const donnees = await charger(ENREGISTREES);
    donnees.remplacer('semis', { id: 'S009', nom: 'z' });
    expect(donnees.semis()).toEqual(ENREGISTREES[CLE_SEMIS]);
  });
});
