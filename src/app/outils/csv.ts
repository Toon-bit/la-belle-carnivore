/* outils/csv.ts — conversion fiches ⇄ tableau CSV (lisible dans Excel ou Numbers) */
import { FicheBase, Observation, Plante, Pollinisation, ResultatCSV, Semis, Tourbiere } from '../modeles';
import { COLONNES_CSV, COLONNES_JOURNAL, COLONNES_POLLIN, COLONNES_SEMIS, COLONNES_TOURB } from './constantes';
import { dateDePhoto, datesDe, photosDe } from './fiches';
import { coll } from './texte';

// Protège une valeur (guillemets, virgules, retours à la ligne) pour le CSV.
const champCSV = (v: unknown): string => {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
// Colonne « photos » : « photos/ph123.jpg@2026-05-14|photos/ph456.jpg »
const colonnePhotos = (f: FicheBase): string => photosDe(f).map(id => `photos/${id}.jpg${dateDePhoto(f, id) ? '@' + dateDePhoto(f, id) : ''}`).join('|');
// Fabrique le texte d'un CSV : une ligne de titres, puis une ligne par fiche, rangées par identifiant.
function fichesVersCSV<T extends FicheBase>(fiches: T[], colonnes: string[], valeur: (f: T, k: string) => unknown): string {
  const lignes = [colonnes.join(',')];
  for (const f of [...fiches].sort((a, b) => coll.compare(a.id || '', b.id || ''))) lignes.push(colonnes.map(k => champCSV(valeur(f, k))).join(','));
  return '﻿' + lignes.join('\r\n') + '\r\n';
}
// Une fonction par fichier : collection.csv, semis.csv, tourbieres.csv, journal.csv, pollinisations.csv.
export const versCSV = (plantes: Plante[]): string => fichesVersCSV(plantes, COLONNES_CSV, (p, k) => k === 'photos' ? colonnePhotos(p) : p[k]);
export const versCSVSemis = (semis: Semis[]): string => fichesVersCSV(semis, COLONNES_SEMIS, (s, k) => k === 'photos' ? colonnePhotos(s) : k === 'dates' ? datesDe(s).join('|') : s[k]);
export const versCSVTourb = (tourbieres: Tourbiere[]): string => fichesVersCSV(tourbieres, COLONNES_TOURB, (t, k) => k === 'photos' ? colonnePhotos(t) : t[k]);
export const versCSVJournal = (journal: Observation[]): string => fichesVersCSV(journal, COLONNES_JOURNAL, (o, k) => o[k]);
export const versCSVPollin = (pollinisations: Pollinisation[]): string => fichesVersCSV(pollinisations, COLONNES_POLLIN, (x, k) => x[k]);

// Découpe le texte d'un CSV en lignes et colonnes (séparateur virgule ou point-virgule).
export function lireCSV(texte: string): string[][] {
  texte = texte.replace(/^﻿/, '');
  const premiere = texte.split(/\r?\n/, 1)[0];
  const sep = (premiere.match(/;/g) || []).length > (premiere.match(/,/g) || []).length ? ';' : ',';
  const lignes: string[][] = []; let ligne: string[] = [], champ = '', guil = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guil) {
      if (c === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else guil = false; }
      else champ += c;
    } else if (c === '"' && champ === '') guil = true;
    else if (c === sep) { ligne.push(champ); champ = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
    } else champ += c;
  }
  if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes.filter(l => l.some(x => x.trim() !== ''));
}

// Transforme les lignes du CSV en fiches (plantes, semis ou tourbières).
// « requis » : la colonne sans laquelle une ligne est ignorée (« nom », ou « mere » pour les pollinisations).
export function csvVersFiches<T extends FicheBase>(lignes: string[][], colonnes: string[], prefixe: string, requis = 'nom'): ResultatCSV<T> {
  if (lignes.length < 1) return { erreur: 'Le fichier est vide.' };
  const entetes = lignes[0].map(h => h.trim().toLowerCase());
  const iNom = entetes.indexOf(requis);
  if (iNom < 0) return { erreur: `Colonne « ${requis} » introuvable : ce fichier ne vient pas de l’app.` };
  const connues = new Set(colonnes);
  const res: T[] = []; let ignorees = 0; const ids = new Set<string>();
  for (const l of lignes.slice(1)) {
    // (l'identifiant manquant est ajouté plus bas, le nom est vérifié juste après)
    const p = {} as FicheBase;
    entetes.forEach((h, i) => { if (connues.has(h) && l[i] && l[i].trim()) p[h] = l[i].trim(); });
    if (!p[requis]) { ignorees++; continue; }
    res.push(p as T);
  }
  // identifiants manquants ou en double : on en génère
  let max = 0;
  const motif = new RegExp(`^${prefixe}(\\d+)$`);
  res.forEach(p => { const m = motif.exec(p.id || ''); if (m) max = Math.max(max, +m[1]); });
  res.forEach(p => {
    if (!p.id || ids.has(p.id)) { p.id = prefixe + String(++max).padStart(3, '0'); p._idGenere = true; }
    ids.add(p.id);
  });
  if (!res.length) return { erreur: 'Aucune fiche avec un nom dans ce fichier.' };
  return { plantes: res, ignorees };
}
