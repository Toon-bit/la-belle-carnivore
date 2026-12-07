/* Tests des offres fabriquées par les lecteurs de sites (ici celui des boutiques Shopify).
   Lancement : npm run test:releve (node --test, sans dépendance).
   Aucun accès réseau : le téléchargement et le rapprochement sont simulés. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SITES } from './sites.mjs';

const carniflore = SITES.find(s => s.nom === 'Carniflore');
// Une page de produits Shopify avec une variante par produit
const http = produits => ({ json: async () => ({ products: produits.map(([title, price]) => ({ title, handle: 'p', variants: [{ title: 'Default Title', price, available: true }] })) }) });
// Rapprochement simulé : seuls les noms contenant « Bella » sont des cultivars ICPS
const rapprocher = remarque => nom => /Bella/.test(nom) ? { icps: "Sarracenia 'Bella'", ...(remarque ? { remarque } : {}) } : { ecarte: 'absent du registre' };

describe('offres en vente : remarques', () => {
  it('une offre sans prix et sans doute sur le nom porte la remarque sur le prix', async () => {
    const [o] = await carniflore.lire(http([["Sarracenia 'Bella'", '0.00']]), rapprocher());
    assert.equal(o.prix, null);
    assert.equal(o.remarque, 'prix affiché 0,00 € (non renseigné)');
  });
  it('une offre douteuse et sans prix réunit les deux remarques', async () => {
    const [o] = await carniflore.lire(http([["Sarracenia 'Bella'", '0']]), rapprocher('à vérifier : parenté'));
    assert.equal(o.remarque, 'à vérifier : parenté ; prix affiché 0,00 € (non renseigné)');
  });
  it('une offre avec un prix et sans doute n’a pas de remarque', async () => {
    const [o] = await carniflore.lire(http([["Sarracenia 'Bella'", '12,50']]), rapprocher());
    assert.deepEqual(o, { icps: "Sarracenia 'Bella'", nom: "Sarracenia 'Bella'", site: 'Carniflore', taille: '', prix: 12.5, stock: true, url: 'https://carniflore.com/products/p' });
  });
  it('un produit absent du registre ne donne pas d’offre', async () => {
    assert.deepEqual(await carniflore.lire(http([['Terreau spécial']]), rapprocher()), []);
  });
});
