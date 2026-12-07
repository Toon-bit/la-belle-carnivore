/* collection/shared/journal.ts — journal d'observation des plantes : champs selon le genre, résumé d'une observation.
   Les urnes (nervures, opercule…) ne concernent que les plantes à urnes ; pour les
   autres carnivores, les mêmes colonnes décrivent les pièges ou les feuilles. */
import { Observation, Plante } from '../../core/modeles';
import { cleSimplifiee } from '../../shared/texte';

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

export function piegesDe(plante: Pick<Plante, 'genre' | 'categorie'>): PiegesGenre | null {
  const genre = cleSimplifiee(plante.genre);
  if (GENRES_URNES.includes(genre)) return { titre: 'Urnes', nombre: 'Nombre d’urnes', taille: 'Hauteur (cm)', urnes: true };
  if (GENRES_PIEGES.includes(genre)) return { titre: 'Pièges', nombre: 'Nombre de pièges', taille: 'Taille (cm)', urnes: false };
  if (plante.categorie === 'accompagnement') return null;
  return { titre: 'Feuilles', nombre: 'Nombre de feuilles', taille: 'Taille (cm)', urnes: false };
}

/** Une ligne du résumé d'une observation : « Fleurs : 3, rouge sombre » */
export interface LigneObservation { label: string; texte: string }

// Résumé lisible d'une observation, une ligne par thème (seulement ce qui est rempli).
export function resumeObservation(observation: Observation, pieges: PiegesGenre | null): LigneObservation[] {
  const valeur = (champ: keyof Observation): string => String(observation[champ] ?? '').trim();
  const lignes: LigneObservation[] = [];
  const nombreFleurs = valeur('nb_fleurs');
  const fleurs = [nombreFleurs ? (+nombreFleurs === 0 ? 'aucune fleur' : `${nombreFleurs} fleur${+nombreFleurs > 1 ? 's' : ''}`) : '', valeur('couleur_fleurs')].filter(Boolean).join(', ');
  if (fleurs) lignes.push({ label: 'Fleurs', texte: fleurs });
  const titre = pieges ? pieges.titre : 'Pièges';
  const taille = valeur('taille_pieges') ? `${valeur('taille_pieges')}${/^[\d.,\s]+$/.test(valeur('taille_pieges')) ? ' cm' : ''}` : '';
  const textePieges = [valeur('nb_pieges') ? `${valeur('nb_pieges')} ${titre.toLowerCase()}` : '', taille, valeur('couleur_pieges')].filter(Boolean).join(', ');
  if (textePieges) lignes.push({ label: titre, texte: textePieges });
  if (valeur('nervures')) lignes.push({ label: 'Nervures', texte: valeur('nervures') });
  if (valeur('opercule')) lignes.push({ label: 'Opercule', texte: valeur('opercule') });
  if (valeur('notes')) lignes.push({ label: 'Notes', texte: valeur('notes') });
  return lignes;
}
