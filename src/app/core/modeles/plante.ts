/* core/modeles/plante.ts — une plante de la collection (colonnes de collection.csv) */
import type { FicheBase } from './fiche';

export interface Plante extends FicheBase {
  /** Le seul champ obligatoire, sans le genre (ex. « capensis 'Bainskloof' ») */
  nom: string;
  genre?: string;
  /** « carnivore » ou « accompagnement » */
  categorie?: string;
  /** Espèce ou groupe de rattachement (ex. « flava ») */
  groupe?: string;
  /** Drosera seulement : « pygmée », « tempéré », « tropical » ou « sub-tropical » */
  type?: string;
  /** « plant » ou « graines » (les graines partent dans l'onglet Semis) */
  forme?: string;
  /* Registre ICPS */
  icps_statut?: string;
  icps_nom?: string;
  icps_obtenteur?: string;
  icps_annee?: string;
  icps_remarque?: string;
  /* Acquisition */
  fournisseur?: string;
  canal?: string;
  /** AAAA-MM */
  date_acquisition?: string;
  /** AAAA-MM-JJ */
  date_semis?: string;
  /** Plus affiché, mais conservé dans l'export */
  prix_eur?: string;
  /* Culture */
  emplacement?: string;
  rusticite_c?: string;
  origine_geo?: string;
  temperature?: string;
  exposition?: string;
  arrosage?: string;
  substrat?: string;
  /* Liens et notes */
  url?: string;
  titre_fiche?: string;
  notes?: string;
  /** Champs remplis depuis la fiche du fournisseur (« depuis la fiche fournisseur … : a, b ») */
  infos_completees?: string;
  a_verifier?: string;
}
