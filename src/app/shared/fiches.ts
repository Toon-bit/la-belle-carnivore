/* shared/fiches.ts — outils communs aux plantes, semis et tourbières :
   photos d'une fiche, dates de semis, identifiants, graines → semis, fusion d'un import. */
import { FicheBase, FichesParSorte, IdPhoto, Plante, Semis, Sorte, Tourbiere } from '../core/modeles';

// Liste des identifiants de photos d'une fiche (plante, semis ou tourbière).
export const photosDe = (fiche: Pick<FicheBase, 'photos'>): IdPhoto[] => fiche.photos ?? [];
// Identifiants des plantes d'une tourbière.
export const plantesDe = (tourbiere: Pick<Tourbiere, 'plantes'>): string[] => tourbiere.plantes ?? [];
// Identifiant unique d'une nouvelle photo (ex. « phm1x2y3abcd »).
export const nouvelIdPhoto = (): IdPhoto => 'ph' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// Date associée à une photo (semis, tourbières).
export const dateDePhoto = (fiche: Pick<FicheBase, 'datesPhotos'>, id: IdPhoto): string => (fiche.datesPhotos || {})[id] || '';

// Dates de semis d'un semis, sans doublon et dans l'ordre.
export const datesDe = (semis: Pick<Semis, 'dates'>): string[] => [...new Set((semis.dates ?? []).map(date => date.trim()).filter(Boolean))].sort();

/* ---------- Colonnes « liste » venues de l'extérieur ----------
   Dans le CSV, les colonnes photos, dates et plantes sont écrites « a|b » ; les données
   enregistrées par une ancienne version de l'app peuvent aussi les avoir gardées en texte.
   Ces fonctions, appelées à la lecture (CSV importé, téléphone, collection de départ),
   en font des listes : ensuite, ces colonnes sont toujours des listes. */
// Valeur lue : déjà une liste, ou texte découpé aux séparateurs (morceaux vides retirés).
const listeLue = (valeur: unknown, separateurs: RegExp): string[] =>
  (Array.isArray(valeur) ? valeur.map(String) : String(valeur ?? '').split(separateurs)).filter(Boolean);
// Fiche lue : ses photos en liste.
export const normaliserPhotos = <T extends FicheBase>(fiche: T): T => fiche.photos === undefined ? fiche : { ...fiche, photos: listeLue(fiche.photos, /\|/) };
// Semis lu : ses photos et ses dates en listes (dates triées, sans doublon).
export function normaliserSemis(semis: Semis): Semis {
  const lu = normaliserPhotos(semis);
  return semis.dates === undefined ? lu : { ...lu, dates: datesDe({ dates: listeLue(semis.dates, /\|/) }) };
}
// Tourbière lue : ses photos et ses plantes en listes (« | », virgule, point-virgule ou espaces entre les identifiants).
export function normaliserTourbiere(tourbiere: Tourbiere): Tourbiere {
  const lue = normaliserPhotos(tourbiere);
  return tourbiere.plantes === undefined ? lue : { ...lue, plantes: listeLue(tourbiere.plantes, /[|,;\s]+/) };
}
// Fiche lue d'une sorte de données (le journal et les pollinisations n'ont pas de colonne « liste »).
const NORMALISATIONS: { [S in Sorte]: (fiche: FichesParSorte[S]) => FichesParSorte[S] } = {
  plantes: normaliserPhotos, semis: normaliserSemis, tourbieres: normaliserTourbiere,
  journal: observation => observation, pollinisations: pollinisation => pollinisation,
};
export const normaliser = <S extends Sorte>(sorte: S, fiche: FichesParSorte[S]): FichesParSorte[S] => NORMALISATIONS[sorte](fiche);
export const derniereDate = (semis: Semis): string => datesDe(semis).slice(-1)[0] || '';

// Nouvelle liste où la fiche de même identifiant est remplacée (les fiches ne sont jamais
// modifiées sur place : les écrans qui les lisent voient ainsi chaque changement).
export const remplacerFiche = <T extends FicheBase>(liste: T[], fiche: T): T[] => liste.map(existante => existante.id === fiche.id ? fiche : existante);

// Prochain identifiant libre d'une liste : P001, P002… (prefixe P, S ou T).
export function nouvelId(liste: FicheBase[], prefixe: string): string {
  let max = 0;
  const motif = new RegExp(`^${prefixe}(\\d+)$`);
  liste.forEach(fiche => { const correspondance = motif.exec(fiche.id || ''); if (correspondance) max = Math.max(max, +correspondance[1]); });
  return prefixe + String(max + 1).padStart(3, '0');
}

/* Déplace les plantes « graines » vers les semis, sans rien perdre : tous leurs autres
   champs sont conservés et ressortent dans l'export.
   Une graine déjà déplacée (même id_plante) est mise à jour, pas dupliquée. */
export function integrerGraines(listePlantes: Plante[], listeSemis: Semis[]): { plantes: Plante[]; semis: Semis[]; nombreGraines: number } {
  const restent: Plante[] = [], semisMisAJour = listeSemis.slice();
  let nombreGraines = 0;
  for (const plante of listePlantes) {
    if (plante.forme !== 'graines') { restent.push(plante); continue; }
    nombreGraines++;
    const { forme, date_semis, id, _idGenere, photos, ...champs } = plante;
    const semisExistant = !_idGenere && semisMisAJour.find(semis => semis.id_plante && semis.id_plante === id);
    if (semisExistant) {
      const position = semisMisAJour.indexOf(semisExistant);
      semisMisAJour[position] = { ...semisExistant, ...champs, dates: datesDe({ dates: [...datesDe(semisExistant), date_semis || ''] }) };
      if (!photosDe(semisExistant).length && photos) semisMisAJour[position].photos = photosDe({ photos });
    } else {
      const nouveauSemis: Semis = { ...champs, id: nouvelId(semisMisAJour, 'S'), code: '', dates: date_semis ? [date_semis] : [] };
      if (!_idGenere && id) nouveauSemis.id_plante = id;
      if (photos) nouveauSemis.photos = photosDe({ photos });
      semisMisAJour.push(nouveauSemis);
    }
  }
  return { plantes: restent, semis: semisMisAJour, nombreGraines: nombreGraines };
}

// La fiche importée, avec les photos de la fiche existante si elle n'en a pas.
function avecPhotosExistantes<T extends FicheBase>(importee: T, existante: T): T {
  if (photosDe(importee).length || !photosDe(existante).length) return importee;
  const fiche: T = { ...importee, photos: photosDe(existante) };
  if (existante.datesPhotos) fiche.datesPhotos = existante.datesPhotos;
  return fiche;
}

/* Fusion « Ajouter » d'un import : même identifiant = mise à jour (les photos existantes
   restent si le fichier n'en a pas), sinon ajout. Les fiches reçues ne sont pas modifiées. */
export function fusionner<T extends FicheBase>(actuelle: T[], importees: T[], prefixe: string): { liste: T[]; ajout: number; misesAJour: number } {
  const liste = actuelle.slice();
  let ajout = 0, misesAJour = 0;
  for (const importee of importees) {
    const position = importee._idGenere ? -1 : liste.findIndex(existante => existante.id === importee.id);
    if (position >= 0) {
      const fiche = avecPhotosExistantes(importee, liste[position]);
      if (fiche['forme'] === 'graines') { liste.push(fiche); continue; } // ira dans Semis
      liste[position] = fiche; misesAJour++; continue;
    }
    const aBesoinDUnNouvelId = importee._idGenere || liste.some(existante => existante.id === importee.id);
    const fiche: T = aBesoinDUnNouvelId ? { ...importee, id: nouvelId(liste, prefixe) } : importee;
    liste.push(fiche); if (fiche['forme'] !== 'graines') ajout++;
  }
  return { liste, ajout, misesAJour };
}

// Enlève la marque temporaire « identifiant inventé » après un import.
export const sansMarque = <T extends FicheBase>({ _idGenere, ...fiche }: T): T => fiche as T;
