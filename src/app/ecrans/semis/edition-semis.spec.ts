/* Tests du formulaire « Nouveau semis » ouvert depuis une pollinisation
   (#/semis/nouveau/X001, bouton « Semer ces graines ») : enregistrer le semis fait
   passer la pollinisation à « graines récoltées ». */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Plante, Pollinisation, StatutPollinisation } from '../../modeles';
import { CLE_POLLINISATIONS } from '../../outils/constantes';
import { DonneesService } from '../../services/donnees.service';
import { EditionSemis } from './edition-semis';

/** Écran affiché après l'enregistrement (l'adresse suffit à ces tests) */
@Component({ template: '' })
class EcranSuivant {}

const MERE: Plante = { id: 'P001', genre: 'Sarracenia', nom: 'flava' };
const PERE: Plante = { id: 'P002', genre: 'Sarracenia', nom: 'purpurea' };

async function semerDepuis(pollinisation: Pollinisation): Promise<DonneesService> {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
  const donnees = TestBed.inject(DonneesService);
  donnees.plantes.set([MERE, PERE]);
  donnees.pollinisations.set([pollinisation]);
  const fixture = TestBed.createComponent(EditionSemis);
  fixture.componentRef.setInput('pollinisation', pollinisation.id);
  await fixture.whenStable();
  (fixture.nativeElement as HTMLElement).querySelector('#form-semis')?.dispatchEvent(new Event('submit', { cancelable: true }));
  await fixture.whenStable();
  return donnees;
}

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

describe('Nouveau semis depuis une pollinisation', () => {
  it('semis enregistré crée le semis relié à la pollinisation', async () => {
    const donnees = await semerDepuis({ id: 'X001', mere: 'P001', pere: 'P002', statut: 'réalisée' });
    expect(donnees.semis()).toEqual([{ id: 'S001', id_pollinisation: 'X001', genre: 'Sarracenia', nom: 'flava × purpurea', dates: ['2026-06-15'] }]);
  });

  for (const statut of ['prévue', 'réalisée', undefined] as const) {
    it(`pollinisation ${statut ?? 'sans statut'} passe à « graines récoltées », datée du jour, et est enregistrée`, async () => {
      const donnees = await semerDepuis({ id: 'X001', mere: 'P001', pere: 'P002', ...(statut ? { statut } : {}) });
      expect(donnees.pollinisations()).toEqual([{ id: 'X001', mere: 'P001', pere: 'P002', statut: 'graines récoltées', date_recolte: '2026-06-15' }]);
      expect(pollinisationsEnregistrees()).toEqual(donnees.pollinisations());
    });
  }

  it('pollinisation déjà récoltée garde sa date de récolte', async () => {
    const donnees = await semerDepuis({ id: 'X001', mere: 'P001', pere: 'P002', statut: 'réalisée', date_recolte: '2026-06-02' });
    expect(donnees.pollinisations()[0].date_recolte).toBe('2026-06-02');
  });

  for (const statut of ['graines récoltées', 'échouée'] satisfies StatutPollinisation[]) {
    it(`pollinisation ${statut} n’est pas modifiée`, async () => {
      const donnees = await semerDepuis({ id: 'X001', mere: 'P001', pere: 'P002', statut });
      expect(donnees.pollinisations()).toEqual([{ id: 'X001', mere: 'P001', pere: 'P002', statut }]);
      expect(localStorage.getItem(CLE_POLLINISATIONS)).toBeNull();
    });
  }
});
