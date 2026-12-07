/* Tests de la fiche d'un cultivar du registre : mes plantes de ce cultivar, ou « Ajouter à ma collection ». */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CultivarBrut, Plante } from '../../core/modeles';
import { DonneesService } from '../../core/donnees.service';
import { FicheCultivar } from './fiche-cultivar';

const REGISTRE: CultivarBrut[] = [
  { genre: 'Sarracenia', cultivar: "'Bella'", annee: '2006', auteur: 'B.Rice', obtenteur: 'B.Rice' },
  { genre: 'Dionaea', cultivar: "'B52'" },
];

async function afficher(position: string, plantes: Plante[] = []): Promise<HTMLElement> {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(REGISTRE))));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.inject(DonneesService).plantes.set(plantes);
  const fixture: ComponentFixture<FicheCultivar> = TestBed.createComponent(FicheCultivar);
  fixture.componentRef.setInput('position', position);
  await fixture.whenStable();
  return fixture.nativeElement;
}

afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe('FicheCultivar', () => {
  it('un cultivar que j’ai montre mes plantes avec leur fournisseur, sans « Ajouter à ma collection »', async () => {
    const element = await afficher('0', [{ id: 'P004', genre: 'Sarracenia', nom: "'Bella'", fournisseur: 'Carniflore' }]);
    expect(element.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe("Sarracenia 'Bella'");
    expect(element.querySelector('a.ligne')?.getAttribute('href')).toBe('/plante/P004');
    expect(element.querySelector('.sous')?.textContent).toBe('Ma plante · Carniflore · P004');
    expect([...element.querySelectorAll('a.bouton')].map(lien => lien.textContent?.trim())).toEqual(['Ouvrir le registre en ligne']);
  });

  it('un cultivar que je n’ai pas propose de l’ajouter, avec son numéro', async () => {
    const element = await afficher('1');
    const ajouter = [...element.querySelectorAll('a.bouton')].find(lien => lien.textContent?.includes('Ajouter'));
    expect(ajouter?.getAttribute('href')).toBe('/nouvelle/1');
  });

  it('n’affiche que les champs remplis du registre', async () => {
    const element = await afficher('0');
    expect([...element.querySelectorAll('dt')].map(terme => terme.textContent?.trim())).toEqual(['Année', 'Obtenteur']);
  });

  it('un numéro inconnu dit que le cultivar n’existe pas', async () => {
    const element = await afficher('9');
    expect(element.querySelector('.vide')?.textContent).toBe('Ce cultivar n’existe pas.');
  });
});
