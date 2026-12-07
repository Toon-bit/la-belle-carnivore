/* Tests des champs repris de la fiche du fournisseur. */
import { describe, expect, it } from 'vitest';
import { champsFournisseur } from './fournisseur';

describe('champsFournisseur', () => {
  it('champsFournisseur avec une mention « fiche fournisseur » rend les colonnes citées', () => {
    const plante = { id: 'P001', nom: 'a', infos_completees: 'Complété le 2026-05-01 depuis la fiche fournisseur (Nature et Paysages) : rusticite_c, exposition' };
    expect([...champsFournisseur(plante)]).toEqual(['rusticite_c', 'exposition']);
  });
  it('champsFournisseur sans mention rend un ensemble vide', () => {
    expect(champsFournisseur({ id: 'P001', nom: 'a' }).size).toBe(0);
  });
});
