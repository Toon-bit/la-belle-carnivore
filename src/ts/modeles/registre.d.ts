/* modeles/registre.d.ts — registre ICPS (data/registre.json) et conseils de culture (data/conseils.json) */

/** Un cultivar enregistré à l'ICPS, tel que lu dans data/registre.json */
interface CultivarBrut {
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
interface Cultivar extends CultivarBrut {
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
type IndexPossession = Map<string, Plante[]>;

/** Conseils de culture d'un genre (data/conseils.json) */
interface ConseilGenre {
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
