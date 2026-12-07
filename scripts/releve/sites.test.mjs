/* Tests des offres fabriquées par les lecteurs de sites (ici celui des boutiques Shopify).
   Lancement : npm run test:releve (node --test, sans dépendance).
   Aucun accès réseau : le téléchargement et le rapprochement sont simulés. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SITES } from './sites.mjs';

const carniflore = SITES.find(siteReleve => siteReleve.nom === 'Carniflore');
// Une page de produits Shopify avec une variante par produit
const http = produits => ({ json: async () => ({ products: produits.map(([title, price]) => ({ title, handle: 'p', variants: [{ title: 'Default Title', price, available: true }] })) }) });
// Rapprochement simulé : seuls les noms contenant « Bella » sont des cultivars ICPS
const rapprocher = nom => /Bella/.test(nom) ? { icps: "Sarracenia 'Bella'" } : { ecarte: 'absent du registre' };

describe('offres en vente', () => {
  it('une offre affichée à 0,00 € n’a pas de prix et pas de remarque', async () => {
    const [offre] = await carniflore.lire(http([["Sarracenia 'Bella'", '0.00']]), rapprocher);
    assert.equal(offre.prix, null);
    assert.equal('remarque' in offre, false);
  });
  it('une offre d’un cultivar ICPS reprend le nom, le site, le prix et le stock', async () => {
    const [offre] = await carniflore.lire(http([["Sarracenia 'Bella'", '12,50']]), rapprocher);
    assert.deepEqual(offre, { icps: "Sarracenia 'Bella'", nom: "Sarracenia 'Bella'", site: 'Carniflore', taille: '', prix: 12.5, stock: true, url: 'https://carniflore.com/products/p' });
  });
  it('un produit absent du registre ne donne pas d’offre', async () => {
    assert.deepEqual(await carniflore.lire(http([['Terreau spécial']]), rapprocher), []);
  });
});
