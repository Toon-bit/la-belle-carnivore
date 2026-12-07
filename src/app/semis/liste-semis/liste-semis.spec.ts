/* Tests de l'écran Semis : ordre (dernier semis en premier), résumé des dates et recherche. */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { DonneesService } from '../../core/donnees.service';
import { dateCourte } from '../../shared/dates';
import { ListeSemis } from './liste-semis';

async function afficher(): Promise<{ fixture: ComponentFixture<ListeSemis>; element: HTMLElement }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.inject(DonneesService).semis.set([
    { id: 'S001', genre: 'Drosera', nom: 'capensis', dates: ['2026-03-01'] },
    { id: 'S002', genre: 'Sarracenia', nom: 'flava', code: 'F12', dates: ['2026-02-01', '2026-05-01'] },
    { id: 'S003', genre: 'Drosera', nom: 'aliciae' },
  ]);
  const fixture = TestBed.createComponent(ListeSemis);
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement };
}
const textes = (element: HTMLElement, selecteur: string): string[] => [...element.querySelectorAll(selecteur)].map(trouve => (trouve.textContent ?? '').replace(/\s+/g, ' ').trim());
const fiches = (element: HTMLElement): string[] => [...element.querySelectorAll('a.ligne')].map(lien => lien.getAttribute('href') ?? '');

afterEach(() => TestBed.resetTestingModule());

describe('ListeSemis', () => {
  it('met le semis le plus récent en premier, et ceux pas encore semés à la fin', async () => {
    const { element } = await afficher();
    expect(fiches(element)).toEqual(['/semis/S002', '/semis/S001', '/semis/S003']);
    expect(textes(element, '.sous')).toEqual([`2 semis · dernier le ${dateCourte('2026-05-01')}`, `semé le ${dateCourte('2026-03-01')}`, 'pas encore semé']);
    expect(textes(element, '.etiquette.code')).toEqual(['F12']);
  });

  it('la recherche trouve un semis par son code', async () => {
    const { fixture, element } = await afficher();
    const champ = element.querySelector<HTMLInputElement>('#q');
    if (!champ) throw new Error('Pas de recherche');
    champ.value = 'f12';
    champ.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fiches(element)).toEqual(['/semis/S002']);
  });
});
