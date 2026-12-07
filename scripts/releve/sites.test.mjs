/* Tests des offres fabriquées par les lecteurs de sites (Shopify, WooCommerce, Wix, PrestaShop).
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

// Téléchargement simulé : une réponse par adresse (une adresse inconnue fait échouer, comme un site en panne)
const httpParAdresse = reponses => ({
  json: async url => { if (!(url in reponses)) throw new Error(`HTTP 404 ${url}`); return reponses[url]; },
  texte: async url => { if (!(url in reponses)) throw new Error(`HTTP 404 ${url}`); return reponses[url]; },
});
const site = nom => SITES.find(siteReleve => siteReleve.nom === nom);
const pageJsonLd = (prix, disponibilite) => `<html><script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: 'x', offers: { price: prix, availability: `https://schema.org/${disponibilite}` } })}</script></html>`;

describe('offres en vente : WooCommerce (Les Dents de la Terre)', () => {
  const adresse = 'https://lesdentsdelaterre.com/wp-json/wc/store/v1/products?category=sarracenia&per_page=100&page=1';
  it('lit le prix en centimes, le stock et l’adresse, et décode les entités HTML du nom', async () => {
    const offres = await site('Les Dents de la Terre').lire(httpParAdresse({ [adresse]: [
      { name: 'Sarracenia &#8216;Bella&#8217;', prices: { price: '1550', currency_minor_unit: 2 }, is_in_stock: false, permalink: 'https://lesdentsdelaterre.com/bella' },
      { name: 'Tourbe blonde', prices: { price: '900' }, is_in_stock: true, permalink: 'https://lesdentsdelaterre.com/tourbe' },
    ] }), rapprocher);
    assert.deepEqual(offres, [{ icps: "Sarracenia 'Bella'", nom: 'Sarracenia ‘Bella’', site: 'Les Dents de la Terre', taille: '', prix: 15.5, stock: false, url: 'https://lesdentsdelaterre.com/bella' }]);
  });
  it('échoue sur une réponse qui n’est pas une liste de produits', async () => {
    await assert.rejects(site('Les Dents de la Terre').lire(httpParAdresse({ [adresse]: { erreur: 'maintenance' } }), rapprocher), /réponse inattendue/);
  });
});

describe('offres en vente : Wix (Plantecarnivore33)', () => {
  const racine = 'https://www.plantecarnivore33.org';
  const plan = `<urlset><url><loc>${racine}/product-page/sarracenia-bella</loc></url><url><loc>${racine}/product-page/drosera-capensis</loc></url><url><loc>${racine}/a-propos</loc></url></urlset>`;
  it('ouvre seulement les pages produit qui ne sont pas d’un autre genre, et lit le JSON-LD', async () => {
    const offres = await site('Plantecarnivore33').lire(httpParAdresse({
      [`${racine}/store-products-sitemap.xml`]: plan,
      [`${racine}/product-page/sarracenia-bella`]: pageJsonLd('22', 'InStock').replace('"name":"x"', '"name":"Sarracenia Bella"'),
    }), rapprocher);
    assert.deepEqual(offres, [{ icps: "Sarracenia 'Bella'", nom: 'Sarracenia Bella', site: 'Plantecarnivore33', taille: '', prix: 22, stock: true, url: `${racine}/product-page/sarracenia-bella` }]);
  });
  it('échoue quand le plan du site n’a aucune page produit', async () => {
    await assert.rejects(site('Plantecarnivore33').lire(httpParAdresse({ [`${racine}/store-products-sitemap.xml`]: '<urlset></urlset>' }), rapprocher), /plan du site vide/);
  });
  it('échoue quand aucune page produit n’a de JSON-LD lisible', async () => {
    await assert.rejects(site('Plantecarnivore33').lire(httpParAdresse({
      [`${racine}/store-products-sitemap.xml`]: plan,
      [`${racine}/product-page/sarracenia-bella`]: '<html>en travaux</html>',
    }), rapprocher), /aucune page produit lisible/);
  });
});

describe('offres en vente : PrestaShop (Cédric Carnivores)', () => {
  const racine = 'https://cedric-carnivores.fr';
  const liste = `${racine}/fr/12-sarracenia?resultsPerPage=100&page=1`;
  const page = `${racine}/fr/bella.html`;
  const produits = { products: [{ name: 'Sarracenia Bella', canonical_url: page }, { name: 'Sarracenia flava', canonical_url: `${racine}/fr/flava.html` }], pagination: { pages_count: 1 } };
  it('lit une offre par taille proposée, sans ouvrir les produits absents du registre', async () => {
    const offres = await site('Cédric Carnivores').lire(httpParAdresse({
      [liste]: produits,
      [page]: '<select name="group[4]"><option value="21" title="Moyenne">Moyenne</option><option value="22" title="Grande">Grande</option></select>',
      [`${page}?group%5B4%5D=21`]: pageJsonLd('15', 'InStock'),
      [`${page}?group%5B4%5D=22`]: pageJsonLd('30', 'OutOfStock'),
    }), rapprocher);
    assert.deepEqual(offres.map(offre => [offre.taille, offre.prix, offre.stock]), [['Moyenne', 15, true], ['Grande', 30, false]]);
  });
  it('lit les tailles proposées en boutons radio', async () => {
    const offres = await site('Cédric Carnivores').lire(httpParAdresse({
      [liste]: produits,
      [page]: '<input type="radio" name="group[5]" value="31" title="Petite"><input type="radio" name="group[5]" value="32" title="Adulte">',
      [`${page}?group%5B5%5D=31`]: pageJsonLd('9', 'InStock'),
      [`${page}?group%5B5%5D=32`]: pageJsonLd('19', 'InStock'),
    }), rapprocher);
    assert.deepEqual(offres.map(offre => offre.taille), ['Petite', 'Adulte']);
  });
  it('sans choix de taille, lit la page telle quelle', async () => {
    const [offre] = await site('Cédric Carnivores').lire(httpParAdresse({ [liste]: produits, [page]: pageJsonLd('12.5', 'LimitedAvailability') }), rapprocher);
    assert.deepEqual(offre, { icps: "Sarracenia 'Bella'", nom: 'Sarracenia Bella', site: 'Cédric Carnivores', taille: '', prix: 12.5, stock: true, url: page });
  });
  it('échoue quand une page n’a pas de prix lisible', async () => {
    await assert.rejects(site('Cédric Carnivores').lire(httpParAdresse({ [liste]: produits, [page]: '<html></html>' }), rapprocher), /pas de prix lisible/);
  });
});
