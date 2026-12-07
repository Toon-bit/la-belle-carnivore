/* Tests de l'enregistrement du formulaire d'une plante (ajout et modification).
   La suppression et « Annuler » sont testés dans suppression.spec.ts. */
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_PLANTES } from '../../core/constantes';
import { Plante } from '../../core/modeles';
import { DonneesService } from '../../core/donnees.service';
import { NavigationService } from '../../core/navigation.service';
import { ToastService } from '../../core/toast.service';
import { EditionPlante } from './edition-plante';

@Component({ template: '' })
class EcranSuivant {}

const MODIFIEE: Plante = {
  id: 'P002', genre: 'Sarracenia', nom: 'flava', fournisseur: 'Pépinière', exposition: 'soleil', arrosage: 'plateau', prix_eur: '12',
  infos_completees: 'Complété depuis la fiche fournisseur (Pépinière) : exposition, arrosage', photos: ['ph1'], datesPhotos: { ph1: '2026-05-01' },
};

async function afficher(id?: string): Promise<{ fixture: ComponentFixture<EditionPlante>; donnees: DonneesService }> {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
  const donnees = TestBed.inject(DonneesService);
  donnees.plantes.set([{ id: 'P001', genre: 'Drosera', nom: 'capensis' }, MODIFIEE]);
  const fixture = TestBed.createComponent(EditionPlante);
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

beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); TestBed.resetTestingModule(); });

describe('EditionPlante, nouvelle plante', () => {
  it('enregistrer ajoute la plante avec l’identifiant suivant, les champs remplis seulement, et revient à la Collection', async () => {
    const { fixture, donnees } = await afficher();
    const revenirA = vi.spyOn(TestBed.inject(NavigationService), 'revenirA');
    saisir(fixture, 'genre_choix', 'Drosera');
    saisir(fixture, 'nom', '  regia ');
    saisir(fixture, 'notes', 'reçue en cadeau');
    envoyer(fixture);
    expect(donnees.plantes()[2]).toEqual({ id: 'P003', genre: 'Drosera', nom: 'regia', categorie: 'carnivore', notes: 'reçue en cadeau' });
    expect(JSON.parse(localStorage.getItem(CLE_PLANTES) || '[]')).toHaveLength(3);
    expect(TestBed.inject(ToastService).message()).toBe('Plante ajoutée');
    expect(revenirA).toHaveBeenCalledWith('/');
    expect(TestBed.inject(NavigationService).formModifie).toBe(false);
  });

  it('enregistrer sans nom n’ajoute rien et signale le nom manquant', async () => {
    const { fixture, donnees } = await afficher();
    saisir(fixture, 'notes', 'sans nom');
    envoyer(fixture);
    fixture.detectChanges();
    expect(donnees.plantes()).toHaveLength(2);
    expect(document.activeElement?.id).toBe('f-nom');
  });

  it('un genre « Autre » saisi à la main est enregistré', async () => {
    const { fixture, donnees } = await afficher();
    saisir(fixture, 'genre_choix', 'Autre');
    fixture.detectChanges();
    saisir(fixture, 'genre_autre', 'Nepenthes');
    saisir(fixture, 'nom', 'alata');
    envoyer(fixture);
    expect(donnees.plantes()[2].genre).toBe('Nepenthes');
  });

  it('le type n’est gardé que pour les Drosera', async () => {
    const { fixture, donnees } = await afficher();
    saisir(fixture, 'genre_choix', 'Drosera');
    fixture.detectChanges();
    saisir(fixture, 'type', 'tropical');
    saisir(fixture, 'genre_choix', 'Sarracenia');
    saisir(fixture, 'nom', 'flava');
    envoyer(fixture);
    expect(donnees.plantes()[2]['type']).toBeUndefined();
  });
});

describe('EditionPlante, modification', () => {
  it('enregistrer garde l’identifiant, la place, les photos et le prix, et revient à la fiche', async () => {
    const { fixture, donnees } = await afficher('P002');
    const revenirA = vi.spyOn(TestBed.inject(NavigationService), 'revenirA');
    saisir(fixture, 'notes', 'rempotée');
    envoyer(fixture);
    const enregistree = donnees.plantes()[1];
    expect([enregistree.id, enregistree.notes, enregistree.photos, enregistree.datesPhotos, enregistree.prix_eur]).toEqual(['P002', 'rempotée', ['ph1'], { ph1: '2026-05-01' }, '12']);
    expect(TestBed.inject(ToastService).message()).toBe('Fiche enregistrée');
    expect(revenirA).toHaveBeenCalledWith('/plante/P002');
  });

  it('un champ repris du fournisseur et modifié n’est plus marqué « fournisseur », les autres le restent', async () => {
    const { fixture, donnees } = await afficher('P002');
    saisir(fixture, 'exposition', 'mi-ombre');
    envoyer(fixture);
    expect(donnees.plantes()[1].infos_completees).toBe('Complété depuis la fiche fournisseur (Pépinière) : arrosage');
  });

  it('quand tous les champs repris du fournisseur sont modifiés, la mention disparaît', async () => {
    const { fixture, donnees } = await afficher('P002');
    saisir(fixture, 'exposition', 'mi-ombre');
    saisir(fixture, 'arrosage', 'pluie');
    envoyer(fixture);
    expect(donnees.plantes()[1].infos_completees).toBeUndefined();
  });

  it('une plante introuvable n’affiche pas de formulaire', async () => {
    const { fixture } = await afficher('P099');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('form')).toBeNull();
  });
});
