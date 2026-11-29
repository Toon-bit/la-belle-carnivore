/* =====================================================================
   La Belle Carnivore — scripts/apres-compilation.mjs
   =====================================================================
   Lancé juste après la compilation Angular par « npm run build » (et donc
   automatiquement par GitHub à chaque envoi, voir .github/workflows/publier.yml).

   Angular a produit le dossier dist/, exactement ce que l'on met en ligne.
   Ce script complète le service worker dist/sw.js (mode hors connexion) :
     • le nom du cache prend la version de package.json : une nouvelle version
       fait télécharger la mise à jour aux téléphones ;
     • la liste des fichiers à garder hors connexion est celle de dist/ (les
       noms des fichiers d'Angular changent à chaque version : main-XXXX.js).
*/
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const racine = new URL('..', import.meta.url).pathname;
const dist = join(racine, 'dist');
const version = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf8')).version;

// Tous les fichiers de dist/, avec leur chemin relatif (ex. « icons/logo.jpg »)
const tous = [];
(function parcourir(dossier) {
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) parcourir(chemin);
    else tous.push(relative(dist, chemin).split(sep).join('/'));
  }
})(dist);

// À garder hors connexion : tout sauf le service worker lui-même et les fichiers techniques
const exclus = f => f === 'sw.js' || f === '3rdpartylicenses.txt' || f === 'prerendered-routes.json' || f.endsWith('.map');
const aGarder = ['./', ...tous.filter(f => !exclus(f)).sort()];

const cheminSw = join(dist, 'sw.js');
const sw = readFileSync(cheminSw, 'utf8')
  .replace("'lbc-v__VERSION__'", `'lbc-v${version}'`)
  .replace('__FICHIERS__', '[\n' + aGarder.map(f => `  '${f}',`).join('\n') + '\n]');
if (sw.includes('__VERSION__') || sw.includes('__FICHIERS__')) throw new Error('sw.js : version ou liste des fichiers non remplacée');
writeFileSync(cheminSw, sw);

console.log(`La Belle Carnivore ${version} : ${tous.length} fichiers dans dist/, ${aGarder.length} gardés hors connexion`);
