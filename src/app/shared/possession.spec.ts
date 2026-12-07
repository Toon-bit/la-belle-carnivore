/* Tests de la règle « je l'ai » : quelles plantes de ma collection correspondent à un
   cultivar (« Sarracenia 'Bella' »). Règle commune aux onglets En vente et Cultivars ICPS. */
import { describe, expect, it } from 'vitest';
import { Plante } from '../core/modeles';
import { indexerPlantes, plantesDuCultivar } from './possession';

const ids = (plantes: Plante[]): string[] => plantes.map(plante => plante.id);
const trouver = (plantes: Plante[], icps: string): string[] => ids(plantesDuCultivar(indexerPlantes(plantes), icps));

describe('plantesDuCultivar', () => {
  it('plante avec un nom ICPS rempli correspond par ce nom, sans tenir compte des majuscules, accents ni ponctuation', () => {
    const plantes: Plante[] = [
      { id: 'P001', genre: 'Sarracenia', nom: 'autre', icps_nom: "Sarracenia 'BÉLLA'" },
      { id: 'P002', genre: 'Sarracenia', nom: 'autre', icps_nom: 'Sarracenia Bella' },
    ];
    expect(trouver(plantes, "Sarracenia 'Bella'")).toEqual(['P001', 'P002']);
  });
  it('plante sans nom ICPS correspond par le nom entre apostrophes de son nom, ou par son nom entier', () => {
    const plantes: Plante[] = [
      { id: 'P001', genre: 'Sarracenia', nom: "leucophylla 'Hurricane Creek White' clone #F" },
      { id: 'P002', genre: 'Sarracenia', nom: 'Hurricane Creek White' },
    ];
    expect(trouver(plantes, "Sarracenia 'Hurricane Creek White'")).toEqual(['P001', 'P002']);
  });
  it('nom ICPS rempli l’emporte sur le nom de la plante', () => {
    const plantes: Plante[] = [{ id: 'P001', genre: 'Sarracenia', nom: "'Bella'", icps_nom: "Sarracenia 'Leah Wilkerson'" }];
    expect(trouver(plantes, "Sarracenia 'Bella'")).toEqual([]);
    expect(trouver(plantes, "Sarracenia 'Leah Wilkerson'")).toEqual(['P001']);
  });
  it('croisements, semis OP, graines, plantes d’accompagnement et cultivars non enregistrés ne comptent pas', () => {
    const plantes: Plante[] = [
      { id: 'P001', genre: 'Sarracenia', nom: "flava x 'Bella'" },
      { id: 'P002', genre: 'Sarracenia', nom: "'Bella' OP" },
      { id: 'P003', genre: 'Sarracenia', nom: "'Bella'", forme: 'graines' },
      { id: 'P004', genre: 'Sarracenia', nom: "'Bella'", categorie: 'accompagnement' },
      { id: 'P005', genre: 'Sarracenia', nom: "'Bella'", icps_statut: 'non enregistré' },
    ];
    expect(trouver(plantes, "Sarracenia 'Bella'")).toEqual([]);
  });
  it('hybride nommé en tête (« x moorei ») compte quand même', () => {
    const plantes: Plante[] = [{ id: 'P001', genre: 'Sarracenia', nom: "x moorei 'Adrian Slack'" }];
    expect(trouver(plantes, "Sarracenia 'Adrian Slack'")).toEqual(['P001']);
  });
  it('plante d’un autre genre ne correspond pas ; plante sans genre correspond', () => {
    const plantes: Plante[] = [
      { id: 'P001', genre: 'Dionaea', nom: "'Bella'" },
      { id: 'P002', nom: "'Bella'" },
    ];
    expect(trouver(plantes, "Sarracenia 'Bella'")).toEqual(['P002']);
  });
  it('faute de frappe d’une lettre tolérée à partir de 6 lettres, de deux à partir de 12', () => {
    const plantes: Plante[] = [
      { id: 'P001', genre: 'Sarracenia', nom: "'Scarlet Belle'" },
      { id: 'P002', genre: 'Sarracenia', nom: "'Hurrican Crek White'" },
      { id: 'P003', genre: 'Sarracenia', nom: "'Bela'" },
    ];
    expect(trouver(plantes, "Sarracenia 'Scarlett Belle'")).toEqual(['P001']);
    expect(trouver(plantes, "Sarracenia 'Hurricane Creek White'")).toEqual(['P002']);
    expect(trouver(plantes, "Sarracenia 'Bella'")).toEqual([]);
  });
  it('correspondance exacte trouvée : les noms seulement proches ne s’ajoutent pas', () => {
    const plantes: Plante[] = [
      { id: 'P001', genre: 'Sarracenia', nom: "'Scarlet Belle'" },
      { id: 'P002', genre: 'Sarracenia', nom: "'Scarlett Belle'" },
    ];
    expect(trouver(plantes, "Sarracenia 'Scarlett Belle'")).toEqual(['P002']);
  });
});
