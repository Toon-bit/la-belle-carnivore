/* modeles/app.ts — réglages de l'app, formulaires, messages, photos, import */
import type { Fiche, SorteFiche } from './index';
import type { Observation } from './journal';
import type { Plante } from './plante';
import type { Pollinisation } from './pollinisation';
import type { Semis } from './semis';
import type { Tourbiere } from './tourbiere';

/** Informations de suivi gardées sur le téléphone, à côté des données */
export interface Meta {
  /** Date du premier import de la collection (AAAA-MM-JJ) */
  importe?: string;
  /** Dernière modification (horodatage en millisecondes) */
  modifie?: number;
  /** Dernier export (horodatage en millisecondes) */
  export?: number;
}

/** Préférences d'affichage gardées pendant que l'app est ouverte */
export interface EtatAffichage {
  /** Recherche et filtre de genre de la Collection */
  q: string;
  genre: string;
  /** Recherche des Semis */
  qs: string;
  /** Statut choisi dans Semis → Pollinisation */
  po: string;
  /** Recherche et filtres du Registre */
  r: { q: string; genre: string; possede: string; auteur: string; periode: string; tri: string };
  /** Recherche et espèce choisie du Registre → Espèces */
  e: { q: string; espece: string };
  /** Recherche, site choisi, tri et disponibilité du Registre → En vente */
  v: { q: string; site: string; tri: string; stock: string };
  /** Position de défilement de chaque écran (par adresse) */
  defilement: Record<string, number>;
}

/** Un champ du formulaire d'une plante (voir SECTIONS dans outils/constantes.ts) */
export interface Champ {
  /** Nom de la colonne CSV */
  k: string;
  /** Intitulé affiché */
  label: string;
  /** Type de saisie : text (par défaut), select, genre (liste des genres + « Autre »), textarea, month, date, number, url */
  type?: string;
  options?: string[];
  requis?: boolean;
  aide?: string;
  /** Propose les valeurs déjà saisies dans d'autres fiches */
  liste?: boolean;
  /** Occupe une demi-largeur (deux champs côte à côte) */
  demi?: boolean;
  step?: string;
  /** N'apparaît que pour ce genre (ex. le type des Drosera) */
  siGenre?: string;
}

/** Un groupe de champs du formulaire (Identité, Acquisition…) */
export interface Section {
  titre: string;
  champs: Champ[];
}

/** Période d'obtention des cultivars (filtre du registre) */
export interface Periode {
  k: string;
  label: string;
  /** Vrai si l'année fait partie de la période */
  t: (annee: number) => boolean;
}

/** Bouton facultatif d'un message temporaire (ex. « Annuler ») */
export interface ActionToast {
  label: string;
  fn: () => void;
}

/** Une ligne « intitulé / valeur » d'une fiche (voir partage/champ.ts) */
export interface LigneFiche {
  label: string;
  /** Valeur déjà mise en forme (texte simple) */
  texte: string;
  /** Adresse si la valeur est un lien vers un site extérieur */
  lien?: string;
  /** Vrai si la valeur vient de la fiche du fournisseur (mention « ❦ fournisseur ») */
  marque?: boolean;
  /** Valeur du genre gardée en repère quand elle diffère */
  repere?: string;
}

/** Ce que reçoit la visionneuse plein écran (voir services/visionneuse.service.ts) */
export interface OuvertureVisionneuse {
  fiche: Fiche;
  /** Liste à enregistrer après une modification */
  sorte: SorteFiche;
  /** Photo affichée en premier (position dans fiche.photos) */
  depart: number;
  /** Adresses affichables des photos, dans l'ordre de fiche.photos */
  urls: (string | null)[];
  /** Photos datées (semis, tourbières) */
  dates: boolean;
  /** À rappeler après une modification, pour redessiner les photos */
  apres: () => void;
}

/** Fichier à mettre dans le zip d'export */
export interface FichierZip {
  nom: string;
  donnees: Uint8Array<ArrayBuffer>;
}

/** Contenu d'un zip lu à l'import : nom de fichier → lecture de son contenu */
export type EntreesZip = Map<string, () => Promise<Uint8Array<ArrayBuffer>>>;

/** Résultat de la lecture d'un fichier à importer */
export interface LectureImport {
  entrees?: EntreesZip | null;
  /** Lignes sans nom laissées de côté */
  ignorees?: number;
  plantes?: Plante[];
  semis?: Semis[];
  tourbieres?: Tourbiere[];
  /** Observations du journal des plantes (journal.csv) */
  journal?: Observation[];
  pollinisations?: Pollinisation[];
  erreur?: string;
}

/** Résultat de la lecture d'un CSV : les fiches trouvées, ou la raison de l'échec */
export type ResultatCSV<T> =
  | { erreur?: undefined; plantes: T[]; ignorees: number }
  | { erreur: string; plantes?: undefined; ignorees?: undefined };

