/* modeles/tourbiere.ts — une tourbière suivie en photo (colonnes de tourbieres.csv) */
import type { FicheBase } from './fiche';

export interface Tourbiere extends FicheBase {
  nom: string;
  emplacement?: string;
  notes?: string;
  /** Plantes de la collection plantées dans la tourbière : identifiants « P001|P012 » */
  plantes?: string;
}
