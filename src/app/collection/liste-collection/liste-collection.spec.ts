/* Tests de l'écran Collection : regroupement par genre, tri, puces de filtre et recherche. */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { DonneesService } from '../../core/donnees.service';
import { ListeCollection } from './liste-collection';

async function afficher(): Promise<{ fixture: ComponentFixture<ListeCollection>; element: HTMLElement }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.inject(DonneesService).plantes.set([
    { id: 'P001', genre: 'Sarracenia', nom: 'purpurea', groupe: 'purpurea' },
    { id: 'P002', genre: 'Sarracenia', nom: "flava 'Maxima'", groupe: 'flava', fournisseur: 'Pépinière Été' },
    { id: 'P003', genre: 'Drosera', nom: 'capensis', icps_statut: 'enregistré' },
    { id: 'P004', genre: 'Nepenthes', nom: 'alata', forme: 'graines' },
    { id: 'P005', nom: 'sphaigne', categorie: 'accompagnement' },
  ]);
  const fixture = TestBed.createComponent(ListeCollection);
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement };
}
const textes = (element: HTMLElement, selecteur: string): string[] => [...element.querySelectorAll(selecteur)].map(trouve => (trouve.textContent ?? '').replace(/\s+/g, ' ').trim());
const fiches = (element: HTMLElement): string[] => [...element.querySelectorAll('a.ligne')].map(lien => lien.getAttribute('href') ?? '');
async function toucherPuce(fixture: ComponentFixture<unknown>, nom: string): Promise<void> {
  const puce = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.puce')].find(bouton => bouton.textContent?.startsWith(nom));
  if (!puce) throw new Error(`Pas de puce ${nom}`);
  puce.click();
  await fixture.whenStable();
}
async function chercher(fixture: ComponentFixture<unknown>, texte: string): Promise<void> {
  const champ = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#q');
  if (!champ) throw new Error('Pas de recherche');
  champ.value = texte;
  champ.dispatchEvent(new Event('input'));
  await fixture.whenStable();
}

afterEach(() => TestBed.resetTestingModule());

describe('ListeCollection', () => {
  it('range les plantes par nom complet (« sphaigne » après « Sarracenia flava »), regroupées par genre avec leur nombre', async () => {
    const { element } = await afficher();
    expect(textes(element, '.groupe-titre')).toEqual(['Drosera 1', 'Nepenthes 1', 'Sarracenia 2', 'Sans genre 1']);
    expect(fiches(element)).toEqual(['/plante/P003', '/plante/P004', '/plante/P002', '/plante/P001', '/plante/P005']);
    expect(textes(element, '#compteur')).toEqual(['5 plantes dans la collection']);
  });

  it('marque les graines et les cultivars ICPS, et montre l’espèce quand elle diffère du nom', async () => {
    const { element } = await afficher();
    expect(textes(element, '.etiquette')).toEqual(['ICPS', 'graines']);
    expect(textes(element, '.sous')).toEqual(['flava']);
  });

  it('les puces comptent les plantes de chaque groupe, et une puce touchée filtre la liste', async () => {
    const { fixture, element } = await afficher();
    expect(textes(element, '.puce')).toEqual(['Tous5', 'Sarracenia2', 'Drosera1', 'Pinguicula0', 'Dionaea0', 'Divers1', 'Accompagnement1']);
    await toucherPuce(fixture, 'Divers');
    expect(fiches(element)).toEqual(['/plante/P004']);
  });

  it('la recherche ignore accents et majuscules, et cherche aussi dans le fournisseur', async () => {
    const { fixture, element } = await afficher();
    await chercher(fixture, 'pepiniere ete');
    expect(fiches(element)).toEqual(['/plante/P002']);
  });

  it('une recherche sans résultat le dit', async () => {
    const { fixture, element } = await afficher();
    await chercher(fixture, 'introuvable');
    expect(textes(element, '.vide')).toEqual(['Aucune plante ne correspond.']);
  });
});
