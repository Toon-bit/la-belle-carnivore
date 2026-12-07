/* Tests du journal d'une plante : ajout et modification d'une observation.
   La suppression est testée dans suppression.spec.ts. */
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_JOURNAL } from '../../core/constantes';
import { Plante } from '../../core/modeles';
import { dateDuJour } from '../../shared/dates';
import { DonneesService } from '../../core/donnees.service';
import { NavigationService } from '../../core/navigation.service';
import { ToastService } from '../../core/toast.service';
import { JournalPlante } from './journal-plante';

@Component({ template: '' })
class EcranSuivant {}

const PLANTE: Plante = { id: 'P002', genre: 'Sarracenia', nom: 'flava' };

async function afficher(): Promise<{ fixture: ComponentFixture<JournalPlante>; donnees: DonneesService; element: HTMLElement }> {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
  const donnees = TestBed.inject(DonneesService);
  donnees.journal.set([
    { id: 'O001', plante: 'P002', nom: 'Sarracenia flava', date: '2026-04-01', nb_fleurs: '2', notes: 'début' },
    { id: 'O002', plante: 'P001', nom: 'autre', date: '2026-05-01' },
  ]);
  const fixture = TestBed.createComponent(JournalPlante);
  fixture.componentRef.setInput('plante', PLANTE);
  await fixture.whenStable();
  return { fixture, donnees, element: fixture.nativeElement };
}
async function ouvrir(fixture: ComponentFixture<unknown>, bouton: HTMLButtonElement | null): Promise<void> {
  if (!bouton) throw new Error('Pas de bouton');
  bouton.click();
  await fixture.whenStable();
}
function saisir(fixture: ComponentFixture<unknown>, nom: string, valeur: string): void {
  const champ = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`#journal-form [name="${nom}"]`);
  if (!champ) throw new Error(`Pas de champ ${nom}`);
  champ.value = valeur;
  champ.dispatchEvent(new Event('input', { bubbles: true }));
}
const envoyer = (fixture: ComponentFixture<unknown>): void => {
  const formulaire = (fixture.nativeElement as HTMLElement).querySelector('#journal-form');
  if (!formulaire) throw new Error('Pas de formulaire');
  formulaire.dispatchEvent(new Event('submit', { cancelable: true }));
};

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn(); // (jsdom ne fait pas défiler)
});
afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

describe('JournalPlante', () => {
  it('le journal ne montre que les observations de la plante', async () => {
    const { element } = await afficher();
    expect(element.querySelectorAll('.lien-btn')).toHaveLength(1);
  });

  it('une nouvelle observation est datée du jour, ajoutée avec l’identifiant suivant et le nom de la plante, puis le formulaire se ferme', async () => {
    const { fixture, donnees, element } = await afficher();
    await ouvrir(fixture, element.querySelector('#ajouter-observation'));
    expect(element.querySelector<HTMLInputElement>('#j-date')?.value).toBe(dateDuJour());
    saisir(fixture, 'nb_pieges', '12');
    saisir(fixture, 'nervures', ' rouges ');
    envoyer(fixture);
    await fixture.whenStable();
    expect(donnees.journal()[2]).toEqual({ id: 'O003', plante: 'P002', nom: 'Sarracenia flava', date: dateDuJour(), nb_pieges: '12', nervures: 'rouges' });
    expect(JSON.parse(localStorage.getItem(CLE_JOURNAL) || '[]')).toHaveLength(3);
    expect(element.querySelector('#journal-form')).toBeNull();
    expect(TestBed.inject(NavigationService).formModifie).toBe(false);
  });

  it('une observation sans date n’est pas enregistrée', async () => {
    const { fixture, donnees, element } = await afficher();
    await ouvrir(fixture, element.querySelector('#ajouter-observation'));
    saisir(fixture, 'date', '');
    envoyer(fixture);
    expect(donnees.journal()).toHaveLength(2);
    expect(document.activeElement?.id).toBe('j-date');
  });

  it('modifier une observation la remplace à sa place, et un champ vidé disparaît', async () => {
    const { fixture, donnees, element } = await afficher();
    await ouvrir(fixture, element.querySelector('.lien-btn'));
    saisir(fixture, 'notes', '');
    saisir(fixture, 'couleur_fleurs', 'jaune');
    envoyer(fixture);
    expect(donnees.journal()[0]).toEqual({ id: 'O001', plante: 'P002', nom: 'Sarracenia flava', date: '2026-04-01', nb_fleurs: '2', couleur_fleurs: 'jaune' });
    expect(TestBed.inject(ToastService).message()).toBe('Observation enregistrée');
  });
});
