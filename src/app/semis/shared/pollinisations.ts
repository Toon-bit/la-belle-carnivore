/* semis/shared/pollinisations.ts — petites fonctions sur les pollinisations (croisements) :
   retrouver la mère et le père dans la collection, nommer le croisement. */
import { Plante, Pollinisation, StatutPollinisation } from '../../core/modeles';
import { dateCourte } from '../../shared/dates';
import { nomComplet } from '../../shared/texte';

/** Un parent d'un croisement, prêt à afficher */
export interface Parent {
  /** La plante de la collection, si elle y est encore */
  plante?: Plante;
  genre: string;
  nom: string;
}

// La mère ou le père d'une pollinisation : la plante de la collection si elle existe
// encore, sinon le nom noté à l'enregistrement.
export function parentDe(pollinisation: Pollinisation, cote: 'mere' | 'pere', plantes: Plante[]): Parent {
  const id = pollinisation[cote], plante = id ? plantes.find(candidate => candidate.id === id) : undefined;
  if (plante) return { plante, genre: plante.genre || '', nom: plante.nom };
  return { genre: '', nom: String(pollinisation[`${cote}_nom`] || '') || 'inconnue' };
}

// La mère et le père prêts pour <lbc-nom> : le genre du père est vidé quand c'est celui de la mère.
export function parentsDe(pollinisation: Pollinisation, plantes: Plante[]): { mere: Parent; pere: Parent } {
  const mere = parentDe(pollinisation, 'mere', plantes), pere = parentDe(pollinisation, 'pere', plantes);
  return { mere, pere: { ...pere, genre: pere.genre === mere.genre ? '' : pere.genre } };
}

// Nom du croisement en texte simple : « Sarracenia flava × purpurea ». Le genre du père
// n'est pas répété quand c'est le même que celui de la mère.
export function nomCroisement(pollinisation: Pollinisation, plantes: Plante[]): string {
  const mere = parentDe(pollinisation, 'mere', plantes), pere = parentDe(pollinisation, 'pere', plantes);
  const nomPere = pere.genre && pere.genre === mere.genre ? pere.nom : nomComplet(pere);
  return `${nomComplet(mere)} × ${nomPere}`;
}

// Résumé d'une pollinisation pour la liste : « réalisée le 12 mai 2026 », « prévue le … »…
export function resumeStatut(pollinisation: Pollinisation): string {
  const leDate = (date: string | undefined): string => date ? ` le ${dateCourte(date)}` : '';
  switch (pollinisation.statut) {
    case 'prévue': return `prévue${leDate(pollinisation.date)}`;
    case 'graines récoltées': return `graines récoltées${leDate(pollinisation.date_recolte)}`;
    case 'échouée': return `échouée${pollinisation.date ? ` (pollinisée le ${dateCourte(pollinisation.date)})` : ''}`;
    default: return `pollinisée${leDate(pollinisation.date)}`;
  }
}

// Étape suivante proposée sur la fiche (« Marquer réalisée », « Graines récoltées »).
export function statutSuivant(pollinisation: Pollinisation): StatutPollinisation | null {
  if (pollinisation.statut === 'prévue') return 'réalisée';
  if (pollinisation.statut === 'réalisée' || !pollinisation.statut) return 'graines récoltées';
  return null;
}
