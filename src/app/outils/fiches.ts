/* outils/fiches.ts — outils communs aux plantes, semis et tourbières :
   photos d'une fiche, dates de semis, identifiants, graines → semis, fusion d'un import. */
import { FicheBase, IdPhoto, Plante, Semis } from '../modeles';

// Liste des identifiants de photos d'une fiche (plante, semis ou tourbière).
export const photosDe = (fiche: Pick<FicheBase, 'photos'>): IdPhoto[] => Array.isArray(fiche.photos) ? fiche.photos : (fiche.photos ? String(fiche.photos).split('|').filter(Boolean) : []);
// Identifiants des plantes d'une tourbière (colonne « plantes » : « P001|P012 »).
export const plantesDe = (tourbiere: { plantes?: string }): string[] => String(tourbiere.plantes || '').split(/[|,;\s]+/).filter(Boolean);
// Identifiant unique d'une nouvelle photo (ex. « phm1x2y3abcd »).
export const nouvelIdPhoto = (): IdPhoto => 'ph' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// Date associée à une photo (semis, tourbières).
export const dateDePhoto = (fiche: Pick<FicheBase, 'datesPhotos'>, id: IdPhoto): string => (fiche.datesPhotos || {})[id] || '';

// Dates de semis d'un semis, sans doublon et dans l'ordre.
export const datesDe = (semis: Pick<Semis, 'dates'>): string[] => [...new Set((Array.isArray(semis.dates) ? semis.dates : String(semis.dates || '').split('|')).map(date => String(date).trim()).filter(Boolean))].sort();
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

/* Fusion « Ajouter » d'un import : même identifiant = mise à jour (les photos existantes
   restent si le fichier n'en a pas), sinon ajout */
export function fusionner<T extends FicheBase>(actuelle: T[], importee: T[], prefixe: string): { liste: T[]; ajout: number; misesAJour: number } {
  const liste = actuelle.slice();
  let ajout = 0, misesAJour = 0;
  for (const fiche of importee) {
    const position = fiche._idGenere ? -1 : liste.findIndex(existante => existante.id === fiche.id);
    if (position >= 0) {
      if (!photosDe(fiche).length && photosDe(liste[position]).length) { fiche.photos = photosDe(liste[position]); if (liste[position].datesPhotos) fiche.datesPhotos = liste[position].datesPhotos; }
      if (fiche['forme'] === 'graines') { liste.push(fiche); continue; } // ira dans Semis
      liste[position] = fiche; misesAJour++; continue;
    }
    if (fiche._idGenere || liste.some(existante => existante.id === fiche.id)) fiche.id = nouvelId(liste, prefixe);
    liste.push(fiche); if (fiche['forme'] !== 'graines') ajout++;
  }
  return { liste, ajout, misesAJour: misesAJour };
}

// Enlève la marque temporaire « identifiant inventé » après un import.
export const sansMarque = <T extends FicheBase>({ _idGenere, ...fiche }: T): T => fiche as T;
