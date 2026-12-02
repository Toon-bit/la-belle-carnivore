/* =====================================================================
   La Belle Carnivore — scripts/releve/rapprochement.mjs
   =====================================================================
   Rapproche le nom d'un produit, tel qu'écrit sur le site d'une pépinière,
   d'un cultivar de Sarracenia enregistré à l'ICPS (public/data/registre.json).
   Règles fixes, sans IA : le même nom donne toujours le même résultat.

   Un produit est retenu seulement si :
     • c'est une Sarracenia (le nom commence par « Sarracenia » ou « S. ») ;
     • ce n'est pas un croisement (« flava x 'Leah Wilkerson' »), un semis,
       un lot de graines ou une plante « OP » (pollinisation libre) ;
     • le nom de cultivar (entre guillemets s'il y en a, sinon le nom écrit
       après l'espèce) est enregistré à l'ICPS, à une faute de frappe près ;
     • ce n'est pas une simple description de forme (« 'Giant' », « 'Green' ») ;
     • l'espèce indiquée par le site est compatible avec la parenté ICPS
       (« leucophylla 'Burgundy' » est écarté : 'Burgundy' est un flava).

   Ce fichier n'utilise rien de propre à Node : il marche aussi dans un navigateur.
*/

// Texte simplifié : sans accents, en minuscules, apostrophes et guillemets unifiés.
export function simplifier(s) {
  return String(s)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[‘’`´′]/g, "'")
    .replace(/[“”«»″]/g, '"')
    .toLowerCase();
}

// Clé de comparaison : seulement les lettres et les chiffres (« Brook's Hybrid » → « brookshybrid »).
export const cle = s => simplifier(s).replace(/[^a-z0-9]/g, '');

// Mots d'un texte, sans apostrophes (« Wilkerson's » → « wilkersons »).
const mots = s => simplifier(s).replace(/'/g, '').split(/[^a-z0-9]+/).filter(Boolean);

// Distance d'édition (lettres ajoutées, retirées ou changées), arrêtée au-delà de 2.
function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cour = [i];
    for (let j = 1; j <= b.length; j++) cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prec = cour;
  }
  return prec[b.length];
}

// Fautes de frappe tolérées selon la longueur du nom (aucune pour les noms courts).
const tolerance = k => (k.length >= 14 ? 2 : k.length >= 8 ? 1 : 0);

/* ----- Espèces ----- */

const ESPECES = ['alata', 'flava', 'leucophylla', 'minor', 'oreophila', 'psittacina', 'purpurea', 'rubra'];
// Sous-espèces rattachées à leur espèce
const SOUS_ESPECES = { jonesii: 'rubra', alabamensis: 'rubra', gulfensis: 'rubra', wherryi: 'rubra', venosa: 'purpurea', okefenokeensis: 'minor' };
// Hybrides naturels nommés : leurs deux parents
const HYBRIDES = {
  moorei: ['flava', 'leucophylla'], catesbaei: ['flava', 'purpurea'], mitchelliana: ['leucophylla', 'purpurea'],
  areolata: ['alata', 'leucophylla'], popei: ['flava', 'rubra'], harperi: ['flava', 'minor'],
  swaniana: ['minor', 'purpurea'], excellens: ['leucophylla', 'minor'], ahlesii: ['alata', 'rubra'],
  gilpinii: ['psittacina', 'rubra'], chelsonii: ['purpurea', 'rubra'], wrigleyana: ['leucophylla', 'psittacina'],
  readii: ['leucophylla', 'rubra'], formosa: ['minor', 'psittacina'], courtii: ['psittacina', 'purpurea'],
  exornata: ['alata', 'purpurea'], rehderi: ['minor', 'rubra'],
};

// Espèces citées dans un texte (« x moorei » compte pour flava et leucophylla).
export function especesCitees(texte) {
  const res = new Set();
  for (const m of mots(texte)) {
    if (ESPECES.includes(m)) res.add(m);
    else if (SOUS_ESPECES[m]) res.add(SOUS_ESPECES[m]);
    else if (HYBRIDES[m]) HYBRIDES[m].forEach(e => res.add(e));
  }
  return res;
}

// Vrai si l'espèce écrite par le site est possible d'après la parenté ICPS.
// Parenté vide ou contenant « ? » : on ne sait pas, donc compatible.
// Une espèce pure (« leucophylla 'Marston Clone' ») ne correspond pas à un cultivar
// hybride (flava x leucophylla) ; un hybride (« x moorei ») doit avoir ses parents dans la parenté.
function compatible(especesSite, hybrideSite, parentage) {
  if (!especesSite.size || !parentage || parentage.includes('?')) return true;
  const icps = especesCitees(parentage);
  if (!icps.size) return true;
  if (!hybrideSite && especesSite.size === 1 && icps.size > 1) return false;
  return [...especesSite].every(e => icps.has(e));
}

/* ----- Lecture du nom écrit par le site ----- */

// Mots qui décrivent une forme ou une couleur, pas un cultivar
const DESCRIPTIFS = new Set(('giant geant green vert verte red rouge white blanc blanche black noir noire yellow jaune pink rose ' +
  'purple orange crimson copper dark light all form forme tube tubes lid top throat large small tall very heavy veined ' +
  'vein veins veined heavily clone typical type alba and flower flowered').split(' '));
// Cultivars enregistrés qui portent le nom d'une localité : retenus seulement entre guillemets
// (« oreophila var. ornata sand mountain – O7 MK » est une plante de Sand Mountain, pas le cultivar).
const LIEUX = new Set(['sandmountain']);
const estDescriptif = nom => mots(nom).every(m => DESCRIPTIFS.has(m));

// Parties entre guillemets ou apostrophes (« 'Vintner's Treasure' » garde son apostrophe intérieure).
export function entreGuillemets(nom) {
  const s = simplifier(nom);
  const res = [];
  const re = /(^|[^a-z0-9])(['"]+)\s*(.+?)\s*['"]+(?=[^a-z0-9]|$)/g;
  let m;
  while ((m = re.exec(s))) {
    res.push(m[3]);
    re.lastIndex = m.index + m[0].length;
  }
  return res;
}

// Le nom sans genre (« Sarracenia », « S. », « S.x ») ni « x » d'hybride en tête.
const sansGenre = s => s.replace(/^\s*(sarracenia|s\.|s)\s*(?=[^a-z]|$)/, '').replace(/^\s*[x×]\s+/, '');

// Raison d'écarter le produit avant même de chercher un cultivar (null si rien à redire).
export function exclusion(nom) {
  const s = simplifier(nom);
  if (!/^\s*(sarracenia\b|s\.|s\s*x\b)/.test(s)) return 'pas une Sarracenia';
  // Hors guillemets, pour ne pas compter le « x » d'un nom comme « 'Xi' »
  const hors = sansGenre(s).replace(/(^|[^a-z0-9])(['"]+)(.+?)['"]+(?=[^a-z0-9]|$)/g, '$1 ');
  if (/(^|[\s,()\-–])[x×]([\s,()]|$)/.test(hors)) return 'croisement';
  if (/\bo\.?p\.?\b|pollinisation libre|open poll/.test(hors)) return 'OP';
  if (/\bsemis\b|seedling|\bgraines?\b|\bseeds?\b|\bself(ed|ing)?\b|autofecond/.test(s)) return 'semis ou graines';
  // « 'Leah Wilkerson' F2 » : descendance (2e génération), pas le clone ; « F25C MK » reste un code de clone
  if (/\bf[1-3]\b(?!\s*(mk|ms)\b)/.test(hors) && !/\bf[1-3]\s*(mk|ms)\b/.test(hors)) return 'semis ou graines';
  return null;
}

/* ----- Registre ICPS ----- */

// Prépare le registre : cultivars de Sarracenia rangés par clé.
export function indexer(registre) {
  const parCle = new Map();
  for (const c of registre) {
    if (c.genre !== 'Sarracenia') continue;
    const nom = c.cultivar.replace(/^['‘’]|['‘’]$/g, '');
    const k = cle(nom);
    if (!k) continue;
    if (!parCle.has(k)) parCle.set(k, { nom, mots: mots(nom), fiches: [] });
    parCle.get(k).fiches.push(c);
  }
  return parCle;
}

// Clé sans « s » final à chaque mot (« Wilkerson's White Knight » = « Wilkerson White Knight »).
const cleSansS = m => m.map(w => w.replace(/s$/, '')).join('');

// Cultivar enregistré écrit exactement avec ces mots, au « s » final près (null sinon).
function chercherExact(index, m) {
  const k = m.join('');
  if (index.has(k)) return index.get(k);
  const ks = cleSansS(m);
  for (const v of index.values()) if (cleSansS(v.mots) === ks) return v;
  return null;
}

// Cultivar enregistré pour un nom, exact ou à une faute de frappe près (null sinon).
function chercher(index, nom) {
  const k = cle(nom);
  if (!k) return null;
  if (index.has(k)) return index.get(k);
  const tol = tolerance(k);
  if (!tol) return null;
  let meilleur = null, dMin = tol + 1;
  for (const [kk, v] of index) {
    const d = distance(k, kk);
    if (d < dMin || (d === dMin && meilleur && kk < cle(meilleur.nom))) { dMin = d; meilleur = v; }
  }
  return dMin <= tol ? meilleur : null;
}

// Sans guillemets : le nom de cultivar doit suivre directement l'espèce et aller jusqu'à
// la première ponctuation (« x moorei -- Brooks Hybrid, Ex Marston Exotics »,
// « leucophylla -- Bris », « Hurricane Creek White clone F »). Aucune faute tolérée,
// sauf le « s » final : « Wilkerson's white knight » = 'Wilkerson White Knight'.
// Un nom suivi d'autres mots (« Leah Wilkerson Imposter ») ou cité plus loin dans
// la description (« … clone 1, Bay Co. FL (W) Brooks Garcia ») ne compte pas.
const EN_TETE = new RegExp('^(?:[\\s\\-–—.,:(]+|[x×](?![a-z0-9])|cv(?![a-z0-9])\\.?|(?:var|ssp|subsp|f)(?![a-z0-9])\\.?\\s*[a-z]+|(?:' +
  [...ESPECES, ...Object.keys(SOUS_ESPECES), ...Object.keys(HYBRIDES)].join('|') + ')(?![a-z0-9]))');
function chercherSansGuillemets(index, nom) {
  let reste = sansGenre(simplifier(nom));
  for (let m; (m = EN_TETE.exec(reste)) && m[0];) reste = reste.slice(m[0].length);
  // Jusqu'à la première ponctuation ; sans « clone … » ni code de clone (« H10MK ») à la fin
  const tete = reste.split(/[,;(){}[\]\/]|\s[-–—]+\s|\s--/)[0];
  const m = mots(tete);
  const fin = m.indexOf('clone');
  let noms = fin >= 0 ? m.slice(0, fin) : m;
  while (noms.length && /\d|^(mk|ms)$/.test(noms[noms.length - 1])) noms = noms.slice(0, -1);
  return noms.length ? chercherExact(index, noms) : null;
}

/* Rapproche un nom de produit du registre.
   Renvoie { icps: "Sarracenia 'Bella'", remarque? } ou { ecarte: raison }. */
export function rapprocher(index, nom) {
  const raison = exclusion(nom);
  if (raison) return { ecarte: raison };

  const cites = entreGuillemets(nom);
  let trouve = null;
  if (cites.length) {
    // Avec guillemets : seul ce qui est entre guillemets compte
    for (const c of cites) {
      if (estDescriptif(c)) continue;
      trouve = chercher(index, c);
      if (trouve) break;
    }
    if (!trouve) return { ecarte: cites.every(estDescriptif) ? 'description de forme' : 'absent du registre' };
  } else {
    trouve = chercherSansGuillemets(index, nom);
    if (!trouve) return { ecarte: 'absent du registre' };
    if (LIEUX.has(cle(trouve.nom))) return { ecarte: 'localité' };
    if (estDescriptif(trouve.nom)) return { ecarte: 'description de forme' };
  }

  // Espèce écrite hors guillemets par le site, comparée à la parenté ICPS
  const horsGuillemets = simplifier(nom).replace(/(^|[^a-z0-9])(['"]+)(.+?)['"]+(?=[^a-z0-9]|$)/g, '$1 ');
  const especes = especesCitees(horsGuillemets);
  const hybride = /(^|[^a-z0-9])[x×]([^a-z0-9]|$)/.test(horsGuillemets) || mots(horsGuillemets).some(m => HYBRIDES[m]);
  const ok = trouve.fiches.filter(f => compatible(especes, hybride, f.parentage));
  if (!ok.length) return { ecarte: "homonyme d'une autre espèce" };

  const res = { icps: `Sarracenia '${trouve.nom}'` };
  // Une fiche ICPS dont la parenté (même incertaine, « ? ») contredit l'espèce du site : à vérifier
  const douteuse = trouve.fiches.find(f => f.parentage && especesCitees(f.parentage).size && !compatible(especes, hybride, f.parentage.replace(/\?/g, '')));
  if (douteuse) {
    const parents = [...especesCitees(douteuse.parentage)].join(' x ');
    res.remarque = `à vérifier : l'ICPS enregistre '${trouve.nom}' comme ${parents}` +
      (trouve.fiches.length > 1 ? ' (et une autre fiche)' : '') + `, le site l'indique ${[...especes].join(' x ')}`;
  }
  return res;
}
