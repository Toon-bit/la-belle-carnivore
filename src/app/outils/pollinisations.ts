/* outils/pollinisations.ts — petites fonctions sur les pollinisations (croisements) :
   retrouver la mère et le père dans la collection, nommer le croisement. */
import { Plante, Pollinisation, StatutPollinisation } from '../modeles';
import { dateCourte } from './dates';
import { nomComplet } from './texte';

/** Un parent d'un croisement, prêt à afficher */
export interface Parent {
  /** La plante de la collection, si elle y est encore */
  plante?: Plante;
  genre: string;
  nom: string;
}

// La mère ou le père d'une pollinisation : la plante de la collection si elle existe
// encore, sinon le nom noté à l'enregistrement.
export function parentDe(po: Pollinisation, cote: 'mere' | 'pere', plantes: Plante[]): Parent {
  const id = po[cote], plante = id ? plantes.find(p => p.id === id) : undefined;
  if (plante) return { plante, genre: plante.genre || '', nom: plante.nom };
  return { genre: '', nom: String(po[`${cote}_nom`] || '') || 'inconnue' };
}

// La mère et le père prêts pour <lbc-nom> : le genre du père est vidé quand c'est celui de la mère.
export function parentsDe(po: Pollinisation, plantes: Plante[]): { mere: Parent; pere: Parent } {
  const mere = parentDe(po, 'mere', plantes), pere = parentDe(po, 'pere', plantes);
  return { mere, pere: { ...pere, genre: pere.genre === mere.genre ? '' : pere.genre } };
}

// Nom du croisement en texte simple : « Sarracenia flava × purpurea ». Le genre du père
// n'est pas répété quand c'est le même que celui de la mère.
export function nomCroisement(po: Pollinisation, plantes: Plante[]): string {
  const m = parentDe(po, 'mere', plantes), p = parentDe(po, 'pere', plantes);
  const nomP = p.genre && p.genre === m.genre ? p.nom : nomComplet(p);
  return `${nomComplet(m)} × ${nomP}`;
}

// Résumé d'une pollinisation pour la liste : « réalisée le 12 mai 2026 », « prévue le … »…
export function resumeStatut(po: Pollinisation): string {
  const le = (d: string | undefined): string => d ? ` le ${dateCourte(d)}` : '';
  switch (po.statut) {
    case 'prévue': return `prévue${le(po.date)}`;
    case 'graines récoltées': return `graines récoltées${le(po.date_recolte)}`;
    case 'échouée': return `échouée${po.date ? ` (pollinisée le ${dateCourte(po.date)})` : ''}`;
    default: return `pollinisée${le(po.date)}`;
  }
}

// Étape suivante proposée sur la fiche (« Marquer réalisée », « Graines récoltées »).
export function statutSuivant(po: Pollinisation): StatutPollinisation | null {
  if (po.statut === 'prévue') return 'réalisée';
  if (po.statut === 'réalisée' || !po.statut) return 'graines récoltées';
  return null;
}
