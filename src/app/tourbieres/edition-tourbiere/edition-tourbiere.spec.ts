/* Tests du formulaire « Modifier » d'une tourbière : les plantes cochées sont gardées
   avec la fiche, se relisent au lancement suivant et s'exportent « P001|P002 ». */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_PLANTES, CLE_TOURBIERES } from '../../core/constantes';
import { versCSVTourbieres } from '../../sauvegarde/shared/csv';
import { plantesDe } from '../../shared/fiches';
import { DonneesService } from '../../core/donnees.service';
import { EditionTourbiere } from './edition-tourbiere';

/** Écran affiché après l'enregistrement (l'adresse suffit à ces tests) */
@Component({ template: '' })
class EcranSuivant {}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
});
afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe('Modifier une tourbière, plantes cochées', () => {
  it('plante cochée en plus est enregistrée avec les autres, par identifiant, et se relit au lancement suivant', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
    const donnees = TestBed.inject(DonneesService);
    localStorage.setItem(CLE_PLANTES, JSON.stringify([{ id: 'P001', genre: 'Drosera', nom: 'capensis' }, { id: 'P002', genre: 'Sarracenia', nom: 'flava' }, { id: 'P003', genre: 'Sarracenia', nom: 'purpurea' }]));
    localStorage.setItem(CLE_TOURBIERES, JSON.stringify([{ id: 'T001', nom: 'Bac', plantes: 'P003' }]));
    await donnees.charger();
    const fixture = TestBed.createComponent(EditionTourbiere);
    fixture.componentRef.setInput('id', 'T001');
    await fixture.whenStable();
    const racine = fixture.nativeElement as HTMLElement;
    const cases = [...racine.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    expect(cases.map(caseACocher => caseACocher.checked)).toEqual([false, false, true]);
    cases[0].click();
    racine.querySelector('#form-tourb')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(plantesDe(donnees.tourbieres()[0])).toEqual(['P001', 'P003']);

    await donnees.charger();
    expect(plantesDe(donnees.tourbieres()[0])).toEqual(['P001', 'P003']);
    expect(versCSVTourbieres(donnees.tourbieres()).split('\r\n')[1]).toBe('T001,Bac,,,P001|P003,');
  });
});
