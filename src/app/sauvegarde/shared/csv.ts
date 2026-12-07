/* sauvegarde/shared/csv.ts — conversion fiches ⇄ tableau CSV (lisible dans Excel ou Numbers) */
import { FicheBase, Observation, Plante, Pollinisation, ResultatCSV, Semis, Tourbiere } from '../../core/modeles';
import { COLONNES_CSV, COLONNES_JOURNAL, COLONNES_POLLINISATIONS, COLONNES_SEMIS, COLONNES_TOURBIERES } from '../../core/constantes';
import { dateDePhoto, datesDe, photosDe, plantesDe } from '../../shared/fiches';
import { comparateurFrancais } from '../../shared/texte';

// Protège une valeur (guillemets, virgules, retours à la ligne) pour le CSV.
const champCSV = (valeur: unknown): string => {
  const texte = String(valeur ?? '');
  return /[",\r\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
};
// Colonne « photos » : « photos/ph123.jpg@2026-05-14|photos/ph456.jpg »
const colonnePhotos = (fiche: FicheBase): string => photosDe(fiche).map(id => `photos/${id}.jpg${dateDePhoto(fiche, id) ? '@' + dateDePhoto(fiche, id) : ''}`).join('|');
// Fabrique le texte d'un CSV : une ligne de titres, puis une ligne par fiche, rangées par identifiant.
function fichesVersCSV<T extends FicheBase>(fiches: T[], colonnes: string[], valeur: (fiche: T, colonne: string) => unknown): string {
  const lignes = [colonnes.join(',')];
  for (const fiche of [...fiches].sort((ficheA, ficheB) => comparateurFrancais.compare(ficheA.id || '', ficheB.id || ''))) lignes.push(colonnes.map(colonne => champCSV(valeur(fiche, colonne))).join(','));
  return '﻿' + lignes.join('\r\n') + '\r\n';
}
// Une fonction par fichier : collection.csv, semis.csv, tourbieres.csv, journal.csv, pollinisations.csv.
export const versCSV = (plantes: Plante[]): string => fichesVersCSV(plantes, COLONNES_CSV, (plante, colonne) => colonne === 'photos' ? colonnePhotos(plante) : plante[colonne]);
export const versCSVSemis = (semis: Semis[]): string => fichesVersCSV(semis, COLONNES_SEMIS, (unSemis, colonne) => colonne === 'photos' ? colonnePhotos(unSemis) : colonne === 'dates' ? datesDe(unSemis).join('|') : unSemis[colonne]);
export const versCSVTourbieres = (tourbieres: Tourbiere[]): string => fichesVersCSV(tourbieres, COLONNES_TOURBIERES, (tourbiere, colonne) => colonne === 'photos' ? colonnePhotos(tourbiere) : colonne === 'plantes' ? plantesDe(tourbiere).join('|') : tourbiere[colonne]);
export const versCSVJournal = (journal: Observation[]): string => fichesVersCSV(journal, COLONNES_JOURNAL, (observation, colonne) => observation[colonne]);
export const versCSVPollinisations = (pollinisations: Pollinisation[]): string => fichesVersCSV(pollinisations, COLONNES_POLLINISATIONS, (pollinisation, colonne) => pollinisation[colonne]);

// Découpe le texte d'un CSV en lignes et colonnes (séparateur virgule ou point-virgule).
export function lireCSV(texte: string): string[][] {
  texte = texte.replace(/^﻿/, '');
  const premiere = texte.split(/\r?\n/, 1)[0];
  const separateur = (premiere.match(/;/g) || []).length > (premiere.match(/,/g) || []).length ? ';' : ',';
  const lignes: string[][] = []; let ligne: string[] = [], champ = '', dansGuillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const caractere = texte[i];
    if (dansGuillemets) {
      if (caractere === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else dansGuillemets = false; }
      else champ += caractere;
    } else if (caractere === '"' && champ === '') dansGuillemets = true;
    else if (caractere === separateur) { ligne.push(champ); champ = ''; }
    else if (caractere === '\n' || caractere === '\r') {
      if (caractere === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
    } else champ += caractere;
  }
  if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes.filter(ligneLue => ligneLue.some(cellule => cellule.trim() !== ''));
}

// Transforme les lignes du CSV en fiches (plantes, semis ou tourbières).
// « requis » : la colonne sans laquelle une ligne est ignorée (« nom », ou « mere » pour les pollinisations).
export function csvVersFiches<T extends FicheBase>(lignes: string[][], colonnes: string[], prefixe: string, requis = 'nom'): ResultatCSV<T> {
  if (lignes.length < 1) return { erreur: 'Le fichier est vide.' };
  const entetes = lignes[0].map(entete => entete.trim().toLowerCase());
  const colonneRequise = entetes.indexOf(requis);
  if (colonneRequise < 0) return { erreur: `Colonne « ${requis} » introuvable : ce fichier ne vient pas de l’app.` };
  const connues = new Set(colonnes);
  const fiches: T[] = []; let ignorees = 0; const ids = new Set<string>();
  for (const ligne of lignes.slice(1)) {
    // (l'identifiant manquant est ajouté plus bas, le nom est vérifié juste après)
    const fiche = {} as FicheBase;
    entetes.forEach((entete, rang) => { if (connues.has(entete) && ligne[rang] && ligne[rang].trim()) fiche[entete] = ligne[rang].trim(); });
    if (!fiche[requis]) { ignorees++; continue; }
    fiches.push(fiche as T);
  }
  // identifiants manquants ou en double : on en génère
  let max = 0;
  const motif = new RegExp(`^${prefixe}(\\d+)$`);
  fiches.forEach(fiche => { const correspondance = motif.exec(fiche.id || ''); if (correspondance) max = Math.max(max, +correspondance[1]); });
  fiches.forEach(fiche => {
    if (!fiche.id || ids.has(fiche.id)) { fiche.id = prefixe + String(++max).padStart(3, '0'); fiche._idGenere = true; }
    ids.add(fiche.id);
  });
  if (!fiches.length) return { erreur: 'Aucune fiche avec un nom dans ce fichier.' };
  return { plantes: fiches, ignorees };
}
