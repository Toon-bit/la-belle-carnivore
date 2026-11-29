/* La Belle Carnivore — application de collection (web app hors connexion) */
'use strict';

const VERSION = '1.6.1';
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
    { k: 'forme', label: 'Forme', type: 'select', options: ['plant', 'graines'] },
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
  q: '', genre: 'Tous',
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
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').map(decodeURIComponent);
  const cle = h || 'collection';
  if (routePrecedente) ui.defilement[routePrecedente] = window.scrollY;
  routePrecedente = cle;

  document.querySelectorAll('.tabbar a').forEach(a => a.classList.remove('actif'));
  const onglet = parts[0] === 'registre' ? 'registre' : parts[0] === 'reglages' ? 'reglages' : 'collection';
  document.querySelector(`.tabbar a[data-tab="${onglet}"]`).classList.add('actif');

  const vis = document.querySelector('.visionneuse');
  if (vis) vis.remove();
  document.body.classList.remove('sans-defilement');
  libererUrls();
  const edition = parts[0] === 'nouvelle' || (parts[0] === 'plante' && parts[2] === 'modifier');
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
  const utiles = new Set(plantes.flatMap(photosDe));
  try { JSON.parse(localStorage.getItem(CLE_AVANT_IMPORT) || '[]').forEach(p => photosDe(p).forEach(id => utiles.add(id))); } catch (e) { /* copie illisible */ }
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

async function rendrePhotos(p) {
  const zone = $('#photos');
  if (!zone) return;
  const ids = photosDe(p);
  const urls = await Promise.all(ids.map(urlPhoto));
  zone.innerHTML = `<div class="bande-photos">
      ${ids.map((id, i) => urls[i] ? `<button class="vignette" type="button" data-i="${i}" aria-label="Voir la photo ${i + 1}${i === 0 ? ', photo principale' : ''}"><img src="${urls[i]}" alt="">${i === 0 && ids.length > 1 ? '<span class="badge-principale">principale</span>' : ''}</button>` : '').join('')}
      <label class="vignette ajout" for="photo-fichier">${icoAppareil}<span>${ids.length ? 'Ajouter' : 'Ajouter une photo'}</span></label>
    </div>
    <input id="photo-fichier" type="file" accept="image/*" multiple class="cache">`;
  zone.querySelectorAll('button.vignette').forEach(b => b.addEventListener('click', () => visionneuse(p, +b.dataset.i, urls)));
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
      } catch (err) { toast(`Photo non ajoutée : ${err.message}`); }
    }
    if (!nouveaux.length) return;
    p.photos = [...photosDe(p), ...nouveaux];
    sauver();
    libererUrls();
    rendrePhotos(p);
    toast(nouveaux.length > 1 ? `${nouveaux.length} photos ajoutées` : 'Photo ajoutée');
  });
}

function visionneuse(p, depart, urls) {
  const ids = photosDe(p);
  const v = document.createElement('div');
  v.className = 'visionneuse';
  v.setAttribute('role', 'dialog');
  v.setAttribute('aria-label', 'Photos de la plante');
  v.innerHTML = `<div class="v-barre"><button type="button" class="v-btn" id="v-fermer">Fermer</button><span id="v-pos"></span>
      <button type="button" class="v-btn" id="v-suppr">Supprimer</button></div>
    <div class="v-defile">${ids.map((id, i) => `<figure><img src="${urls[i] || ''}" alt="Photo ${i + 1} de ${esc(nomComplet(p))}"></figure>`).join('')}</div>
    <div class="v-pied"><button type="button" class="v-principale" id="v-principale"></button></div>`;
  document.body.appendChild(v);
  document.body.classList.add('sans-defilement');
  const d = v.querySelector('.v-defile');
  const courant = () => Math.round(d.scrollLeft / d.clientWidth);
  const majPos = () => {
    v.querySelector('#v-pos').textContent = ids.length > 1 ? `${courant() + 1} / ${ids.length}` : '';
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
    sauver();
    fermer(); libererUrls(); rendrePhotos(p);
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
    sauver();
    fermer();
    libererUrls();
    rendrePhotos(p);
    toast('Photo supprimée', { label: 'Annuler', fn: () => {
      const l = photosDe(p); l.splice(i, 0, retiree); p.photos = l;
      sauver(); libererUrls(); rendrePhotos(p);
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
  plantes.forEach(p => { if (p[k]) s.add(p[k]); });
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
      if (photosDe(existante).length) donnees.photos = photosDe(existante);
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
    location.replace(`#/plante/${encodeURIComponent(donnees.id)}`);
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
    location.replace('#/');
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
    <div class="fiche-tete"><h1>Sauvegarde</h1><p class="capitales">export et import CSV</p></div>
    ${separateur}
    <div class="reglages">
      <p>Vos ${plantes.length} plantes sont enregistrées uniquement sur ce téléphone. Exportez régulièrement (un zip si vous avez des photos, sinon un CSV) et rangez le fichier dans l’app Fichiers (iCloud Drive) : c’est votre seule sauvegarde.</p>
      <p class="petit">${dateExport ? `Dernier export : ${dateExport}.` : 'Aucun export pour l’instant.'}${rappelSauvegarde() ? ' Des modifications ne sont pas encore sauvegardées.' : ''}</p>
      <div class="actions"><button class="bouton" id="exporter" type="button">Exporter la collection</button></div>

      <section class="section"><h2>Importer un fichier</h2>
        <p>Choisissez un fichier au format de l’export : le zip (collection et photos) ou un CSV seul. Vous pourrez ensuite l’ajouter à la collection ou remplacer toute la collection.</p>
        <label class="bouton secondaire" for="fichier">Choisir un fichier (CSV ou zip)</label>
        <input id="fichier" type="file" accept=".csv,.zip,text/csv,text/plain,application/zip" class="cache">
        <div id="import-resume"></div>
      </section>

      ${localStorage.getItem(CLE_AVANT_IMPORT) ? `<p><button class="bouton secondaire" type="button" id="defaire-import">Revenir à la collection d’avant le dernier import</button></p>` : ''}

      <section class="section"><h2>À propos</h2>
        <p class="petit">La Belle Carnivore, version ${VERSION}. Collection importée le ${esc(meta.importe ? meta.importe.split('-').reverse().join('/') : '—')}.
        Registre ICPS : 627 cultivars de Sarracenia, Dionaea, Drosera et Pinguicula, d’après cpnames.carnivorousplants.org.</p>
      </section>
    </div>`;

  $('#exporter').addEventListener('click', exporter);
  const defaire = $('#defaire-import');
  if (defaire) defaire.addEventListener('click', () => {
    if (!confirm('Remplacer la collection actuelle par celle d’avant le dernier import ?')) return;
    annulerImport(JSON.parse(localStorage.getItem(CLE_AVANT_IMPORT)), meta.importe);
  });
  $('#fichier').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    let lignes, entrees = null;
    try {
      const tete = new Uint8Array(await f.slice(0, 4).arrayBuffer());
      if (tete[0] === 0x50 && tete[1] === 0x4b) {
        entrees = await lireZip(f);
        const csv = [...entrees.keys()].find(n => /\.csv$/i.test(n));
        if (!csv) throw new Error('aucun fichier CSV dans le zip');
        lignes = lireCSV(new TextDecoder().decode(await entrees.get(csv)()));
      } else lignes = lireCSV(await f.text());
    } catch (err) { $('#import-resume').innerHTML = `<p class="alerte">Fichier illisible : ${esc(err.message)}</p>`; return; }
    const res = csvVersPlantes(lignes);
    if (res.erreur) { $('#import-resume').innerHTML = `<p class="alerte">${esc(res.erreur)}</p>`; return; }
    $('#import-resume').innerHTML = `<div class="encart"><p><strong>${esc(f.name)}</strong> : ${res.plantes.length} plante${res.plantes.length > 1 ? 's' : ''} trouvée${res.plantes.length > 1 ? 's' : ''}${res.ignorees ? `, ${res.ignorees} ligne${res.ignorees > 1 ? 's' : ''} sans nom ignorée${res.ignorees > 1 ? 's' : ''}` : ''}.</p>
      ${(() => {
        const nbPhotos = res.plantes.reduce((n, p) => n + photosDe(p).filter(x => !entrees || entrees.has(x)).length, 0);
        return nbPhotos ? `<p class="petit" style="margin:2px 0 0">${nbPhotos} photo${nbPhotos > 1 ? 's' : ''} jointe${nbPhotos > 1 ? 's' : ''}.</p>` : '';
      })()}
      ${(() => {
        const ids = new Set(plantes.map(p => p.id));
        const maj = res.plantes.filter(p => !p._idGenere && ids.has(p.id)).length;
        const nouv = res.plantes.length - maj;
        const detail = [nouv ? `${nouv} nouvelle${nouv > 1 ? 's' : ''}` : '', maj ? `${maj} mise${maj > 1 ? 's' : ''} à jour` : ''].filter(Boolean).join(', ');
        return `<p class="petit" style="margin:2px 0 0">Si vous l’ajoutez : ${detail}.</p><div class="actions" style="margin:12px 0 4px">
          <button class="bouton" id="ajouter-import" type="button">Ajouter à la collection</button>
          <button class="bouton danger" id="confirmer-import" type="button">Remplacer les ${plantes.length} plantes actuelles</button></div>
          <p class="petit">Ajouter : une plante dont l’identifiant (P001…) existe déjà est mise à jour, les autres sont ajoutées. Rien n’est supprimé.</p>`;
      })()}</div>`;
    const appliquer = async (nouvelles, message) => {
      document.querySelectorAll('#import-resume button').forEach(b => { b.disabled = true; });
      for (const p of res.plantes) await resoudrePhotos(p, entrees);
      const avant = plantes, importeAvant = meta.importe;
      try { localStorage.setItem(CLE_AVANT_IMPORT, JSON.stringify(avant)); } catch (err) { /* place insuffisante : l'annulation immédiate reste possible */ }
      plantes = nouvelles.map(({ _idGenere, ...p }) => p);
      meta.importe = auj();
      sauver();
      toast(message, { label: 'Annuler', fn: () => annulerImport(avant, importeAvant) });
      location.hash = '#/';
    };
    $('#confirmer-import').addEventListener('click', () => appliquer(res.plantes, `${res.plantes.length} plantes importées`));
    $('#ajouter-import').addEventListener('click', () => {
      const fusion = plantes.slice();
      let ajout = 0, maj = 0;
      for (const p of res.plantes) {
        const i = p._idGenere ? -1 : fusion.findIndex(x => x.id === p.id);
        if (i >= 0) { if (!photosDe(p).length && photosDe(fusion[i]).length) p.photos = photosDe(fusion[i]); fusion[i] = p; maj++; continue; }
        if (p._idGenere || fusion.some(x => x.id === p.id)) {
          let max = 0;
          fusion.forEach(x => { const m = /^P(\d+)$/.exec(x.id || ''); if (m) max = Math.max(max, +m[1]); });
          p.id = 'P' + String(max + 1).padStart(3, '0');
        }
        fusion.push(p); ajout++;
      }
      appliquer(fusion, [ajout ? `${ajout} plante${ajout > 1 ? 's' : ''} ajoutée${ajout > 1 ? 's' : ''}` : '', maj ? `${maj} mise${maj > 1 ? 's' : ''} à jour` : ''].filter(Boolean).join(', ') || 'Rien à importer');
    });
  });
}

/* Rattache les photos d'une plante importée : prises dans le zip, ou déjà présentes sur le téléphone */
async function resoudrePhotos(p, entrees) {
  const ids = [];
  for (const nom of photosDe(p)) {
    const base = nom.replace(/^.*\//, '').replace(/\.jpe?g$/i, '');
    try {
      if (await lirePhoto(base)) { ids.push(base); continue; }
      if (entrees && entrees.has(nom)) {
        const id = nouvelIdPhoto();
        await enregistrerPhoto(id, new Blob([await entrees.get(nom)()], { type: 'image/jpeg' }));
        ids.push(id);
      }
    } catch (e) { /* photo illisible : ignorée */ }
  }
  if (ids.length) p.photos = ids; else delete p.photos;
}

function annulerImport(avant, importeAvant) {
  plantes = avant;
  meta.importe = importeAvant;
  sauver();
  localStorage.removeItem(CLE_AVANT_IMPORT);
  toast(`Collection d’avant l’import restaurée (${plantes.length} plantes)`);
  if (location.hash === '#/' || location.hash === '') route(); else location.hash = '#/';
}

/* ---------- CSV ---------- */
function versCSV() {
  const q = v => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lignes = [COLONNES_CSV.join(',')];
  const tri = [...plantes].sort((a, b) => coll.compare(a.id || '', b.id || ''));
  for (const p of tri) lignes.push(COLONNES_CSV.map(k => q(k === 'photos' ? photosDe(p).map(id => `photos/${id}.jpg`).join('|') : p[k])).join(','));
  return '﻿' + lignes.join('\r\n') + '\r\n';
}

async function exporter() {
  const ids = plantes.flatMap(photosDe);
  let nom = `la-belle-carnivore-${auj()}.csv`, contenu = versCSV(), type = 'text/csv';
  if (ids.length) {
    toast('Préparation de l’export avec les photos…');
    const fichiers = [{ nom: 'collection.csv', donnees: new TextEncoder().encode(contenu) }];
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

function csvVersPlantes(lignes) {
  if (lignes.length < 1) return { erreur: 'Le fichier est vide.' };
  const entetes = lignes[0].map(h => h.trim().toLowerCase());
  const iNom = entetes.indexOf('nom');
  if (iNom < 0) return { erreur: 'Colonne « nom » introuvable : ce fichier ne vient pas de l’app.' };
  const connues = new Set(COLONNES_CSV);
  const res = []; let ignorees = 0; const ids = new Set();
  for (const l of lignes.slice(1)) {
    const p = {};
    entetes.forEach((h, i) => { if (connues.has(h) && l[i] && l[i].trim()) p[h] = l[i].trim(); });
    if (!p.nom) { ignorees++; continue; }
    res.push(p);
  }
  // identifiants manquants ou en double : on en génère
  let max = 0;
  res.forEach(p => { const m = /^P(\d+)$/.exec(p.id || ''); if (m) max = Math.max(max, +m[1]); });
  res.forEach(p => {
    if (!p.id || ids.has(p.id)) { p.id = 'P' + String(++max).padStart(3, '0'); p._idGenere = true; }
    ids.add(p.id);
  });
  if (!res.length) return { erreur: 'Aucune plante avec un nom dans ce fichier.' };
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
