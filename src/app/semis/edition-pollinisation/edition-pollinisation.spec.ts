/* Tests de l'enregistrement du formulaire d'une pollinisation (ajout et modification) :
   le nom des parents est gardé avec la fiche. La suppression et « Annuler » sont testés
   dans suppression.spec.ts. */
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_POLLINISATIONS } from '../../core/constantes';
import { dateDuJour } from '../../shared/dates';
import { DonneesService } from '../../core/donnees.service';
import { NavigationService } from '../../core/navigation.service';
import { ToastService } from '../../core/toast.service';
import { EditionPollinisation } from './edition-pollinisation';

@Component({ template: '' })
class EcranSuivant {}

async function afficher(id?: string): Promise<{ fixture: ComponentFixture<EditionPollinisation>; donnees: DonneesService }> {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
  const donnees = TestBed.inject(DonneesService);
  donnees.plantes.set([{ id: 'P001', genre: 'Sarracenia', nom: 'flava' }, { id: 'P002', genre: 'Sarracenia', nom: 'purpurea' }, { id: 'P003', nom: 'sphaigne', categorie: 'accompagnement' }]);
  donnees.pollinisations.set([
    { id: 'X001', mere: 'P001', mere_nom: 'Sarracenia flava', pere: 'P099', pere_nom: 'Sarracenia alata', statut: 'graines récoltées', date: '2026-04-01', date_recolte: '2026-07-01' },
  ]);
  const fixture = TestBed.createComponent(EditionPollinisation);
  if (id) fixture.componentRef.setInput('id', id);
  await fixture.whenStable();
  return { fixture, donnees };
}
function saisir(fixture: ComponentFixture<unknown>, nom: string, valeur: string): void {
  const champ = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`[name="${nom}"]`);
  if (!champ) throw new Error(`Pas de champ ${nom}`);
  champ.value = valeur;
  champ.dispatchEvent(new Event('input', { bubbles: true }));
}
const envoyer = (fixture: ComponentFixture<unknown>): void => {
  const formulaire = (fixture.nativeElement as HTMLElement).querySelector('form');
  if (!formulaire) throw new Error('Pas de formulaire');
  formulaire.dispatchEvent(new Event('submit', { cancelable: true }));
};
const options = (fixture: ComponentFixture<unknown>, nom: string): string[] =>
  [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLOptionElement>(`[name="${nom}"] option`)].map(option => option.textContent?.trim() ?? '');

beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

describe('EditionPollinisation, nouvelle pollinisation', () => {
  it('enregistrer ajoute la pollinisation « réalisée » du jour, avec le nom des parents, puis affiche sa fiche', async () => {
    const { fixture, donnees } = await afficher();
    const remplacer = vi.spyOn(TestBed.inject(NavigationService), 'remplacer');
    saisir(fixture, 'mere', 'P001');
    saisir(fixture, 'pere', 'P002');
    envoyer(fixture);
    expect(donnees.pollinisations()[1]).toEqual({ id: 'X002', mere: 'P001', pere: 'P002', statut: 'réalisée', date: dateDuJour(), mere_nom: 'Sarracenia flava', pere_nom: 'Sarracenia purpurea' });
    expect(JSON.parse(localStorage.getItem(CLE_POLLINISATIONS) || '[]')).toHaveLength(2);
    expect(TestBed.inject(ToastService).message()).toBe('Pollinisation ajoutée');
    expect(remplacer).toHaveBeenCalledWith('/semis/pollinisations/X002');
  });

  it('enregistrer sans père n’ajoute rien et place le curseur sur le père', async () => {
    const { fixture, donnees } = await afficher();
    saisir(fixture, 'mere', 'P001');
    envoyer(fixture);
    expect(donnees.pollinisations()).toHaveLength(1);
    expect(document.activeElement?.id).toBe('po-pere');
  });

  it('les plantes d’accompagnement ne sont pas proposées comme parents', async () => {
    const { fixture } = await afficher();
    expect(options(fixture, 'mere')).toEqual(['Choisir dans la collection…', 'Sarracenia flava', 'Sarracenia purpurea']);
  });
});

describe('EditionPollinisation, modification', () => {
  it('un parent qui n’est plus dans la collection est proposé et garde son nom noté', async () => {
    const { fixture, donnees } = await afficher('X001');
    expect(options(fixture, 'pere')).toContain('Sarracenia alata (plus dans la collection)');
    saisir(fixture, 'notes', 'belles graines');
    envoyer(fixture);
    expect(donnees.pollinisations()[0]).toEqual({ id: 'X001', mere: 'P001', mere_nom: 'Sarracenia flava', pere: 'P099', pere_nom: 'Sarracenia alata',
      statut: 'graines récoltées', date: '2026-04-01', date_recolte: '2026-07-01', notes: 'belles graines' });
    expect(TestBed.inject(ToastService).message()).toBe('Pollinisation enregistrée');
  });

  it('la date de récolte est effacée quand le statut n’est plus « graines récoltées »', async () => {
    const { fixture, donnees } = await afficher('X001');
    saisir(fixture, 'statut', 'échouée');
    envoyer(fixture);
    expect(donnees.pollinisations()[0].date_recolte).toBeUndefined();
    expect(donnees.pollinisations()[0].statut).toBe('échouée');
  });

  it('un champ vidé disparaît de la fiche', async () => {
    const { fixture, donnees } = await afficher('X001');
    saisir(fixture, 'date', '');
    envoyer(fixture);
    expect(donnees.pollinisations()[0].date).toBeUndefined();
  });
});
