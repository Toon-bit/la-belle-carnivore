/* =====================================================================
   core/modeles/fiche.ts — ce qui est commun aux plantes, semis et tourbières
   =====================================================================
   Les fichiers de core/modeles/ ne produisent aucun code : ils décrivent la forme
   des données pour que TypeScript vérifie tout le reste à la compilation. */

/** Identifiant d'une photo, par exemple « phm1x2y3abcd » (l'image est dans IndexedDB) */
export type IdPhoto = string;

/** Date de chaque photo (AAAA-MM-JJ), rangée par identifiant de photo */
export type DatesPhotos = Record<IdPhoto, string>;

/** Valeur possible d'un champ de fiche : presque toujours du texte (comme dans le CSV) */
export type ValeurChamp = string | string[] | DatesPhotos | boolean | undefined;

/** Base de toute fiche enregistrée sur le téléphone (plante, semis ou tourbière).
    Chaque champ correspond à une colonne du CSV exporté. */
export interface FicheBase {
  /** Identifiant : P001 (plante), S001 (semis), T001 (tourbière) */
  id: string;
  /** Photos de la fiche (écrites « a.jpg|b.jpg » dans le CSV, voir shared/fiches.ts) */
  photos?: IdPhoto[];
  datesPhotos?: DatesPhotos;
  /** Vrai pendant un import quand l'identifiant a été inventé (absent du fichier) */
  _idGenere?: boolean;
  /** Dates des photos lues dans un zip, avant conversion (import) */
  _datesNoms?: DatesPhotos;
  /** Autres colonnes du CSV, lues ou écrites par leur nom */
  [colonne: string]: ValeurChamp;
}

/** Les trois sortes de fiches qui ont des photos, pour savoir quelle liste enregistrer */
export type SorteFiche = 'plantes' | 'semis' | 'tourbieres';
