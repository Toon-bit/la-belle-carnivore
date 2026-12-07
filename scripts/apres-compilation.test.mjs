/* Tests de scripts/apres-compilation.mjs, lancé pour de vrai sur un faux dossier dist/ :
   le service worker reçoit le nom du cache (version + date du relevé) et la liste des
   fichiers à garder hors connexion. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = new URL('./apres-compilation.mjs', import.meta.url).pathname;

/* Prépare un projet avec dist/, lance le script, rend son code de sortie et le sw.js obtenu */
function completer(serviceWorker) {
  const dossier = mkdtempSync(join(tmpdir(), 'apres-compilation-'));
  mkdirSync(join(dossier, 'scripts'));
  cpSync(SCRIPT, join(dossier, 'scripts/apres-compilation.mjs'));
  writeFileSync(join(dossier, 'package.json'), JSON.stringify({ version: '9.8.7' }));
  for (const [fichier, contenu] of Object.entries({
    'sw.js': serviceWorker, 'index.html': '', 'main-ABC.js': '', 'main-ABC.js.map': '', '3rdpartylicenses.txt': '',
    'icons/logo.jpg': '', 'data/en-vente.json': JSON.stringify({ releve: '2026-12-02', offres: [] }),
  })) {
    mkdirSync(join(dossier, 'dist', fichier, '..'), { recursive: true });
    writeFileSync(join(dossier, 'dist', fichier), contenu);
  }
  const execution = spawnSync(process.execPath, [join(dossier, 'scripts/apres-compilation.mjs')], { encoding: 'utf8' });
  const resultat = { code: execution.status, sw: readFileSync(join(dossier, 'dist/sw.js'), 'utf8') };
  rmSync(dossier, { recursive: true });
  return resultat;
}

describe('après la compilation', () => {
  it('le cache prend la version et la date du relevé, et la liste des fichiers est celle de dist/, sans les fichiers techniques', () => {
    const { code, sw } = completer("const CACHE = 'lbc-v__VERSION__';\nconst FICHIERS = __FICHIERS__;\n");
    assert.equal(code, 0);
    assert.equal(sw, "const CACHE = 'lbc-v9.8.7-2026-12-02';\nconst FICHIERS = [\n  './',\n  'data/en-vente.json',\n  'icons/logo.jpg',\n  'index.html',\n  'main-ABC.js',\n];\n");
  });

  it('une marque de version écrite autrement (pas remplacée) fait échouer la compilation', () => {
    const { code } = completer('const CACHE = "lbc-v__VERSION__";\nconst FICHIERS = __FICHIERS__;\n');
    assert.notEqual(code, 0);
  });
});
