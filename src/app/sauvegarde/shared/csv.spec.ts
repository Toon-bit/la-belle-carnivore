/* Tests de caractérisation de sauvegarde/shared/csv.ts : ils figent le format des fichiers
   d'export (collection.csv, semis.csv…) et la lecture des CSV importés. */
import { describe, expect, it } from 'vitest';
import { Plante, Pollinisation, Semis } from '../../core/modeles';
import { COLONNES_CSV, COLONNES_POLLINISATIONS } from '../../core/constantes';
import { csvVersFiches, lireCSV, versCSV, versCSVSemis } from './csv';

const MARQUE_UTF8 = '﻿';

describe('lireCSV', () => {
  it('découpe un CSV à virgules en lignes et colonnes', () => {
    expect(lireCSV('id,nom\nP001,capensis\n')).toEqual([['id', 'nom'], ['P001', 'capensis']]);
  });

  it('reconnaît le point-virgule quand la ligne de titres en contient davantage (export Excel français)', () => {
    expect(lireCSV('id;nom;notes\nP001;capensis;a, b\n')).toEqual([['id', 'nom', 'notes'], ['P001', 'capensis', 'a, b']]);
  });

  it('garde virgules, guillemets doublés et retours à la ligne d’un champ entre guillemets', () => {
    const texte = 'id,notes\r\nP001,"une, deux ""trois""\nquatre"\r\n';
    expect(lireCSV(texte)).toEqual([['id', 'notes'], ['P001', 'une, deux "trois"\nquatre']]);
  });

  it('ignore la marque BOM du début et les lignes vides', () => {
    expect(lireCSV(`${MARQUE_UTF8}id,nom\n\nP001,capensis\n,\n`)).toEqual([['id', 'nom'], ['P001', 'capensis']]);
  });

  it('lit une dernière ligne sans retour à la ligne final', () => {
    expect(lireCSV('id,nom\nP001,capensis')).toEqual([['id', 'nom'], ['P001', 'capensis']]);
  });
});

describe('versCSV (collection.csv)', () => {
  const plantes: Plante[] = [
    { id: 'P002', genre: 'Drosera', nom: 'capensis', notes: 'a, "b"\nc' },
    { id: 'P001', genre: 'Sarracenia', nom: "'Bella'", photos: ['ph1', 'ph2'], datesPhotos: { ph1: '2026-05-14' } },
  ];
  const texte = versCSV(plantes);

  it('commence par la marque BOM et la ligne des colonnes, et termine chaque ligne par CRLF', () => {
    expect(texte.startsWith(`${MARQUE_UTF8}${COLONNES_CSV.join(',')}\r\n`)).toBe(true);
    expect(texte.endsWith('\r\n')).toBe(true);
  });

  it('range les fiches par identifiant', () => {
    const ids = lireCSV(texte).slice(1).map(ligne => ligne[0]);
    expect(ids).toEqual(['P001', 'P002']);
  });

  it('écrit les photos sous la forme « photos/id.jpg@date » séparées par « | »', () => {
    const lignes = lireCSV(texte);
    const iPhotos = lignes[0].indexOf('photos');
    expect(lignes[1][iPhotos]).toBe('photos/ph1.jpg@2026-05-14|photos/ph2.jpg');
  });

  it('se relit à l’identique, y compris les valeurs avec virgules, guillemets et retours à la ligne', () => {
    const resultat = csvVersFiches<Plante>(lireCSV(texte), COLONNES_CSV, 'P');
    expect(resultat.erreur).toBeUndefined();
    const p002 = resultat.plantes?.find(plante => plante.id === 'P002');
    expect(p002).toEqual({ id: 'P002', genre: 'Drosera', nom: 'capensis', notes: 'a, "b"\nc' });
  });
});

describe('versCSVSemis (semis.csv)', () => {
  it('écrit les dates de semis triées, sans doublon, séparées par « | »', () => {
    const semis: Semis[] = [{ id: 'S001', nom: 'filiformis', dates: ['2026-03-02', '2026-01-10', '2026-03-02'] }];
    const lignes = lireCSV(versCSVSemis(semis));
    expect(lignes[1][lignes[0].indexOf('dates')]).toBe('2026-01-10|2026-03-02');
  });
});

describe('csvVersFiches', () => {
  it('signale un fichier vide', () => {
    expect(csvVersFiches<Plante>([], COLONNES_CSV, 'P')).toEqual({ erreur: 'Le fichier est vide.' });
  });

  it('signale l’absence de la colonne obligatoire', () => {
    const resultat = csvVersFiches<Plante>([['id', 'genre'], ['P001', 'Drosera']], COLONNES_CSV, 'P');
    expect(resultat.erreur).toBe('Colonne « nom » introuvable : ce fichier ne vient pas de l’app.');
  });

  it('lit les titres sans tenir compte des majuscules ni des espaces, et laisse de côté les colonnes inconnues et les cases vides', () => {
    const resultat = csvVersFiches<Plante>([[' ID ', 'Nom', 'Couleur', 'genre'], ['P001', ' capensis ', 'rouge', '']], COLONNES_CSV, 'P');
    expect(resultat.plantes).toEqual([{ id: 'P001', nom: 'capensis' }]);
  });

  it('compte et laisse de côté les lignes sans nom', () => {
    const resultat = csvVersFiches<Plante>([['id', 'nom'], ['P001', 'capensis'], ['P002', ''], ['P003', '  ']], COLONNES_CSV, 'P');
    expect(resultat.plantes?.map(plante => plante.id)).toEqual(['P001']);
    expect(resultat.ignorees).toBe(2);
  });

  it('signale un fichier dont aucune ligne n’a de nom', () => {
    const resultat = csvVersFiches<Plante>([['id', 'nom'], ['P001', '']], COLONNES_CSV, 'P');
    expect(resultat.erreur).toBe('Aucune fiche avec un nom dans ce fichier.');
  });

  it('invente un identifiant, à la suite du plus grand, pour une ligne sans identifiant ou en double, et le marque', () => {
    const resultat = csvVersFiches<Plante>([['id', 'nom'], ['P007', 'a'], ['', 'b'], ['P007', 'c']], COLONNES_CSV, 'P');
    expect(resultat.plantes?.map(plante => [plante.id, plante.nom, plante._idGenere ?? false])).toEqual([
      ['P007', 'a', false], ['P008', 'b', true], ['P009', 'c', true],
    ]);
  });

  it('accepte une autre colonne obligatoire (« mere » pour les pollinisations)', () => {
    const resultat = csvVersFiches<Pollinisation>([['id', 'mere', 'pere'], ['X001', 'P001', 'P002'], ['X002', '', 'P003']], COLONNES_POLLINISATIONS, 'X', 'mere');
    expect(resultat.plantes).toEqual([{ id: 'X001', mere: 'P001', pere: 'P002' }]);
    expect(resultat.ignorees).toBe(1);
  });
});
