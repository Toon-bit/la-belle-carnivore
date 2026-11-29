/* =====================================================================
   La Belle Carnivore — scripts/build.mjs (compilation de l'app)
   =====================================================================
   Lancé par « npm run build » (et automatiquement par GitHub à chaque envoi,
   voir .github/workflows/publier.yml). Fabrique le dossier dist/, qui est
   exactement ce que l'on met en ligne :

     public/            → copié tel quel (index.html, sw.js, données, icônes, polices)
     src/scss/style.scss → dist/style.css        (style commun)
     src/scss/xxx.scss   → dist/css/xxx.css      (un fichier par onglet ;
                                                   les fichiers _xxx.scss sont des
                                                   morceaux à inclure, pas compilés seuls)
     src/ts/xxx.ts       → dist/js/xxx.js        (TypeScript, vérifié puis compilé)
     src/html/xxx.html   → insérés dans dist/index.html (modèles HTML des écrans)

   Puis il écrit la version (champ « version » de package.json) dans
   js/commun.js et sw.js, et la liste des fichiers à garder hors connexion
   dans sw.js.
*/
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import * as sass from 'sass';

const racine = new URL('..', import.meta.url).pathname;
const dist = join(racine, 'dist');
const version = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf8')).version;

// 1. Repartir d'un dossier dist/ vide, puis copier les fichiers fixes
rmSync(dist, { recursive: true, force: true });
cpSync(join(racine, 'public'), dist, { recursive: true });

const remplacerFichier = (chemin, fn) => writeFileSync(chemin, fn(readFileSync(chemin, 'utf8')));

// 2. Styles : SCSS → CSS
mkdirSync(join(dist, 'css'), { recursive: true });
for (const nom of readdirSync(join(racine, 'src/scss'))) {
  if (!nom.endsWith('.scss') || nom.startsWith('_')) continue;
  const css = sass.compile(join(racine, 'src/scss', nom), { style: 'expanded', charset: false }).css;
  const sortie = nom === 'style.scss' ? join(dist, 'style.css') : join(dist, 'css', nom.replace(/\.scss$/, '.css'));
  writeFileSync(sortie, css + '\n');
}

// 3. Modèles HTML : chaque <template id="nom"> de src/html/*.html devient, dans
//    index.html, un <script type="text/x-modele" id="m-nom"> (texte brut, que le
//    navigateur ne modifie pas) lu par la fonction rendre() de commun.ts.
const blocs = [];
const ids = new Set();
for (const nom of readdirSync(join(racine, 'src/html')).filter(n => n.endsWith('.html')).sort()) {
  const texte = readFileSync(join(racine, 'src/html', nom), 'utf8');
  for (const [, id, contenu] of texte.matchAll(/<template id="([\w-]+)">([\s\S]*?)<\/template>/g)) {
    if (ids.has(id)) throw new Error(`modèle « ${id} » défini deux fois (${nom})`);
    if (/<\/script/i.test(contenu)) throw new Error(`modèle « ${id} » : </script> interdit`);
    ids.add(id);
    blocs.push(`<script type="text/x-modele" id="m-${id}">${contenu.trim()}</script>`);
  }
}
remplacerFichier(join(dist, 'index.html'), s => {
  if (!s.includes('<!-- MODELES -->')) throw new Error('index.html : repère <!-- MODELES --> absent');
  return s.replace('<!-- MODELES -->', () => blocs.join('\n'));
});

// 4. Scripts : TypeScript → JavaScript (s'arrête en cas d'erreur de type)
execFileSync(join(racine, 'node_modules/.bin/tsc'), ['-p', racine], { stdio: 'inherit' });

// 5. Version et liste des fichiers hors connexion
const tous = [];
(function parcourir(dossier) {
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) parcourir(chemin);
    else tous.push(relative(dist, chemin).split(sep).join('/'));
  }
})(dist);
const aGarder = ['./', ...tous.filter(f => !['sw.js', 'LISEZMOI.txt', '.nojekyll'].includes(f)).sort()];
const remplacer = (fichier, fn) => writeFileSync(join(dist, fichier), fn(readFileSync(join(dist, fichier), 'utf8')));
remplacer('js/commun.js', s => s.replace("'__VERSION__'", `'${version}'`));
remplacer('sw.js', s => s.replace("'lbc-v__VERSION__'", `'lbc-v${version}'`)
  .replace('__FICHIERS__', '[\n' + aGarder.map(f => `  '${f}',`).join('\n') + '\n]'));

for (const [fichier, reste] of [['js/commun.js', '__VERSION__'], ['sw.js', '__FICHIERS__']])
  if (readFileSync(join(dist, fichier), 'utf8').includes(`= '${reste}'`) || readFileSync(join(dist, fichier), 'utf8').includes(`= ${reste};`))
    throw new Error(`${fichier} : ${reste} n'a pas été remplacé`);
console.log(`La Belle Carnivore ${version} : ${tous.length} fichiers dans dist/`);
