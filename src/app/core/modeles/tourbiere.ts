/* core/modeles/tourbiere.ts — une tourbière suivie en photo (colonnes de tourbieres.csv) */
import type { FicheBase } from './fiche';

export interface Tourbiere extends FicheBase {
  nom: string;
  emplacement?: string;
  notes?: string;
  /** Identifiants des plantes de la collection plantées dans la tourbière (écrits « P001|P012 » dans le CSV) */
  plantes?: string[];
}
