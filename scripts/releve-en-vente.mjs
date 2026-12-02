/* =====================================================================
   La Belle Carnivore — scripts/releve-en-vente.mjs
   =====================================================================
   Relevé des cultivars de Sarracenia en vente sur les sites des pépinières,
   pour l'onglet Registre → En vente. Lancé une fois par mois par GitHub
   (.github/workflows/releve-en-vente.yml), ou à la main : node scripts/releve-en-vente.mjs

   C'est un programme ordinaire, sans IA : il lit les pages des cinq sites
   (scripts/releve/sites.mjs), garde les produits qui correspondent à un
   cultivar enregistré à l'ICPS selon des règles fixes (scripts/releve/rapprochement.mjs)
   et réécrit public/data/en-vente.json.

   Si un site ne répond pas ou a changé de présentation, ses offres du relevé
   précédent sont gardées telles quelles : un site en panne ne vide jamais l'onglet.
   Pareil s'il ne renvoie plus aucune offre alors qu'il en avait plusieurs.
*/
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { indexer, rapprocher } from './releve/rapprochement.mjs';
import { SITES } from './releve/sites.mjs';

const racine = new URL('..', import.meta.url).pathname;
const fichier = join(racine, 'public/data/en-vente.json');
const registre = JSON.parse(readFileSync(join(racine, 'public/data/registre.json'), 'utf8'));
const ancien = JSON.parse(readFileSync(fichier, 'utf8'));
const aujourdhui = new Date().toISOString().slice(0, 10);

/* ----- Téléchargement : délai maximal, deux nouvelles tentatives, petite pause entre les pages ----- */
const ENTETES = { 'User-Agent': 'Mozilla/5.0 (compatible; releve-mensuel-sarracenia/1.0)', 'Accept-Language': 'fr-FR,fr;q=0.9' };
const pause = ms => new Promise(r => setTimeout(r, ms));

async function telecharger(url, { headers = {}, arret } = {}) {
  let derniere;
  for (let essai = 1; essai <= 3; essai++) {
    try {
      const r = await fetch(url, { headers: { ...ENTETES, ...headers }, signal: AbortSignal.timeout(45000), redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await pause(250);
      if (!arret) return await r.text();
      // Lecture partielle : on s'arrête dès que la partie utile est arrivée
      const lecteur = r.body.getReader();
      const dec = new TextDecoder();
      let texte = '';
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        texte += dec.decode(value, { stream: true });
        if (arret(texte)) { await lecteur.cancel(); break; }
      }
      return texte;
    } catch (e) {
      derniere = e;
      if (/HTTP 4\d\d/.test(e.message) && !/HTTP 429/.test(e.message)) break;
      await pause(2000 * essai);
    }
  }
  throw new Error(`${url} : ${derniere?.message || derniere}`);
}

const http = {
  texte: (url, options) => telecharger(url, options),
  json: async (url, options) => JSON.parse(await telecharger(url, options)),
};

/* ----- Relevé site par site ----- */
const index = indexer(registre);
const trouver = nom => rapprocher(index, nom);
const datesSites = { ...(ancien.sites || {}) };
const offres = [];
const bilan = [];
let echecs = 0;

for (const site of SITES) {
  const precedentes = ancien.offres.filter(o => o.site === site.nom);
  try {
    const nouvelles = await site.lire(http, trouver);
    if (!nouvelles.length && precedentes.length >= 3) throw new Error(`aucune offre trouvée (${precedentes.length} au relevé précédent) : présentation du site changée ?`);
    offres.push(...nouvelles);
    datesSites[site.nom] = aujourdhui;
    bilan.push(`✓ ${site.nom} : ${nouvelles.length} offres (${new Set(nouvelles.map(o => o.icps)).size} cultivars), ${precedentes.length} au relevé précédent`);
  } catch (e) {
    echecs++;
    offres.push(...precedentes);
    datesSites[site.nom] ||= ancien.releve;
    bilan.push(`✗ ${site.nom} : échec (${e.message}). ${precedentes.length} offres du relevé du ${datesSites[site.nom]} gardées`);
  }
}

/* ----- Écriture, dans un ordre fixe (cultivar, site, nom, puis l'ordre des tailles du site) ----- */
const ordre = (a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' });
offres.sort((a, b) => ordre(a.icps, b.icps) || ordre(a.site, b.site) || ordre(a.nom, b.nom) || ordre(a.url, b.url));

const champs = ['icps', 'nom', 'site', 'taille', 'prix', 'stock', 'url', 'remarque'];
// Une offre par ligne, comme le relevé fait à la main : {"icps": "…", "nom": "…", …}
const ligne = o => '{' + champs.filter(c => o[c] !== undefined).map(c => `${JSON.stringify(c)}: ${JSON.stringify(o[c])}`).join(', ') + '}';
const sites = Object.fromEntries(SITES.map(s => [s.nom, datesSites[s.nom] || ancien.releve]));
const contenu = '{\n'
  + `"releve": ${JSON.stringify(echecs === SITES.length ? ancien.releve : aujourdhui)},\n`
  + `"sites": {${Object.entries(sites).map(([s, d]) => `${JSON.stringify(s)}: ${JSON.stringify(d)}`).join(', ')}},\n`
  + '"offres": [\n' + offres.map(ligne).join(',\n') + '\n]\n}\n';
writeFileSync(fichier, contenu);

console.log(bilan.join('\n'));
console.log(`Total : ${offres.length} offres, ${new Set(offres.map(o => o.icps)).size} cultivars → public/data/en-vente.json`);
// Code de sortie 0 même si des sites ont échoué : leurs anciennes offres sont gardées.
// Seul l'échec de tous les sites est signalé comme une erreur.
if (echecs === SITES.length) process.exit(1);
