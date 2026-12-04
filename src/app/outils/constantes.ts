/* =====================================================================
   outils/constantes.ts — réglages et listes fixes de l'app
   =====================================================================
   Noms des « tiroirs » du téléphone (localStorage) où sont rangées les
   données, champs des fiches, colonnes des fichiers CSV, mois, périodes.
   Ne pas changer les noms des tiroirs : ce sont eux qui retrouvent les
   données déjà enregistrées sur l'iPhone. */
import { Periode, Section, StatutPollinisation } from '../modeles';
import paquet from '../../../package.json';

// Numéro affiché dans l'onglet Sauvegarde : le champ « version » de package.json.
export const VERSION: string = paquet.version;

// Noms des « tiroirs » du localStorage (les mêmes qu'avant le passage à Angular).
export const CLE_PLANTES = 'lbc.plantes.v1';
export const CLE_META = 'lbc.meta.v1';
export const CLE_AVANT_IMPORT = 'lbc.plantes.avant-import';
export const CLE_SEMIS = 'lbc.semis.v1';
export const CLE_SEMIS_AVANT_IMPORT = 'lbc.semis.avant-import';
export const CLE_TOURB = 'lbc.tourbieres.v1';
export const CLE_TOURB_AVANT_IMPORT = 'lbc.tourbieres.avant-import';
export const CLE_JOURNAL = 'lbc.journal.v1';
export const CLE_JOURNAL_AVANT_IMPORT = 'lbc.journal.avant-import';
export const CLE_POLLIN = 'lbc.pollinisations.v1';
export const CLE_POLLIN_AVANT_IMPORT = 'lbc.pollinisations.avant-import';

// Étapes d'une pollinisation, dans l'ordre (la dernière est un abandon).
export const STATUTS_POLLINISATION: StatutPollinisation[] = ['prévue', 'réalisée', 'graines récoltées', 'échouée'];

// Genres qui ont leurs propres puces de filtre et leurs conseils de culture.
export const GENRES_PRINCIPAUX: string[] = ['Sarracenia', 'Drosera', 'Pinguicula', 'Dionaea'];
// Genres proposés dans la liste déroulante du formulaire (« Autre » ouvre une saisie libre).
export const GENRES_FORMULAIRE: string[] = ['Sarracenia', 'Drosera', 'Dionaea', 'Pinguicula'];
// Types de Drosera (champ « type », proposé seulement quand le genre est Drosera).
export const TYPES_DROSERA: string[] = ['pygmée', 'tempéré', 'tropical', 'sub-tropical'];
// Statuts possibles du rapprochement entre une plante et le registre ICPS.
export const STATUTS_ICPS: string[] = ['enregistré', 'probable', 'à vérifier', 'non vérifié', 'non trouvé', 'non enregistré', 'sans objet'];

/* Champs de la fiche, dans l'ordre d'affichage et d'édition.
   Les clés sont celles du fichier collection.csv (et de l'export). */
export const SECTIONS: Section[] = [
  { titre: 'Identité', champs: [
    { k: 'genre', label: 'Genre', type: 'genre', options: GENRES_FORMULAIRE },
    { k: 'type', label: 'Type', type: 'select', options: TYPES_DROSERA, siGenre: 'Drosera' },
    { k: 'nom', label: 'Nom', requis: true, aide: 'Sans le genre, par exemple : capensis ‘Bainskloof’' },
    { k: 'categorie', label: 'Catégorie', type: 'select', options: ['carnivore', 'accompagnement'] },
    { k: 'groupe', label: 'Espèce ou groupe', liste: true },
  ]},
  { titre: 'Acquisition', champs: [
    { k: 'fournisseur', label: 'Fournisseur', liste: true },
    { k: 'canal', label: 'Canal d’achat', liste: true },
    { k: 'date_acquisition', label: 'Date d’achat', type: 'month', demi: true },
    { k: 'date_semis', label: 'Date de semis', type: 'date', demi: true },
  ]},
  { titre: 'Culture', champs: [
    { k: 'emplacement', label: 'Emplacement', liste: true, demi: true },
    { k: 'rusticite_c', label: 'Rusticité (°C)', type: 'number', step: '1', demi: true, aide: 'Température minimale supportée' },
    { k: 'origine_geo', label: 'Origine', liste: true },
    { k: 'temperature', label: 'Températures acceptées', aide: 'Par exemple : 5 à 40 °C' },
    { k: 'exposition', label: 'Exposition', type: 'textarea' },
    { k: 'arrosage', label: 'Arrosage', type: 'textarea' },
    { k: 'substrat', label: 'Substrat', type: 'textarea' },
  ]},
  { titre: 'Registre ICPS', champs: [
    { k: 'icps_statut', label: 'Statut', type: 'select', options: STATUTS_ICPS },
    { k: 'icps_nom', label: 'Nom ICPS', aide: 'Par exemple : Sarracenia ‘Bella’' },
    { k: 'icps_obtenteur', label: 'Obtenteur' },
    { k: 'icps_annee', label: 'Année', type: 'number', step: '1' },
    { k: 'icps_remarque', label: 'Remarque', type: 'textarea' },
  ]},
  { titre: 'Liens et notes', champs: [
    { k: 'url', label: 'Lien vendeur', type: 'url' },
    { k: 'titre_fiche', label: 'Titre de la fiche' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
    { k: 'a_verifier', label: 'À vérifier', type: 'textarea' },
  ]},
];
// Liste à plat de tous les champs (sans les titres de sections).
export const CHAMPS = SECTIONS.flatMap(s => s.champs);

// Colonnes des fichiers CSV, dans l'ordre (export et import).
export const COLONNES_CSV: string[] = ['id', 'categorie', 'genre', 'nom', 'groupe', 'type', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'forme', 'fournisseur', 'canal', 'date_acquisition', 'date_semis', 'prix_eur', 'emplacement', 'rusticite_c', 'origine_geo',
  'temperature', 'exposition', 'arrosage', 'substrat', 'url', 'titre_fiche', 'notes', 'infos_completees', 'a_verifier', 'photos'];
export const COLONNES_SEMIS: string[] = ['id', 'genre', 'nom', 'code', 'dates', 'groupe', 'fournisseur', 'canal', 'date_acquisition', 'url', 'titre_fiche',
  'notes', 'infos_completees', 'a_verifier', 'categorie', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'origine_geo', 'temperature', 'exposition', 'arrosage', 'substrat', 'emplacement', 'rusticite_c', 'prix_eur', 'id_plante', 'id_pollinisation', 'photos'];
export const COLONNES_TOURB: string[] = ['id', 'nom', 'emplacement', 'notes', 'plantes', 'photos'];
export const COLONNES_POLLIN: string[] = ['id', 'statut', 'date', 'mere', 'mere_nom', 'pere', 'pere_nom', 'date_recolte', 'notes'];
export const COLONNES_JOURNAL: string[] = ['id', 'plante', 'nom', 'date', 'nb_fleurs', 'couleur_fleurs', 'nb_pieges', 'taille_pieges', 'couleur_pieges', 'nervures', 'opercule', 'notes'];

export const MOIS: string[] = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
// Périodes d'obtention des cultivars (registre ICPS).
export const PERIODES: Periode[] = [
  { k: 'av1990', label: 'Avant 1990', t: a => a < 1990 },
  { k: '1990', label: '1990 à 1999', t: a => a >= 1990 && a < 2000 },
  { k: '2000', label: '2000 à 2009', t: a => a >= 2000 && a < 2010 },
  { k: '2010', label: '2010 à 2019', t: a => a >= 2010 && a < 2020 },
  { k: '2020', label: '2020 et après', t: a => a >= 2020 },
];
