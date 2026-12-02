/* modeles/semis.ts — un semis (colonnes de semis.csv) */
import type { FicheBase } from './fiche';

export interface Semis extends FicheBase {
  nom: string;
  genre?: string;
  /** Repère libre : étiquette du pot, numéro de lot… */
  code?: string;
  /** Dates de semis (AAAA-MM-JJ) ; dans un CSV, texte « d1|d2 » avant conversion */
  dates?: string[] | string;
  groupe?: string;
  fournisseur?: string;
  canal?: string;
  date_acquisition?: string;
  url?: string;
  notes?: string;
  a_verifier?: string;
  /** Identifiant de la plante « graines » d'origine, pour éviter les doublons à l'import */
  id_plante?: string;
  /** Identifiant de la pollinisation dont viennent les graines (ex. « X003 ») */
  id_pollinisation?: string;
}
