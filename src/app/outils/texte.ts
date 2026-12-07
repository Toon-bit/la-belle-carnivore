/* outils/texte.ts — petites fonctions sur les textes, utilisées partout
   (comparaison sans accents, tri à la française, mise en forme des valeurs). */
import { Plante } from '../modeles';
import { GENRES_PRINCIPAUX, MOIS } from './constantes';

// Versions simplifiées d'un texte (sans accents ni majuscules) pour comparer et chercher.
export const cleSimplifiee = (texte: unknown): string => String(texte ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const texteSimplifie = (texte: unknown): string => String(texte ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Tri alphabétique à la française (é rangé avec e, 2 avant 10).
export const comparateurFrancais = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
// Nom complet : genre + nom (ex. « Drosera capensis »).
export const nomComplet = (fiche: { genre?: string; nom: string }): string => [fiche.genre, fiche.nom].filter(Boolean).join(' ');
// Date du jour, « AAAA-MM-JJ ».
export const dateDuJour = (): string => new Date().toISOString().slice(0, 10);
// Accord au pluriel : pluriel(3, 'plante', 'plantes') → « 3 plantes ».
export const pluriel = (nombre: number, un: string, plusieurs: string): string => `${nombre} ${nombre > 1 ? plusieurs : un}`;

/** Nom botanique découpé : genre et épithète en italique, le reste (cultivar, codes) en romain */
export interface NomDecoupe { genre: string; epithete: string; reste: string; nom: string }
export function decouperNom(genre: string | undefined, nom: string | undefined): NomDecoupe {
  const decoupage = String(nom || '').match(/^([a-zé]+)(\b.*)$/s);
  const epithete = !!decoupage && !['x', 'sp', 'ssp', 'spp', 'var', 'subsp', 'f'].includes(decoupage[1]);
  return { genre: genre || '', epithete: decoupage && epithete ? decoupage[1] : '', reste: decoupage && epithete ? decoupage[2] : '', nom: nom || '' };
}

// Met en forme la valeur d'un champ pour l'affichage sur la fiche (texte simple).
export function formatValeur(colonne: string, valeur: string): string {
  if (colonne === 'date_acquisition') {
    const date = /^(\d{4})-(\d{2})$/.exec(valeur);
    return date ? `${MOIS[+date[2] - 1]} ${date[1]}` : valeur;
  }
  if (colonne === 'date_semis') {
    const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valeur);
    return date ? `${+date[3]} ${MOIS[+date[2] - 1]} ${date[1]}` : valeur;
  }
  if (colonne === 'prix_eur') {
    const prix = Number(String(valeur).replace(',', '.'));
    if (prix === 0) return 'offert';
    return isFinite(prix) ? prix.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: prix % 1 ? 2 : 0 }) : valeur;
  }
  if (colonne === 'rusticite_c') return /^-?\d+([.,]\d+)?$/.test(valeur) ? `${valeur.replace('-', '−')} °C` : valeur;
  if (colonne === 'url') {
    try { return /^https?:\/\//i.test(valeur) ? new URL(valeur).hostname.replace(/^www\./, '') : valeur; } catch (erreur) { return valeur; /* lien libre */ }
  }
  return valeur;
}
// Adresse cliquable d'une valeur « url » (seulement http:// ou https://).
export const lienDe = (colonne: string, valeur: string): string | undefined => colonne === 'url' && /^https?:\/\//i.test(valeur) ? valeur : undefined;

// Groupe utilisé par les puces de filtre de la Collection.
export function groupeFiltre(plante: Plante): string {
  if (plante.categorie === 'accompagnement') return 'Accompagnement';
  return plante.genre && GENRES_PRINCIPAUX.includes(plante.genre) ? plante.genre : 'Divers';
}
