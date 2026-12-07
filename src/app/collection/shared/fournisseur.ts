/* collection/shared/fournisseur.ts — champs d'une plante repris de la fiche de son fournisseur
   (affichés sur la fiche plante, gardés à jour par le formulaire). */
import { Plante } from '../../core/modeles';

// Champs repris de la fiche du fournisseur (« … depuis la fiche fournisseur … : a, b »).
export function champsFournisseur(plante: Plante): Set<string> {
  const correspondance = /fiche fournisseur[^:]*:\s*(.+)$/.exec(plante.infos_completees || '');
  return new Set(correspondance ? correspondance[1].split(',').map(colonne => colonne.trim()) : []);
}
