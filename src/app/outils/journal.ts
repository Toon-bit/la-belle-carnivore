/* outils/journal.ts — journal d'observation des plantes : champs selon le genre, résumé d'une observation.
   Les urnes (nervures, opercule…) ne concernent que les plantes à urnes ; pour les
   autres carnivores, les mêmes colonnes décrivent les pièges ou les feuilles. */
import { Observation, Plante } from '../modeles';
import { norm } from './texte';

/** Ce que l'on observe sur les pièges d'un genre (null : pas de pièges, ex. plante d'accompagnement) */
export interface PiegesGenre {
  /** « Urnes », « Pièges » ou « Feuilles » */
  titre: string;
  /** Intitulé du nombre (« Nombre d'urnes »…) et de la taille */
  nombre: string;
  taille: string;
  /** Vrai pour les plantes à urnes : nervures et opercule */
  urnes: boolean;
}

// Genres à urnes, et genres dont on observe les pièges plutôt que les feuilles.
const GENRES_URNES = ['sarracenia', 'nepenthes', 'heliamphora', 'darlingtonia', 'cephalotus'];
const GENRES_PIEGES = ['dionaea', 'aldrovanda'];

export function piegesDe(p: Pick<Plante, 'genre' | 'categorie'>): PiegesGenre | null {
  const g = norm(p.genre);
  if (GENRES_URNES.includes(g)) return { titre: 'Urnes', nombre: 'Nombre d’urnes', taille: 'Hauteur (cm)', urnes: true };
  if (GENRES_PIEGES.includes(g)) return { titre: 'Pièges', nombre: 'Nombre de pièges', taille: 'Taille (cm)', urnes: false };
  if (p.categorie === 'accompagnement') return null;
  return { titre: 'Feuilles', nombre: 'Nombre de feuilles', taille: 'Taille (cm)', urnes: false };
}

/** Une ligne du résumé d'une observation : « Fleurs : 3, rouge sombre » */
export interface LigneObservation { label: string; texte: string }

// Résumé lisible d'une observation, une ligne par thème (seulement ce qui est rempli).
export function resumeObservation(o: Observation, pieges: PiegesGenre | null): LigneObservation[] {
  const v = (k: keyof Observation): string => String(o[k] ?? '').trim();
  const lignes: LigneObservation[] = [];
  const nb = v('nb_fleurs');
  const fleurs = [nb ? (+nb === 0 ? 'aucune fleur' : `${nb} fleur${+nb > 1 ? 's' : ''}`) : '', v('couleur_fleurs')].filter(Boolean).join(', ');
  if (fleurs) lignes.push({ label: 'Fleurs', texte: fleurs });
  const titre = pieges ? pieges.titre : 'Pièges';
  const taille = v('taille_pieges') ? `${v('taille_pieges')}${/^[\d.,\s]+$/.test(v('taille_pieges')) ? ' cm' : ''}` : '';
  const p = [v('nb_pieges') ? `${v('nb_pieges')} ${titre.toLowerCase()}` : '', taille, v('couleur_pieges')].filter(Boolean).join(', ');
  if (p) lignes.push({ label: titre, texte: p });
  if (v('nervures')) lignes.push({ label: 'Nervures', texte: v('nervures') });
  if (v('opercule')) lignes.push({ label: 'Opercule', texte: v('opercule') });
  if (v('notes')) lignes.push({ label: 'Notes', texte: v('notes') });
  return lignes;
}
