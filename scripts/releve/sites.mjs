/* =====================================================================
   La Belle Carnivore — scripts/releve/sites.mjs
   =====================================================================
   Lecture des Sarracenia en vente sur chaque site de pépinière.
   Chaque site a sa fonction « lire(http, rapprocher) » qui renvoie ses offres :
     { icps, nom, site, taille, prix, stock, url }
   • http.json(url) / http.texte(url, options) : téléchargement (voir releve-en-vente.mjs) ;
   • rapprocher(nom) : { icps } ou { ecarte } (voir rapprochement.mjs).
   Une erreur (site en panne, page changée) fait échouer tout le site : le script
   garde alors ses offres du relevé précédent.

   Ce fichier n'utilise rien de propre à Node : il marche aussi dans un navigateur.
*/

// Entités HTML courantes (&#8216; &amp; &nbsp;…) remplacées par leur caractère.
function decoder(texte) {
  const nommees = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
  return String(texte)
    .replace(/&#x([0-9a-f]+);/gi, (entite, hexadecimal) => String.fromCodePoint(parseInt(hexadecimal, 16)))
    .replace(/&#(\d+);/g, (entite, decimal) => String.fromCodePoint(Number(decimal)))
    .replace(/&([a-z]+);/gi, (entite, nomEntite) => nommees[nomEntite.toLowerCase()] ?? entite)
    .replace(/\s+/g, ' ')
    .trim();
}

// Prix en nombre ; 0 ou illisible → null (le site n'affiche pas de prix).
const prixOuNull = prix => {
  const nombre = typeof prix === 'number' ? prix : parseFloat(String(prix ?? '').replace(',', '.'));
  return Number.isFinite(nombre) && nombre > 0 ? Math.round(nombre * 100) / 100 : null;
};

// Fabrique une offre si le nom correspond à un cultivar ICPS (null sinon).
function offre(rapprocher, site, { nom, taille = '', prix, stock, url }) {
  nom = decoder(nom);
  const rapprochement = rapprocher(nom);
  if (!rapprochement.icps) return null;
  return { icps: rapprochement.icps, nom, site, taille: decoder(taille), prix: prixOuNull(prix), stock: !!stock, url };
}

// Bloc JSON-LD « Product » d'une page (prix et disponibilité), null s'il n'y en a pas.
function produitJsonLd(html) {
  for (const bloc of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let donnees;
    try { donnees = JSON.parse(bloc[1]); } catch { continue; }
    for (const element of [].concat(donnees, donnees['@graph'] || [])) if (element && element['@type'] === 'Product') return element;
  }
  return null;
}
const enStock = dispo => /InStock|LimitedAvailability|PreOrder/i.test(String(dispo || ''));

// Exécute fn sur chaque élément, quelques-uns à la fois, en gardant l'ordre.
async function parLots(liste, enParallele, traiter) {
  const resultats = new Array(liste.length);
  let prochain = 0;
  await Promise.all(Array.from({ length: Math.min(enParallele, liste.length) }, async () => {
    while (prochain < liste.length) { const rang = prochain++; resultats[rang] = await traiter(liste[rang], rang); }
  }));
  return resultats;
}

/* ----- Boutiques Shopify (Carnivore de Sologne, Carniflore) : /products.json ----- */
function shopify(site, racine, collection) {
  return async (http, rapprocher) => {
    const offres = [];
    for (let page = 1; page <= 20; page++) {
      const { products } = await http.json(`${racine}/collections/${collection}/products.json?limit=250&page=${page}`);
      if (!Array.isArray(products)) throw new Error('réponse inattendue (pas de liste de produits)');
      for (const produit of products) {
        for (const variante of produit.variants || []) {
          const nouvelleOffre = offre(rapprocher, site, {
            nom: produit.title,
            taille: variante.title === 'Default Title' ? '' : variante.title,
            prix: variante.price,
            stock: variante.available,
            url: `${racine}/products/${produit.handle}`,
          });
          if (nouvelleOffre) offres.push(nouvelleOffre);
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
      for (const produit of produits) {
        const unite = 10 ** (produit.prices?.currency_minor_unit ?? 2);
        const nouvelleOffre = offre(rapprocher, site, {
          nom: produit.name,
          prix: Number(produit.prices?.price) / unite,
          stock: produit.is_in_stock,
          url: produit.permalink,
        });
        if (nouvelleOffre) offres.push(nouvelleOffre);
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
    const pages = [...plan.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(correspondance => decoder(correspondance[1]))
      .filter(adresse => adresse.includes('/product-page/'))
      .filter(adresse => !AUTRES_GENRES.test(decodeURIComponent(adresse.split('/product-page/')[1] || '')));
    if (!pages.length) throw new Error('plan du site vide');
    let lues = 0;
    const resultats = await parLots(pages, 4, async url => {
      // Le JSON-LD est vers le début de la page (qui pèse 1,5 Mo) : on arrête la lecture après lui.
      const html = await http.texte(url, { arret: texteRecu => /application\/ld\+json[^>]*>[\s\S]*?<\/script>/.test(texteRecu) });
      const produit = produitJsonLd(html);
      if (!produit) return null;
      lues++;
      const proposition = [].concat(produit.offers || [])[0] || {};
      return offre(rapprocher, site, {
        nom: produit.name,
        prix: proposition.price ?? proposition.lowPrice,
        stock: enStock(proposition.availability),
        url,
      });
    });
    if (!lues) throw new Error('aucune page produit lisible');
    return resultats.filter(Boolean);
  };
}

/* ----- PrestaShop (Cédric Carnivores) : liste de la catégorie en JSON,
         puis page de chaque cultivar retenu, une fois par taille ----- */
function prestashop(site, racine, categorie) {
  return async (http, rapprocher) => {
    const entetes = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
    const produits = [];
    for (let page = 1; page <= 50; page++) {
      const reponse = await http.json(`${racine}/fr/${categorie}?resultsPerPage=100&page=${page}`, { headers: entetes });
      if (!Array.isArray(reponse.products)) throw new Error('réponse inattendue (pas de liste de produits)');
      produits.push(...reponse.products);
      if (page >= (reponse.pagination?.pages_count || 1)) break;
    }
    // Seulement les produits dont le nom correspond à un cultivar ICPS
    const retenus = produits.filter(produit => rapprocher(decoder(produit.name)).icps);
    const resultats = await parLots(retenus, 3, async produit => {
      const url = produit.canonical_url || String(produit.url).split('#')[0];
      const html = await http.texte(url);
      // Tailles proposées : <select name="group[4]"><option value="21" title="Moyenne">… (ou boutons radio)
      const tailles = [];
      const groupe = (html.match(/name="group\[(\d+)\]"/) || [])[1];
      if (groupe) {
        const bloc = (html.match(new RegExp(`<select[^>]*name="group\\[${groupe}\\]"[^>]*>([\\s\\S]*?)</select>`)) || [])[1];
        if (bloc) for (const option of bloc.matchAll(/<option[^>]*value="(\d+)"[^>]*>([^<]*)</g)) tailles.push({ id: option[1], nom: option[2] });
        else for (const champRadio of html.matchAll(new RegExp(`<input[^>]*name="group\\[${groupe}\\]"[^>]*>`, 'g'))) {
          const id = (champRadio[0].match(/value="(\d+)"/) || [])[1];
          const nom = (champRadio[0].match(/title="([^"]*)"/) || [])[1];
          if (id) tailles.push({ id, nom: nom || '' });
        }
      }
      // Sans choix de taille : la page telle quelle
      if (!tailles.length) {
        const produitLu = produitJsonLd(html);
        if (!produitLu) throw new Error(`pas de prix lisible sur ${url}`);
        const proposition = [].concat(produitLu.offers || [])[0] || {};
        return [offre(rapprocher, site, { nom: produit.name, prix: proposition.price, stock: enStock(proposition.availability), url })];
      }
      const liste = [];
      for (const taille of tailles) {
        const page = await http.texte(`${url}?group%5B${groupe}%5D=${taille.id}`);
        const produitLu = produitJsonLd(page);
        if (!produitLu) throw new Error(`pas de prix lisible sur ${url} (taille ${taille.nom})`);
        const proposition = [].concat(produitLu.offers || [])[0] || {};
        liste.push(offre(rapprocher, site, { nom: produit.name, taille: taille.nom, prix: proposition.price, stock: enStock(proposition.availability), url }));
      }
      return liste;
    });
    return resultats.flat().filter(Boolean);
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
