/* Tests de l'import d'une sauvegarde (zip de CSV) : les colonnes « liste » écrites « a|b »
   (photos avec leur date, dates de semis, plantes d'une tourbière) deviennent les listes
   de la fiche, et ressortent à l'identique dans l'export. Les images sont simulées. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { versCSV, versCSVSemis, versCSVTourbieres } from '../outils/csv';
import { datesDe, photosDe, plantesDe } from '../outils/fiches';
import { creerZip } from '../outils/zip';
import { DonneesService } from './donnees.service';
import { PhotosService } from './photos.service';
import { SauvegardeService } from './sauvegarde.service';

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
