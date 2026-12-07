/* Tests de l'écran Pollinisation : ordre, résumé, nombre de semis et puces par statut. */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { DonneesService } from '../../core/donnees.service';
import { dateCourte } from '../../shared/dates';
import { ListePollinisations } from './liste-pollinisations';

async function afficher(): Promise<{ fixture: ComponentFixture<ListePollinisations>; element: HTMLElement }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const donnees = TestBed.inject(DonneesService);
  donnees.plantes.set([{ id: 'P001', genre: 'Sarracenia', nom: 'flava' }, { id: 'P002', genre: 'Sarracenia', nom: 'purpurea' }]);
  donnees.pollinisations.set([
    { id: 'X001', mere: 'P001', pere: 'P002', statut: 'graines récoltées', date: '2026-04-01', date_recolte: '2026-07-01' },
    { id: 'X002', mere: 'P002', pere: 'P001', date: '2026-05-01' },
    { id: 'X003', mere: 'P001', pere: 'P002', statut: 'prévue' },
  ]);
  donnees.semis.set([{ id: 'S001', nom: 'a', id_pollinisation: 'X001' }, { id: 'S002', nom: 'b', id_pollinisation: 'X001' }]);
  const fixture = TestBed.createComponent(ListePollinisations);
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement };
}
const textes = (element: HTMLElement, selecteur: string): string[] => [...element.querySelectorAll(selecteur)].map(trouve => (trouve.textContent ?? '').replace(/\s+/g, ' ').trim());
const fiches = (element: HTMLElement): string[] => [...element.querySelectorAll('a.ligne')].map(lien => lien.getAttribute('href') ?? '');

afterEach(() => TestBed.resetTestingModule());

describe('ListePollinisations', () => {
  it('range par date la plus récente (récolte, sinon pollinisation), sans date à la fin, et compte les semis', async () => {
    const { element } = await afficher();
    expect(fiches(element)).toEqual(['/semis/pollinisations/X001', '/semis/pollinisations/X002', '/semis/pollinisations/X003']);
    expect(textes(element, '.sous')).toEqual([`graines récoltées le ${dateCourte('2026-07-01')} · 2 semis`, `pollinisée le ${dateCourte('2026-05-01')}`, 'prévue']);
  });

  it('les puces comptent une pollinisation sans statut comme « réalisée », et filtrent la liste', async () => {
    const { fixture, element } = await afficher();
    expect(textes(element, '.puce')).toEqual(['Tous3', 'Prévue1', 'Réalisée1', 'Graines récoltées1', 'Échouée0']);
    const puce = [...element.querySelectorAll<HTMLButtonElement>('.puce')].find(bouton => bouton.textContent?.startsWith('Réalisée'));
    puce?.click();
    await fixture.whenStable();
    expect(fiches(element)).toEqual(['/semis/pollinisations/X002']);
  });

  it('un statut sans pollinisation le dit', async () => {
    const { fixture, element } = await afficher();
    [...element.querySelectorAll<HTMLButtonElement>('.puce')].find(bouton => bouton.textContent?.startsWith('Échouée'))?.click();
    await fixture.whenStable();
    expect(textes(element, '.vide')).toEqual(['Aucune pollinisation avec ce statut.']);
  });
});
