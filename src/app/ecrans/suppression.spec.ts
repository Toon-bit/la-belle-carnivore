/* Tests de la suppression d'une fiche dans les formulaires (plante, semis, tourbière,
   pollinisation) et dans le journal : il faut toucher « Supprimer » deux fois en moins de
   4 secondes ; la fiche disparaît alors de sa liste, et « Annuler » la remet à sa place.
   Puis le bouton « Annuler » des quatre formulaires (abandon des modifications). */
import { Component, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FichesParSorte, Plante, Sorte } from '../core/modeles';
import { CLE_JOURNAL, CLE_PLANTES, CLE_POLLINISATIONS, CLE_SEMIS, CLE_TOURBIERES } from '../core/constantes';
import { DonneesService } from '../core/donnees.service';
import { NavigationService } from '../core/navigation.service';
import { ToastService } from '../core/toast.service';
import { EditionPlante } from '../collection/edition-plante/edition-plante';
import { JournalPlante } from '../collection/fiche-plante/journal-plante';
import { EditionPollinisation } from '../semis/edition-pollinisation/edition-pollinisation';
import { EditionSemis } from '../semis/edition-semis/edition-semis';
import { EditionTourbiere } from '../tourbieres/edition-tourbiere/edition-tourbiere';

/** Écran affiché après la suppression (l'adresse suffit à ces tests) */
@Component({ template: '' })
class EcranSuivant {}

const PLANTES: Plante[] = [{ id: 'P001', genre: 'Drosera', nom: 'capensis' }, { id: 'P002', genre: 'Sarracenia', nom: 'flava' }, { id: 'P003', genre: 'Dionaea', nom: 'muscipula' }];
const ENREGISTREES: { [S in Sorte]: FichesParSorte[S][] } = {
  plantes: PLANTES,
  semis: [{ id: 'S001', nom: 'a' }, { id: 'S002', genre: 'Drosera', nom: 'capensis' }, { id: 'S003', nom: 'c' }],
  tourbieres: [{ id: 'T001', nom: 'a' }, { id: 'T002', nom: 'Bac' }, { id: 'T003', nom: 'c' }],
  journal: [{ id: 'O001', plante: 'P002', nom: 'x', date: '2026-01-01' }, { id: 'O002', plante: 'P002', nom: 'x', date: '2026-02-01' }, { id: 'O003', plante: 'P002', nom: 'x', date: '2026-03-01' }],
  pollinisations: [{ id: 'X001', mere: 'P001', pere: 'P002' }, { id: 'X002', mere: 'P002', pere: 'P003' }, { id: 'X003', mere: 'P003', pere: 'P001' }],
};
const TIROIR: Record<Sorte, string> = { plantes: CLE_PLANTES, semis: CLE_SEMIS, tourbieres: CLE_TOURBIERES, journal: CLE_JOURNAL, pollinisations: CLE_POLLINISATIONS };

interface Cas {
  ecran: string;
  sorte: Sorte;
  composant: Type<unknown>;
  // Prépare l'écran sur la 2ᵉ fiche de la liste
  preparer: (fixture: ComponentFixture<unknown>) => Promise<void>;
  supprimee: string;
  restauree: string;
  adresseApres: string;
  adresseRestauree: string | null;
}
const CAS: Cas[] = [
  { ecran: 'Modifier une plante', sorte: 'plantes', composant: EditionPlante, preparer: async fixture => { fixture.componentRef.setInput('id', 'P002'); },
    supprimee: 'Sarracenia flava supprimée', restauree: 'Plante restaurée', adresseApres: '/', adresseRestauree: '/plante/P002' },
  { ecran: 'Modifier un semis', sorte: 'semis', composant: EditionSemis, preparer: async fixture => { fixture.componentRef.setInput('id', 'S002'); },
    supprimee: 'Drosera capensis supprimé', restauree: 'Semis restauré', adresseApres: '/semis', adresseRestauree: '/semis/S002' },
  { ecran: 'Modifier une tourbière', sorte: 'tourbieres', composant: EditionTourbiere, preparer: async fixture => { fixture.componentRef.setInput('id', 'T002'); },
    supprimee: 'Bac supprimée', restauree: 'Tourbière restaurée', adresseApres: '/tourbieres', adresseRestauree: '/tourbieres/T002' },
  { ecran: 'Modifier une pollinisation', sorte: 'pollinisations', composant: EditionPollinisation, preparer: async fixture => { fixture.componentRef.setInput('id', 'X002'); },
    supprimee: 'Sarracenia flava × Dionaea muscipula supprimée', restauree: 'Pollinisation restaurée', adresseApres: '/semis/pollinisations', adresseRestauree: '/semis/pollinisations/X002' },
  { ecran: 'Journal d’une plante', sorte: 'journal', composant: JournalPlante,
    preparer: async fixture => {
      fixture.componentRef.setInput('plante', PLANTES[1]);
      await fixture.whenStable();
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.lien-btn')[1].click();
    },
    supprimee: 'Observation supprimée', restauree: 'Observation restaurée', adresseApres: '/', adresseRestauree: null },
];

async function afficher(cas: Cas): Promise<{ fixture: ComponentFixture<unknown>; donnees: DonneesService; bouton: () => HTMLButtonElement }> {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
  const donnees = TestBed.inject(DonneesService);
  for (const sorte of Object.keys(ENREGISTREES) as Sorte[]) localStorage.setItem(TIROIR[sorte], JSON.stringify(ENREGISTREES[sorte]));
  await donnees.charger();
  const fixture = TestBed.createComponent(cas.composant);
  await cas.preparer(fixture);
  await fixture.whenStable();
  const bouton = (): HTMLButtonElement => {
    const trouve = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')].find(element => /Supprimer|Toucher encore/.test(element.textContent ?? ''));
    if (!trouve) throw new Error('Pas de bouton Supprimer');
    return trouve;
  };
  return { fixture, donnees, bouton };
}
const identifiants = (liste: { id: string }[]): string[] => liste.map(fiche => fiche.id);
const enregistres = (sorte: Sorte): string[] => identifiants(JSON.parse(localStorage.getItem(TIROIR[sorte]) || '[]'));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  // (le journal fait défiler jusqu'au formulaire ouvert : jsdom ne sait pas défiler)
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe.each(CAS)('Supprimer depuis « $ecran »', cas => {
  it('premier toucher demande confirmation sans rien supprimer', async () => {
    const { fixture, donnees, bouton } = await afficher(cas);
    bouton().click();
    await fixture.whenStable();
    expect(bouton().textContent?.trim()).toMatch(/^Toucher encore pour confirmer la suppression$/);
    expect(bouton().classList.contains('danger')).toBe(false);
    expect(donnees.liste(cas.sorte)()).toHaveLength(3);
  });

  it('confirmation oubliée retombe après 4 secondes', async () => {
    const { fixture, donnees, bouton } = await afficher(cas);
    bouton().click();
    vi.advanceTimersByTime(4000);
    await fixture.whenStable();
    expect(bouton().textContent?.trim()).toMatch(/^Supprimer/);
    expect(bouton().classList.contains('danger')).toBe(true);
    bouton().click();
    expect(donnees.liste(cas.sorte)()).toHaveLength(3);
  });

  it('deuxième toucher supprime la fiche et l’enregistre, puis « Annuler » la remet à sa place', async () => {
    const { fixture, donnees, bouton } = await afficher(cas);
    const toast = TestBed.inject(ToastService);
    bouton().click();
    await fixture.whenStable();
    bouton().click();
    await fixture.whenStable();
    const autres = [ENREGISTREES[cas.sorte][0].id, ENREGISTREES[cas.sorte][2].id];
    expect(identifiants(donnees.liste(cas.sorte)())).toEqual(autres);
    expect(enregistres(cas.sorte)).toEqual(autres);
    expect(toast.message()).toBe(cas.supprimee);
    expect(toast.action()?.label).toBe('Annuler');

    toast.agir();
    await fixture.whenStable();
    const toutes = identifiants(ENREGISTREES[cas.sorte]);
    expect(identifiants(donnees.liste(cas.sorte)())).toEqual(toutes);
    expect(enregistres(cas.sorte)).toEqual(toutes);
    expect(toast.message()).toBe(cas.restauree);
  });
});

/* ---------- Bouton « Annuler » des formulaires ---------- */
interface CasAnnuler { ecran: string; cas: Cas; question: string; retour: string }
const CAS_ANNULER: CasAnnuler[] = [
  { ecran: 'Modifier une plante', cas: CAS[0], question: 'Abandonner les modifications de cette fiche ?', retour: '/plante/P002' },
  { ecran: 'Modifier un semis', cas: CAS[1], question: 'Abandonner les modifications de ce semis ?', retour: '/semis/S002' },
  { ecran: 'Modifier une tourbière', cas: CAS[2], question: 'Abandonner les modifications ?', retour: '/tourbieres/T002' },
  { ecran: 'Modifier une pollinisation', cas: CAS[3], question: 'Abandonner les modifications de cette pollinisation ?', retour: '/semis/pollinisations/X002' },
];

describe.each(CAS_ANNULER)('Annuler dans « $ecran »', ({ cas, question, retour }) => {
  async function annuler(modifie: boolean, reponse: boolean): Promise<{ confirmation: ReturnType<typeof vi.fn>; retourFait: ReturnType<typeof vi.spyOn> }> {
    const { fixture } = await afficher(cas);
    const navigation = TestBed.inject(NavigationService);
    const retourFait = vi.spyOn(navigation, 'retour').mockImplementation(() => undefined);
    const confirmation = vi.fn(() => reponse);
    vi.stubGlobal('confirm', confirmation);
    navigation.formModifie = modifie;
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#annuler')?.click();
    return { confirmation, retourFait };
  }

  it('sans modification revient à la fiche sans rien demander', async () => {
    const { confirmation, retourFait } = await annuler(false, false);
    expect(confirmation).not.toHaveBeenCalled();
    expect(retourFait).toHaveBeenCalledWith(retour);
    expect(TestBed.inject(NavigationService).formModifie).toBe(false);
  });
  it('après une saisie demande confirmation, et revient si on accepte', async () => {
    const { confirmation, retourFait } = await annuler(true, true);
    expect(confirmation).toHaveBeenCalledWith(question);
    expect(retourFait).toHaveBeenCalledWith(retour);
    expect(TestBed.inject(NavigationService).formModifie).toBe(false);
  });
  it('après une saisie reste sur le formulaire si on refuse', async () => {
    const { retourFait } = await annuler(true, false);
    expect(retourFait).not.toHaveBeenCalled();
    expect(TestBed.inject(NavigationService).formModifie).toBe(true);
  });
});
