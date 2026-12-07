/* =====================================================================
   outils/constantes.ts — réglages et listes fixes de l'app
   =====================================================================
   Noms des « tiroirs » du téléphone (localStorage) où sont rangées les
   données, champs des fiches, colonnes des fichiers CSV, mois.
   Ne pas changer les noms des tiroirs : ce sont eux qui retrouvent les
   données déjà enregistrées sur l'iPhone. */
import { Section, Sorte, SorteFiche, StatutPollinisation } from '../modeles';
import paquet from '../../../package.json';

// Numéro affiché dans l'onglet Sauvegarde : le champ « version » de package.json.
export const VERSION: string = paquet.version;

// Noms des « tiroirs » du localStorage (les mêmes qu'avant le passage à Angular).
export const CLE_PLANTES = 'lbc.plantes.v1';
export const CLE_META = 'lbc.meta.v1';
export const CLE_AVANT_IMPORT = 'lbc.plantes.avant-import';
export const CLE_SEMIS = 'lbc.semis.v1';
export const CLE_SEMIS_AVANT_IMPORT = 'lbc.semis.avant-import';
export const CLE_TOURBIERES = 'lbc.tourbieres.v1';
export const CLE_TOURBIERES_AVANT_IMPORT = 'lbc.tourbieres.avant-import';
export const CLE_JOURNAL = 'lbc.journal.v1';
export const CLE_JOURNAL_AVANT_IMPORT = 'lbc.journal.avant-import';
export const CLE_POLLINISATIONS = 'lbc.pollinisations.v1';
export const CLE_POLLINISATIONS_AVANT_IMPORT = 'lbc.pollinisations.avant-import';

// Les 5 sortes de données, dans l'ordre, avec leur tiroir et celui de leur copie d'avant import.
export const SORTES: Sorte[] = ['plantes', 'semis', 'tourbieres', 'journal', 'pollinisations'];
// Les sortes de fiches qui ont des photos.
export const SORTES_AVEC_PHOTOS: SorteFiche[] = ['plantes', 'semis', 'tourbieres'];
export const TIROIRS: Record<Sorte, { courant: string; avantImport: string }> = {
  plantes: { courant: CLE_PLANTES, avantImport: CLE_AVANT_IMPORT },
  semis: { courant: CLE_SEMIS, avantImport: CLE_SEMIS_AVANT_IMPORT },
  tourbieres: { courant: CLE_TOURBIERES, avantImport: CLE_TOURBIERES_AVANT_IMPORT },
  journal: { courant: CLE_JOURNAL, avantImport: CLE_JOURNAL_AVANT_IMPORT },
  pollinisations: { courant: CLE_POLLINISATIONS, avantImport: CLE_POLLINISATIONS_AVANT_IMPORT },
};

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
    { colonne: 'genre', label: 'Genre', type: 'genre', options: GENRES_FORMULAIRE },
    { colonne: 'type', label: 'Type', type: 'select', options: TYPES_DROSERA, siGenre: 'Drosera' },
    { colonne: 'nom', label: 'Nom', requis: true, aide: 'Sans le genre, par exemple : capensis ‘Bainskloof’' },
    { colonne: 'categorie', label: 'Catégorie', type: 'select', options: ['carnivore', 'accompagnement'] },
    { colonne: 'groupe', label: 'Espèce ou groupe', liste: true },
  ]},
  { titre: 'Acquisition', champs: [
    { colonne: 'fournisseur', label: 'Fournisseur', liste: true },
    { colonne: 'canal', label: 'Canal d’achat', liste: true },
    { colonne: 'date_acquisition', label: 'Date d’achat', type: 'month', demi: true },
    { colonne: 'date_semis', label: 'Date de semis', type: 'date', demi: true },
  ]},
  { titre: 'Culture', champs: [
    { colonne: 'emplacement', label: 'Emplacement', liste: true, demi: true },
    { colonne: 'rusticite_c', label: 'Rusticité (°C)', type: 'number', step: '1', demi: true, aide: 'Température minimale supportée' },
    { colonne: 'origine_geo', label: 'Origine', liste: true },
    { colonne: 'temperature', label: 'Températures acceptées', aide: 'Par exemple : 5 à 40 °C' },
    { colonne: 'exposition', label: 'Exposition', type: 'textarea' },
    { colonne: 'arrosage', label: 'Arrosage', type: 'textarea' },
    { colonne: 'substrat', label: 'Substrat', type: 'textarea' },
  ]},
  { titre: 'Registre ICPS', champs: [
    { colonne: 'icps_statut', label: 'Statut', type: 'select', options: STATUTS_ICPS },
    { colonne: 'icps_nom', label: 'Nom ICPS', aide: 'Par exemple : Sarracenia ‘Bella’' },
    { colonne: 'icps_obtenteur', label: 'Obtenteur' },
    { colonne: 'icps_annee', label: 'Année', type: 'number', step: '1' },
    { colonne: 'icps_remarque', label: 'Remarque', type: 'textarea' },
  ]},
  { titre: 'Liens et notes', champs: [
    { colonne: 'url', label: 'Lien vendeur', type: 'url' },
    { colonne: 'titre_fiche', label: 'Titre de la fiche' },
    { colonne: 'notes', label: 'Notes', type: 'textarea' },
    { colonne: 'a_verifier', label: 'À vérifier', type: 'textarea' },
  ]},
];
// Liste à plat de tous les champs (sans les titres de sections).
export const CHAMPS = SECTIONS.flatMap(section => section.champs);

// Colonnes des fichiers CSV, dans l'ordre (export et import).
export const COLONNES_CSV: string[] = ['id', 'categorie', 'genre', 'nom', 'groupe', 'type', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'forme', 'fournisseur', 'canal', 'date_acquisition', 'date_semis', 'prix_eur', 'emplacement', 'rusticite_c', 'origine_geo',
  'temperature', 'exposition', 'arrosage', 'substrat', 'url', 'titre_fiche', 'notes', 'infos_completees', 'a_verifier', 'photos'];
export const COLONNES_SEMIS: string[] = ['id', 'genre', 'nom', 'code', 'dates', 'groupe', 'fournisseur', 'canal', 'date_acquisition', 'url', 'titre_fiche',
  'notes', 'infos_completees', 'a_verifier', 'categorie', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'origine_geo', 'temperature', 'exposition', 'arrosage', 'substrat', 'emplacement', 'rusticite_c', 'prix_eur', 'id_plante', 'id_pollinisation', 'photos'];
export const COLONNES_TOURBIERES: string[] = ['id', 'nom', 'emplacement', 'notes', 'plantes', 'photos'];
export const COLONNES_POLLINISATIONS: string[] = ['id', 'statut', 'date', 'mere', 'mere_nom', 'pere', 'pere_nom', 'date_recolte', 'notes'];
export const COLONNES_JOURNAL: string[] = ['id', 'plante', 'nom', 'date', 'nb_fleurs', 'couleur_fleurs', 'nb_pieges', 'taille_pieges', 'couleur_pieges', 'nervures', 'opercule', 'notes'];

export const MOIS: string[] = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
