/* modeles/app.d.ts — réglages de l'app, formulaires, messages, photos, import */

/** Informations de suivi gardées sur le téléphone, à côté des données */
interface Meta {
  /** Date du premier import de la collection (AAAA-MM-JJ) */
  importe?: string;
  /** Dernière modification (horodatage en millisecondes) */
  modifie?: number;
  /** Dernier export (horodatage en millisecondes) */
  export?: number;
}

/** Préférences d'affichage gardées pendant que l'app est ouverte */
interface EtatAffichage {
  /** Recherche et filtre de genre de la Collection */
  q: string;
  genre: string;
  /** Recherche des Semis */
  qs: string;
  /** Recherche et filtres du Registre */
  r: { q: string; genre: string; possede: string; auteur: string; periode: string; tri: string };
  /** Position de défilement de chaque écran (par adresse) */
  defilement: Record<string, number>;
}

/** Un champ du formulaire d'une plante (voir SECTIONS dans commun.ts) */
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
}

/** Un groupe de champs du formulaire (Identité, Acquisition…) */
interface Section {
  titre: string;
  champs: Champ[];
}

/** Période d'obtention des cultivars (filtre du registre) */
interface Periode {
  k: string;
  label: string;
  /** Vrai si l'année fait partie de la période */
  t: (annee: number) => boolean;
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
  /** Photos datées (semis, tourbières) */
  dates?: boolean;
}

/** Fichier à mettre dans le zip d'export */
interface FichierZip {
  nom: string;
  donnees: Uint8Array<ArrayBuffer>;
}

/** Contenu d'un zip lu à l'import : nom de fichier → lecture de son contenu */
type EntreesZip = Map<string, () => Promise<Uint8Array<ArrayBuffer>>>;

/** Résultat de la lecture d'un fichier à importer */
interface LectureImport {
  entrees?: EntreesZip | null;
  /** Lignes sans nom laissées de côté */
  ignorees?: number;
  plantes?: Plante[];
  semis?: Semis[];
  tourbieres?: Tourbiere[];
  erreur?: string;
}

/** Données passées à un modèle HTML (voir rendre() dans commun.ts) */
type DonneesModele = { [cle: string]: unknown };

/** Résultat de la lecture d'un CSV : les fiches trouvées, ou la raison de l'échec */
type ResultatCSV<T> =
  | { erreur?: undefined; plantes: T[]; ignorees: number }
  | { erreur: string; plantes?: undefined; ignorees?: undefined };
