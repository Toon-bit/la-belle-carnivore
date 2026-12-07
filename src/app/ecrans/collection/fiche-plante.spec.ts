/* Tests de la fiche d'une plante (#/plante/ID) : ce qu'affichent les onglets Fiche et
   Culture selon les champs remplis, les champs repris du fournisseur et les conseils du genre. */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConseilGenre, Plante } from '../../modeles';
import { DonneesService } from '../../services/donnees.service';
import { FichePlante } from './fiche-plante';

const CONSEIL_SARRACENIA: ConseilGenre = {
  genre: 'Sarracenia', source: 'https://exemple.fr/sarracenia',
  croissance: 'Pousse : avril à septembre', dormance: 'Octobre à mars',
  exposition: 'Plein soleil', arrosage: 'Par le bas, eau de pluie', temperature: '-15 à 45 °C',
};

async function afficher(plante: Plante, conseils: ConseilGenre[] = []): Promise<{ racine: HTMLElement; ouvrirCulture: () => Promise<void> }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const donnees = TestBed.inject(DonneesService);
  donnees.plantes.set([plante]);
  donnees.conseils.set(conseils);
  const fixture = TestBed.createComponent(FichePlante);
  fixture.componentRef.setInput('id', plante.id);
  await fixture.whenStable();
  const racine = fixture.nativeElement as HTMLElement;
  return {
    racine,
    ouvrirCulture: async () => {
      racine.querySelector<HTMLButtonElement>('#onglet-culture')?.click();
      await fixture.whenStable();
    },
  };
}

const texteDe = (element: Element | null): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
// Une ligne « intitulé : valeur [❦] [repère] » par champ affiché
const lignes = (bloc: Element): string[] => [...bloc.querySelectorAll('[lbc-champ]')].map(champ =>
  [texteDe(champ.querySelector('dt')), texteDe(champ.querySelector('dd'))].join(' : '));
const sections = (racine: HTMLElement): { titre: string; lignes: string[] }[] =>
  [...racine.querySelectorAll('section.section')].map(section => ({ titre: texteDe(section.querySelector('h2')), lignes: lignes(section) }));
const legendes = (racine: HTMLElement): string[] => [...racine.querySelectorAll('.note-legende')].map(texteDe);

beforeEach(() => {
  // Le registre ICPS (chargé par la fiche) est vide dans ces tests
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
});
afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe('Fiche plante, onglet Fiche', () => {
  it('fiche plante remplie affiche les sections dans l’ordre de la fiche, sans les champs déjà dans le titre', async () => {
    const { racine } = await afficher({
      id: 'P001', genre: 'Sarracenia', nom: 'flava', groupe: 'flava', categorie: 'carnivore', type: 'x',
      fournisseur: 'Carniflore', canal: 'Site web', date_acquisition: '2024-05',
      icps_statut: 'sans objet', notes: 'Belle couleur', a_verifier: 'nom exact', url: 'https://www.carniflore.com/p',
      exposition: 'Soleil du matin',
    });
    expect(sections(racine)).toEqual([
      { titre: 'Acquisition', lignes: ['Fournisseur : Carniflore', 'Canal d’achat : Site web', 'Date d’achat : mai 2024'] },
      { titre: 'Liens et notes', lignes: ['Lien vendeur : carniflore.com', 'Notes : Belle couleur'] },
    ]);
    expect(texteDe(racine.querySelector('.alerte'))).toBe('À vérifier : nom exact');
  });

  it('fiche plante avec des champs repris du fournisseur les marque et affiche la légende', async () => {
    const { racine } = await afficher({
      id: 'P001', genre: 'Drosera', nom: 'capensis', fournisseur: 'Carniflore', notes: 'Facile',
      infos_completees: 'Complété le 29/11/2026 depuis la fiche fournisseur : notes, exposition', exposition: 'Soleil',
    });
    expect(sections(racine)).toEqual([
      { titre: 'Acquisition', lignes: ['Fournisseur : Carniflore'] },
      { titre: 'Liens et notes', lignes: ['Notes : Facile❦ fournisseur'] },
    ]);
    expect(legendes(racine)).toEqual(['❦ fournisseur : information reprise de la fiche du fournisseur le 29/11/2026, pas saisie par vous.']);
  });

  it('fiche plante sans champ repris du fournisseur affiche le texte libre des informations complétées', async () => {
    const { racine } = await afficher({ id: 'P001', genre: 'Drosera', nom: 'capensis', infos_completees: 'Complétée à la main', notes: 'x' });
    expect(legendes(racine)).toEqual(['Complétée à la main']);
  });

  it('fiche plante avec seulement un nom invite à compléter la fiche', async () => {
    const { racine } = await afficher({ id: 'P001', nom: 'inconnue' });
    expect(sections(racine)).toEqual([]);
    expect(texteDe(racine.querySelector('.vide'))).toBe('Seul le nom est renseigné. Touchez Modifier pour compléter la fiche.');
  });
});

describe('Fiche plante, onglet Culture', () => {
  it('culture mêle les valeurs de la plante et les conseils du genre, avec le repère du genre quand il diffère', async () => {
    const { racine, ouvrirCulture } = await afficher({
      id: 'P001', genre: 'Sarracenia', nom: 'flava', rusticite_c: '-5', exposition: 'Soleil du matin', temperature: '-15 à 45 °C',
      infos_completees: 'depuis la fiche fournisseur : exposition',
    }, [CONSEIL_SARRACENIA]);
    await ouvrirCulture();
    const culture = racine.querySelector('section.culture');
    expect(texteDe(culture?.querySelector('h2') ?? null)).toBe('Culture des Sarracenia');
    expect(culture ? lignes(culture) : []).toEqual([
      'Croissance : avril à septembre',
      'Dormance : Octobre à mars',
      'Exposition : Soleil du matin❦ fournisseur',
      'Arrosage : Par le bas, eau de pluie',
      'Rusticité : −5 °Cgenre : −15 °C',
      'Températures acceptées : -15 à 45 °C',
    ]);
    expect(texteDe(culture?.querySelector('p.petit') ?? null)).toContain('Conseils généraux pour le genre');
    expect(legendes(racine)).toEqual(['❦ fournisseur : information reprise de la fiche du fournisseur le 29/11/2026, pas saisie par vous.']);
  });

  it('culture d’une plante dont toutes les valeurs sont saisies n’affiche pas la mention des conseils du genre', async () => {
    const { racine, ouvrirCulture } = await afficher({ id: 'P001', genre: 'Drosera', nom: 'capensis', substrat: 'Tourbe', rusticite_c: '0' }, [CONSEIL_SARRACENIA]);
    await ouvrirCulture();
    const culture = racine.querySelector('section.culture');
    expect(culture ? lignes(culture) : []).toEqual(['Substrat : Tourbe', 'Rusticité : 0 °C']);
    expect(culture?.querySelector('p.petit') ?? null).toBeNull();
    expect(legendes(racine)).toEqual([]);
  });

  it('culture sans valeur ni conseil invite à en saisir', async () => {
    const { racine, ouvrirCulture } = await afficher({ id: 'P001', genre: 'Drosera', nom: 'capensis' });
    await ouvrirCulture();
    expect(texteDe(racine.querySelector('.vide'))).toBe('Pas d’indication de culture pour cette plante. Touchez Modifier pour en saisir.');
  });
});
