/* outils/texte.ts — petites fonctions sur les textes, utilisées partout
   (comparaison sans accents, tri à la française, mise en forme des valeurs). */
import { Plante } from '../modeles';
import { GENRES_PRINCIPAUX, MOIS } from './constantes';

// Versions simplifiées d'un texte (sans accents ni majuscules) pour comparer et chercher.
export const norm = (s: unknown): string => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const normTexte = (s: unknown): string => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Tri alphabétique à la française (é rangé avec e, 2 avant 10).
export const coll = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
// Nom complet : genre + nom (ex. « Drosera capensis »).
export const nomComplet = (p: { genre?: string; nom: string }): string => [p.genre, p.nom].filter(Boolean).join(' ');
// Date du jour, « AAAA-MM-JJ ».
export const auj = (): string => new Date().toISOString().slice(0, 10);
// Accord au pluriel : pluriel(3, 'plante', 'plantes') → « 3 plantes ».
export const pluriel = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

/** Nom botanique découpé : genre et épithète en italique, le reste (cultivar, codes) en romain */
export interface NomDecoupe { genre: string; epithete: string; reste: string; nom: string }
export function decouperNom(genre: string | undefined, nom: string | undefined): NomDecoupe {
  const m = String(nom || '').match(/^([a-zé]+)(\b.*)$/s);
  const epithete = !!m && !['x', 'sp', 'ssp', 'spp', 'var', 'subsp', 'f'].includes(m[1]);
  return { genre: genre || '', epithete: m && epithete ? m[1] : '', reste: m && epithete ? m[2] : '', nom: nom || '' };
}

// Met en forme la valeur d'un champ pour l'affichage sur la fiche (texte simple).
export function formatValeur(k: string, v: string): string {
  if (k === 'date_acquisition') {
    const m = /^(\d{4})-(\d{2})$/.exec(v);
    return m ? `${MOIS[+m[2] - 1]} ${m[1]}` : v;
  }
  if (k === 'date_semis') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    return m ? `${+m[3]} ${MOIS[+m[2] - 1]} ${m[1]}` : v;
  }
  if (k === 'prix_eur') {
    const n = Number(String(v).replace(',', '.'));
    if (n === 0) return 'offert';
    return isFinite(n) ? n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0 }) : v;
  }
  if (k === 'rusticite_c') return /^-?\d+([.,]\d+)?$/.test(v) ? `${v.replace('-', '−')} °C` : v;
  if (k === 'url') {
    try { return /^https?:\/\//i.test(v) ? new URL(v).hostname.replace(/^www\./, '') : v; } catch (e) { return v; /* lien libre */ }
  }
  return v;
}
// Adresse cliquable d'une valeur « url » (seulement http:// ou https://).
export const lienDe = (k: string, v: string): string | undefined => k === 'url' && /^https?:\/\//i.test(v) ? v : undefined;

// Groupe utilisé par les puces de filtre de la Collection.
export function groupeFiltre(p: Plante): string {
  if (p.categorie === 'accompagnement') return 'Accompagnement';
  return p.genre && GENRES_PRINCIPAUX.includes(p.genre) ? p.genre : 'Divers';
}
