/* Tests du rapprochement des noms de produits avec le registre ICPS.
   Lancement : npm run test:releve (node --test, sans dépendance).
   Le registre utilisé ici est un petit extrait fixe : les tests ne dépendent pas
   de public/data/registre.json. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { indexer, rapprocher } from './rapprochement.mjs';

const REGISTRE = [
  { genre: 'Sarracenia', cultivar: "'Bella'", parentage: '=Sarracenia leucophylla Raf. * Sarracenia purpurea L.' },
  { genre: 'Sarracenia', cultivar: "'Burgundy'", parentage: '=Sarracenia flava var. rubricorpora Schnell' },
  { genre: 'Sarracenia', cultivar: "'Leah Wilkerson'", parentage: '=Sarracenia flava L. * Sarracenia leucophylla Raf.' },
  { genre: 'Sarracenia', cultivar: "'Brook's Hybrid'", parentage: '=Sarracenia leucophylla Raf. * Sarracenia flava L.' },
  { genre: 'Sarracenia', cultivar: "'Wilkerson White Knight'", parentage: '=Sarracenia flava L. * Sarracenia leucophylla Raf.' },
  { genre: 'Sarracenia', cultivar: "'Sand Mountain'", parentage: '=Sarracenia oreophila (Kearney) Wherry' },
  { genre: 'Sarracenia', cultivar: "'Juthatip Soper'", parentage: '=Sarracenia leucophylla Raf. * Sarracenia purpurea L. * Sarracenia leucophylla Raf.' },
  { genre: 'Sarracenia', cultivar: "'Hurricane Creek White'", parentage: '=Sarracenia leucophylla Raf.' },
  { genre: 'Dionaea', cultivar: "'B52'", parentage: '' },
];
const index = indexer(REGISTRE);
const trouver = nom => rapprocher(index, nom);

describe('rapprocher : produits retenus', () => {
  it('un cultivar entre apostrophes enregistré à l’ICPS est retenu', () => {
    assert.deepEqual(trouver("Sarracenia 'Bella'"), { icps: "Sarracenia 'Bella'" });
  });
  it('le genre abrégé « S. » est reconnu', () => {
    assert.deepEqual(trouver("S. 'Juthatip Soper'"), { icps: "Sarracenia 'Juthatip Soper'" });
  });
  it('une faute de frappe dans un nom long est tolérée', () => {
    assert.deepEqual(trouver("Sarracenia 'Juthatip Sopr'"), { icps: "Sarracenia 'Juthatip Soper'" });
  });
  it('un code de clone après le nom (« F25C MK ») ne fait pas écarter le produit', () => {
    assert.deepEqual(trouver("Sarracenia 'Hurricane Creek White' F25C MK"), { icps: "Sarracenia 'Hurricane Creek White'" });
  });
  it('sans guillemets, le nom qui suit l’espèce jusqu’à la ponctuation est reconnu', () => {
    assert.deepEqual(trouver('Sarracenia x moorei -- Brooks Hybrid, Ex Marston Exotics'), { icps: "Sarracenia 'Brook's Hybrid'" });
  });
  it('sans guillemets, le « s » final d’un mot est ignoré', () => {
    assert.deepEqual(trouver("Sarracenia Wilkerson's white knight"), { icps: "Sarracenia 'Wilkerson White Knight'" });
  });
  it('une espèce compatible avec la parenté ICPS est acceptée', () => {
    assert.deepEqual(trouver("Sarracenia flava 'Burgundy'"), { icps: "Sarracenia 'Burgundy'" });
  });
});

describe('rapprocher : produits écartés', () => {
  const cas = [
    ["Dionaea 'B52'", 'pas une Sarracenia'],
    ["Sarracenia flava x 'Leah Wilkerson'", 'croisement'],
    ['Sarracenia purpurea OP', 'OP'],
    ['Sarracenia semis flava', 'semis ou graines'],
    ["Sarracenia 'Leah Wilkerson' F2", 'semis ou graines'],
    ["Sarracenia 'Giant'", 'description de forme'],
    ["Sarracenia 'Bela'", 'absent du registre'],
    ['Sarracenia oreophila var. ornata sand mountain – O7 MK', 'localité'],
    ["Sarracenia leucophylla 'Burgundy'", "homonyme d'une autre espèce"],
  ];
  for (const [nom, raison] of cas) {
    it(`« ${nom} » est écarté (${raison})`, () => {
      assert.deepEqual(trouver(nom), { ecarte: raison });
    });
  }
});

describe('rapprocher : remarques « à vérifier »', () => {
  // Deux fiches ICPS pour le même nom : l'une avec une parenté incertaine (« ? »), l'autre sans parenté
  const indexFlamenco = indexer([
    { genre: 'Sarracenia', cultivar: "'Flamenco'", parentage: '=Sarracenia flava L. ? * Sarracenia purpurea L. ?' },
    { genre: 'Sarracenia', cultivar: "'Flamenco'", parentage: '' },
  ]);
  it('une espèce qui contredit une parenté ICPS incertaine est retenue avec une remarque', () => {
    assert.deepEqual(rapprocher(indexFlamenco, "Sarracenia leucophylla 'Flamenco'"), {
      icps: "Sarracenia 'Flamenco'",
      remarque: "à vérifier : l'ICPS enregistre 'Flamenco' comme flava x purpurea (et une autre fiche), le site l'indique leucophylla",
    });
  });
  it('sans espèce indiquée par le site, il n’y a pas de remarque', () => {
    assert.deepEqual(rapprocher(indexFlamenco, "Sarracenia 'Flamenco'"), { icps: "Sarracenia 'Flamenco'" });
  });
});
