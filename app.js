/* La Belle Carnivore — application de collection (web app hors connexion) */
'use strict';

const VERSION = '1.8.2';
const CLE_PLANTES = 'lbc.plantes.v1';
const CLE_META = 'lbc.meta.v1';
const CLE_AVANT_IMPORT = 'lbc.plantes.avant-import';
const GENRES_PRINCIPAUX = ['Sarracenia', 'Drosera', 'Pinguicula', 'Dionaea'];
const STATUTS_ICPS = ['enregistré', 'probable', 'à vérifier', 'non vérifié', 'non trouvé', 'non enregistré', 'sans objet'];

/* Champs de la fiche, dans l'ordre d'affichage et d'édition.
   Les clés sont celles du fichier collection.csv (et de l'export). */
const SECTIONS = [
  { titre: 'Identité', champs: [
    { k: 'genre', label: 'Genre', liste: true },
    { k: 'nom', label: 'Nom', requis: true, aide: 'Sans le genre, par exemple : capensis ‘Bainskloof’' },
    { k: 'categorie', label: 'Catégorie', type: 'select', options: ['carnivore', 'accompagnement'] },
    { k: 'groupe', label: 'Espèce ou groupe', liste: true },
  ]},
  { titre: 'Acquisition', champs: [
    { k: 'fournisseur', label: 'Fournisseur', liste: true },
    { k: 'canal', label: 'Canal d’achat', liste: true },
    { k: 'date_acquisition', label: 'Date d’achat', type: 'month', demi: true },
    { k: 'date_semis', label: 'Date de semis', type: 'date', demi: true },
  ]},
  { titre: 'Culture', champs: [
    { k: 'emplacement', label: 'Emplacement', liste: true, demi: true },
    { k: 'rusticite_c', label: 'Rusticité (°C)', type: 'number', step: '1', demi: true, aide: 'Température minimale supportée' },
    { k: 'origine_geo', label: 'Origine', liste: true },
    { k: 'temperature', label: 'Températures acceptées', aide: 'Par exemple : 5 à 40 °C' },
    { k: 'exposition', label: 'Exposition', type: 'textarea' },
    { k: 'arrosage', label: 'Arrosage', type: 'textarea' },
    { k: 'substrat', label: 'Substrat', type: 'textarea' },
  ]},
  { titre: 'Registre ICPS', champs: [
    { k: 'icps_statut', label: 'Statut', type: 'select', options: STATUTS_ICPS },
    { k: 'icps_nom', label: 'Nom ICPS', aide: 'Par exemple : Sarracenia ‘Bella’' },
    { k: 'icps_obtenteur', label: 'Obtenteur' },
    { k: 'icps_annee', label: 'Année', type: 'number', step: '1' },
    { k: 'icps_remarque', label: 'Remarque', type: 'textarea' },
  ]},
  { titre: 'Liens et notes', champs: [
    { k: 'url', label: 'Lien vendeur', type: 'url' },
    { k: 'titre_fiche', label: 'Titre de la fiche' },
    { k: 'notes', label: 'Notes', type: 'textarea' },
    { k: 'a_verifier', label: 'À vérifier', type: 'textarea' },
  ]},
];
const CHAMPS = SECTIONS.flatMap(s => s.champs);
const COLONNES_CSV = ['id', 'categorie', 'genre', 'nom', 'groupe', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'forme', 'fournisseur', 'canal', 'date_acquisition', 'date_semis', 'prix_eur', 'emplacement', 'rusticite_c', 'origine_geo',
  'temperature', 'exposition', 'arrosage', 'substrat', 'url', 'titre_fiche', 'notes', 'infos_completees', 'a_verifier', 'photos'];

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const PERIODES = [
  { k: 'av1990', label: 'Avant 1990', t: a => a < 1990 },
  { k: '1990', label: '1990 à 1999', t: a => a >= 1990 && a < 2000 },
  { k: '2000', label: '2000 à 2009', t: a => a >= 2000 && a < 2010 },
  { k: '2010', label: '2010 à 2019', t: a => a >= 2010 && a < 2020 },
  { k: '2020', label: '2020 et après', t: a => a >= 2020 },
];

/* ---------- État ---------- */
let plantes = [];
let meta = {};
let registre = null;          // chargé à la demande
let conseils = [];
const ui = {
  q: '', genre: 'Tous', qs: '',
  r: { q: '', genre: 'Tous', possede: 'tous', auteur: '', periode: '', tri: 'nom' },
  defilement: {},
};
let routePrecedente = '';

/* ---------- Outils ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const normTexte = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const coll = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
const nomComplet = p => [p.genre, p.nom].filter(Boolean).join(' ');
const auj = () => new Date().toISOString().slice(0, 10);

function toast(msg, action) {
  const t = $('#toast');
  t.textContent = msg;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action.label;
    b.addEventListener('click', () => { t.classList.remove('visible'); action.fn(); });
    t.appendChild(b);
  }
  t.classList.add('visible');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('visible'), action ? 6000 : 2600);
}

/* Nom botanique : genre et épithète en italique, le reste (cultivar, codes) en romain */
function nomHTML(genre, nom) {
  let html = '';
  if (genre) html += `<i>${esc(genre)}</i> `;
  const m = String(nom || '').match(/^([a-zé]+)(\b.*)$/s);
  if (m && !['x', 'sp', 'ssp', 'spp', 'var', 'subsp', 'f'].includes(m[1])) html += `<i>${esc(m[1])}</i>${esc(m[2])}`;
  else html += esc(nom || '');
  return html.trim();
}
function cultivarHTML(e) { return `<i>${esc(e.genre)}</i> ${esc(e.cultivar)}`; }

function formatValeur(k, v) {
  if (k === 'date_acquisition') {
    const m = /^(\d{4})-(\d{2})$/.exec(v);
    return m ? `${MOIS[+m[2] - 1]} ${m[1]}` : esc(v);
  }
  if (k === 'date_semis') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    return m ? `${+m[3]} ${MOIS[+m[2] - 1]} ${m[1]}` : esc(v);
  }
  if (k === 'prix_eur') {
    const n = Number(String(v).replace(',', '.'));
    if (n === 0) return 'offert';
    return isFinite(n) ? n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0 }) : esc(v);
  }
  if (k === 'rusticite_c') return /^-?\d+([.,]\d+)?$/.test(v) ? `${esc(v).replace('-', '−')} °C` : esc(v);
  if (k === 'url') {
    let hote = v;
    try { hote = new URL(v).hostname.replace(/^www\./, ''); } catch (e) { /* lien libre */ }
    return /^https?:\/\//i.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(hote)}</a>` : esc(v);
  }
  return esc(v);
}

function groupeFiltre(p) {
  if (p.categorie === 'accompagnement') return 'Accompagnement';
  return GENRES_PRINCIPAUX.includes(p.genre) ? p.genre : 'Divers';
}

/* ---------- Stockage ---------- */
function sauver() {
  try {
    localStorage.setItem(CLE_PLANTES, JSON.stringify(plantes));
    meta.modifie = Date.now();
    localStorage.setItem(CLE_META, JSON.stringify(meta));
  } catch (e) {
    toast('Enregistrement impossible : stockage du téléphone plein ou bloqué');
  }
}
function sauverMeta() { localStorage.setItem(CLE_META, JSON.stringify(meta)); }

async function charger() {
  meta = JSON.parse(localStorage.getItem(CLE_META) || '{}');
  const brut = localStorage.getItem(CLE_PLANTES);
  if (brut) {
    plantes = JSON.parse(brut);
  } else {
    // Premier lancement : import de la collection préparée (collection.csv nettoyé)
    const r = await fetch('data/collection.json');
    plantes = await r.json();
    meta = { importe: auj() };
    localStorage.setItem(CLE_PLANTES, JSON.stringify(plantes));
    sauverMeta();
  }
  semis = JSON.parse(localStorage.getItem(CLE_SEMIS) || '[]');
  tourbieres = JSON.parse(localStorage.getItem(CLE_TOURB) || '[]');
  const mig = integrerGraines(plantes, semis);
  if (mig.n) {
    plantes = mig.plantes; semis = mig.semis;
    sauver(); sauverSemis();
    setTimeout(() => toast(`${mig.n} lot${mig.n > 1 ? 's' : ''} de graines déplacé${mig.n > 1 ? 's' : ''} vers Semis`), 600);
  }
  fetch('data/conseils.json').then(r => r.json()).then(c => { conseils = c; }).catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

function messageDonnees(quoi, err) {
  return location.protocol === 'file:'
    ? `<p class="alerte">Impossible de lire ${quoi} : la page a été ouverte en double-clic, et le navigateur interdit alors de lire les fichiers de données. Lancez un petit serveur dans le dossier de l’app puis ouvrez http://localhost:8000 (voir LISEZMOI.txt).</p>`
    : `<p class="alerte">Impossible de lire ${quoi} : ${esc(err && err.message || 'erreur inconnue')}. Vérifiez que le fichier est bien présent dans le dossier data.</p>`;
}

async function chargerRegistre() {
  if (!registre) {
    const r = await fetch('data/registre.json');
    if (!r.ok) throw new Error(`fichier introuvable (${r.status})`);
    registre = await r.json();
    registre.forEach((e, i) => {
      e.i = i;
      e.n = parseInt(e.annee, 10) || null;
      e.cle = norm(e.genre + e.cultivar);
      e.cleCourte = norm(e.cultivar);
      e.recherche = normTexte([e.genre, e.cultivar, e.commentaire, e.auteur].join(' '));
    });
  }
  return registre;
}

/* Possession : une plante possède un cultivar si son nom ICPS correspond (sans accents, majuscules ni ponctuation) */
function indexPossession() {
  const idx = new Map();
  for (const p of plantes) {
    if (!p.icps_nom) continue;
    const a = norm(p.icps_nom);
    for (const cle of [a, norm((p.genre || '') + p.icps_nom)]) {
      if (!idx.has(cle)) idx.set(cle, []);
      if (!idx.get(cle).includes(p)) idx.get(cle).push(p);
    }
  }
  return idx;
}
function plantesDuCultivar(e, idx) { return idx.get(e.cle) || []; }
function cultivarDePlante(p) {
  if (!registre || !p.icps_nom) return null;
  const a = norm(p.icps_nom), b = norm((p.genre || '') + p.icps_nom);
  return registre.find(e => e.cle === a || e.cle === b) || null;
}

/* ---------- Routage ---------- */
/* Pile approximative de l'historique de la session, pour revenir en arrière sans empiler de doublons */
const pile = [];
let remplacement = false, saut = false;
function noterPile() {
  const h = !location.hash || location.hash === '#' ? '#/' : location.hash;
  if (saut) { saut = false; if (pile[pile.length - 1] !== h) pile.push(h); }
  else if (remplacement) { pile[pile.length - 1] = h; remplacement = false; }
  else if (pile.length > 1 && pile[pile.length - 2] === h) pile.pop();
  else if (pile[pile.length - 1] !== h) pile.push(h);
}
/* Revient à « cible » en remontant l'historique si elle y est, sinon remplace la page courante */
function revenirA(cible) {
  const i = pile.lastIndexOf(cible);
  if (i >= 0 && i < pile.length - 1) { const pas = i - (pile.length - 1); pile.length = i + 1; saut = true; history.go(pas); }
  else { remplacement = true; location.replace(cible); }
}

function route() {
  noterPile();
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').map(decodeURIComponent);
  const cle = h || 'collection';
  if (routePrecedente) ui.defilement[routePrecedente] = window.scrollY;
  routePrecedente = cle;

  document.querySelectorAll('.tabbar a').forEach(a => a.classList.remove('actif'));
  const onglet = ['registre', 'reglages', 'semis', 'tourbieres'].includes(parts[0]) ? parts[0] : 'collection';
  document.querySelector(`.tabbar a[data-tab="${onglet}"]`).classList.add('actif');

  const vis = document.querySelector('.visionneuse');
  if (vis) vis.remove();
  document.body.classList.remove('sans-defilement');
  libererUrls();
  const edition = parts[0] === 'nouvelle' || (parts[0] === 'plante' && parts[2] === 'modifier') ||
    (parts[0] === 'semis' && (parts[1] === 'nouveau' || parts[2] === 'modifier')) ||
    (parts[0] === 'tourbieres' && (parts[1] === 'nouvelle' || parts[2] === 'modifier'));
  document.body.classList.toggle('en-edition', edition);
  if (!edition) formModifie = false;
  majPointSauvegarde();

  let rendu;
  if (!parts[0]) rendu = vueCollection();
  else if (parts[0] === 'plante' && parts[2] === 'modifier') rendu = vueEdition(parts[1]);
  else if (parts[0] === 'plante') rendu = vueFiche(parts[1]);
  else if (parts[0] === 'nouvelle') rendu = vueEdition(null, parts[1]);
  else if (parts[0] === 'registre' && parts[1]) rendu = vueCultivar(+parts[1]);
  else if (parts[0] === 'registre') rendu = vueRegistre();
  else if (parts[0] === 'reglages') rendu = vueReglages();
  else if (parts[0] === 'semis' && parts[1] === 'nouveau') rendu = vueEditionSemis(null);
  else if (parts[0] === 'semis' && parts[2] === 'modifier') rendu = vueEditionSemis(parts[1]);
  else if (parts[0] === 'semis' && parts[1]) rendu = vueFicheSemis(parts[1]);
  else if (parts[0] === 'semis') rendu = vueSemis();
  else if (parts[0] === 'tourbieres' && parts[1] === 'nouvelle') rendu = vueEditionTourb(null);
  else if (parts[0] === 'tourbieres' && parts[2] === 'modifier') rendu = vueEditionTourb(parts[1]);
  else if (parts[0] === 'tourbieres' && parts[1]) rendu = vueFicheTourb(parts[1]);
  else if (parts[0] === 'tourbieres') rendu = vueTourbieres();
  else rendu = vueCollection();

  Promise.resolve(rendu).then(() => {
    window.scrollTo(0, ui.defilement[cle] || 0);
  });
}

let formModifie = false;
window.addEventListener('beforeunload', e => { if (formModifie) { e.preventDefault(); e.returnValue = ''; } });

function majPointSauvegarde() {
  const a = document.querySelector('.tabbar a[data-tab="reglages"]');
  const p = a.querySelector('.point');
  if (rappelSauvegarde()) { if (!p) a.insertAdjacentHTML('beforeend', '<span class="point" aria-label="sauvegarde conseillée"></span>'); }
  else if (p) p.remove();
}

/* La barre de recherche prend un filet quand elle colle en haut */
window.addEventListener('scroll', () => {
  const o = document.querySelector('.outils');
  if (o) o.classList.toggle('colle', window.scrollY > 0 && o.getBoundingClientRect().top <= 0.5);
}, { passive: true });

/* Les puces qui dépassent à droite s'estompent, pour montrer qu'il y en a d'autres */
function initPuces(v) {
  const el = v.querySelector('.puces');
  if (!el) return;
  const maj = () => el.classList.toggle('au-bout', el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  el.addEventListener('scroll', maj, { passive: true });
  maj();
}

const chevron = '<svg class="chevron" viewBox="0 0 9 14" aria-hidden="true"><path d="M1.5 1.5 7 7l-5.5 5.5"/></svg>';
const loupe = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
const separateur = '<div class="separateur" aria-hidden="true"><img src="icons/orn.png" alt=""></div>';

/* ---------- Vue : collection ---------- */
function vueCollection() {
  const v = $('#view');
  const comptes = { Tous: plantes.length };
  for (const p of plantes) { const g = groupeFiltre(p); comptes[g] = (comptes[g] || 0) + 1; }
  const filtres = ['Tous', ...GENRES_PRINCIPAUX, 'Divers', 'Accompagnement'];
  const rappel = rappelSauvegarde();

  v.innerHTML = `
    <img class="logo" src="icons/logo.jpg" alt="La Belle Carnivore, collectionneur de plantes carnivores">
    ${separateur}
    <p class="compteur capitales" id="compteur"></p>
    ${rappel ? `<p class="alerte">${rappel} <a href="#/reglages">Faire une sauvegarde</a></p>` : ''}
    <div class="outils">
      <div class="recherche">${loupe}<input type="search" id="q" placeholder="Rechercher une plante" value="${esc(ui.q)}" autocomplete="off" enterkeyhint="search"></div>
      <div class="puces" role="group" aria-label="Filtrer par genre">
        ${filtres.map(f => `<button class="puce" data-g="${f}" aria-pressed="${ui.genre === f}">${f}<small>${comptes[f] || 0}</small></button>`).join('')}
      </div>
    </div>
    <div id="liste"></div>
    <a class="flottant" href="#/nouvelle" aria-label="Ajouter une plante"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></a>`;

  const majListe = () => {
    const q = normTexte(ui.q).trim();
    let l = plantes.filter(p => ui.genre === 'Tous' || groupeFiltre(p) === ui.genre);
    if (q) l = l.filter(p => normTexte([nomComplet(p), p.groupe, p.fournisseur, p.icps_nom, p.notes, p.origine_geo].join(' ')).includes(q));
    l.sort((a, b) => coll.compare(nomComplet(a), nomComplet(b)));
    $('#compteur').textContent = `${plantes.length} plante${plantes.length > 1 ? 's' : ''} dans la collection`;
    if (!l.length) { $('#liste').innerHTML = `<p class="vide">${plantes.length ? 'Aucune plante ne correspond.' : 'La collection est vide. Touchez + pour ajouter une plante.'}</p>`; return; }
    let html = '', genreCourant = null;
    for (const p of l) {
      const g = p.genre || 'Sans genre';
      if (g !== genreCourant) {
        if (genreCourant !== null) html += '</ul>';
        const n = l.filter(x => (x.genre || 'Sans genre') === g).length;
        html += `<h3 class="groupe-titre">${esc(g)} <span class="compte" aria-label="${n} plante${n > 1 ? 's' : ''}">${n}</span></h3><ul class="liste">`;
        genreCourant = g;
      }
      const sous = [p.groupe && p.groupe !== p.nom ? p.groupe : '']
        .filter(Boolean).map(esc).join(' · ');
      const principale = photosDe(p)[0];
      html += `<li><a class="ligne" href="#/plante/${encodeURIComponent(p.id)}">
        <span class="mini"${principale ? ` data-photo="${esc(principale)}"` : ''} aria-hidden="true">${icoFeuille}</span>
        <div class="corps"><div class="nom">${nomHTML('', p.nom)}${p.forme === 'graines' ? ' <span class="etiquette">graines</span>' : ''}${p.icps_statut === 'enregistré' ? ' <span class="etiquette icps">ICPS</span>' : ''}</div>
        ${sous ? `<div class="sous">${sous}</div>` : ''}</div>${chevron}</a></li>`;
    }
    $('#liste').innerHTML = html + '</ul>';
    remplirMinis($('#liste'));
  };
  majListe();
  initPuces(v);
  $('#q').addEventListener('input', e => { ui.q = e.target.value; majListe(); });
  v.querySelectorAll('.puce').forEach(b => b.addEventListener('click', () => {
    ui.genre = b.dataset.g;
    v.querySelectorAll('.puce').forEach(x => x.setAttribute('aria-pressed', x === b));
    majListe();
  }));
}

function rappelSauvegarde() {
  if (!meta.modifie) return '';
  const depuis = meta.export ? Date.now() - meta.export : Infinity;
  if (meta.export && meta.export >= meta.modifie) return '';
  if (depuis < 14 * 864e5) return '';
  return meta.export ? 'Des modifications n’ont pas été sauvegardées depuis plus de deux semaines.' : 'Vous avez modifié la collection : pensez à exporter une sauvegarde.';
}

/* ---------- Photos (IndexedDB : trop lourdes pour le localStorage) ---------- */
/* Chaque plante garde la liste de ses photos dans p.photos (identifiants) ;
   les images elles-mêmes sont dans la base « lbc-photos ». */
let basePhotos = null;
function ouvrirPhotos() {
  if (!basePhotos) basePhotos = new Promise((ok, ko) => {
    const r = indexedDB.open('lbc-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return basePhotos;
}
async function opPhotos(mode, fn) {
  const db = await ouvrirPhotos();
  return new Promise((ok, ko) => {
    const tx = db.transaction('photos', mode);
    const req = fn(tx.objectStore('photos'));
    tx.oncomplete = () => ok(req && req.result);
    tx.onerror = () => ko(tx.error);
  });
}
const lirePhoto = id => opPhotos('readonly', s => s.get(id));
const ecrirePhoto = (id, blob) => opPhotos('readwrite', s => s.put(blob, id));
const effacerPhoto = id => opPhotos('readwrite', s => s.delete(id));
const clesPhotos = () => opPhotos('readonly', s => s.getAllKeys());
const nouvelIdPhoto = () => 'ph' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const photosDe = p => Array.isArray(p.photos) ? p.photos : (p.photos ? String(p.photos).split('|').filter(Boolean) : []);

/* Réduit la photo (1600 px de côté au plus, JPEG) pour ménager la place sur le téléphone */
async function reduirePhoto(fichier, max = 1600, qualite = 0.82) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('image illisible')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(ok, 'image/jpeg', qualite));
  } finally { URL.revokeObjectURL(url); }
}

/* Supprime les images qui ne sont plus rattachées à aucune plante (ni à la copie d'avant import) */
async function nettoyerPhotos() {
  const utiles = new Set([...plantes, ...semis, ...tourbieres].flatMap(photosDe));
  for (const cle of [CLE_AVANT_IMPORT, CLE_SEMIS_AVANT_IMPORT, CLE_TOURB_AVANT_IMPORT]) {
    try { JSON.parse(localStorage.getItem(cle) || '[]').forEach(p => photosDe(p).forEach(id => utiles.add(id))); } catch (e) { /* copie illisible */ }
  }
  for (const id of await clesPhotos()) if (!utiles.has(id.replace(/-m$/, ''))) await effacerPhoto(id);
}

let urlsPhotos = [];
function libererUrls() { urlsPhotos.forEach(u => URL.revokeObjectURL(u)); urlsPhotos = []; }
async function urlPhoto(id) {
  const b = await lirePhoto(id);
  if (!b) return null;
  const u = URL.createObjectURL(b);
  urlsPhotos.push(u);
  return u;
}

const icoFeuille = '<svg viewBox="0 0 24 24"><path d="M12 21c-.5-4-.4-8 .6-11.5M12.6 9.5C13 6 15.5 3.6 19 3c-.2 3.6-2.6 6.2-6.4 6.5ZM12 14c-1-2.8-3.4-4.4-6.8-4.6.3 3.1 2.6 5 6.8 4.6Z"/></svg>';

/* Enregistre une photo et sa miniature (160 px) pour la liste */
async function enregistrerPhoto(id, source) {
  await ecrirePhoto(id, await reduirePhoto(source, 1600, 0.82));
  await ecrirePhoto(id + '-m', await reduirePhoto(source, 160, 0.75));
}
const cacheMinis = new Map();
async function urlMini(id) {
  if (!cacheMinis.has(id)) cacheMinis.set(id, (async () => {
    let b = await lirePhoto(id + '-m');
    if (!b) {
      const grande = await lirePhoto(id);
      if (!grande) return null;
      b = await reduirePhoto(grande, 160, 0.75);
      ecrirePhoto(id + '-m', b).catch(() => {});
    }
    return URL.createObjectURL(b);
  })().catch(() => null));
  return cacheMinis.get(id);
}
function remplirMinis(el) {
  el.querySelectorAll('.mini[data-photo]').forEach(async m => {
    const u = await urlMini(m.dataset.photo);
    if (u && m.isConnected) m.innerHTML = `<img src="${u}" alt="">`;
  });
}

const icoAppareil = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/></svg>';

/* opts.sauver : fonction d'enregistrement (plantes ou semis) ; opts.dates : photos datées, dans l'ordre chronologique */
async function rendrePhotos(p, opts = {}) {
  const zone = $('#photos');
  if (!zone) return;
  const enreg = opts.sauver || sauver;
  const ids = photosDe(p);
  const dateDe = id => (p.datesPhotos || {})[id] || '';
  const urls = await Promise.all(ids.map(urlPhoto));
  zone.innerHTML = `<div class="bande-photos">
      ${ids.map((id, i) => !urls[i] ? '' : opts.dates
        ? `<button class="vignette" type="button" data-i="${i}" aria-label="Voir la photo ${i + 1}${dateDe(id) ? ` du ${dateCourte(dateDe(id))}` : ''}"><img src="${urls[i]}" alt="">${dateDe(id) ? `<span class="badge-principale">${dateCourte(dateDe(id))}</span>` : ''}</button>`
        : `<button class="vignette" type="button" data-i="${i}" aria-label="Voir la photo ${i + 1}${i === 0 ? ', photo principale' : ''}"><img src="${urls[i]}" alt="">${i === 0 && ids.length > 1 ? '<span class="badge-principale">principale</span>' : ''}</button>`).join('')}
      <label class="vignette ajout" for="photo-fichier">${icoAppareil}<span>${ids.length ? 'Ajouter' : 'Ajouter une photo'}</span></label>
    </div>
    <input id="photo-fichier" type="file" accept="image/*" multiple class="cache">`;
  zone.querySelectorAll('button.vignette').forEach(b => b.addEventListener('click', () => visionneuse(p, +b.dataset.i, urls, opts)));
  $('#photo-fichier').addEventListener('change', async e => {
    const fichiers = [...e.target.files];
    if (!fichiers.length) return;
    toast(fichiers.length > 1 ? `Ajout de ${fichiers.length} photos…` : 'Ajout de la photo…');
    const nouveaux = [];
    for (const f of fichiers) {
      try {
        const id = nouvelIdPhoto();
        await enregistrerPhoto(id, f);
        nouveaux.push(id);
        // Date automatique : date de prise (EXIF), sinon celle du fichier, sinon aujourd'hui
        p.datesPhotos = { ...(p.datesPhotos || {}), [id]: await datePrise(f) };
      } catch (err) { toast(`Photo non ajoutée : ${err.message}`); }
    }
    if (!nouveaux.length) return;
    p.photos = [...photosDe(p), ...nouveaux];
    if (opts.dates) p.photos.sort((a, b) => dateDe(a).localeCompare(dateDe(b)));
    enreg();
    libererUrls();
    rendrePhotos(p, opts);
    toast(nouveaux.length > 1 ? `${nouveaux.length} photos ajoutées` : 'Photo ajoutée');
  });
}

function visionneuse(p, depart, urls, opts = {}) {
  const enreg = opts.sauver || sauver;
  const dateDe = id => (p.datesPhotos || {})[id] || '';
  const rerendre = opts.rendre || (() => rendrePhotos(p, opts));
  const ids = photosDe(p);
  const v = document.createElement('div');
  v.className = 'visionneuse';
  v.setAttribute('role', 'dialog');
  v.setAttribute('aria-label', opts.dates ? 'Photos du semis' : 'Photos de la plante');
  v.innerHTML = `<div class="v-barre"><button type="button" class="v-btn" id="v-fermer">Fermer</button><span id="v-pos"></span>
      <button type="button" class="v-btn" id="v-suppr">Supprimer</button></div>
    <div class="v-defile">${ids.map((id, i) => `<figure><img src="${urls[i] || ''}" alt="Photo ${i + 1} de ${esc(nomComplet(p))}"></figure>`).join('')}</div>
    <div class="v-pied${opts.dates ? ' cache' : ''}"><button type="button" class="v-principale" id="v-principale"></button></div>`;
  document.body.appendChild(v);
  document.body.classList.add('sans-defilement');
  const d = v.querySelector('.v-defile');
  const courant = () => Math.round(d.scrollLeft / d.clientWidth);
  const majPos = () => {
    const dt = dateDe(ids[courant()]) ? dateCourte(dateDe(ids[courant()])) : '';
    v.querySelector('#v-pos').textContent = [dt, ids.length > 1 ? `${courant() + 1} / ${ids.length}` : ''].filter(Boolean).join(' · ');
    const b = v.querySelector('#v-principale');
    const est = courant() === 0;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"${est ? ' class="plein"' : ''}><path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>${est ? 'Photo principale' : 'Définir comme principale'}`;
    b.disabled = est;
  };
  d.scrollLeft = depart * d.clientWidth;
  majPos();
  d.addEventListener('scroll', majPos, { passive: true });
  const fermer = () => { v.remove(); document.body.classList.remove('sans-defilement'); document.removeEventListener('keydown', clavier); };
  const clavier = e => { if (e.key === 'Escape') fermer(); };
  document.addEventListener('keydown', clavier);
  v.querySelector('#v-fermer').addEventListener('click', fermer);
  v.querySelector('#v-principale').addEventListener('click', () => {
    const i = courant();
    if (i === 0) return;
    const l = ids.slice(); const [ph] = l.splice(i, 1); l.unshift(ph);
    p.photos = l;
    enreg();
    fermer(); libererUrls(); rerendre();
    toast('Photo principale choisie : elle apparaît dans la liste');
  });
  const sup = v.querySelector('#v-suppr');
  sup.addEventListener('click', () => {
    if (!sup.dataset.confirme) {
      sup.dataset.confirme = '1';
      sup.textContent = 'Confirmer';
      setTimeout(() => { if (sup.isConnected) { delete sup.dataset.confirme; sup.textContent = 'Supprimer'; } }, 4000);
      return;
    }
    const i = courant();
    const retiree = ids[i];
    p.photos = ids.filter((_, j) => j !== i);
    if (!p.photos.length) delete p.photos;
    enreg();
    fermer();
    libererUrls();
    rerendre();
    toast('Photo supprimée', { label: 'Annuler', fn: () => {
      const l = photosDe(p); l.splice(i, 0, retiree); p.photos = l;
      enreg(); libererUrls(); rerendre();
    } });
  });
}

/* ---------- Zip (export et import avec photos), sans bibliothèque ---------- */
const TABLE_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = TABLE_CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

/* fichiers : [{ nom, donnees: Uint8Array }] ; stockés sans compression (les JPEG sont déjà compressés) */
function creerZip(fichiers) {
  const enc = new TextEncoder(), morceaux = [], central = [];
  let pos = 0;
  const d = new Date();
  const heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of fichiers) {
    const nom = enc.encode(f.nom), crc = crc32(f.donnees), n = f.donnees.length;
    const loc = new DataView(new ArrayBuffer(30));
    loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true);
    loc.setUint16(10, heure, true); loc.setUint16(12, date, true);
    loc.setUint32(14, crc, true); loc.setUint32(18, n, true); loc.setUint32(22, n, true); loc.setUint16(26, nom.length, true);
    morceaux.push(new Uint8Array(loc.buffer), nom, f.donnees);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint16(12, heure, true); cen.setUint16(14, date, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, n, true); cen.setUint32(24, n, true); cen.setUint16(28, nom.length, true);
    cen.setUint32(42, pos, true);
    central.push(new Uint8Array(cen.buffer), nom);
    pos += 30 + nom.length + n;
  }
  const tailleCentral = central.reduce((s, c) => s + c.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentral, true); fin.setUint32(16, pos, true);
  return new Blob([...morceaux, ...central, new Uint8Array(fin.buffer)], { type: 'application/zip' });
}

/* Renvoie une Map nom -> fonction qui donne le contenu (Uint8Array) */
async function lireZip(fichier) {
  const buf = new Uint8Array(await fichier.arrayBuffer());
  const dv = new DataView(buf.buffer);
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('ce n’est pas un fichier zip');
  const nb = dv.getUint16(fin + 10, true);
  let p = dv.getUint32(fin + 16, true);
  const dec = new TextDecoder(), entrees = new Map();
  for (let k = 0; k < nb; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip abîmé');
    const methode = dv.getUint16(p + 10, true), taille = dv.getUint32(p + 20, true);
    const lnom = dv.getUint16(p + 28, true), lextra = dv.getUint16(p + 30, true), lcom = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nom = dec.decode(buf.subarray(p + 46, p + 46 + lnom));
    p += 46 + lnom + lextra + lcom;
    if (nom.endsWith('/') || nom.startsWith('__MACOSX/')) continue;
    const debut = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const brut = buf.subarray(debut, debut + taille);
    entrees.set(nom, async () => {
      if (methode === 0) return brut;
      if (methode === 8 && 'DecompressionStream' in window) {
        const flux = new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(flux).arrayBuffer());
      }
      throw new Error('compression du zip non prise en charge');
    });
  }
  return entrees;
}

/* ---------- Semis ---------- */
/* Un semis : genre, nom, code libre, plusieurs dates de semis, photos datées.
   Les graines de la collection (forme « graines ») deviennent des semis, sans rien perdre :
   tous leurs autres champs sont conservés et ressortent dans l'export. */
const CLE_SEMIS = 'lbc.semis.v1';
const CLE_SEMIS_AVANT_IMPORT = 'lbc.semis.avant-import';
const COLONNES_SEMIS = ['id', 'genre', 'nom', 'code', 'dates', 'groupe', 'fournisseur', 'canal', 'date_acquisition', 'url', 'titre_fiche',
  'notes', 'infos_completees', 'a_verifier', 'categorie', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'origine_geo', 'temperature', 'exposition', 'arrosage', 'substrat', 'emplacement', 'rusticite_c', 'prix_eur', 'id_plante', 'photos'];
let semis = [];

function sauverSemis() {
  try {
    localStorage.setItem(CLE_SEMIS, JSON.stringify(semis));
    meta.modifie = Date.now();
    localStorage.setItem(CLE_META, JSON.stringify(meta));
  } catch (e) {
    toast('Enregistrement impossible : stockage du téléphone plein ou bloqué');
  }
}
const datesDe = s => [...new Set((Array.isArray(s.dates) ? s.dates : String(s.dates || '').split('|')).map(d => String(d).trim()).filter(Boolean))].sort();
const derniereDate = s => datesDe(s).slice(-1)[0] || '';
const deux = n => String(n).padStart(2, '0');
const dateLocale = t => { const d = new Date(t); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`; };
// Date de prise de vue lue dans l'EXIF du JPEG d'origine (DateTimeOriginal, sinon DateTime).
// Le redimensionnement efface ces métadonnées : il faut donc la lire avant.
async function dateExif(f) {
  try {
    const b = new DataView(await f.slice(0, 262144).arrayBuffer());
    if (b.getUint16(0) !== 0xFFD8) return '';
    let o = 2;
    while (o + 4 < b.byteLength) {
      const m = b.getUint16(o), l = b.getUint16(o + 2);
      if (m === 0xFFE1 && b.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = b.getUint16(t) === 0x4949;
        const u16 = x => b.getUint16(t + x, le), u32 = x => b.getUint32(t + x, le);
        const lire = ifd => { const r = {}; const n = u16(ifd);
          for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; r[u16(e)] = { type: u16(e + 2), nb: u32(e + 4), val: u32(e + 8) }; } return r; };
        const texte = e => { let x = ''; for (let i = 0; i < e.nb - 1; i++) x += String.fromCharCode(b.getUint8(t + e.val + i)); return x; };
        const ifd0 = lire(u32(4));
        const exif = ifd0[0x8769] ? lire(ifd0[0x8769].val) : {};
        const e = exif[0x9003] || exif[0x9004] || ifd0[0x0132];
        const d = e ? /^(\d{4}):(\d{2}):(\d{2})/.exec(texte(e)) : null;
        return d && d[1] !== '0000' ? `${d[1]}-${d[2]}-${d[3]}` : '';
      }
      if (m === 0xFFDA || (m & 0xFF00) !== 0xFF00) break;
      o += 2 + l;
    }
  } catch (e) {}
  return '';
}
const datePrise = async f => (await dateExif(f)) || dateLocale(f.lastModified || Date.now());
const dateCourte = d => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : esc(d || '');
};
function nouvelIdSemis(liste = semis) {
  let max = 0;
  liste.forEach(s => { const m = /^S(\d+)$/.exec(s.id || ''); if (m) max = Math.max(max, +m[1]); });
  return 'S' + String(max + 1).padStart(3, '0');
}

/* Déplace les plantes « graines » vers les semis. Une graine déjà déplacée (même id_plante) est mise à jour, pas dupliquée. */
function integrerGraines(listePlantes, listeSemis) {
  const restent = [], sem = listeSemis.slice();
  let n = 0;
  for (const p of listePlantes) {
    if (p.forme !== 'graines') { restent.push(p); continue; }
    n++;
    const { forme, date_semis, id, _idGenere, photos, ...champs } = p;
    const exist = !_idGenere && sem.find(x => x.id_plante && x.id_plante === id);
    if (exist) {
      const i = sem.indexOf(exist);
      sem[i] = { ...exist, ...champs, dates: datesDe({ dates: [...datesDe(exist), date_semis || ''] }) };
      if (!photosDe(exist).length && photos) sem[i].photos = photosDe({ photos });
    } else {
      const s = { ...champs, id: nouvelIdSemis(sem), code: '', dates: date_semis ? [date_semis] : [] };
      if (!_idGenere && id) s.id_plante = id;
      if (photos) s.photos = photosDe({ photos });
      sem.push(s);
    }
  }
  return { plantes: restent, semis: sem, n };
}

const icoSemis = '<svg viewBox="0 0 24 24"><path d="M4 14h16l-1.6 6.5H5.6z"/><path d="M12 14V9.5M12 9.5c0-2.6 1.6-4.3 4.5-4.5-.1 2.8-1.7 4.4-4.5 4.5ZM12 11.5C11.6 9.4 10 8 7.5 8c.2 2.3 1.8 3.6 4.5 3.5Z"/></svg>';

function vueSemis() {
  const v = $('#view');
  v.innerHTML = `
    <div class="fiche-tete"><h1>Semis</h1><p class="capitales">${semis.length} semis</p></div>
    ${separateur}
    <div class="outils"><div class="recherche">${loupe}<input type="search" id="q" placeholder="Rechercher un semis ou un code" value="${esc(ui.qs)}" autocomplete="off" enterkeyhint="search"></div></div>
    <div id="liste"></div>
    <a class="flottant" href="#/semis/nouveau" aria-label="Ajouter un semis"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></a>`;
  const maj = () => {
    const q = normTexte(ui.qs).trim();
    const l = semis.filter(s => !q || normTexte([nomComplet(s), s.code, s.fournisseur, s.notes].join(' ')).includes(q))
      .sort((a, b) => derniereDate(b).localeCompare(derniereDate(a)) || coll.compare(nomComplet(a), nomComplet(b)));
    if (!l.length) {
      $('#liste').innerHTML = `<p class="vide">${semis.length ? 'Aucun semis ne correspond.' : 'Aucun semis pour l’instant. Touchez + pour en ajouter un.'}</p>`;
      return;
    }
    $('#liste').innerHTML = `<ul class="liste">${l.map(s => {
      const d = datesDe(s), ph = photosDe(s);
      const quand = d.length > 1 ? `${d.length} semis · dernier le ${dateCourte(d[d.length - 1])}` : d.length ? `semé le ${dateCourte(d[0])}` : 'pas encore semé';
      return `<li><a class="ligne" href="#/semis/${encodeURIComponent(s.id)}">
        <span class="mini"${ph.length ? ` data-photo="${esc(ph[ph.length - 1])}"` : ''} aria-hidden="true">${icoSemis}</span>
        <div class="corps"><div class="nom">${nomHTML(s.genre, s.nom)}${s.code ? ` <span class="etiquette code">${esc(s.code)}</span>` : ''}</div>
        <div class="sous">${quand}</div></div>${chevron}</a></li>`;
    }).join('')}</ul>`;
    remplirMinis($('#liste'));
  };
  maj();
  $('#q').addEventListener('input', e => { ui.qs = e.target.value; maj(); });
}

function vueFicheSemis(id) {
  const s = semis.find(x => x.id === id);
  const v = $('#view');
  if (!s) { v.innerHTML = `${entete('Semis introuvable')}<p class="vide">Ce semis n’existe plus.</p>`; return; }
  const d = datesDe(s);
  const AUTRES = [['groupe', 'Espèce ou groupe'], ['fournisseur', 'Fournisseur'], ['canal', 'Canal d’achat'], ['date_acquisition', 'Date d’achat'],
    ['url', 'Lien vendeur'], ['notes', 'Notes']];
  const autres = AUTRES.filter(([k]) => s[k] && String(s[k]).trim())
    .map(([k, l]) => `<div class="champ"><dt>${l}</dt><dd>${formatValeur(k, String(s[k]))}</dd></div>`).join('');
  v.innerHTML = `
    ${entete('', `<a class="lien-btn fort" href="#/semis/${encodeURIComponent(s.id)}/modifier">Modifier</a>`)}
    <div class="fiche-tete">
      <h1>${nomHTML(s.genre, s.nom)}</h1>
      <p class="capitales">${s.code ? esc(s.code) : 'semis'}</p>
    </div>
    ${separateur}
    ${s.a_verifier ? `<p class="alerte"><strong>À vérifier :</strong> ${esc(s.a_verifier)}</p>` : ''}
    <section class="section"><h2>Dates de semis</h2>
      ${d.length ? `<ul class="dates-semis">${d.map((x, i) => `<li><span>${formatValeur('date_semis', x)}</span><span class="petit">${d.length > 1 ? `${i + 1}<sup>${i ? 'e' : 'er'}</sup> semis` : ''}</span></li>`).join('')}</ul>`
        : '<p class="petit">Pas encore de date.</p>'}
      <form class="ajout-date" id="ajout-date">
        <label class="cache-visuel" for="nouvelle-date">Nouvelle date de semis</label>
        <input type="date" id="nouvelle-date" value="${auj()}" required>
        <button class="bouton secondaire" type="submit">Ajouter cette date</button>
      </form>
    </section>
    <section class="section"><h2>Photos</h2><div id="photos" class="photos"></div></section>
    ${autres ? `<section class="section"><h2>Origine des graines</h2><dl class="champs">${autres}</dl></section>` : ''}
    <p class="petit" style="text-align:center;margin-top:18px">Semis ${esc(s.id)}</p>`;
  $('#ajout-date').addEventListener('submit', e => {
    e.preventDefault();
    const val = $('#nouvelle-date').value;
    if (!val) return;
    if (datesDe(s).includes(val)) { toast('Cette date est déjà notée'); return; }
    s.dates = datesDe({ dates: [...datesDe(s), val] });
    sauverSemis();
    toast(`Semis du ${dateCourte(val)} ajouté`);
    vueFicheSemis(id);
  });
  rendrePhotos(s, { sauver: sauverSemis, dates: true }).catch(() => { $('#photos').innerHTML = '<p class="petit">Les photos ne sont pas disponibles sur cet appareil.</p>'; });
}

function vueEditionSemis(id) {
  const existant = id ? semis.find(x => x.id === id) : null;
  const v = $('#view');
  if (id && !existant) { v.innerHTML = `${entete('Semis introuvable')}<p class="vide">Ce semis n’existe plus.</p>`; return; }
  const s = existant ? { ...existant } : { dates: [auj()] };
  const genres = [...new Set([...GENRES_PRINCIPAUX, ...plantes.map(p => p.genre), ...semis.map(x => x.genre)].filter(Boolean))].sort(coll.compare);
  const fournisseurs = [...new Set([...plantes, ...semis].map(x => x.fournisseur).filter(Boolean))].sort(coll.compare);
  const ligneDate = val => `<div class="ligne-date"><input type="date" name="date" value="${esc(val)}" aria-label="Date de semis">
    <button type="button" class="retirer" aria-label="Retirer cette date"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`;
  v.innerHTML = `
    ${entete(existant ? 'Modifier' : 'Nouveau semis', '<button class="lien-btn fort" type="submit" form="form-semis">Enregistrer</button>',
      '<button class="lien-btn" type="button" id="annuler">Annuler</button>')}
    <form class="edition" id="form-semis" novalidate>
      <fieldset><legend>Graines</legend>
        <label class="f" for="s-genre"><span>Genre</span><input id="s-genre" name="genre" value="${esc(s.genre || '')}" list="l-s-genre" autocomplete="off" autocapitalize="off">
          <datalist id="l-s-genre">${genres.map(g => `<option value="${esc(g)}">`).join('')}</datalist></label>
        <label class="f" for="s-nom"><span>Nom <b>*</b></span><input id="s-nom" name="nom" value="${esc(s.nom || '')}" required autocomplete="off" autocapitalize="off">
          <div class="aide">Sans le genre, par exemple : filiformis ‘Red’</div><div class="erreur cache" id="err-s-nom">Le nom est obligatoire.</div></label>
        <label class="f" for="s-code"><span>Code</span><input id="s-code" name="code" value="${esc(s.code || '')}" autocomplete="off" autocapitalize="characters">
          <div class="aide">Votre repère : étiquette du pot, numéro de lot…</div></label>
      </fieldset>
      <fieldset><legend>Dates de semis</legend>
        <div id="dates">${(datesDe(s).length ? datesDe(s) : ['']).map(ligneDate).join('')}</div>
        <button type="button" class="lien-btn" id="plus-date">+ Ajouter une date</button>
      </fieldset>
      <fieldset><legend>Origine</legend>
        <label class="f" for="s-fournisseur"><span>Fournisseur</span><input id="s-fournisseur" name="fournisseur" value="${esc(s.fournisseur || '')}" list="l-s-fourn" autocomplete="off">
          <datalist id="l-s-fourn">${fournisseurs.map(g => `<option value="${esc(g)}">`).join('')}</datalist></label>
        <label class="f" for="s-canal"><span>Canal d’achat</span><input id="s-canal" name="canal" value="${esc(s.canal || '')}" list="l-s-canal" autocomplete="off" autocapitalize="off">
          <datalist id="l-s-canal">${valeursConnues('canal').map(g => `<option value="${esc(g)}">`).join('')}</datalist></label>
        <label class="f" for="s-date_acquisition"><span>Date d’achat</span><input id="s-date_acquisition" name="date_acquisition" type="month" value="${esc(s.date_acquisition || '')}"></label>
        <label class="f" for="s-notes"><span>Notes</span><textarea id="s-notes" name="notes" rows="3">${esc(s.notes || '')}</textarea></label>
      </fieldset>
      <div class="actions">
        <button class="bouton" type="submit">Enregistrer</button>
        ${existant ? '<button class="bouton danger" type="button" id="supprimer">Supprimer ce semis</button>' : ''}
      </div>
    </form>`;
  const form = $('#form-semis');
  formModifie = false;
  form.addEventListener('input', () => { formModifie = true; });
  form.addEventListener('change', () => { formModifie = true; });
  const brancherRetirer = () => form.querySelectorAll('.retirer').forEach(b => { b.onclick = () => { b.parentElement.remove(); formModifie = true; }; });
  brancherRetirer();
  $('#plus-date').addEventListener('click', () => {
    $('#dates').insertAdjacentHTML('beforeend', ligneDate(auj()));
    brancherRetirer();
    formModifie = true;
    $('#dates').lastElementChild.querySelector('input').focus();
  });
  $('#annuler').addEventListener('click', () => {
    if (formModifie && !confirm(existant ? 'Abandonner les modifications de ce semis ?' : 'Abandonner ce nouveau semis ?')) return;
    formModifie = false;
    retour(existant ? `#/semis/${encodeURIComponent(existant.id)}` : '#/semis');
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const val = k => (form.elements[k].value || '').trim();
    if (!val('nom')) { $('#err-s-nom').classList.remove('cache'); $('#s-nom').focus(); return; }
    const donnees = { ...s };
    for (const k of ['genre', 'nom', 'code', 'fournisseur', 'canal', 'date_acquisition', 'notes']) { if (val(k)) donnees[k] = val(k); else delete donnees[k]; }
    donnees.dates = datesDe({ dates: [...form.querySelectorAll('input[name="date"]')].map(i => i.value) });
    if (existant) semis[semis.indexOf(existant)] = donnees;
    else { donnees.id = nouvelIdSemis(); semis.push(donnees); }
    formModifie = false;
    sauverSemis();
    toast(existant ? 'Semis enregistré' : 'Semis ajouté');
    revenirA('#/semis');
  });
  const sup = $('#supprimer');
  if (sup) sup.addEventListener('click', () => {
    if (!sup.dataset.confirme) {
      sup.dataset.confirme = '1';
      sup.textContent = 'Toucher encore pour confirmer la suppression';
      sup.classList.remove('danger');
      setTimeout(() => { if (sup.isConnected) { delete sup.dataset.confirme; sup.textContent = 'Supprimer ce semis'; sup.classList.add('danger'); } }, 4000);
      return;
    }
    const pos = semis.indexOf(existant);
    semis = semis.filter(x => x !== existant);
    formModifie = false;
    sauverSemis();
    toast(`${nomComplet(existant)} supprimé`, { label: 'Annuler', fn: () => {
      semis.splice(pos, 0, existant);
      sauverSemis();
      toast('Semis restauré');
      location.hash = `#/semis/${encodeURIComponent(existant.id)}`;
    } });
    revenirA('#/semis');
  });
}

/* ---------- Tourbières : suivi photo dans le temps ---------- */
const CLE_TOURB = 'lbc.tourbieres.v1';
const CLE_TOURB_AVANT_IMPORT = 'lbc.tourbieres.avant-import';
const COLONNES_TOURB = ['id', 'nom', 'emplacement', 'notes', 'photos'];
let tourbieres = [];
function sauverTourb() {
  try {
    localStorage.setItem(CLE_TOURB, JSON.stringify(tourbieres));
    meta.modifie = Date.now();
    localStorage.setItem(CLE_META, JSON.stringify(meta));
  } catch (e) {
    toast('Enregistrement impossible : stockage du téléphone plein ou bloqué');
  }
}
function nouvelIdTourb() {
  let max = 0;
  tourbieres.forEach(t => { const m = /^T(\d+)$/.exec(t.id || ''); if (m) max = Math.max(max, +m[1]); });
  return 'T' + String(max + 1).padStart(3, '0');
}
const icoTourb = '<svg viewBox="0 0 24 24"><path d="M3 17.5c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2M5 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1"/><path d="M8 15V7.5M8 10C6.6 9.6 5.7 8.4 5.4 6.8M13 15V5M13 8.5c1.5-.4 2.6-1.6 2.9-3.4M17.5 15v-4.5"/></svg>';
const dateDePhoto = (t, id) => (t.datesPhotos || {})[id] || '';

function vueTourbieres() {
  const v = $('#view');
  const l = tourbieres.slice().sort((a, b) => {
    const da = photosDe(a).map(id => dateDePhoto(a, id)).sort().pop() || '', db = photosDe(b).map(id => dateDePhoto(b, id)).sort().pop() || '';
    return db.localeCompare(da) || coll.compare(a.nom, b.nom);
  });
  v.innerHTML = `
    <div class="fiche-tete"><h1>Tourbières</h1><p class="capitales">${tourbieres.length} tourbière${tourbieres.length > 1 ? 's' : ''}</p></div>
    ${separateur}
    ${l.length ? `<ul class="liste">${l.map(t => {
      const ph = photosDe(t);
      const derniere = ph[ph.length - 1];
      const quand = ph.length ? `${ph.length} photo${ph.length > 1 ? 's' : ''}${dateDePhoto(t, derniere) ? ` · dernière le ${dateCourte(dateDePhoto(t, derniere))}` : ''}` : 'pas encore de photo';
      return `<li><a class="ligne" href="#/tourbieres/${encodeURIComponent(t.id)}">
        <span class="mini"${derniere ? ` data-photo="${esc(derniere)}"` : ''} aria-hidden="true">${icoTourb}</span>
        <div class="corps"><div class="nom">${esc(t.nom)}</div><div class="sous">${[t.emplacement ? esc(t.emplacement) : '', quand].filter(Boolean).join(' · ')}</div></div>${chevron}</a></li>`;
    }).join('')}</ul>` : '<p class="vide">Aucune tourbière pour l’instant. Touchez + pour en ajouter une, puis prenez-la en photo régulièrement.</p>'}
    <a class="flottant" href="#/tourbieres/nouvelle" aria-label="Ajouter une tourbière"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></a>`;
  remplirMinis(v);
}

function vueFicheTourb(id) {
  const t = tourbieres.find(x => x.id === id);
  const v = $('#view');
  if (!t) { v.innerHTML = `${entete('Tourbière introuvable')}<p class="vide">Cette tourbière n’existe plus.</p>`; return; }
  const ph = photosDe(t);
  const premiere = ph.length ? dateDePhoto(t, ph[0]) : '';
  v.innerHTML = `
    ${entete('', `<a class="lien-btn fort" href="#/tourbieres/${encodeURIComponent(t.id)}/modifier">Modifier</a>`)}
    <div class="fiche-tete">
      <h1>${esc(t.nom)}</h1>
      <p class="capitales">${ph.length ? `${ph.length} photo${ph.length > 1 ? 's' : ''}${premiere ? ` depuis le ${dateCourte(premiere)}` : ''}` : 'tourbière'}</p>
    </div>
    ${separateur}
    <div class="prise">
      <label class="bouton" for="t-camera">${icoAppareil}Prendre une photo</label>
      <input id="t-camera" type="file" accept="image/*" capture="environment" class="cache-visuel">
      <label class="lien-btn" for="t-biblio">ou choisir dans la photothèque</label>
      <input id="t-biblio" type="file" accept="image/*" multiple class="cache-visuel">
    </div>
    <div id="suivi"></div>
    ${t.emplacement || t.notes ? `<section class="section"><h2>Notes</h2><dl class="champs">
      ${t.emplacement ? `<div class="champ"><dt>Emplacement</dt><dd>${esc(t.emplacement)}</dd></div>` : ''}
      ${t.notes ? `<div class="champ"><dt>Notes</dt><dd>${esc(t.notes)}</dd></div>` : ''}</dl></section>` : ''}`;
  const ajouter = async fichiers => {
    if (!fichiers.length) return;
    toast(fichiers.length > 1 ? `Ajout de ${fichiers.length} photos…` : 'Ajout de la photo…');
    let n = 0;
    for (const f of fichiers) {
      try {
        const pid = nouvelIdPhoto();
        await enregistrerPhoto(pid, f);
        t.datesPhotos = { ...(t.datesPhotos || {}), [pid]: await datePrise(f) };
        t.photos = [...photosDe(t), pid];
        n++;
      } catch (err) { toast(`Photo non ajoutée : ${err.message}`); }
    }
    if (!n) return;
    t.photos.sort((a, b) => dateDePhoto(t, a).localeCompare(dateDePhoto(t, b)));
    sauverTourb();
    libererUrls();
    vueFicheTourb(id);
    toast(n > 1 ? `${n} photos ajoutées` : 'Photo ajoutée');
  };
  $('#t-camera').addEventListener('change', e => ajouter([...e.target.files]));
  $('#t-biblio').addEventListener('change', e => ajouter([...e.target.files]));
  rendreSuivi(t).catch(() => { $('#suivi').innerHTML = '<p class="petit">Les photos ne sont pas disponibles sur cet appareil.</p>'; });
}

/* Photos de la plus récente à la plus ancienne, chacune avec sa date */
async function rendreSuivi(t) {
  const zone = $('#suivi');
  if (!zone) return;
  const ids = photosDe(t);
  if (!ids.length) { zone.innerHTML = '<p class="vide">Prenez une première photo : les suivantes s’afficheront ici, datées, pour voir la tourbière évoluer.</p>'; return; }
  const urls = await Promise.all(ids.map(urlPhoto));
  const ordre = ids.map((id, i) => i).reverse();
  let html = '<div class="grille-suivi">';
  for (const i of ordre) {
    if (!urls[i]) continue;
    const d = dateDePhoto(t, ids[i]);
    html += `<button class="vignette suivi" type="button" data-i="${i}" aria-label="Voir la photo${d ? ` du ${dateCourte(d)}` : ''}"><img src="${urls[i]}" alt="">${d ? `<span class="badge-principale">${dateCourte(d)}</span>` : ''}</button>`;
  }
  zone.innerHTML = html + '</div>';
  const opts = { sauver: sauverTourb, dates: true, rendre: () => vueFicheTourb(t.id) };
  zone.querySelectorAll('button.vignette').forEach(b => b.addEventListener('click', () => visionneuse(t, +b.dataset.i, urls, opts)));
}

function vueEditionTourb(id) {
  const existante = id ? tourbieres.find(x => x.id === id) : null;
  const v = $('#view');
  if (id && !existante) { v.innerHTML = `${entete('Tourbière introuvable')}<p class="vide">Cette tourbière n’existe plus.</p>`; return; }
  const t = existante ? { ...existante } : {};
  v.innerHTML = `
    ${entete(existante ? 'Modifier' : 'Nouvelle tourbière', '<button class="lien-btn fort" type="submit" form="form-tourb">Enregistrer</button>',
      '<button class="lien-btn" type="button" id="annuler">Annuler</button>')}
    <form class="edition" id="form-tourb" novalidate>
      <fieldset><legend>Tourbière</legend>
        <label class="f" for="t-nom"><span>Nom <b>*</b></span><input id="t-nom" name="nom" value="${esc(t.nom || '')}" required autocomplete="off">
          <div class="aide">Par exemple : grande tourbière, bac à Sarracenia…</div><div class="erreur cache" id="err-t-nom">Le nom est obligatoire.</div></label>
        <label class="f" for="t-emplacement"><span>Emplacement</span><input id="t-emplacement" name="emplacement" value="${esc(t.emplacement || '')}" autocomplete="off"></label>
        <label class="f" for="t-notes"><span>Notes</span><textarea id="t-notes" name="notes" rows="3">${esc(t.notes || '')}</textarea></label>
      </fieldset>
      <div class="actions">
        <button class="bouton" type="submit">Enregistrer</button>
        ${existante ? '<button class="bouton danger" type="button" id="supprimer">Supprimer cette tourbière</button>' : ''}
      </div>
    </form>`;
  const form = $('#form-tourb');
  formModifie = false;
  form.addEventListener('input', () => { formModifie = true; });
  $('#annuler').addEventListener('click', () => {
    if (formModifie && !confirm('Abandonner les modifications ?')) return;
    formModifie = false;
    retour(existante ? `#/tourbieres/${encodeURIComponent(existante.id)}` : '#/tourbieres');
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const val = k => (form.elements[k].value || '').trim();
    if (!val('nom')) { $('#err-t-nom').classList.remove('cache'); $('#t-nom').focus(); return; }
    const donnees = { ...t };
    for (const k of ['nom', 'emplacement', 'notes']) { if (val(k)) donnees[k] = val(k); else delete donnees[k]; }
    if (existante) tourbieres[tourbieres.indexOf(existante)] = donnees;
    else { donnees.id = nouvelIdTourb(); tourbieres.push(donnees); }
    formModifie = false;
    sauverTourb();
    toast(existante ? 'Tourbière enregistrée' : 'Tourbière ajoutée');
    if (existante) revenirA(`#/tourbieres/${encodeURIComponent(donnees.id)}`);
    else { remplacement = true; location.replace(`#/tourbieres/${encodeURIComponent(donnees.id)}`); } // nouvelle : directement sur sa fiche, pour la première photo
  });
  const sup = $('#supprimer');
  if (sup) sup.addEventListener('click', () => {
    if (!sup.dataset.confirme) {
      sup.dataset.confirme = '1';
      sup.textContent = 'Toucher encore pour confirmer la suppression';
      sup.classList.remove('danger');
      setTimeout(() => { if (sup.isConnected) { delete sup.dataset.confirme; sup.textContent = 'Supprimer cette tourbière'; sup.classList.add('danger'); } }, 4000);
      return;
    }
    const pos = tourbieres.indexOf(existante);
    tourbieres = tourbieres.filter(x => x !== existante);
    formModifie = false;
    sauverTourb();
    toast(`${existante.nom} supprimée`, { label: 'Annuler', fn: () => {
      tourbieres.splice(pos, 0, existante);
      sauverTourb();
      toast('Tourbière restaurée');
      location.hash = `#/tourbieres/${encodeURIComponent(existante.id)}`;
    } });
    revenirA('#/tourbieres');
  });
}

/* ---------- Vue : fiche plante ---------- */
function champsFournisseur(p) {
  const m = /fiche fournisseur[^:]*:\s*(.+)$/.exec(p.infos_completees || '');
  return new Set(m ? m[1].split(',').map(s => s.trim()) : []);
}

async function vueFiche(id) {
  const p = plantes.find(x => x.id === id);
  const v = $('#view');
  if (!p) { v.innerHTML = `${entete('Plante introuvable')}<p class="vide">Cette plante n’existe plus.</p>`; return; }
  await chargerRegistre().catch(() => {});
  const fourn = champsFournisseur(p);
  let aMarque = false;
  const ORDRE_FICHE = ['Acquisition', 'Identité', 'Registre ICPS', 'Liens et notes'];
  // genre, catégorie et forme sont déjà dans le titre et le sous-titre ; le groupe aussi quand le nom commence par lui
  const redit = c => c.k === 'genre' || c.k === 'categorie' || c.k === 'forme' ||
    (c.k === 'groupe' && normTexte(p.nom || '').startsWith(normTexte(p.groupe || '')));
  const sections = ORDRE_FICHE.map(t => SECTIONS.find(s => s.titre === t)).map(s => {
    const lignes = s.champs.filter(c => c.k !== 'nom' && c.k !== 'a_verifier' && !redit(c) && !(c.k === 'icps_statut' && p[c.k] === 'sans objet') && p[c.k] !== undefined && String(p[c.k]).trim() !== '').map(c => {
      const marque = fourn.has(c.k) ? (aMarque = true, '<span class="f-marque" title="Repris de la fiche du fournisseur">❦ fournisseur</span>') : '';
      return `<div class="champ"><dt>${esc(c.label)}</dt><dd>${formatValeur(c.k, String(p[c.k]))}${marque}</dd></div>`;
    }).join('');
    return lignes ? `<section class="section"><h2>${s.titre}</h2><dl class="champs">${lignes}</dl></section>` : '';
  }).join('');
  const cultivar = cultivarDePlante(p);
  const conseil = conseils.find(c => c.genre && c.genre === p.genre);
  /* Culture : une seule section en bas. Une valeur saisie sur la fiche remplace le conseil général du genre. */
  const LIGNES_CULTURE = [
    { label: 'Croissance', c: 'croissance' },
    { label: 'Dormance', c: 'dormance' },
    { label: 'Emplacement', k: 'emplacement', c: 'emplacement' },
    { label: 'Exposition', k: 'exposition', c: 'exposition' },
    { label: 'Arrosage', k: 'arrosage', c: 'arrosage' },
    { label: 'Substrat', k: 'substrat', c: 'substrat' },
    { label: 'Rusticité', k: 'rusticite_c', c: 'rusticite' },
    { label: 'Températures acceptées', k: 'temperature', c: 'temperature' },
    { label: 'Origine', k: 'origine_geo', c: 'origine' },
  ];
  let ligneGenre = false;
  // Rusticité du genre : le minimum de la plage de températures des conseils (ex. « -15 à 45 °C » -> −15 °C)
  const valeurConseil = c => {
    if (!conseil) return '';
    if (c === 'rusticite') {
      const m = /^\s*(-?\d+)/.exec(conseil.temperature || '');
      return m ? `${m[1].replace('-', '−')} °C` : '';
    }
    return (conseil[c] || '').replace(/^[^:]{3,12}:\s*/, '').replace(/(^|\s)-(\d)/g, '$1−$2');
  };
  const culture = LIGNES_CULTURE.map(l => {
    const propre = l.k && p[l.k] !== undefined && String(p[l.k]).trim() !== '';
    if (propre) {
      const marque = fourn.has(l.k) ? (aMarque = true, '<span class="f-marque" title="Repris de la fiche du fournisseur">❦ fournisseur</span>') : '';
      // Températures et rusticité : on garde aussi la valeur du genre en repère quand elle diffère
      const genre = (l.c === 'temperature' || l.c === 'rusticite') ? valeurConseil(l.c) : '';
      const repere = genre && norm(genre) !== norm(p[l.k]) ? (ligneGenre = true, `<span class="repere-genre">genre : ${esc(genre)}</span>`) : '';
      return `<div class="champ"><dt>${l.label}</dt><dd>${formatValeur(l.k, String(p[l.k]))}${marque}${repere}</dd></div>`;
    }
    const v = l.c ? valeurConseil(l.c) : '';
    if (v) {
      ligneGenre = true;
      return `<div class="champ"><dt>${l.label}</dt><dd>${esc(v)}</dd></div>`;
    }
    return '';
  }).join('');
  const sousTitre = [p.categorie === 'accompagnement' ? 'plante d’accompagnement' : 'plante carnivore', p.forme === 'graines' ? 'graines' : ''].filter(Boolean).join(' · ');

  v.innerHTML = `
    ${entete('', `<a class="lien-btn fort" href="#/plante/${encodeURIComponent(p.id)}/modifier">Modifier</a>`)}
    <div class="fiche-tete">
      <h1>${nomHTML(p.genre, p.nom)}</h1>
      <p class="capitales">${esc(sousTitre)}</p>
    </div>
    ${separateur}
    <div id="photos" class="photos"></div>
    ${p.a_verifier ? `<p class="alerte"><strong>À vérifier :</strong> ${esc(p.a_verifier)}</p>` : ''}
    ${sections || (culture ? '' : '<p class="vide">Seul le nom est renseigné. Touchez Modifier pour compléter la fiche.</p>')}
    ${cultivar ? `<p><a class="bouton secondaire" href="#/registre/${cultivar.i}">Voir le détail ICPS de ${esc(cultivar.cultivar)}</a></p>` : ''}
    ${culture ? `<section class="encart culture"><h2>Culture${conseil ? ` <span class="petit">des ${esc(conseil.genre)}</span>` : ''}</h2>
      <dl class="champs">${culture}</dl>
      ${ligneGenre ? `<p class="petit">Conseils généraux pour le genre : <a href="${esc(conseil.source)}" target="_blank" rel="noopener">Les Dents de la Terre</a>. Une valeur saisie sur cette fiche les remplace.</p>` : ''}</section>` : ''}
    ${aMarque ? '<p class="note-legende"><span class="f-marque">❦ fournisseur</span> : information reprise de la fiche du fournisseur le 29/11/2026, pas saisie par vous.</p>' : ''}
    ${p.infos_completees && !fourn.size ? `<p class="note-legende">${esc(p.infos_completees)}</p>` : ''}
    <p class="petit" style="text-align:center;margin-top:18px">Fiche ${esc(p.id)}</p>`;
  rendrePhotos(p).catch(() => { $('#photos').innerHTML = '<p class="petit">Les photos ne sont pas disponibles sur cet appareil.</p>'; });
}

function entete(titre, droite = '', gauche = '<button class="lien-btn" type="button" onclick="retour()">‹ Retour</button>') {
  return `<div class="entete">${gauche}
    <span class="titre">${esc(titre)}</span><span>${droite || '<span style="display:inline-block;width:70px"></span>'}</span></div>`;
}
function retour(defaut = '#/') {
  if (history.length > 1 && document.referrer !== undefined && sessionStorage.getItem('lbc.nav')) history.back();
  else location.hash = defaut;
}
window.retour = retour;

/* ---------- Vue : édition ---------- */
function valeursConnues(k) {
  const base = { emplacement: ['intérieur', 'extérieur'], canal: ['internet', 'portes ouvertes', 'don'], genre: GENRES_PRINCIPAUX };
  const s = new Set(base[k] || []);
  [...plantes, ...semis].forEach(p => { if (p[k]) s.add(p[k]); });
  return [...s].sort(coll.compare);
}

async function vueEdition(id, depuisCultivar) {
  if (depuisCultivar !== undefined) await chargerRegistre().catch(() => {});
  const existante = id ? plantes.find(x => x.id === id) : null;
  const v = $('#view');
  if (id && !existante) { v.innerHTML = `${entete('Plante introuvable')}<p class="vide">Cette plante n’existe plus.</p>`; return; }
  let p = existante ? { ...existante } : { categorie: 'carnivore', forme: 'plant' };
  if (!existante && depuisCultivar !== undefined && registre && registre[+depuisCultivar]) {
    const e = registre[+depuisCultivar];
    Object.assign(p, { genre: e.genre, nom: e.cultivar, icps_statut: 'enregistré', icps_nom: `${e.genre} ${e.cultivar}`,
      icps_obtenteur: e.auteur || '', icps_annee: e.annee || '' });
    if (e.genre === 'Dionaea') p.groupe = 'muscipula';
  }

  const champ = c => {
    const val = p[c.k] ?? '';
    const id = `f-${c.k}`;
    let input;
    if (c.type === 'select') {
      input = `<select id="${id}" name="${c.k}"><option value="">—</option>${c.options.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}
        ${val && !c.options.includes(val) ? `<option selected>${esc(val)}</option>` : ''}</select>`;
    } else if (c.type === 'textarea') {
      input = `<textarea id="${id}" name="${c.k}" rows="3">${esc(val)}</textarea>`;
    } else {
      const t = c.type || 'text';
      const extra = t === 'number' ? ` inputmode="decimal" step="${c.step}"` : '';
      input = `<input id="${id}" name="${c.k}" type="${t}" value="${esc(val)}"${extra}${c.liste ? ` list="l-${c.k}"` : ''}${c.requis ? ' required' : ''} autocomplete="off"${t === 'text' ? ' autocapitalize="off"' : ''}>`;
      if (c.liste) input += `<datalist id="l-${c.k}">${valeursConnues(c.k).map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
    }
    return `<label class="f" for="${id}"><span>${esc(c.label)}${c.requis ? ' <b>*</b>' : ''}</span>${input}${c.aide ? `<div class="aide">${esc(c.aide)}</div>` : ''}${c.requis ? '<div class="erreur cache" id="err-nom">Le nom est obligatoire.</div>' : ''}</label>`;
  };
  const rendreChamps = champs => {
    let html = '', i = 0;
    while (i < champs.length) {
      if (champs[i].demi && champs[i + 1] && champs[i + 1].demi) { html += `<div class="deux">${champ(champs[i])}${champ(champs[i + 1])}</div>`; i += 2; }
      else { html += champ(champs[i]); i++; }
    }
    return html;
  };

  v.innerHTML = `
    ${entete(existante ? 'Modifier' : 'Nouvelle plante', '<button class="lien-btn fort" type="submit" form="form-plante">Enregistrer</button>',
      '<button class="lien-btn" type="button" id="annuler">Annuler</button>')}
    <form class="edition" id="form-plante" novalidate>
      ${SECTIONS.map(s => `<fieldset><legend>${s.titre}</legend>${rendreChamps(s.champs)}</fieldset>`).join('')}
      <div class="actions">
        <button class="bouton" type="submit">Enregistrer</button>
        ${existante ? '<button class="bouton danger" type="button" id="supprimer">Supprimer cette plante</button>' : ''}
      </div>
    </form>`;

  const form = $('#form-plante');
  formModifie = false;
  form.addEventListener('input', () => { formModifie = true; });
  form.addEventListener('change', () => { formModifie = true; });
  $('#annuler').addEventListener('click', () => {
    if (formModifie && !confirm(existante ? 'Abandonner les modifications de cette fiche ?' : 'Abandonner cette nouvelle plante ?')) return;
    formModifie = false;
    retour(existante ? `#/plante/${encodeURIComponent(existante.id)}` : '#/');
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const donnees = {};
    for (const c of CHAMPS) {
      const val = (form.elements[c.k].value || '').trim();
      if (val) donnees[c.k] = val;
    }
    if (!donnees.nom) {
      $('#err-nom').classList.remove('cache');
      $('#f-nom').focus();
      return;
    }
    if (existante) {
      // Un champ repris de la fiche fournisseur et modifié par vous n'est plus marqué « fournisseur »
      const fourn = champsFournisseur(existante);
      let infos = existante.infos_completees || '';
      if (fourn.size) {
        for (const k of [...fourn]) if ((existante[k] || '') !== (donnees[k] || '')) fourn.delete(k);
        const prefixe = (/^(.*?fiche fournisseur[^:]*:)/.exec(infos) || [])[1];
        infos = fourn.size ? `${prefixe} ${[...fourn].join(', ')}` : '';
      }
      if (infos) donnees.infos_completees = infos;
      if (photosDe(existante).length) { donnees.photos = photosDe(existante); if (existante.datesPhotos) donnees.datesPhotos = existante.datesPhotos; }
      if (existante.prix_eur) donnees.prix_eur = existante.prix_eur; // plus affiché, mais conservé dans l'export
      donnees.id = existante.id;
      plantes[plantes.indexOf(existante)] = donnees;
    } else {
      donnees.id = nouvelId();
      plantes.push(donnees);
    }
    formModifie = false;
    sauver();
    toast(existante ? 'Fiche enregistrée' : 'Plante ajoutée');
    revenirA(existante ? `#/plante/${encodeURIComponent(donnees.id)}` : '#/');
  });

  const sup = $('#supprimer');
  if (sup) sup.addEventListener('click', () => {
    if (!sup.dataset.confirme) {
      sup.dataset.confirme = '1';
      sup.textContent = 'Toucher encore pour confirmer la suppression';
      sup.classList.remove('danger');
      setTimeout(() => { if (sup.isConnected) { delete sup.dataset.confirme; sup.textContent = 'Supprimer cette plante'; sup.classList.add('danger'); } }, 4000);
      return;
    }
    const pos = plantes.indexOf(existante);
    plantes = plantes.filter(x => x !== existante);
    formModifie = false;
    sauver();
    toast(`${nomComplet(existante)} supprimée`, { label: 'Annuler', fn: () => {
      plantes.splice(pos, 0, existante);
      sauver();
      toast('Plante restaurée');
      location.hash = `#/plante/${encodeURIComponent(existante.id)}`;
    } });
    revenirA('#/');
  });
}

function nouvelId() {
  let max = 0;
  plantes.forEach(p => { const m = /^P(\d+)$/.exec(p.id || ''); if (m) max = Math.max(max, +m[1]); });
  return 'P' + String(max + 1).padStart(3, '0');
}

/* ---------- Vue : registre ICPS ---------- */
async function vueRegistre() {
  const v = $('#view');
  v.innerHTML = '<p class="vide">Chargement du registre…</p>';
  let reg;
  try { reg = await chargerRegistre(); } catch (err) { v.innerHTML = messageDonnees('le registre ICPS (data/registre.json)', err); return; }
  const idx = indexPossession();
  const r = ui.r;
  const auteurs = new Map();
  reg.forEach(e => { if (e.auteur) auteurs.set(e.auteur, (auteurs.get(e.auteur) || 0) + 1); });
  const listeAuteurs = [...auteurs.entries()].sort((a, b) => coll.compare(a[0], b[0]));
  const comptes = { Tous: reg.length };
  reg.forEach(e => { comptes[e.genre] = (comptes[e.genre] || 0) + 1; });
  const nbPossedes = reg.filter(e => plantesDuCultivar(e, idx).length).length;
  const opt = (val, label, cur) => `<option value="${esc(val)}"${val === cur ? ' selected' : ''}>${esc(label)}</option>`;

  v.innerHTML = `
    <div class="fiche-tete"><h1>Registre ICPS</h1><p class="capitales">cultivars enregistrés</p></div>
    ${separateur}
    <p class="compteur capitales" id="compteur"></p>
    <div class="outils">
      <div class="recherche">${loupe}<input type="search" id="q" placeholder="Rechercher un cultivar ou un synonyme" value="${esc(r.q)}" autocomplete="off" enterkeyhint="search"></div>
      <div class="puces" role="group" aria-label="Filtrer par genre">
        ${['Tous', ...GENRES_PRINCIPAUX].map(f => `<button class="puce" data-g="${f}" aria-pressed="${r.genre === f}">${f}<small>${comptes[f] || 0}</small></button>`).join('')}
      </div>
    </div>
    <label class="case"><input type="checkbox" id="possede"${r.possede === 'oui' ? ' checked' : ''}><span>Seulement ceux que j’ai <span class="petit">(${nbPossedes})</span></span></label>
    <ul class="liste" id="liste"></ul>`;

  const maj = () => {
    const q = normTexte(r.q).trim();
    const per = PERIODES.find(p => p.k === r.periode);
    let l = reg.filter(e =>
      (r.genre === 'Tous' || e.genre === r.genre) &&
      (!r.auteur || e.auteur === r.auteur) &&
      (!per || (e.n && per.t(e.n))) &&
      (!q || e.recherche.includes(q)));
    if (r.possede !== 'tous') l = l.filter(e => !!plantesDuCultivar(e, idx).length === (r.possede === 'oui'));
    const parNom = (a, b) => coll.compare(a.cultivar.replace(/^'/, ''), b.cultivar.replace(/^'/, '')) || coll.compare(a.genre, b.genre);
    const tris = {
      nom: parNom,
      annee: (a, b) => (b.n || 0) - (a.n || 0) || parNom(a, b),
      'annee-asc': (a, b) => (a.n || 9999) - (b.n || 9999) || parNom(a, b),
      auteur: (a, b) => coll.compare(a.auteur || '￿', b.auteur || '￿') || parNom(a, b),
      possede: (a, b) => (plantesDuCultivar(b, idx).length ? 1 : 0) - (plantesDuCultivar(a, idx).length ? 1 : 0) || parNom(a, b),
    };
    l.sort(tris[r.tri] || parNom);
    $('#compteur').textContent = `${l.length} cultivar${l.length > 1 ? 's' : ''} sur ${reg.length} · ${nbPossedes} dans ma collection`;
    $('#liste').innerHTML = l.length ? l.map(e => {
      const miennes = plantesDuCultivar(e, idx);
      return `<li><a class="ligne" href="#/registre/${e.i}"><div class="corps"><div class="nom">${cultivarHTML(e)}</div>
        <div class="sous">${[e.auteur, e.annee].filter(Boolean).map(esc).join(' · ')}</div></div>
        ${miennes.length ? '<span class="pastille oui muette" role="img" aria-label="dans ma collection" title="Dans ma collection"></span>' : ''}${chevron}</a></li>`;
    }).join('') : '<li class="vide">Aucun cultivar ne correspond.</li>';
  };
  maj();
  initPuces(v);
  $('#q').addEventListener('input', e => { r.q = e.target.value; maj(); });
  $('#possede').addEventListener('change', e => { r.possede = e.target.checked ? 'oui' : 'tous'; maj(); });
  v.querySelectorAll('.puce').forEach(b => b.addEventListener('click', () => {
    r.genre = b.dataset.g;
    v.querySelectorAll('.puce').forEach(x => x.setAttribute('aria-pressed', x === b));
    maj();
  }));
}

async function vueCultivar(i) {
  const v = $('#view');
  let reg;
  try { reg = await chargerRegistre(); } catch (err) { v.innerHTML = entete('Registre ICPS') + messageDonnees('le registre ICPS (data/registre.json)', err); return; }
  const e = reg[i];
  if (!e) { v.innerHTML = `${entete('Introuvable')}<p class="vide">Ce cultivar n’existe pas.</p>`; return; }
  const miennes = plantesDuCultivar(e, indexPossession());
  const champs = [
    ['annee', 'Année'], ['obtenteur', 'Obtenteur'], ['deposant', 'Déposant'], ['date_enregistrement', 'Enregistré le'],
    ['parentage', 'Parentage'], ['commentaire', 'Synonymes et remarques'], ['multiplication', 'Multiplication'],
    ['etymologie', 'Étymologie'], ['distinctions', 'Distinctions'], ['publication', 'Publication'], ['description', 'Description'],
  ].filter(([k]) => e[k]);
  v.innerHTML = `
    ${entete('Registre ICPS')}
    <div class="fiche-tete"><h1>${cultivarHTML(e)}</h1><p class="capitales">${esc(e.auteur || '')}</p></div>
    ${separateur}
    ${miennes.length ? '<p style="text-align:center"><span class="pastille oui">je l’ai</span></p>' : ''}
    ${miennes.length ? `<ul class="liste">${miennes.map(p => `<li><a class="ligne" href="#/plante/${encodeURIComponent(p.id)}"><div class="corps">
      <div class="nom">${nomHTML(p.genre, p.nom)}</div><div class="sous">Ma plante · ${esc([p.fournisseur, p.id].filter(Boolean).join(' · '))}</div></div>${chevron}</a></li>`).join('')}</ul>` : ''}
    <section class="section"><dl class="champs">
      ${champs.map(([k, l]) => `<div class="champ"><dt>${l}</dt><dd>${esc(e[k])}</dd></div>`).join('')}</dl></section>
    <p class="note-legende">Textes d’origine du registre de l’ICPS (en anglais).</p>
    <div class="actions">
      ${miennes.length ? '' : `<a class="bouton" href="#/nouvelle/${e.i}">Ajouter à ma collection</a>`}
      <a class="bouton secondaire" href="https://cpnames.carnivorousplants.org/Cultivars.php?name=${encodeURIComponent(e.genre)}" target="_blank" rel="noopener">Ouvrir le registre en ligne</a>
    </div>`;
}

/* ---------- Vue : sauvegarde ---------- */
function vueReglages() {
  const v = $('#view');
  const dateExport = meta.export ? new Date(meta.export).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  v.innerHTML = `
    <div class="fiche-tete"><h1>Sauvegarde</h1><p class="capitales">export et import</p></div>
    ${separateur}
    <div class="reglages">
      <p>Vos ${plantes.length} plantes, ${semis.length} semis et ${tourbieres.length} tourbière${tourbieres.length > 1 ? 's' : ''} sont enregistrés uniquement sur ce téléphone. Exportez régulièrement (un zip dès qu’il y a des semis, des tourbières ou des photos, sinon un CSV) et rangez le fichier dans l’app Fichiers (iCloud Drive) : c’est votre seule sauvegarde.</p>
      <p class="petit">${dateExport ? `Dernier export : ${dateExport}.` : 'Aucun export pour l’instant.'}${rappelSauvegarde() ? ' Des modifications ne sont pas encore sauvegardées.' : ''}</p>
      <div class="actions"><button class="bouton" id="exporter" type="button">Exporter toutes mes données</button></div>

      <section class="section"><h2>Importer un fichier</h2>
        <p>Choisissez un fichier au format de l’export : le zip (collection, semis, tourbières et photos) ou un CSV seul. Vous pourrez ensuite l’ajouter à vos données ou les remplacer.</p>
        <label class="bouton secondaire" for="fichier">Choisir un fichier (CSV ou zip)</label>
        <input id="fichier" type="file" accept=".csv,.zip,text/csv,text/plain,application/zip" class="cache">
        <div id="import-resume"></div>
      </section>

      ${localStorage.getItem(CLE_AVANT_IMPORT) ? `<p><button class="bouton secondaire" type="button" id="defaire-import">Revenir aux données d’avant le dernier import</button></p>` : ''}

      <section class="section"><h2>À propos</h2>
        <p class="petit">La Belle Carnivore, version ${VERSION}. Collection importée le ${esc(meta.importe ? meta.importe.split('-').reverse().join('/') : '—')}.
        Registre ICPS : 627 cultivars de Sarracenia, Dionaea, Drosera et Pinguicula, d’après cpnames.carnivorousplants.org.</p>
      </section>
    </div>`;

  $('#exporter').addEventListener('click', exporter);
  const defaire = $('#defaire-import');
  if (defaire) defaire.addEventListener('click', () => {
    if (!confirm('Remplacer la collection actuelle par celle d’avant le dernier import ?')) return;
    annulerImport(JSON.parse(localStorage.getItem(CLE_AVANT_IMPORT)), meta.importe, JSON.parse(localStorage.getItem(CLE_SEMIS_AVANT_IMPORT) || 'null'), JSON.parse(localStorage.getItem(CLE_TOURB_AVANT_IMPORT) || 'null'));
  });
  $('#fichier').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    const zone = $('#import-resume');
    let lu;
    try { lu = await lireFichierImport(f); } catch (err) { zone.innerHTML = `<p class="alerte">Fichier illisible : ${esc(err.message)}</p>`; return; }
    if (lu.erreur) { zone.innerHTML = `<p class="alerte">${esc(lu.erreur)}</p>`; return; }
    const pl = lu.plantes || [], se = lu.semis || [], to = lu.tourbieres || [];
    const graines = pl.filter(p => p.forme === 'graines').length;
    const nbPl = pl.length - graines, nbSe = se.length + graines;
    const nbPhotos = [...pl, ...se, ...to].reduce((n, p) => n + photosDe(p).length, 0);
    const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
    const contenu = [nbPl ? pluriel(nbPl, 'plante', 'plantes') : '', nbSe ? pluriel(nbSe, 'semis', 'semis') : '', to.length ? pluriel(to.length, 'tourbière', 'tourbières') : '', nbPhotos ? pluriel(nbPhotos, 'photo', 'photos') : ''].filter(Boolean).join(', ');
    const remplace = [lu.plantes ? `les ${plantes.length} plantes` : '', lu.semis ? `les ${semis.length} semis` : '', lu.tourbieres ? `les ${tourbieres.length} tourbières` : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' et $1');
    zone.innerHTML = `<div class="encart"><p><strong>${esc(f.name)}</strong> : ${contenu || 'rien à importer'}.${lu.ignorees ? ` ${pluriel(lu.ignorees, 'ligne sans nom ignorée', 'lignes sans nom ignorées')}.` : ''}</p>
      ${graines ? `<p class="petit" style="margin:2px 0 0">Les ${pluriel(graines, 'lot', 'lots')} de graines iront dans Semis.</p>` : ''}
      <div class="actions" style="margin:12px 0 4px">
        <button class="bouton" id="ajouter-import" type="button">Ajouter à mes données</button>
        <button class="bouton danger" id="confirmer-import" type="button">Remplacer ${remplace || 'mes données'}</button></div>
      <p class="petit">Ajouter : une fiche dont l’identifiant (P001…, S001…) existe déjà est mise à jour, les autres sont ajoutées. Rien n’est supprimé.</p></div>`;
    const appliquer = async remplacer => {
      zone.querySelectorAll('button').forEach(b => { b.disabled = true; });
      for (const p of pl) await resoudrePhotos(p, lu.entrees);
      for (const s of [...se, ...to]) await resoudrePhotos(s, lu.entrees);
      const avant = plantes, semisAvant = semis, tourbAvant = tourbieres, importeAvant = meta.importe;
      try {
        localStorage.setItem(CLE_AVANT_IMPORT, JSON.stringify(avant));
        localStorage.setItem(CLE_SEMIS_AVANT_IMPORT, JSON.stringify(semisAvant));
        localStorage.setItem(CLE_TOURB_AVANT_IMPORT, JSON.stringify(tourbAvant));
      } catch (err) { /* place insuffisante : l'annulation immédiate reste possible */ }
      let nouvPl, nouvSe, nouvTo, bilan;
      if (remplacer) {
        nouvPl = lu.plantes ? pl : plantes;
        nouvSe = lu.semis ? se : semis;
        nouvTo = lu.tourbieres ? to : tourbieres;
        bilan = 'Import terminé';
      } else {
        const a = fusionner(plantes, pl, 'P'), b = fusionner(semis, se, 'S'), c = fusionner(tourbieres, to, 'T');
        nouvPl = a.liste; nouvSe = b.liste; nouvTo = c.liste;
        const ajout = a.ajout + b.ajout + c.ajout, maj = a.maj + b.maj + c.maj;
        bilan = [ajout ? `${ajout} ajouté${ajout > 1 ? 's' : ''}` : '', maj ? `${maj} mis à jour` : ''].filter(Boolean).join(', ') || 'Rien à importer';
      }
      const mig = integrerGraines(nouvPl, nouvSe);
      plantes = mig.plantes.map(({ _idGenere, ...p }) => p);
      semis = mig.semis.map(({ _idGenere, ...p }) => p);
      tourbieres = nouvTo.map(({ _idGenere, ...p }) => p);
      meta.importe = auj();
      sauver(); sauverSemis(); sauverTourb();
      toast(bilan, { label: 'Annuler', fn: () => annulerImport(avant, importeAvant, semisAvant, tourbAvant) });
      location.hash = '#/';
    };
    $('#confirmer-import').addEventListener('click', () => appliquer(true));
    $('#ajouter-import').addEventListener('click', () => appliquer(false));
  });
}

/* Fusion « Ajouter » : même identifiant = mise à jour (les photos existantes restent si le fichier n'en a pas), sinon ajout */
function fusionner(actuelle, importee, prefixe) {
  const liste = actuelle.slice();
  let ajout = 0, maj = 0;
  const prochain = () => {
    let max = 0;
    liste.forEach(x => { const m = new RegExp(`^${prefixe}(\\d+)$`).exec(x.id || ''); if (m) max = Math.max(max, +m[1]); });
    return prefixe + String(max + 1).padStart(3, '0');
  };
  for (const p of importee) {
    const i = p._idGenere ? -1 : liste.findIndex(x => x.id === p.id);
    if (i >= 0) {
      if (!photosDe(p).length && photosDe(liste[i]).length) { p.photos = photosDe(liste[i]); if (liste[i].datesPhotos) p.datesPhotos = liste[i].datesPhotos; }
      if (p.forme === 'graines') { liste.push(p); continue; } // ira dans Semis
      liste[i] = p; maj++; continue;
    }
    if (p._idGenere || liste.some(x => x.id === p.id)) p.id = prochain();
    liste.push(p); if (p.forme !== 'graines') ajout++;
  }
  return { liste, ajout, maj };
}

/* Lit un zip (collection.csv, semis.csv, photos/) ou un CSV seul */
async function lireFichierImport(f) {
  const tete = new Uint8Array(await f.slice(0, 4).arrayBuffer());
  let entrees = null, texteCollection = null, texteSemis = null, texteTourb = null;
  if (tete[0] === 0x50 && tete[1] === 0x4b) {
    entrees = await lireZip(f);
    const noms = [...entrees.keys()];
    const nSemis = noms.find(n => /(^|\/)semis\.csv$/i.test(n));
    const nTourb = noms.find(n => /(^|\/)tourbieres\.csv$/i.test(n));
    const nColl = noms.find(n => /\.csv$/i.test(n) && n !== nSemis && n !== nTourb);
    if (!nSemis && !nColl && !nTourb) throw new Error('aucun fichier CSV dans le zip');
    if (nTourb) texteTourb = new TextDecoder().decode(await entrees.get(nTourb)());
    if (nColl) texteCollection = new TextDecoder().decode(await entrees.get(nColl)());
    if (nSemis) texteSemis = new TextDecoder().decode(await entrees.get(nSemis)());
  } else {
    const t = await f.text();
    const entetes = (lireCSV(t)[0] || []).map(h => h.trim().toLowerCase());
    if (entetes.includes('dates') || entetes.includes('code')) texteSemis = t;
    else if (!entetes.includes('genre') && entetes.every(h => COLONNES_TOURB.includes(h))) texteTourb = t;
    else texteCollection = t;
  }
  const res = { entrees, ignorees: 0 };
  if (texteCollection !== null) {
    const r = csvVersPlantes(lireCSV(texteCollection));
    if (r.erreur && texteSemis === null && texteTourb === null) return r;
    if (!r.erreur) {
      r.plantes.forEach(p => {
        const d = {};
        p.photos = photosDe(p).map(x => { const [nom, date] = x.split('@'); if (date) d[nom] = date; return nom; });
        if (!p.photos.length) delete p.photos;
        p._datesNoms = d;
      });
      res.plantes = r.plantes; res.ignorees += r.ignorees;
    }
  }
  if (texteSemis !== null) {
    const r = csvVersFiches(lireCSV(texteSemis), COLONNES_SEMIS, 'S');
    if (r.erreur && !res.plantes && texteTourb === null) return r;
    if (!r.erreur) {
      r.plantes.forEach(s => {
        s.dates = datesDe(s);
        // photos : « photos/xxx.jpg@2026-09-29 » -> nom de fichier + date
        const d = {};
        s.photos = photosDe(s).map(x => { const [nom, date] = x.split('@'); if (date) d[nom] = date; return nom; });
        if (!s.photos.length) delete s.photos;
        s._datesNoms = d;
      });
      res.semis = r.plantes; res.ignorees += r.ignorees;
    }
  }
  if (texteTourb !== null) {
    const r = csvVersFiches(lireCSV(texteTourb), COLONNES_TOURB, 'T');
    if (!r.erreur) {
      r.plantes.forEach(t => {
        const d = {};
        t.photos = photosDe(t).map(x => { const [nom, date] = x.split('@'); if (date) d[nom] = date; return nom; });
        if (!t.photos.length) delete t.photos;
        t._datesNoms = d;
      });
      res.tourbieres = r.plantes; res.ignorees += r.ignorees;
    }
  }
  if (!res.plantes && !res.semis && !res.tourbieres) return { erreur: 'Aucune fiche avec un nom dans ce fichier.' };
  return res;
}

/* Rattache les photos importées : prises dans le zip, ou déjà présentes sur le téléphone */
async function resoudrePhotos(p, entrees) {
  const ids = [], dates = {};
  for (const nom of photosDe(p)) {
    const base = nom.replace(/^.*\//, '').replace(/\.jpe?g$/i, '');
    let id = null;
    try {
      if (await lirePhoto(base)) id = base;
      else if (entrees && entrees.has(nom)) {
        id = nouvelIdPhoto();
        await enregistrerPhoto(id, new Blob([await entrees.get(nom)()], { type: 'image/jpeg' }));
      }
    } catch (e) { /* photo illisible : ignorée */ }
    if (id) { ids.push(id); if (p._datesNoms && p._datesNoms[nom]) dates[id] = p._datesNoms[nom]; }
  }
  delete p._datesNoms;
  if (ids.length) p.photos = ids; else delete p.photos;
  if (Object.keys(dates).length) p.datesPhotos = dates;
}

function annulerImport(avant, importeAvant, semisAvant, tourbAvant) {
  plantes = avant;
  if (semisAvant) semis = semisAvant;
  if (tourbAvant) tourbieres = tourbAvant;
  meta.importe = importeAvant;
  sauver(); sauverSemis(); sauverTourb();
  localStorage.removeItem(CLE_AVANT_IMPORT);
  localStorage.removeItem(CLE_SEMIS_AVANT_IMPORT);
  localStorage.removeItem(CLE_TOURB_AVANT_IMPORT);
  toast(`Données d’avant l’import restaurées (${plantes.length} plantes, ${semis.length} semis)`);
  if (location.hash === '#/' || location.hash === '') route(); else location.hash = '#/';
}

/* ---------- CSV ---------- */
const champCSV = v => {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function versCSV() {
  const lignes = [COLONNES_CSV.join(',')];
  const tri = [...plantes].sort((a, b) => coll.compare(a.id || '', b.id || ''));
  for (const p of tri) lignes.push(COLONNES_CSV.map(k => champCSV(k === 'photos' ? photosDe(p).map(id => `photos/${id}.jpg${(p.datesPhotos || {})[id] ? '@' + p.datesPhotos[id] : ''}`).join('|') : p[k])).join(','));
  return '﻿' + lignes.join('\r\n') + '\r\n';
}
function versCSVTourb() {
  const lignes = [COLONNES_TOURB.join(',')];
  for (const t of [...tourbieres].sort((a, b) => coll.compare(a.id || '', b.id || ''))) lignes.push(COLONNES_TOURB.map(k => champCSV(
    k === 'photos' ? photosDe(t).map(id => `photos/${id}.jpg${dateDePhoto(t, id) ? '@' + dateDePhoto(t, id) : ''}`).join('|') : t[k])).join(','));
  return '\ufeff' + lignes.join('\r\n') + '\r\n';
}
function versCSVSemis() {
  const lignes = [COLONNES_SEMIS.join(',')];
  const tri = [...semis].sort((a, b) => coll.compare(a.id || '', b.id || ''));
  for (const s of tri) lignes.push(COLONNES_SEMIS.map(k => champCSV(
    k === 'photos' ? photosDe(s).map(id => `photos/${id}.jpg${(s.datesPhotos || {})[id] ? '@' + s.datesPhotos[id] : ''}`).join('|')
      : k === 'dates' ? datesDe(s).join('|') : s[k])).join(','));
  return '﻿' + lignes.join('\r\n') + '\r\n';
}

async function exporter() {
  const ids = [...plantes, ...semis, ...tourbieres].flatMap(photosDe);
  let nom = `la-belle-carnivore-${auj()}.csv`, contenu = versCSV(), type = 'text/csv';
  if (ids.length || semis.length || tourbieres.length) {
    if (ids.length) toast('Préparation de l’export avec les photos…');
    const enc = new TextEncoder();
    const fichiers = [{ nom: 'collection.csv', donnees: enc.encode(contenu) }];
    if (semis.length) fichiers.push({ nom: 'semis.csv', donnees: enc.encode(versCSVSemis()) });
    if (tourbieres.length) fichiers.push({ nom: 'tourbieres.csv', donnees: enc.encode(versCSVTourb()) });
    for (const id of ids) {
      const b = await lirePhoto(id).catch(() => null);
      if (b) fichiers.push({ nom: `photos/${id}.jpg`, donnees: new Uint8Array(await b.arrayBuffer()) });
    }
    nom = `la-belle-carnivore-${auj()}.zip`; contenu = creerZip(fichiers); type = 'application/zip';
  }
  const fichier = new File([contenu], nom, { type });
  let fait = false;
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: nom });
      fait = true;
    } catch (e) {
      if (e.name === 'AbortError') return; // partage annulé
    }
  }
  if (!fait) {
    const url = URL.createObjectURL(new Blob([contenu], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  meta.export = Date.now();
  sauverMeta();
  majPointSauvegarde();
  toast('Export prêt');
  if (location.hash.startsWith('#/reglages')) vueReglages();
}

function lireCSV(texte) {
  texte = texte.replace(/^﻿/, '');
  const premiere = texte.split(/\r?\n/, 1)[0];
  const sep = (premiere.match(/;/g) || []).length > (premiere.match(/,/g) || []).length ? ';' : ',';
  const lignes = []; let ligne = [], champ = '', guil = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guil) {
      if (c === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else guil = false; }
      else champ += c;
    } else if (c === '"' && champ === '') guil = true;
    else if (c === sep) { ligne.push(champ); champ = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
    } else champ += c;
  }
  if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes.filter(l => l.some(x => x.trim() !== ''));
}

function csvVersPlantes(lignes) { return csvVersFiches(lignes, COLONNES_CSV, 'P'); }
function csvVersFiches(lignes, colonnes, prefixe) {
  if (lignes.length < 1) return { erreur: 'Le fichier est vide.' };
  const entetes = lignes[0].map(h => h.trim().toLowerCase());
  const iNom = entetes.indexOf('nom');
  if (iNom < 0) return { erreur: 'Colonne « nom » introuvable : ce fichier ne vient pas de l’app.' };
  const connues = new Set(colonnes);
  const res = []; let ignorees = 0; const ids = new Set();
  for (const l of lignes.slice(1)) {
    const p = {};
    entetes.forEach((h, i) => { if (connues.has(h) && l[i] && l[i].trim()) p[h] = l[i].trim(); });
    if (!p.nom) { ignorees++; continue; }
    res.push(p);
  }
  // identifiants manquants ou en double : on en génère
  let max = 0;
  const motif = new RegExp(`^${prefixe}(\\d+)$`);
  res.forEach(p => { const m = motif.exec(p.id || ''); if (m) max = Math.max(max, +m[1]); });
  res.forEach(p => {
    if (!p.id || ids.has(p.id)) { p.id = prefixe + String(++max).padStart(3, '0'); p._idGenere = true; }
    ids.add(p.id);
  });
  if (!res.length) return { erreur: 'Aucune fiche avec un nom dans ce fichier.' };
  return { plantes: res, ignorees };
}

/* ---------- Démarrage ---------- */
window.addEventListener('hashchange', () => { sessionStorage.setItem('lbc.nav', '1'); route(); });
charger().then(() => {
  route();
  chargerRegistre().catch(() => {});
  nettoyerPhotos().catch(() => {});
}).catch(err => {
  $('#view').innerHTML = location.protocol === 'file:'
    ? `<p class="alerte">Ouverte en double-clic, la page ne peut pas lire les fichiers de données (data/*.json) : le navigateur l’interdit. Ouvrez l’app depuis son adresse web, ou lancez un petit serveur local dans ce dossier (voir LISEZMOI.txt).</p>`
    : `<p class="alerte">Impossible de charger la collection : ${esc(err.message)}</p>`;
});
if ('serviceWorker' in navigator) {
  // Une nouvelle version installée prend la main : on recharge une fois pour l'afficher
  const avaitControleur = !!navigator.serviceWorker.controller;
  let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (avaitControleur && !recharge) { recharge = true; location.reload(); }
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {}));
}
