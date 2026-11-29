/* =====================================================================
   La Belle Carnivore — src/ts/types.d.ts (formes des données)
   =====================================================================
   Ce fichier ne produit aucun code : il décrit seulement la forme des
   données pour que TypeScript vérifie les autres fichiers à la compilation.
*/

/** Une fiche (plante, semis ou tourbière). Chaque champ correspond à une
    colonne du CSV exporté (nom, genre, fournisseur…), toujours facultatif
    sauf le nom. */
interface Fiche {
  id?: string;
  nom?: string;
  genre?: string;
  photos?: string[];
  /** Date de chaque photo, par identifiant de photo (AAAA-MM-JJ) */
  datesPhotos?: Record<string, string>;
  [champ: string]: any;
}

/** Informations de suivi gardées sur le téléphone, à côté des données */
interface Meta {
  /** Date du premier import de la collection (AAAA-MM-JJ) */
  importe?: string;
  /** Dernière modification (horodatage en millisecondes) */
  modifie?: number;
  /** Dernier export (horodatage en millisecondes) */
  export?: number;
}

/** Un champ du formulaire d'une fiche (voir SECTIONS dans commun.ts) */
interface Champ {
  /** Nom de la colonne CSV */
  k: string;
  /** Intitulé affiché */
  label: string;
  /** Type de saisie : text (par défaut), select, textarea, month, date, number, url */
  type?: string;
  options?: string[];
  requis?: boolean;
  aide?: string;
  /** Propose les valeurs déjà saisies dans d'autres fiches */
  liste?: boolean;
  /** Occupe une demi-largeur (deux champs côte à côte) */
  demi?: boolean;
  step?: string;
  [autre: string]: any;
}

/** Un groupe de champs du formulaire (Identité, Acquisition…) */
interface Section {
  titre: string;
  champs: Champ[];
  [autre: string]: any;
}

/** Bouton facultatif d'un message temporaire (ex. « Annuler ») */
interface ActionToast {
  label: string;
  fn: () => void;
}

/** Réglages de la bande de photos et de la visionneuse */
interface OptionsPhotos {
  /** Fonction d'enregistrement à utiliser (par défaut : sauver) */
  sauver?: () => void;
  /** Fonction à rappeler pour redessiner l'écran */
  rendre?: () => void;
  /** Afficher la date sur chaque photo (suivi daté) */
  dates?: boolean;
  [autre: string]: any;
}
