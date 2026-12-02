/* modeles/registre.ts — registre ICPS (data/registre.json) et conseils de culture (data/conseils.json) */
import type { Plante } from './plante';

/** Un cultivar enregistré à l'ICPS, tel que lu dans data/registre.json */
export interface CultivarBrut {
  genre: string;
  /** Nom entre apostrophes, ex. « 'Bella' » */
  cultivar: string;
  annee?: string;
  obtenteur?: string;
  deposant?: string;
  date_enregistrement?: string;
  parentage?: string;
  commentaire?: string;
  multiplication?: string;
  etymologie?: string;
  distinctions?: string;
  publication?: string;
  description?: string;
  /** Obtenteur abrégé, ex. « S.Drew & E.Erhart » */
  auteur?: string;
}

/** Un cultivar une fois chargé : avec les clés de recherche calculées au chargement */
export interface Cultivar extends CultivarBrut {
  /** Position dans le registre (sert dans l'adresse #/registre/N) */
  i: number;
  /** Année en nombre (null si inconnue) */
  n: number | null;
  /** Genre + nom simplifiés (sans accents, majuscules ni ponctuation) */
  cle: string;
  cleCourte: string;
  /** Texte simplifié dans lequel cherche la barre de recherche */
  recherche: string;
}

/** Plantes de la collection rangées par nom ICPS simplifié */
export type IndexPossession = Map<string, Plante[]>;

/** Conseils de culture d'un genre (data/conseils.json) */
export interface ConseilGenre {
  genre: string;
  /** Adresse de la page d'où viennent les conseils */
  source: string;
  croissance?: string;
  dormance?: string;
  exposition?: string;
  arrosage?: string;
  substrat?: string;
  /** Plage de températures, ex. « -15 à 45 °C » */
  temperature?: string;
  origine?: string;
  emplacement?: string;
}

/** Une espèce de Sarracenia et ses sous-espèces, variétés et formes (data/especes.json) */
export interface EspeceSarracenia {
  /** Nom de l'espèce, en minuscules (ex. « flava ») */
  espece: string;
  /** Note générale (hybrides les plus connus…), parfois vide */
  note: string;
  /** Lien vers une page de la source pour en savoir plus (facultatif) */
  lien?: string;
  /** Sous-espèces (ssp.), variétés (var.) et formes (f.) */
  taxons: { nom: string; description: string }[];
}

/** Contenu de data/especes.json : la source citée et les espèces */
export interface FichierEspeces {
  /** Adresse du site d'où viennent les descriptions */
  source: string;
  especes: EspeceSarracenia[];
}

/** Une offre de vente d'un cultivar sur un site (data/en-vente.json) */
export interface OffreVente {
  /** Nom ICPS du cultivar, ex. « Sarracenia 'Bella' » */
  icps: string;
  /** Nom tel qu'écrit sur le site */
  nom: string;
  /** Nom du site (pépinière) */
  site: string;
  /** Taille ou variante (« Moyenne », « 2 points de pousse »…), parfois vide */
  taille: string;
  /** Prix en euros (null si le site n'affiche pas de prix) */
  prix: number | null;
  /** Vrai si en stock au moment du relevé */
  stock: boolean;
  /** Adresse de la page du produit */
  url: string;
  remarque?: string;
}

/** Contenu de data/en-vente.json : date du relevé (AAAA-MM-JJ) et offres */
export interface FichierEnVente {
  releve: string;
  offres: OffreVente[];
}
