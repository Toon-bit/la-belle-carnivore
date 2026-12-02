/* =====================================================================
   La Belle Carnivore — scripts/releve/sites.mjs
   =====================================================================
   Lecture des Sarracenia en vente sur chaque site de pépinière.
   Chaque site a sa fonction « lire(http, rapprocher) » qui renvoie ses offres :
     { icps, nom, site, taille, prix, stock, url, remarque? }
   • http.json(url) / http.texte(url, options) : téléchargement (voir releve-en-vente.mjs) ;
   • rapprocher(nom) : { icps, remarque? } ou { ecarte } (voir rapprochement.mjs).
   Une erreur (site en panne, page changée) fait échouer tout le site : le script
   garde alors ses offres du relevé précédent.

   Ce fichier n'utilise rien de propre à Node : il marche aussi dans un navigateur.
*/

// Entités HTML courantes (&#8216; &amp; &nbsp;…) remplacées par leur caractère.
export function decoder(s) {
  const nommees = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (t, n) => nommees[n.toLowerCase()] ?? t)
    .replace(/\s+/g, ' ')
    .trim();
}

// Prix en nombre ; 0 ou illisible → null (le site n'affiche pas de prix).
const prixOuNull = p => {
  const n = typeof p === 'number' ? p : parseFloat(String(p ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

// Fabrique une offre si le nom correspond à un cultivar ICPS (null sinon).
function offre(rapprocher, site, { nom, taille = '', prix, stock, url }) {
  nom = decoder(nom);
  const r = rapprocher(nom);
  if (!r.icps) return null;
  const o = { icps: r.icps, nom, site, taille: decoder(taille), prix: prixOuNull(prix), stock: !!stock, url };
  const remarques = [];
  if (r.remarque) remarques.push(r.remarque);
  if (o.prix === null) remarques.push('prix affiché 0,00 € (non renseigné)');
  if (remarques.length) o.remarque = remarques.join(' ; ');
  return o;
}

// Bloc JSON-LD « Product » d'une page (prix et disponibilité), null s'il n'y en a pas.
function produitJsonLd(html) {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let d;
    try { d = JSON.parse(m[1]); } catch { continue; }
    for (const x of [].concat(d, d['@graph'] || [])) if (x && x['@type'] === 'Product') return x;
  }
  return null;
}
const enStock = dispo => /InStock|LimitedAvailability|PreOrder/i.test(String(dispo || ''));

// Exécute fn sur chaque élément, quelques-uns à la fois, en gardant l'ordre.
async function parLots(liste, n, fn) {
  const res = new Array(liste.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, liste.length) }, async () => {
    while (i < liste.length) { const k = i++; res[k] = await fn(liste[k], k); }
  }));
  return res;
}

/* ----- Boutiques Shopify (Carnivore de Sologne, Carniflore) : /products.json ----- */
function shopify(site, racine, collection) {
  return async (http, rapprocher) => {
    const offres = [];
    for (let page = 1; page <= 20; page++) {
      const { products } = await http.json(`${racine}/collections/${collection}/products.json?limit=250&page=${page}`);
      if (!Array.isArray(products)) throw new Error('réponse inattendue (pas de liste de produits)');
      for (const p of products) {
        for (const v of p.variants || []) {
          const o = offre(rapprocher, site, {
            nom: p.title,
            taille: v.title === 'Default Title' ? '' : v.title,
            prix: v.price,
            stock: v.available,
            url: `${racine}/products/${p.handle}`,
          });
          if (o) offres.push(o);
        }
      }
      if (products.length < 250) break;
    }
    return offres;
  };
}

/* ----- WooCommerce (Les Dents de la Terre) : API publique « Store API » ----- */
function woocommerce(site, racine, categorie) {
  return async (http, rapprocher) => {
    const offres = [];
    for (let page = 1; page <= 20; page++) {
      const produits = await http.json(`${racine}/wp-json/wc/store/v1/products?category=${categorie}&per_page=100&page=${page}`);
      if (!Array.isArray(produits)) throw new Error('réponse inattendue (pas de liste de produits)');
      for (const p of produits) {
        const unite = 10 ** (p.prices?.currency_minor_unit ?? 2);
        const o = offre(rapprocher, site, {
          nom: p.name,
          prix: Number(p.prices?.price) / unite,
          stock: p.is_in_stock,
          url: p.permalink,
        });
        if (o) offres.push(o);
      }
      if (produits.length < 100) break;
    }
    return offres;
  };
}

/* ----- Wix (Plantecarnivore33) : plan du site des produits, puis JSON-LD de chaque page ----- */
// Produits d'autres genres, reconnaissables à leur adresse : pas besoin d'ouvrir leur page.
const AUTRES_GENRES = /^(dionaea|dm\d|drosera|pinguicula|nepenthes|n-|n\d|heliamphora|cephalotus|darlingtonia|roridula|utricularia|genlisea|byblis|aldrovanda)/;
function wix(site, racine) {
  return async (http, rapprocher) => {
    const plan = await http.texte(`${racine}/store-products-sitemap.xml`);
    const pages = [...plan.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => decoder(m[1]))
      .filter(u => u.includes('/product-page/'))
      .filter(u => !AUTRES_GENRES.test(decodeURIComponent(u.split('/product-page/')[1] || '')));
    if (!pages.length) throw new Error('plan du site vide');
    let lues = 0;
    const res = await parLots(pages, 4, async url => {
      // Le JSON-LD est vers le début de la page (qui pèse 1,5 Mo) : on arrête la lecture après lui.
      const html = await http.texte(url, { arret: t => /application\/ld\+json[^>]*>[\s\S]*?<\/script>/.test(t) });
      const p = produitJsonLd(html);
      if (!p) return null;
      lues++;
      const of = [].concat(p.offers || [])[0] || {};
      return offre(rapprocher, site, {
        nom: p.name,
        prix: of.price ?? of.lowPrice,
        stock: enStock(of.availability),
        url,
      });
    });
    if (!lues) throw new Error('aucune page produit lisible');
    return res.filter(Boolean);
  };
}

/* ----- PrestaShop (Cédric Carnivores) : liste de la catégorie en JSON,
         puis page de chaque cultivar retenu, une fois par taille ----- */
function prestashop(site, racine, categorie) {
  return async (http, rapprocher) => {
    const entetes = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
    const produits = [];
    for (let page = 1; page <= 50; page++) {
      const j = await http.json(`${racine}/fr/${categorie}?resultsPerPage=100&page=${page}`, { headers: entetes });
      if (!Array.isArray(j.products)) throw new Error('réponse inattendue (pas de liste de produits)');
      produits.push(...j.products);
      if (page >= (j.pagination?.pages_count || 1)) break;
    }
    // Seulement les produits dont le nom correspond à un cultivar ICPS
    const retenus = produits.filter(p => rapprocher(decoder(p.name)).icps);
    const res = await parLots(retenus, 3, async p => {
      const url = p.canonical_url || String(p.url).split('#')[0];
      const html = await http.texte(url);
      // Tailles proposées : <select name="group[4]"><option value="21" title="Moyenne">… (ou boutons radio)
      const tailles = [];
      const groupe = (html.match(/name="group\[(\d+)\]"/) || [])[1];
      if (groupe) {
        const bloc = (html.match(new RegExp(`<select[^>]*name="group\\[${groupe}\\]"[^>]*>([\\s\\S]*?)</select>`)) || [])[1];
        if (bloc) for (const m of bloc.matchAll(/<option[^>]*value="(\d+)"[^>]*>([^<]*)</g)) tailles.push({ id: m[1], nom: m[2] });
        else for (const m of html.matchAll(new RegExp(`<input[^>]*name="group\\[${groupe}\\]"[^>]*>`, 'g'))) {
          const id = (m[0].match(/value="(\d+)"/) || [])[1];
          const nom = (m[0].match(/title="([^"]*)"/) || [])[1];
          if (id) tailles.push({ id, nom: nom || '' });
        }
      }
      // Sans choix de taille : la page telle quelle
      if (!tailles.length) {
        const ld = produitJsonLd(html);
        if (!ld) throw new Error(`pas de prix lisible sur ${url}`);
        const of = [].concat(ld.offers || [])[0] || {};
        return [offre(rapprocher, site, { nom: p.name, prix: of.price, stock: enStock(of.availability), url })];
      }
      const liste = [];
      for (const t of tailles) {
        const page = await http.texte(`${url}?group%5B${groupe}%5D=${t.id}`);
        const ld = produitJsonLd(page);
        if (!ld) throw new Error(`pas de prix lisible sur ${url} (taille ${t.nom})`);
        const of = [].concat(ld.offers || [])[0] || {};
        liste.push(offre(rapprocher, site, { nom: p.name, taille: t.nom, prix: of.price, stock: enStock(of.availability), url }));
      }
      return liste;
    });
    return res.flat().filter(Boolean);
  };
}

/* ----- Les cinq sites relevés ----- */
export const SITES = [
  { nom: 'Carnivore de Sologne', lire: shopify('Carnivore de Sologne', 'https://carnivoredesologne.com', 'sarracenia') },
  { nom: 'Les Dents de la Terre', lire: woocommerce('Les Dents de la Terre', 'https://lesdentsdelaterre.com', 'sarracenia') },
  { nom: 'Plantecarnivore33', lire: wix('Plantecarnivore33', 'https://www.plantecarnivore33.org') },
  { nom: 'Carniflore', lire: shopify('Carniflore', 'https://carniflore.com', 'sarracenia') },
  { nom: 'Cédric Carnivores', lire: prestashop('Cédric Carnivores', 'https://cedric-carnivores.fr', '12-sarracenia') },
];
