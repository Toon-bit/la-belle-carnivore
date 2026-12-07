/* Tests de la fiche d'une pollinisation (#/semis/pollinisations/ID) : le bouton qui fait
   passer à l'étape suivante enregistre la fiche et met l'écran à jour. */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Plante, Pollinisation } from '../../modeles';
import { CLE_POLLINISATIONS } from '../../outils/constantes';
import { DonneesService } from '../../services/donnees.service';
import { FichePollinisation } from './fiche-pollinisation';

const MERE: Plante = { id: 'P001', genre: 'Sarracenia', nom: 'flava' };
const PERE: Plante = { id: 'P002', genre: 'Sarracenia', nom: 'purpurea' };

async function afficher(pollinisation: Pollinisation): Promise<{ racine: HTMLElement; donnees: DonneesService; avancer: () => Promise<void> }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const donnees = TestBed.inject(DonneesService);
  donnees.plantes.set([MERE, PERE]);
  donnees.pollinisations.set([pollinisation]);
  const fixture = TestBed.createComponent(FichePollinisation);
  fixture.componentRef.setInput('id', pollinisation.id);
  await fixture.whenStable();
  const racine = fixture.nativeElement as HTMLElement;
  return {
    racine, donnees,
    avancer: async () => {
      racine.querySelector<HTMLButtonElement>('#avancer')?.click();
      await fixture.whenStable();
    },
  };
}

const statutAffiche = (racine: HTMLElement): string => racine.querySelector('.fiche-tete .capitales')?.textContent?.trim() ?? '';
const pollinisationsEnregistrees = (): Pollinisation[] => JSON.parse(localStorage.getItem(CLE_POLLINISATIONS) || '[]');

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 5, 15, 12));
});
afterEach(() => {
  vi.useRealTimers();
  TestBed.resetTestingModule();
});

describe('Fiche pollinisation, bouton de l’étape suivante', () => {
  it('pollinisation prévue touchée passe à « réalisée », datée du jour, enregistrée et affichée', async () => {
    const { racine, donnees, avancer } = await afficher({ id: 'X001', mere: 'P001', pere: 'P002', statut: 'prévue', date: '2026-06-01' });
    await avancer();
    const attendue = { id: 'X001', mere: 'P001', pere: 'P002', statut: 'réalisée', date: '2026-06-15' };
    expect(donnees.pollinisations()).toEqual([attendue]);
    expect(pollinisationsEnregistrees()).toEqual([attendue]);
    expect(statutAffiche(racine)).toBe('réalisée');
    expect(racine.querySelector('#avancer')?.textContent?.trim()).toBe('Graines récoltées');
  });

  it('pollinisation réalisée touchée passe à « graines récoltées » avec la date de récolte du jour', async () => {
    const { racine, donnees, avancer } = await afficher({ id: 'X001', mere: 'P001', pere: 'P002', statut: 'réalisée', date: '2026-05-01' });
    await avancer();
    expect(donnees.pollinisations()).toEqual([{ id: 'X001', mere: 'P001', pere: 'P002', statut: 'graines récoltées', date: '2026-05-01', date_recolte: '2026-06-15' }]);
    expect(pollinisationsEnregistrees()).toEqual(donnees.pollinisations());
    expect(statutAffiche(racine)).toBe('graines récoltées');
    expect(racine.querySelector('#avancer')).toBeNull();
  });

  it('pollinisation réalisée qui a déjà une date de récolte la garde', async () => {
    const { donnees, avancer } = await afficher({ id: 'X001', mere: 'P001', pere: 'P002', statut: 'réalisée', date_recolte: '2026-06-02' });
    await avancer();
    expect(donnees.pollinisations()[0].date_recolte).toBe('2026-06-02');
  });
});
