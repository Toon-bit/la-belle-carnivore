/* Tests de l'import d'une sauvegarde (zip de CSV) : les colonnes « liste » écrites « a|b »
   (photos avec leur date, dates de semis, plantes d'une tourbière) deviennent les listes
   de la fiche, et ressortent à l'identique dans l'export. Les images sont simulées. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_AVANT_IMPORT, CLE_JOURNAL, CLE_JOURNAL_AVANT_IMPORT, CLE_PLANTES, CLE_POLLINISATIONS, CLE_POLLINISATIONS_AVANT_IMPORT, CLE_SEMIS, CLE_SEMIS_AVANT_IMPORT, CLE_TOURBIERES, CLE_TOURBIERES_AVANT_IMPORT } from '../core/constantes';
import { versCSV, versCSVSemis, versCSVTourbieres } from '../outils/csv';
import { datesDe, photosDe, plantesDe } from '../outils/fiches';
import { creerZip } from '../outils/zip';
import { DonneesService } from '../core/donnees.service';
import { PhotosService } from '../core/photos.service';
import { SauvegardeService } from './sauvegarde.service';
import { ToastService } from '../core/toast.service';

/** Écran affiché après l'import (l'adresse suffit à ces tests) */
@Component({ template: '' })
class EcranSuivant {}

const COLLECTION = 'id,genre,nom,photos\r\nP001,Drosera,capensis,photos/ph1.jpg|photos/ph2.jpg@2026-05-02\r\n';
const SEMIS = 'id,genre,nom,dates,photos\r\nS001,Drosera,capensis,2026-05-01|2026-03-01|2026-05-01,photos/ph3.jpg@2026-05-20\r\n';
const TOURBIERES = 'id,nom,emplacement,notes,plantes,photos\r\nT001,Bac,,,P002|P001,photos/ph4.jpg@2026-04-01|photos/absente.jpg\r\n';

async function importer(): Promise<DonneesService> {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
  const photos = TestBed.inject(PhotosService);
  // Les photos ph1 à ph4 sont déjà sur le téléphone, « absente » n'y est pas
  vi.spyOn(photos, 'lire').mockImplementation(async id => id.startsWith('ph') ? new Blob(['image']) : undefined);
  const encodeur = new TextEncoder();
  const zip = creerZip([
    { nom: 'collection.csv', donnees: encodeur.encode(COLLECTION) },
    { nom: 'semis.csv', donnees: encodeur.encode(SEMIS) },
    { nom: 'tourbieres.csv', donnees: encodeur.encode(TOURBIERES) },
  ]);
  const sauvegarde = TestBed.inject(SauvegardeService);
  await sauvegarde.appliquer(await sauvegarde.lireFichier(new File([zip], 'sauvegarde.zip')), true);
  return TestBed.inject(DonneesService);
}
const premiereLigne = (csv: string): string => csv.split('\r\n')[1];

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe('Import d’une sauvegarde, colonnes « liste »', () => {
  it('photos « photos/a.jpg@date|photos/b.jpg » deviennent la liste des photos, avec leurs dates', async () => {
    const donnees = await importer();
    const plante = donnees.plantes()[0];
    expect(photosDe(plante)).toEqual(['ph1', 'ph2']);
    expect(plante.datesPhotos).toEqual({ ph2: '2026-05-02' });
    expect(premiereLigne(versCSV(donnees.plantes())).endsWith(',photos/ph1.jpg|photos/ph2.jpg@2026-05-02')).toBe(true);
  });

  it('dates de semis « a|b » deviennent une liste triée, sans doublon', async () => {
    const donnees = await importer();
    expect(datesDe(donnees.semis()[0])).toEqual(['2026-03-01', '2026-05-01']);
    expect(photosDe(donnees.semis()[0])).toEqual(['ph3']);
    expect(premiereLigne(versCSVSemis(donnees.semis())).split(',')[4]).toBe('2026-03-01|2026-05-01');
  });

  it('plantes d’une tourbière « P002|P001 » deviennent une liste, et une photo introuvable est laissée de côté', async () => {
    const donnees = await importer();
    const tourbiere = donnees.tourbieres()[0];
    expect(plantesDe(tourbiere)).toEqual(['P002', 'P001']);
    expect(photosDe(tourbiere)).toEqual(['ph4']);
    expect(premiereLigne(versCSVTourbieres(donnees.tourbieres()))).toBe('T001,Bac,,,P002|P001,photos/ph4.jpg@2026-04-01');
  });
});

/* ---------- Copie d'avant import et « Annuler » : les 5 sortes de données ---------- */
const AVANT = {
  [CLE_PLANTES]: [{ id: 'P001', nom: 'avant' }],
  [CLE_SEMIS]: [{ id: 'S001', nom: 'avant', dates: ['2026-01-01'] }],
  [CLE_TOURBIERES]: [{ id: 'T001', nom: 'avant' }],
  [CLE_JOURNAL]: [{ id: 'O001', plante: 'P001', nom: 'avant', date: '2026-01-01' }],
  [CLE_POLLINISATIONS]: [{ id: 'X001', mere: 'P001', pere: 'P001' }],
};
const COPIES: Record<string, string> = {
  [CLE_PLANTES]: CLE_AVANT_IMPORT, [CLE_SEMIS]: CLE_SEMIS_AVANT_IMPORT, [CLE_TOURBIERES]: CLE_TOURBIERES_AVANT_IMPORT,
  [CLE_JOURNAL]: CLE_JOURNAL_AVANT_IMPORT, [CLE_POLLINISATIONS]: CLE_POLLINISATIONS_AVANT_IMPORT,
};
const lire = (cle: string): unknown => JSON.parse(localStorage.getItem(cle) || 'null');

async function remplacerToutParUnImport(): Promise<{ donnees: DonneesService; sauvegarde: SauvegardeService }> {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
  for (const [cle, liste] of Object.entries(AVANT)) localStorage.setItem(cle, JSON.stringify(liste));
  const donnees = TestBed.inject(DonneesService);
  await donnees.charger();
  vi.spyOn(TestBed.inject(PhotosService), 'lire').mockResolvedValue(undefined);
  const encodeur = new TextEncoder();
  const zip = creerZip([
    { nom: 'collection.csv', donnees: encodeur.encode('id,nom\r\nP001,nouvelle\r\nP002,autre\r\n') },
    { nom: 'semis.csv', donnees: encodeur.encode('id,nom,dates\r\nS001,nouveau,2026-05-01\r\n') },
    { nom: 'tourbieres.csv', donnees: encodeur.encode('id,nom,emplacement,notes,plantes,photos\r\nT001,nouvelle,,,,\r\n') },
    { nom: 'journal.csv', donnees: encodeur.encode('id,plante,nom,date\r\nO001,P001,nouvelle,2026-05-01\r\n') },
    { nom: 'pollinisations.csv', donnees: encodeur.encode('id,mere,pere,statut\r\nX001,P001,P002,prévue\r\n') },
  ]);
  const sauvegarde = TestBed.inject(SauvegardeService);
  await sauvegarde.appliquer(await sauvegarde.lireFichier(new File([zip], 'sauvegarde.zip')), true);
  return { donnees, sauvegarde };
}

describe('Import « Remplacer », copie d’avant import et retour en arrière', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('import remplace les 5 sortes de données et garde une copie de chacune d’avant l’import', async () => {
    const { donnees } = await remplacerToutParUnImport();
    expect(donnees.plantes().map(plante => plante.nom)).toEqual(['nouvelle', 'autre']);
    expect(donnees.journal()[0].nom).toBe('nouvelle');
    expect(donnees.pollinisations()[0]['statut']).toBe('prévue');
    for (const [cle, liste] of Object.entries(AVANT)) {
      expect(lire(COPIES[cle])).toEqual(liste);
      expect(lire(cle)).not.toEqual(liste);
    }
  });

  it('« Annuler » après l’import remet les 5 sortes de données, les enregistre et efface les copies', async () => {
    const { donnees } = await remplacerToutParUnImport();
    TestBed.inject(ToastService).agir();
    expect([donnees.plantes(), donnees.semis(), donnees.tourbieres(), donnees.journal(), donnees.pollinisations()]).toEqual(Object.values(AVANT));
    for (const [cle, liste] of Object.entries(AVANT)) {
      expect(lire(cle)).toEqual(liste);
      expect(localStorage.getItem(COPIES[cle])).toBeNull();
    }
    expect(TestBed.inject(ToastService).message()).toBe('Données d’avant l’import restaurées (1 plantes, 1 semis)');
  });

  it('« Revenir aux données d’avant le dernier import » relit les copies et remet les 5 sortes de données', async () => {
    const { donnees, sauvegarde } = await remplacerToutParUnImport();
    expect(sauvegarde.aCopieAvantImport()).toBe(true);
    sauvegarde.revenirAvantImport();
    expect([donnees.plantes(), donnees.semis(), donnees.tourbieres(), donnees.journal(), donnees.pollinisations()]).toEqual(Object.values(AVANT));
    for (const [cle, liste] of Object.entries(AVANT)) expect(lire(cle)).toEqual(liste);
    expect(sauvegarde.aCopieAvantImport()).toBe(false);
  });
});
