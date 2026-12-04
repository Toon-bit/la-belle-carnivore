/* outils/fiches.ts — outils communs aux plantes, semis et tourbières :
   photos d'une fiche, dates de semis, identifiants, graines → semis, fusion d'un import. */
import { FicheBase, IdPhoto, Plante, Semis } from '../modeles';

// Liste des identifiants de photos d'une fiche (plante, semis ou tourbière).
export const photosDe = (p: Pick<FicheBase, 'photos'>): IdPhoto[] => Array.isArray(p.photos) ? p.photos : (p.photos ? String(p.photos).split('|').filter(Boolean) : []);
// Identifiants des plantes d'une tourbière (colonne « plantes » : « P001|P012 »).
export const plantesDe = (t: { plantes?: string }): string[] => String(t.plantes || '').split(/[|,;\s]+/).filter(Boolean);
// Identifiant unique d'une nouvelle photo (ex. « phm1x2y3abcd »).
export const nouvelIdPhoto = (): IdPhoto => 'ph' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// Date associée à une photo (semis, tourbières).
export const dateDePhoto = (p: Pick<FicheBase, 'datesPhotos'>, id: IdPhoto): string => (p.datesPhotos || {})[id] || '';

// Dates de semis d'un semis, sans doublon et dans l'ordre.
export const datesDe = (s: Pick<Semis, 'dates'>): string[] => [...new Set((Array.isArray(s.dates) ? s.dates : String(s.dates || '').split('|')).map(d => String(d).trim()).filter(Boolean))].sort();
export const derniereDate = (s: Semis): string => datesDe(s).slice(-1)[0] || '';

// Prochain identifiant libre d'une liste : P001, P002… (prefixe P, S ou T).
export function nouvelId(liste: FicheBase[], prefixe: string): string {
  let max = 0;
  const motif = new RegExp(`^${prefixe}(\\d+)$`);
  liste.forEach(x => { const m = motif.exec(x.id || ''); if (m) max = Math.max(max, +m[1]); });
  return prefixe + String(max + 1).padStart(3, '0');
}

/* Déplace les plantes « graines » vers les semis, sans rien perdre : tous leurs autres
   champs sont conservés et ressortent dans l'export.
   Une graine déjà déplacée (même id_plante) est mise à jour, pas dupliquée. */
export function integrerGraines(listePlantes: Plante[], listeSemis: Semis[]): { plantes: Plante[]; semis: Semis[]; n: number } {
  const restent: Plante[] = [], sem = listeSemis.slice();
  let n = 0;
  for (const p of listePlantes) {
    if (p.forme !== 'graines') { restent.push(p); continue; }
    n++;
    const { forme, date_semis, id, _idGenere, photos, ...champs } = p;
    const exist = !_idGenere && sem.find(x => x.id_plante && x.id_plante === id);
    if (exist) {
      const i = sem.indexOf(exist);
      sem[i] = { ...exist, ...champs, dates: datesDe({ dates: [...datesDe(exist), date_semis || ''] }) };
      if (!photosDe(exist).length && photos) sem[i].photos = photosDe({ photos });
    } else {
      const s: Semis = { ...champs, id: nouvelId(sem, 'S'), code: '', dates: date_semis ? [date_semis] : [] };
      if (!_idGenere && id) s.id_plante = id;
      if (photos) s.photos = photosDe({ photos });
      sem.push(s);
    }
  }
  return { plantes: restent, semis: sem, n };
}

/* Fusion « Ajouter » d'un import : même identifiant = mise à jour (les photos existantes
   restent si le fichier n'en a pas), sinon ajout */
export function fusionner<T extends FicheBase>(actuelle: T[], importee: T[], prefixe: string): { liste: T[]; ajout: number; maj: number } {
  const liste = actuelle.slice();
  let ajout = 0, maj = 0;
  for (const p of importee) {
    const i = p._idGenere ? -1 : liste.findIndex(x => x.id === p.id);
    if (i >= 0) {
      if (!photosDe(p).length && photosDe(liste[i]).length) { p.photos = photosDe(liste[i]); if (liste[i].datesPhotos) p.datesPhotos = liste[i].datesPhotos; }
      if (p['forme'] === 'graines') { liste.push(p); continue; } // ira dans Semis
      liste[i] = p; maj++; continue;
    }
    if (p._idGenere || liste.some(x => x.id === p.id)) p.id = nouvelId(liste, prefixe);
    liste.push(p); if (p['forme'] !== 'graines') ajout++;
  }
  return { liste, ajout, maj };
}

// Enlève la marque temporaire « identifiant inventé » après un import.
export const sansMarque = <T extends FicheBase>({ _idGenere, ...p }: T): T => p as T;
