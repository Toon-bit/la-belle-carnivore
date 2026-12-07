/* core/modeles/journal.ts — une observation du journal d'une plante (colonnes de journal.csv)
   Le journal est une liste à part (comme les semis) : chaque observation désigne
   sa plante par son identifiant (P012…). Les champs « pièges » s'appellent urnes,
   pièges ou feuilles selon le genre (voir collection/shared/journal.ts). */
import type { FicheBase } from './fiche';

export interface Observation extends FicheBase {
  /** Identifiant de la plante observée (P012…) */
  plante: string;
  /** Nom complet de la plante au moment de l'observation, pour lire journal.csv dans Excel */
  nom: string;
  /** AAAA-MM-JJ */
  date: string;
  /* Floraison */
  nb_fleurs?: string;
  couleur_fleurs?: string;
  /* Urnes (Sarracenia, Nepenthes…), pièges (Dionaea) ou feuilles (Drosera, Pinguicula…) */
  nb_pieges?: string;
  /** Hauteur des urnes ou taille des pièges, en cm */
  taille_pieges?: string;
  couleur_pieges?: string;
  /** Urnes seulement */
  nervures?: string;
  opercule?: string;
  notes?: string;
}
