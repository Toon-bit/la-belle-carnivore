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
const pause = millisecondes => new Promise(reprendre => setTimeout(reprendre, millisecondes));

async function telecharger(url, { headers = {}, arret } = {}) {
  let derniere;
  for (let essai = 1; essai <= 3; essai++) {
    try {
      const reponse = await fetch(url, { headers: { ...ENTETES, ...headers }, signal: AbortSignal.timeout(45000), redirect: 'follow' });
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
      await pause(250);
      if (!arret) return await reponse.text();
      // Lecture partielle : on s'arrête dès que la partie utile est arrivée
      const lecteur = reponse.body.getReader();
      const decodeur = new TextDecoder();
      let texte = '';
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        texte += decodeur.decode(value, { stream: true });
        if (arret(texte)) { await lecteur.cancel(); break; }
      }
      return texte;
    } catch (erreur) {
      derniere = erreur;
      if (/HTTP 4\d\d/.test(erreur.message) && !/HTTP 429/.test(erreur.message)) break;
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
  const precedentes = ancien.offres.filter(offre => offre.site === site.nom);
  try {
    const nouvelles = await site.lire(http, trouver);
    if (!nouvelles.length && precedentes.length >= 3) throw new Error(`aucune offre trouvée (${precedentes.length} au relevé précédent) : présentation du site changée ?`);
    offres.push(...nouvelles);
    datesSites[site.nom] = aujourdhui;
    bilan.push(`✓ ${site.nom} : ${nouvelles.length} offres (${new Set(nouvelles.map(offre => offre.icps)).size} cultivars), ${precedentes.length} au relevé précédent`);
  } catch (erreur) {
    echecs++;
    offres.push(...precedentes);
    datesSites[site.nom] ||= ancien.releve;
    bilan.push(`✗ ${site.nom} : échec (${erreur.message}). ${precedentes.length} offres du relevé du ${datesSites[site.nom]} gardées`);
  }
}

/* ----- Écriture, dans un ordre fixe (cultivar, site, nom, puis l'ordre des tailles du site) ----- */
const ordre = (texteA, texteB) => texteA.localeCompare(texteB, 'fr', { sensitivity: 'base' });
offres.sort((offreA, offreB) => ordre(offreA.icps, offreB.icps) || ordre(offreA.site, offreB.site) || ordre(offreA.nom, offreB.nom) || ordre(offreA.url, offreB.url));

const champs = ['icps', 'nom', 'site', 'taille', 'prix', 'stock', 'url'];
// Une offre par ligne, comme le relevé fait à la main : {"icps": "…", "nom": "…", …}
const ligne = offre => '{' + champs.filter(champ => offre[champ] !== undefined).map(champ => `${JSON.stringify(champ)}: ${JSON.stringify(offre[champ])}`).join(', ') + '}';
const sites = Object.fromEntries(SITES.map(site => [site.nom, datesSites[site.nom] || ancien.releve]));
const contenu = '{\n'
  + `"releve": ${JSON.stringify(echecs === SITES.length ? ancien.releve : aujourdhui)},\n`
  + `"sites": {${Object.entries(sites).map(([site, date]) => `${JSON.stringify(site)}: ${JSON.stringify(date)}`).join(', ')}},\n`
  + '"offres": [\n' + offres.map(ligne).join(',\n') + '\n]\n}\n';
writeFileSync(fichier, contenu);

console.log(bilan.join('\n'));
console.log(`Total : ${offres.length} offres, ${new Set(offres.map(offre => offre.icps)).size} cultivars → public/data/en-vente.json`);
// Code de sortie 0 même si des sites ont échoué : leurs anciennes offres sont gardées.
// Seul l'échec de tous les sites est signalé comme une erreur.
if (echecs === SITES.length) process.exit(1);
