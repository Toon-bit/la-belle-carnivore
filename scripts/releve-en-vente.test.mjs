/* Tests du relevé mensuel (scripts/releve-en-vente.mjs), lancé pour de vrai dans un dossier
   temporaire avec un registre et un ancien relevé de test ; seul le réseau est simulé.
   Règle testée : un site en panne, ou qui ne renvoie soudain plus rien, garde ses offres
   du relevé précédent. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPTS = new URL('.', import.meta.url).pathname;
const REGISTRE = [{ genre: 'Sarracenia', cultivar: "'Bella'" }, { genre: 'Sarracenia', cultivar: "'Adrian Slack'" }];
const ancienne = (site, nom) => ({ icps: "Sarracenia 'Adrian Slack'", nom, site, taille: '', prix: 10, stock: true, url: `https://ancien/${nom}` });
const ANCIEN = {
  releve: '2026-11-02',
  offres: [
    ancienne('Carniflore', 'a1'),
    ancienne('Les Dents de la Terre', 'd1'), ancienne('Les Dents de la Terre', 'd2'), ancienne('Les Dents de la Terre', 'd3'),
    ancienne('Cédric Carnivores', 'c1'),
  ],
};

/* Lance le relevé ; « reponses » associe une adresse à un contenu JSON ou texte (les autres répondent 404). */
function relever(reponses) {
  const dossier = mkdtempSync(join(tmpdir(), 'releve-'));
  cpSync(SCRIPTS, join(dossier, 'scripts'), { recursive: true });
  mkdirSync(join(dossier, 'public/data'), { recursive: true });
  writeFileSync(join(dossier, 'public/data/registre.json'), JSON.stringify(REGISTRE));
  writeFileSync(join(dossier, 'public/data/en-vente.json'), JSON.stringify(ANCIEN));
  const simulation = join(dossier, 'reseau-simule.mjs');
  writeFileSync(simulation, `const reponses = ${JSON.stringify(reponses)};
globalThis.fetch = async url => url in reponses
  ? new Response(typeof reponses[url] === 'string' ? reponses[url] : JSON.stringify(reponses[url]))
  : new Response('', { status: 404 });`);
  const execution = spawnSync(process.execPath, ['--import', simulation, join(dossier, 'scripts/releve-en-vente.mjs')], { encoding: 'utf8' });
  const fichier = JSON.parse(readFileSync(join(dossier, 'public/data/en-vente.json'), 'utf8'));
  rmSync(dossier, { recursive: true });
  return { code: execution.status, sortie: execution.stdout, fichier };
}
const carniflore = (produits) => ({ 'https://carniflore.com/collections/sarracenia/products.json?limit=250&page=1': { products: produits } });
const produitBella = { title: "Sarracenia 'Bella'", handle: 'bella', variants: [{ title: 'Default Title', price: '20.00', available: true }] };
const aujourdhui = new Date().toISOString().slice(0, 10);
const nomsDuSite = (fichier, site) => fichier.offres.filter(offre => offre.site === site).map(offre => offre.nom);

describe('relevé des offres en vente', () => {
  it('un site qui répond remplace ses offres ; un site en panne garde celles du relevé précédent', () => {
    const { code, fichier, sortie } = relever(carniflore([produitBella]));
    assert.equal(code, 0);
    assert.deepEqual(nomsDuSite(fichier, 'Carniflore'), ["Sarracenia 'Bella'"]);
    assert.deepEqual(nomsDuSite(fichier, 'Les Dents de la Terre'), ['d1', 'd2', 'd3']);
    assert.deepEqual(nomsDuSite(fichier, 'Cédric Carnivores'), ['c1']);
    assert.equal(fichier.releve, aujourdhui);
    assert.equal(fichier.sites['Carniflore'], aujourdhui);
    assert.equal(fichier.sites['Les Dents de la Terre'], '2026-11-02');
    assert.match(sortie, /✗ Les Dents de la Terre : échec/);
  });

  it('un site qui ne renvoie plus aucune offre alors qu’il en avait au moins 3 garde ses anciennes offres', () => {
    const { fichier } = relever({ 'https://lesdentsdelaterre.com/wp-json/wc/store/v1/products?category=sarracenia&per_page=100&page=1': [] });
    assert.deepEqual(nomsDuSite(fichier, 'Les Dents de la Terre'), ['d1', 'd2', 'd3']);
  });

  it('un site qui avait moins de 3 offres et n’en a plus aucune est vidé', () => {
    const { fichier } = relever(carniflore([]));
    assert.deepEqual(nomsDuSite(fichier, 'Carniflore'), []);
  });

  it('quand tous les sites échouent, tout est gardé, la date du relevé ne change pas et le script signale une erreur', () => {
    const { code, fichier } = relever({});
    assert.equal(code, 1);
    assert.equal(fichier.releve, '2026-11-02');
    assert.equal(fichier.offres.length, ANCIEN.offres.length);
  });
});
