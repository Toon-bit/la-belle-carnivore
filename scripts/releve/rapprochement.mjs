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
function simplifier(texte) {
  return String(texte)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[‘’`´′]/g, "'")
    .replace(/[“”«»″]/g, '"')
    .toLowerCase();
}

// Clé de comparaison : seulement les lettres et les chiffres (« Brook's Hybrid » → « brookshybrid »).
const cle = texte => simplifier(texte).replace(/[^a-z0-9]/g, '');

// Mots d'un texte, sans apostrophes (« Wilkerson's » → « wilkersons »).
const mots = texte => simplifier(texte).replace(/'/g, '').split(/[^a-z0-9]+/).filter(Boolean);

// Distance d'édition (lettres ajoutées, retirées ou changées), arrêtée au-delà de 2.
function distance(texteA, texteB) {
  if (Math.abs(texteA.length - texteB.length) > 2) return 99;
  let lignePrecedente = Array.from({ length: texteB.length + 1 }, (valeurIgnoree, colonne) => colonne);
  for (let i = 1; i <= texteA.length; i++) {
    const ligneCourante = [i];
    for (let j = 1; j <= texteB.length; j++) ligneCourante[j] = Math.min(lignePrecedente[j] + 1, ligneCourante[j - 1] + 1, lignePrecedente[j - 1] + (texteA[i - 1] === texteB[j - 1] ? 0 : 1));
    lignePrecedente = ligneCourante;
  }
  return lignePrecedente[texteB.length];
}

// Fautes de frappe tolérées selon la longueur du nom (aucune pour les noms courts).
const tolerance = cleNom => (cleNom.length >= 14 ? 2 : cleNom.length >= 8 ? 1 : 0);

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
function especesCitees(texte) {
  const especes = new Set();
  for (const mot of mots(texte)) {
    if (ESPECES.includes(mot)) especes.add(mot);
    else if (SOUS_ESPECES[mot]) especes.add(SOUS_ESPECES[mot]);
    else if (HYBRIDES[mot]) HYBRIDES[mot].forEach(espece => especes.add(espece));
  }
  return especes;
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
  return [...especesSite].every(espece => icps.has(espece));
}

/* ----- Lecture du nom écrit par le site ----- */

// Mots qui décrivent une forme ou une couleur, pas un cultivar
const DESCRIPTIFS = new Set(('giant geant green vert verte red rouge white blanc blanche black noir noire yellow jaune pink rose ' +
  'purple orange crimson copper dark light all form forme tube tubes lid top throat large small tall very heavy veined ' +
  'vein veins veined heavily clone typical type alba and flower flowered').split(' '));
// Cultivars enregistrés qui portent le nom d'une localité : retenus seulement entre guillemets
// (« oreophila var. ornata sand mountain – O7 MK » est une plante de Sand Mountain, pas le cultivar).
const LIEUX = new Set(['sandmountain']);
const estDescriptif = nom => mots(nom).every(mot => DESCRIPTIFS.has(mot));

// Parties entre guillemets ou apostrophes (« 'Vintner's Treasure' » garde son apostrophe intérieure).
function entreGuillemets(nom) {
  const texte = simplifier(nom);
  const parties = [];
  const motif = /(^|[^a-z0-9])(['"]+)\s*(.+?)\s*['"]+(?=[^a-z0-9]|$)/g;
  let correspondance;
  while ((correspondance = motif.exec(texte))) {
    parties.push(correspondance[3]);
    motif.lastIndex = correspondance.index + correspondance[0].length;
  }
  return parties;
}

// Le nom sans genre (« Sarracenia », « S. », « S.x ») ni « x » d'hybride en tête.
const sansGenre = texte => texte.replace(/^\s*(sarracenia|s\.|s)\s*(?=[^a-z]|$)/, '').replace(/^\s*[x×]\s+/, '');

// Raison d'écarter le produit avant même de chercher un cultivar (null si rien à redire).
function exclusion(nom) {
  const texte = simplifier(nom);
  if (!/^\s*(sarracenia\b|s\.|s\s*x\b)/.test(texte)) return 'pas une Sarracenia';
  // Hors guillemets, pour ne pas compter le « x » d'un nom comme « 'Xi' »
  const hors = sansGenre(texte).replace(/(^|[^a-z0-9])(['"]+)(.+?)['"]+(?=[^a-z0-9]|$)/g, '$1 ');
  if (/(^|[\s,()\-–])[x×]([\s,()]|$)/.test(hors)) return 'croisement';
  if (/\bo\.?p\.?\b|pollinisation libre|open poll/.test(hors)) return 'OP';
  if (/\bsemis\b|seedling|\bgraines?\b|\bseeds?\b|\bself(ed|ing)?\b|autofecond/.test(texte)) return 'semis ou graines';
  // « 'Leah Wilkerson' F2 » : descendance (2e génération), pas le clone ; « F25C MK » reste un code de clone
  if (/\bf[1-3]\b(?!\s*(mk|ms)\b)/.test(hors) && !/\bf[1-3]\s*(mk|ms)\b/.test(hors)) return 'semis ou graines';
  return null;
}

/* ----- Registre ICPS ----- */

// Prépare le registre : cultivars de Sarracenia rangés par clé.
export function indexer(registre) {
  const parCle = new Map();
  for (const fiche of registre) {
    if (fiche.genre !== 'Sarracenia') continue;
    const nom = fiche.cultivar.replace(/^['‘’]|['‘’]$/g, '');
    const cleNom = cle(nom);
    if (!cleNom) continue;
    if (!parCle.has(cleNom)) parCle.set(cleNom, { nom, mots: mots(nom), fiches: [] });
    parCle.get(cleNom).fiches.push(fiche);
  }
  return parCle;
}

// Clé sans « s » final à chaque mot (« Wilkerson's White Knight » = « Wilkerson White Knight »).
const cleSansS = listeMots => listeMots.map(mot => mot.replace(/s$/, '')).join('');

// Cultivar enregistré écrit exactement avec ces mots, au « s » final près (null sinon).
function chercherExact(index, listeMots) {
  const cleNom = listeMots.join('');
  if (index.has(cleNom)) return index.get(cleNom);
  const cleSansPluriel = cleSansS(listeMots);
  for (const cultivar of index.values()) if (cleSansS(cultivar.mots) === cleSansPluriel) return cultivar;
  return null;
}

// Cultivar enregistré pour un nom, exact ou à une faute de frappe près (null sinon).
function chercher(index, nom) {
  const cleNom = cle(nom);
  if (!cleNom) return null;
  if (index.has(cleNom)) return index.get(cleNom);
  const tolere = tolerance(cleNom);
  if (!tolere) return null;
  let meilleur = null, distanceMinimale = tolere + 1;
  for (const [cleCandidate, cultivar] of index) {
    const ecart = distance(cleNom, cleCandidate);
    if (ecart < distanceMinimale || (ecart === distanceMinimale && meilleur && cleCandidate < cle(meilleur.nom))) { distanceMinimale = ecart; meilleur = cultivar; }
  }
  return distanceMinimale <= tolere ? meilleur : null;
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
  for (let entete; (entete = EN_TETE.exec(reste)) && entete[0];) reste = reste.slice(entete[0].length);
  // Jusqu'à la première ponctuation ; sans « clone … » ni code de clone (« H10MK ») à la fin
  const tete = reste.split(/[,;(){}[\]\/]|\s[-–—]+\s|\s--/)[0];
  const motsTete = mots(tete);
  const fin = motsTete.indexOf('clone');
  let noms = fin >= 0 ? motsTete.slice(0, fin) : motsTete;
  while (noms.length && /\d|^(mk|ms)$/.test(noms[noms.length - 1])) noms = noms.slice(0, -1);
  return noms.length ? chercherExact(index, noms) : null;
}

/* Rapproche un nom de produit du registre.
   Renvoie { icps: "Sarracenia 'Bella'" } ou { ecarte: raison }. */
export function rapprocher(index, nom) {
  const raison = exclusion(nom);
  if (raison) return { ecarte: raison };

  const cites = entreGuillemets(nom);
  let trouve = null;
  if (cites.length) {
    // Avec guillemets : seul ce qui est entre guillemets compte
    for (const cite of cites) {
      if (estDescriptif(cite)) continue;
      trouve = chercher(index, cite);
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
  const hybride = /(^|[^a-z0-9])[x×]([^a-z0-9]|$)/.test(horsGuillemets) || mots(horsGuillemets).some(mot => HYBRIDES[mot]);
  const fichesCompatibles = trouve.fiches.filter(fiche => compatible(especes, hybride, fiche.parentage));
  if (!fichesCompatibles.length) return { ecarte: "homonyme d'une autre espèce" };

  return { icps: `Sarracenia '${trouve.nom}'` };
}
