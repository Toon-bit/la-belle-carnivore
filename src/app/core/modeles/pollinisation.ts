/* core/modeles/pollinisation.ts — une pollinisation, c'est-à-dire un croisement entre deux
   plantes de la collection (colonnes de pollinisations.csv) */
import type { FicheBase } from './fiche';

/** Où en est le croisement (voir STATUTS_POLLINISATION dans core/constantes.ts) */
export type StatutPollinisation = 'prévue' | 'réalisée' | 'graines récoltées' | 'échouée';

export interface Pollinisation extends FicheBase {
  /** Identifiant de la plante mère (porte-graines), ex. « P012 » */
  mere?: string;
  /** Nom complet de la mère au moment de l'enregistrement (gardé si la plante disparaît) */
  mere_nom?: string;
  /** Identifiant de la plante père (donneuse de pollen) */
  pere?: string;
  pere_nom?: string;
  /** Date prévue ou date de la pollinisation (AAAA-MM-JJ) */
  date?: string;
  statut?: StatutPollinisation;
  /** Date de récolte des graines (AAAA-MM-JJ) */
  date_recolte?: string;
  notes?: string;
}
