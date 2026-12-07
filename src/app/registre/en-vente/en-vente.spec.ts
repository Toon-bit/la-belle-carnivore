/* Tests de l'écran Registre → En vente : étiquette « moins chère », « je l'ai », tris,
   disponibilité, puces par site et message d'erreur. */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FichierEnVente } from '../../core/modeles';
import { DonneesService } from '../../core/donnees.service';
import { EnVente } from './en-vente';

const FICHIER: FichierEnVente = {
  releve: '2026-12-02',
  offres: [
    { icps: "Sarracenia 'Bella'", nom: 'Bella adulte', site: 'Carniflore', taille: 'adulte', prix: 25, stock: true, url: 'https://a.fr/1' },
    { icps: "Sarracenia 'Bella'", nom: 'Bella', site: 'Ardèche Carnivores', taille: '', prix: 18, stock: true, url: 'https://b.fr/1' },
    { icps: "Sarracenia 'Bella'", nom: 'Bella petite', site: 'Carniflore', taille: 'petite', prix: 12, stock: false, url: 'https://a.fr/2' },
    { icps: "Sarracenia 'Adrian Slack'", nom: 'Adrian Slack', site: 'Carniflore', taille: '', prix: null, stock: true, url: 'https://a.fr/3' },
  ],
};

async function afficher(reponse: Response = new Response(JSON.stringify(FICHIER))): Promise<{ fixture: ComponentFixture<EnVente>; element: HTMLElement }> {
  vi.stubGlobal('fetch', vi.fn(async () => reponse));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.inject(DonneesService).plantes.set([{ id: 'P001', genre: 'Sarracenia', nom: "'Bella'" }]);
  const fixture = TestBed.createComponent(EnVente);
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement };
}
const textes = (element: HTMLElement, selecteur: string): string[] => [...element.querySelectorAll(selecteur)].map(trouve => (trouve.textContent ?? '').replace(/\s+/g, ' ').trim());
const liens = (element: HTMLElement): string[] => [...element.querySelectorAll('a.ligne')].map(lien => lien.getAttribute('href') ?? '');
async function choisir(fixture: ComponentFixture<unknown>, rang: number, valeur: string): Promise<void> {
  const liste = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLSelectElement>('.filtres select')[rang];
  liste.value = valeur;
  liste.dispatchEvent(new Event('change'));
  await fixture.whenStable();
}

afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe('EnVente', () => {
  it('par cultivar : groupes dans l’ordre alphabétique (sans l’apostrophe), en stock d’abord puis par prix, et « je l’ai »', async () => {
    const { element } = await afficher();
    expect(textes(element, '.groupe-titre')).toEqual(["Sarracenia 'Adrian Slack'1", "Sarracenia 'Bella'3je l’ai"]);
    expect(liens(element)).toEqual(['https://a.fr/3', 'https://b.fr/1', 'https://a.fr/1', 'https://a.fr/2']);
    expect(textes(element, '.compteur')).toEqual(['4 offres · 2 cultivars · 1 dans ma collection']);
  });

  it('« moins chère » marque l’offre en stock la moins chère de chaque cultivar, pas une offre en rupture ni sans prix', async () => {
    const { element } = await afficher();
    const marquees = [...element.querySelectorAll('.moins-chere')].map(etiquette => etiquette.closest('a')?.getAttribute('href'));
    expect(marquees).toEqual(['https://b.fr/1']);
  });

  it('les prix sont écrits en euros, ou « prix non affiché »', async () => {
    const { element } = await afficher();
    expect(textes(element, '.prix b').map(prix => prix.replace(/\s/g, ' '))).toEqual(['prix non affiché', '18 €', '25 €', '12 €']);
  });

  it('tri par prix : une seule liste, du moins cher au plus cher, sans prix à la fin', async () => {
    const { fixture, element } = await afficher();
    await choisir(fixture, 0, 'prix');
    expect(liens(element)).toEqual(['https://a.fr/2', 'https://b.fr/1', 'https://a.fr/1', 'https://a.fr/3']);
    expect(textes(element, '.groupe-titre')).toEqual([]);
  });

  it('tri par site : un groupe par site, dans l’ordre alphabétique', async () => {
    const { fixture, element } = await afficher();
    await choisir(fixture, 0, 'site');
    expect(textes(element, '.groupe-titre')).toEqual(['Ardèche Carnivores 1', 'Carniflore 3']);
  });

  it('« En stock » cache les offres en rupture, et une puce de site filtre la liste', async () => {
    const { fixture, element } = await afficher();
    await choisir(fixture, 1, 'stock');
    expect(liens(element)).not.toContain('https://a.fr/2');
    expect(textes(element, '.puce')).toEqual(['Tous4', 'Ardèche Carnivores1', 'Carniflore3']);
    [...element.querySelectorAll<HTMLButtonElement>('.puce')].find(puce => puce.textContent?.startsWith('Ardèche'))?.click();
    await fixture.whenStable();
    expect(liens(element)).toEqual(['https://b.fr/1']);
  });

  it('un fichier introuvable affiche un message d’erreur', async () => {
    const { element } = await afficher(new Response('', { status: 404 }));
    expect(textes(element, '.alerte')[0]).toContain('Impossible de lire les offres');
  });
});
