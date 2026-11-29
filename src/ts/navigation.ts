/* navigation.ts (compilé en js/navigation.js) — Passage d'un écran à l'autre
   route() lit l'adresse après le « # » et appelle l'écran demandé ;
   entete() dessine la barre du haut avec le bouton « ‹ Retour ».
*/
'use strict';

/* ---------- Routage : quelle adresse affiche quel écran ---------- */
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

// Appelée à chaque changement d'adresse : met en surbrillance le bon onglet,
// ferme la visionneuse, cache la barre d'onglets pendant une saisie,
// puis appelle la fonction « vue… » de l'écran demandé (voir le tableau en tête de fichier).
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

// Vrai quand un formulaire a des changements non enregistrés : on prévient avant de quitter.
let formModifie = false;
window.addEventListener('beforeunload', e => { if (formModifie) { e.preventDefault(); e.returnValue = ''; } });

// Pastille sur l'onglet Sauvegarde quand une sauvegarde est conseillée.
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

// Petits dessins (SVG) réutilisés dans plusieurs écrans.
const chevron = '<svg class="chevron" viewBox="0 0 9 14" aria-hidden="true"><path d="M1.5 1.5 7 7l-5.5 5.5"/></svg>';
const loupe = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
const separateur = '<div class="separateur" aria-hidden="true"><img src="icons/orn.png" alt=""></div>';

// Barre du haut d'un écran : « ‹ Retour » à gauche, un bouton à droite.
function entete(titre, droite = '', gauche = '<button class="lien-btn" type="button" onclick="retour()">‹ Retour</button>') {
  return `<div class="entete">${gauche}
    <span class="titre">${esc(titre)}</span><span>${droite || '<span style="display:inline-block;width:70px"></span>'}</span></div>`;
}
// Bouton Retour : revient à l'écran précédent, ou à l'écran par défaut.
function retour(defaut = '#/') {
  if (history.length > 1 && document.referrer !== undefined && sessionStorage.getItem('lbc.nav')) history.back();
  else location.hash = defaut;
}
window.retour = retour;
