/* Tests de l'import d'une sauvegarde (zip de CSV) : les colonnes « liste » écrites « a|b »
   (photos avec leur date, dates de semis, plantes d'une tourbière) deviennent les listes
   de la fiche, et ressortent à l'identique dans l'export. Un fichier fait par « Exporter »
   se réimporte à l'identique. Les images sont simulées. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_AVANT_IMPORT, CLE_JOURNAL, CLE_JOURNAL_AVANT_IMPORT, CLE_PLANTES, CLE_POLLINISATIONS, CLE_POLLINISATIONS_AVANT_IMPORT, CLE_SEMIS, CLE_SEMIS_AVANT_IMPORT, CLE_TOURBIERES, CLE_TOURBIERES_AVANT_IMPORT, SORTES, SORTES_AVEC_PHOTOS } from '../../core/constantes';
import { FicheBase, FichesParSorte, Sorte } from '../../core/modeles';
import { versCSV, versCSVSemis, versCSVTourbieres } from './csv';
import { datesDe, photosDe, plantesDe } from '../../shared/fiches';
import { creerZip } from './zip';
import { DonneesService } from '../../core/donnees.service';
import { PhotosService } from '../../core/photos.service';
import { SauvegardeService } from './sauvegarde.service';
import { ToastService } from '../../core/toast.service';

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

/* ---------- Aller-retour : ce qu'« Exporter » produit, « Importer » le relit à l'identique ---------- */
const TEXTE_PIEGE = 'Texte, avec "guillemets"; point-virgule\net retour à la ligne, accents éàç 🌱';
const DONNEES_COMPLETES: { [S in Sorte]: FichesParSorte[S][] } = {
  plantes: [
    { id: 'P001', nom: "capensis 'Bainskloof'", genre: 'Drosera', categorie: 'carnivore', groupe: 'capensis', type: 'tempéré', forme: 'plante',
      icps_statut: 'cultivar', icps_nom: 'Bainskloof', icps_obtenteur: 'Obtenteur', icps_annee: '2001', icps_remarque: TEXTE_PIEGE,
      fournisseur: 'Pépinière', canal: 'salon', date_acquisition: '2025-04', prix_eur: '12.5', emplacement: 'serre', rusticite_c: '-5',
      origine_geo: 'Afrique du Sud', temperature: '5-30', exposition: 'soleil', arrosage: 'plateau', substrat: 'tourbe',
      url: 'https://exemple.fr/fiche?a=1&b=2', titre_fiche: 'Titre', notes: TEXTE_PIEGE, infos_completees: 'oui', a_verifier: 'non',
      photos: ['phA', 'phB'], datesPhotos: { phB: '2026-05-02' } },
    { id: 'P002', nom: 'flava', genre: 'Sarracenia' },
  ],
  semis: [{ id: 'S001', nom: 'capensis', genre: 'Drosera', code: 'C1', dates: ['2026-03-01', '2026-05-01'], notes: TEXTE_PIEGE,
    id_plante: 'P001', id_pollinisation: 'X001', photos: ['phC'], datesPhotos: { phC: '2026-05-20' } }],
  tourbieres: [{ id: 'T001', nom: 'Bac', emplacement: 'jardin', notes: TEXTE_PIEGE, plantes: ['P001', 'P002'], photos: ['phD'], datesPhotos: { phD: '2026-04-01' } }],
  journal: [{ id: 'O001', plante: 'P001', nom: 'Drosera capensis', date: '2026-06-01', nb_fleurs: '3', couleur_fleurs: 'rose', nb_pieges: '12',
    taille_pieges: '4', couleur_pieges: 'rouge', nervures: 'oui', opercule: 'non', notes: TEXTE_PIEGE }],
  pollinisations: [{ id: 'X001', statut: 'graines récoltées', date: '2026-04-10', mere: 'P001', mere_nom: 'Drosera capensis',
    pere: 'P002', pere_nom: 'Sarracenia flava', date_recolte: '2026-06-01', notes: TEXTE_PIEGE }],
};

/** Remplit le téléphone simulé avec DONNEES_COMPLETES et ses 4 photos, et capture le fichier proposé au partage */
function preparerTelephone(): { donnees: DonneesService; sauvegarde: SauvegardeService; photosStockees: Map<string, Blob>; fichierExporte: () => File } {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
  const photosStockees = new Map(['phA', 'phB', 'phC', 'phD'].map(id => [id, new Blob([`image ${id}`])]));
  const photos = TestBed.inject(PhotosService);
  vi.spyOn(photos, 'lire').mockImplementation(async id => photosStockees.get(id));
  vi.spyOn(photos, 'enregistrer').mockImplementation(async (id, image) => { photosStockees.set(id, image); });
  let exporte: File | null = null;
  vi.stubGlobal('navigator', { canShare: () => true, share: async (partage: { files: File[] }) => { exporte = partage.files[0]; } });
  const donnees = TestBed.inject(DonneesService);
  for (const sorte of SORTES) donnees.liste(sorte).set(structuredClone(DONNEES_COMPLETES[sorte]));
  const fichierExporte = (): File => { if (!exporte) throw new Error('rien n’a été exporté'); return exporte; };
  return { donnees, sauvegarde: TestBed.inject(SauvegardeService), photosStockees, fichierExporte };
}
const contenuDesDonnees = (donnees: DonneesService): unknown => Object.fromEntries(SORTES.map(sorte => [sorte, donnees.liste(sorte)()]));
const sansPhotos = (fiche: FicheBase): FicheBase => { const { photos, datesPhotos, ...reste } = fiche; return reste; };

describe('Export puis import d’une sauvegarde', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('« Remplacer » sur le même téléphone redonne exactement les 5 sortes de données', async () => {
    const { donnees, sauvegarde, fichierExporte } = preparerTelephone();
    await sauvegarde.exporter();
    await sauvegarde.appliquer(await sauvegarde.lireFichier(fichierExporte()), true);
    expect(contenuDesDonnees(donnees)).toEqual(DONNEES_COMPLETES);
  });

  it('« Remplacer » sur un téléphone vide redonne les fiches, et les photos avec leur contenu et leur date', async () => {
    const { donnees, sauvegarde, photosStockees, fichierExporte } = preparerTelephone();
    await sauvegarde.exporter();
    photosStockees.clear();
    for (const sorte of SORTES) donnees.liste(sorte).set([]);
    await sauvegarde.appliquer(await sauvegarde.lireFichier(fichierExporte()), true);
    for (const sorte of SORTES_AVEC_PHOTOS) expect(donnees.liste(sorte)().map(sansPhotos)).toEqual(DONNEES_COMPLETES[sorte].map(sansPhotos));
    expect(donnees.journal()).toEqual(DONNEES_COMPLETES.journal);
    expect(donnees.pollinisations()).toEqual(DONNEES_COMPLETES.pollinisations);
    const plante = donnees.plantes()[0];
    const contenus = await Promise.all(photosDe(plante).map(id => photosStockees.get(id)?.text()));
    expect(contenus).toEqual(['image phA', 'image phB']);
    expect(Object.values(plante.datesPhotos ?? {})).toEqual(['2026-05-02']);
    expect(Object.values(donnees.semis()[0].datesPhotos ?? {})).toEqual(['2026-05-20']);
    expect(Object.values(donnees.tourbieres()[0].datesPhotos ?? {})).toEqual(['2026-04-01']);
  });

  it('« Ajouter à mes données » sur le même téléphone ne crée aucun doublon', async () => {
    const { donnees, sauvegarde, fichierExporte } = preparerTelephone();
    await sauvegarde.exporter();
    await sauvegarde.appliquer(await sauvegarde.lireFichier(fichierExporte()), false);
    expect(contenuDesDonnees(donnees)).toEqual(DONNEES_COMPLETES);
  });

  it('une photo illisible à l’export est signalée dans le message de fin, et le reste est exporté', async () => {
    const { donnees, sauvegarde, photosStockees, fichierExporte } = preparerTelephone();
    photosStockees.delete('phB');
    vi.spyOn(TestBed.inject(PhotosService), 'lire').mockImplementation(async id => {
      if (id === 'phC') throw new Error('lecture impossible');
      return photosStockees.get(id);
    });
    await sauvegarde.exporter();
    expect(TestBed.inject(ToastService).message()).toBe('Export prêt, mais il manque 2 photos illisibles');
    photosStockees.clear();
    await sauvegarde.appliquer(await sauvegarde.lireFichier(fichierExporte()), true);
    expect(photosDe(donnees.plantes()[0])).toHaveLength(1);
    expect(photosDe(donnees.tourbieres()[0])).toHaveLength(1);
  });

  it('un export complet se termine par « Export prêt »', async () => {
    const { sauvegarde } = preparerTelephone();
    await sauvegarde.exporter();
    expect(TestBed.inject(ToastService).message()).toBe('Export prêt');
  });

  it('appliquer ne modifie pas les fiches lues dans le fichier', async () => {
    const { sauvegarde, fichierExporte } = preparerTelephone();
    await sauvegarde.exporter();
    const lecture = await sauvegarde.lireFichier(fichierExporte());
    const lectureAvant = structuredClone({ ...lecture, entrees: null });
    await sauvegarde.appliquer(lecture, false);
    expect({ ...lecture, entrees: null }).toEqual(lectureAvant);
  });

  it('une collection seule sans photo, exportée en simple CSV, se réimporte à l’identique', async () => {
    const { donnees, sauvegarde, fichierExporte } = preparerTelephone();
    for (const sorte of SORTES) donnees.liste(sorte).set([]);
    const plantes = [{ id: 'P001', nom: 'flava', genre: 'Sarracenia', notes: TEXTE_PIEGE }];
    donnees.plantes.set(structuredClone(plantes));
    await sauvegarde.exporter();
    expect(fichierExporte().name.endsWith('.csv')).toBe(true);
    donnees.plantes.set([]);
    await sauvegarde.appliquer(await sauvegarde.lireFichier(fichierExporte()), true);
    expect(donnees.plantes()).toEqual(plantes);
  });
});

/* ---------- Import de nouvelles plantes (CSV à ajouter à la collection) ---------- */
describe('Import de nouvelles plantes', () => {
  const NOUVELLES = 'id,genre,nom,fournisseur,url,photos\r\n' +
    'P001,Drosera,capensis,Pépinière A,,photos/ph1.jpg\r\n' +
    'P002,Sarracenia,flava,Pépinière B,,\r\n' +
    ',Sarracenia,flava,Pépinière B,,\r\n' +
    'P003,Nepenthes,alata,Autre,https://exemple.fr/alata,\r\n' +
    ',,,Sans nom,,\r\n';

  async function lireNouvelles(): Promise<{ donnees: DonneesService; sauvegarde: SauvegardeService; resultat: Awaited<ReturnType<SauvegardeService['lireNouvellesPlantes']>> }> {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: EcranSuivant }])] });
    const donnees = TestBed.inject(DonneesService);
    donnees.plantes.set([{ id: 'P001', nom: 'alata', genre: 'Nepenthes', fournisseur: 'Ailleurs', url: 'https://exemple.fr/alata' }, { id: 'P007', nom: 'purpurea', genre: 'Sarracenia' }]);
    const sauvegarde = TestBed.inject(SauvegardeService);
    return { donnees, sauvegarde, resultat: await sauvegarde.lireNouvellesPlantes(new File([NOUVELLES], 'nouvelles.csv')) };
  }

  it('lireNouvellesPlantes enlève les photos, marque chaque plante comme nouvelle et laisse de côté doublons et lignes sans nom', async () => {
    const { resultat } = await lireNouvelles();
    if ('erreur' in resultat) throw new Error(resultat.erreur);
    expect(resultat.plantes.map(plante => [plante.genre, plante.nom, plante.photos, plante._idGenere])).toEqual([
      ['Drosera', 'capensis', undefined, true], ['Sarracenia', 'flava', undefined, true],
    ]);
    expect(resultat.doublons).toEqual(['Sarracenia flava', 'Nepenthes alata']);
    expect(resultat.ignorees).toBe(1);
  });

  it('ajouterNouvellesPlantes les ajoute à la suite, avec les identifiants suivants, sans toucher aux plantes existantes', async () => {
    const { donnees, sauvegarde, resultat } = await lireNouvelles();
    if ('erreur' in resultat) throw new Error(resultat.erreur);
    const existantes = donnees.plantes();
    await sauvegarde.ajouterNouvellesPlantes(resultat.plantes);
    expect(donnees.plantes()).toEqual([...existantes,
      { id: 'P008', genre: 'Drosera', nom: 'capensis', fournisseur: 'Pépinière A' },
      { id: 'P009', genre: 'Sarracenia', nom: 'flava', fournisseur: 'Pépinière B' }]);
  });
});
