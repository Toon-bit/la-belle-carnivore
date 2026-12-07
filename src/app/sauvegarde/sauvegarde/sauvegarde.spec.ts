/* Tests de l'écran Sauvegarde : résumé d'un fichier choisi avant import, erreurs de lecture,
   résumé d'un CSV de nouvelles plantes, et boutons qui lancent l'import. */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DonneesService } from '../../core/donnees.service';
import { SauvegardeService } from '../shared/sauvegarde.service';
import { creerZip } from '../shared/zip';
import { Sauvegarde } from './sauvegarde';

async function afficher(): Promise<{ fixture: ComponentFixture<Sauvegarde>; element: HTMLElement }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const donnees = TestBed.inject(DonneesService);
  donnees.plantes.set([{ id: 'P001', genre: 'Sarracenia', nom: 'flava', fournisseur: 'Carniflore' }, { id: 'P002', nom: 'b' }, { id: 'P003', nom: 'c' }]);
  donnees.journal.set([{ id: 'O001', plante: 'P001', nom: 'x', date: '2026-01-01' }]);
  const fixture = TestBed.createComponent(Sauvegarde);
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement };
}
async function choisirFichier(fixture: ComponentFixture<unknown>, champ: string, fichier: File): Promise<void> {
  const element = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`#${champ}`);
  if (!element) throw new Error(`Pas de champ ${champ}`);
  Object.defineProperty(element, 'files', { value: [fichier], configurable: true });
  element.dispatchEvent(new Event('change'));
  await new Promise(fin => setTimeout(fin, 20)); // (lecture du fichier)
  await fixture.whenStable();
}
const texte = (element: HTMLElement, selecteur: string): string => (element.querySelector(selecteur)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const encoder = (contenu: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(contenu);

beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

describe('Sauvegarde, import d’un fichier', () => {
  it('le résumé compte les fiches et les photos du fichier, range les graines dans les semis et dit ce qui sera remplacé', async () => {
    const { fixture, element } = await afficher();
    const zip = creerZip([
      { nom: 'collection.csv', donnees: encoder('id,nom,forme,photos\r\nP001,a,,photos/ph1.jpg\r\nP002,b,graines,\r\nP003,,,\r\n') },
      { nom: 'semis.csv', donnees: encoder('id,nom\r\nS001,c\r\n') },
      { nom: 'journal.csv', donnees: encoder('id,plante,nom,date\r\nO001,P001,a,2026-01-01\r\nO002,P001,a,2026-02-01\r\n') },
    ]);
    await choisirFichier(fixture, 'fichier', new File([zip], 'sauvegarde.zip'));
    expect(texte(element, '#import-resume .encart p')).toBe('sauvegarde.zip : 1 plante, 2 semis, 2 observations du journal, 1 photo. 1 ligne sans nom ignorée.');
    expect(texte(element, '#import-resume .encart p.petit')).toBe('Les 1 lot de graines iront dans Semis.');
    expect(texte(element, '#confirmer-import')).toBe('Remplacer les 3 plantes, les 0 semis et le journal (1 observation)');
  });

  it('un fichier sans colonne « nom » affiche l’erreur de lecture, sans résumé', async () => {
    const { fixture, element } = await afficher();
    await choisirFichier(fixture, 'fichier', new File(['id,genre\r\nP001,Drosera\r\n'], 'mauvais.csv'));
    expect(texte(element, '#import-resume .alerte')).not.toBe('');
    expect(element.querySelector('#import-resume .encart')).toBeNull();
  });

  it('« Ajouter à mes données » et « Remplacer » lancent l’import, une seule fois', async () => {
    const { fixture, element } = await afficher();
    const appliquer = vi.spyOn(TestBed.inject(SauvegardeService), 'appliquer').mockResolvedValue();
    await choisirFichier(fixture, 'fichier', new File(['id,nom\r\nP009,z\r\n'], 'plantes.csv'));
    element.querySelector<HTMLButtonElement>('#ajouter-import')?.click();
    element.querySelector<HTMLButtonElement>('#confirmer-import')?.click();
    expect(appliquer).toHaveBeenCalledTimes(1);
    expect(appliquer.mock.calls[0][1]).toBe(false);
  });
});

describe('Sauvegarde, nouvelles plantes', () => {
  it('le résumé liste les plantes à ajouter et celles déjà dans la collection', async () => {
    const { fixture, element } = await afficher();
    await choisirFichier(fixture, 'fichier-nouvelles', new File(['genre,nom,fournisseur\r\nDrosera,regia,Carniflore\r\nSarracenia,flava,Carniflore\r\n'], 'nouvelles.csv'));
    expect(texte(element, '#nouvelles-resume .encart p')).toBe('nouvelles.csv : 1 plante à ajouter.');
    expect([...element.querySelectorAll('#nouvelles-resume p.petit')].map(paragraphe => paragraphe.textContent?.trim())).toEqual(['Drosera regia', 'Déjà dans la collection, laissée de côté : Sarracenia flava']);
    expect(texte(element, '#ajouter-nouvelles')).toBe('Ajouter cette plante');
  });

  it('le bouton ajoute les nouvelles plantes', async () => {
    const { fixture, element } = await afficher();
    const ajouter = vi.spyOn(TestBed.inject(SauvegardeService), 'ajouterNouvellesPlantes').mockResolvedValue();
    await choisirFichier(fixture, 'fichier-nouvelles', new File(['genre,nom\r\nDrosera,regia\r\n'], 'nouvelles.csv'));
    element.querySelector<HTMLButtonElement>('#ajouter-nouvelles')?.click();
    expect(ajouter.mock.calls[0][0].map(plante => plante.nom)).toEqual(['regia']);
  });
});
