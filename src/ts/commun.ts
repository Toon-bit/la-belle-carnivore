/* =====================================================================
   La Belle Carnivore — src/ts/commun.ts, compilé en js/commun.js (socle commun à toute l'app)
   =====================================================================

   Comment ça marche, en bref
   --------------------------
   • index.html contient le cadre fixe : la zone #view (où chaque écran est
     dessiné) et la barre d'onglets en bas. Tout le reste est fabriqué par js/.
   • La navigation passe par l'adresse après le « # » (ex. #/plante/P012).
     Quand elle change, route() choisit la fonction « vue… » à appeler,
     qui remplit #view avec le HTML de l'écran.
   • Les données restent sur le téléphone :
       - localStorage  → plantes, semis, tourbières (texte JSON) ;
       - IndexedDB     → les photos (trop lourdes pour le localStorage).
   • data/*.json sont les données de départ (collection, registre ICPS,
     conseils de culture), lues au premier lancement ou à la demande.

   Plan des fichiers (chargés dans cet ordre par index.html)
   ---------------------------------------------------------
   Les sources sont écrites en TypeScript dans src/ts/*.ts ; la compilation
   (npm run build, faite automatiquement par GitHub à chaque envoi) produit
   les fichiers js/*.js ci-dessous, ceux que charge le téléphone.
   src/ts/modeles/*.d.ts décrivent la forme des données (Plante, Semis,
   Tourbiere, Cultivar, réglages…) : la compilation refuse tout code qui ne
   les respecte pas (typage strict, voir tsconfig.json).
     js/commun.js ....... CE FICHIER : réglages fixes (champs des fiches,
                          colonnes CSV), données en mémoire, outils, dates,
                          lecture / écriture de la collection sur le téléphone
     js/navigation.js ... route() : adresse → écran ; barre du haut et Retour
     js/photos.js ....... photos : stockage, réduction, miniatures, visionneuse
     js/collection.js ... onglet Collection : liste, fiche plante, formulaire
     js/semis.js ........ onglet Semis : liste, fiche, formulaire
     js/tourbieres.js ... onglet Tourbières : liste, suivi photo daté, formulaire
     js/registre.js ..... onglet Registre : cultivars ICPS
     js/sauvegarde.js ... onglet Sauvegarde : export / import, zip, CSV
     js/demarrage.js .... lance l'app (toujours en dernier)
   Les fichiers partagent leurs fonctions : une fonction écrite dans
   commun.js est utilisable dans tous les autres.

   Correspondance écran → adresse → fonction
   -----------------------------------------
     Collection (liste)        #/                         vueCollection()
     Fiche plante              #/plante/ID                vueFiche(id)
     Modifier une plante       #/plante/ID/modifier       vueEdition(id)
     Ajouter une plante        #/nouvelle                 vueEdition(null)
     Semis (liste)             #/semis                    vueSemis()
     Fiche semis               #/semis/ID                 vueFicheSemis(id)
     Ajouter / modifier semis  #/semis/nouveau, …/modifier vueEditionSemis()
     Tourbières (liste)        #/tourbieres               vueTourbieres()
     Fiche tourbière           #/tourbieres/ID            vueFicheTourb(id)
     Ajouter / modifier        #/tourbieres/nouvelle, …   vueEditionTourb()
     Registre ICPS             #/registre                 vueRegistre()
     Fiche cultivar ICPS       #/registre/N               vueCultivar(n)
     Sauvegarde                #/reglages                 vueReglages()

   Le style est écrit en SCSS dans src/scss/ : style.scss (commun) et un
   fichier par onglet, compilés en style.css et css/*.css. La mise en cache
   hors connexion est dans public/sw.js.
   ===================================================================== */
'use strict';

/* ---------- Réglages et listes fixes ---------- */
// Numéro affiché dans l'onglet Sauvegarde. Ne pas le modifier ici : la compilation
// remplace __VERSION__ par le champ « version » de package.json (voir scripts/build.mjs).
const VERSION = '__VERSION__';
// Noms des « tiroirs » du localStorage où sont rangées les données.
const CLE_PLANTES = 'lbc.plantes.v1';
const CLE_META = 'lbc.meta.v1';
const CLE_AVANT_IMPORT = 'lbc.plantes.avant-import';
// Genres qui ont leurs propres puces de filtre et leurs conseils de culture.
const GENRES_PRINCIPAUX: string[] = ['Sarracenia', 'Drosera', 'Pinguicula', 'Dionaea'];
// Statuts possibles du rapprochement entre une plante et le registre ICPS.
const STATUTS_ICPS: string[] = ['enregistré', 'probable', 'à vérifier', 'non vérifié', 'non trouvé', 'non enregistré', 'sans objet'];

/* Champs de la fiche, dans l'ordre d'affichage et d'édition.
   Les clés sont celles du fichier collection.csv (et de l'export). */
const SECTIONS: Section[] = [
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
// Liste à plat de tous les champs (sans les titres de sections).
const CHAMPS = SECTIONS.flatMap(s => s.champs);
// Colonnes du fichier collection.csv, dans l'ordre (export et import).
const COLONNES_CSV: string[] = ['id', 'categorie', 'genre', 'nom', 'groupe', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'forme', 'fournisseur', 'canal', 'date_acquisition', 'date_semis', 'prix_eur', 'emplacement', 'rusticite_c', 'origine_geo',
  'temperature', 'exposition', 'arrosage', 'substrat', 'url', 'titre_fiche', 'notes', 'infos_completees', 'a_verifier', 'photos'];

const MOIS: string[] = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
// Périodes d'obtention des cultivars (registre ICPS).
const PERIODES: Periode[] = [
  { k: 'av1990', label: 'Avant 1990', t: a => a < 1990 },
  { k: '1990', label: '1990 à 1999', t: a => a >= 1990 && a < 2000 },
  { k: '2000', label: '2000 à 2009', t: a => a >= 2000 && a < 2010 },
  { k: '2010', label: '2010 à 2019', t: a => a >= 2010 && a < 2020 },
  { k: '2020', label: '2020 et après', t: a => a >= 2020 },
];


/* ---------- État : les données gardées en mémoire pendant que l'app est ouverte ---------- */
let plantes: Plante[] = [];
let meta: Meta = {};
let registre: Cultivar[] | null = null;     // chargé à la demande
let conseils: ConseilGenre[] = [];
// Préférences d'affichage : recherche, filtres, position de défilement de chaque écran.
const ui: EtatAffichage = {
  q: '', genre: 'Tous', qs: '',
  r: { q: '', genre: 'Tous', possede: 'tous', auteur: '', periode: '', tri: 'nom' },
  defilement: {},
};
// Écran affiché juste avant (pour retrouver sa position de défilement).
let routePrecedente = '';

/* ---------- Outils : petites fonctions utilisées partout ---------- */
// Premier élément qui correspond au sélecteur (le type précise lequel : $<HTMLInputElement>(…)).
// L'élément est supposé présent : chaque écran ne cherche que ce qu'il vient de dessiner.
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document): T => el.querySelector(s) as T;
// Neutralise les caractères spéciaux avant d'insérer un texte dans la page (sécurité).
const ENTITES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, c => ENTITES[c]);
// Versions simplifiées d'un texte (sans accents ni majuscules) pour comparer et chercher.
const norm = (s: unknown): string => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const normTexte = (s: unknown): string => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Tri alphabétique à la française (é rangé avec e, 2 avant 10).
const coll = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
const nomComplet = (p: { genre?: string; nom: string }): string => [p.genre, p.nom].filter(Boolean).join(' ');
const auj = (): string => new Date().toISOString().slice(0, 10);

// Petit message en bas de l'écran, avec un bouton facultatif (ex. « Annuler »).
// Minuteur qui fait disparaître le message temporaire
let minuteurToast: ReturnType<typeof setTimeout> | undefined;
function toast(msg: string, action?: ActionToast) {
  const t = $<HTMLElement>('#toast');
  t.textContent = msg;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action.label;
    b.addEventListener('click', () => { t.classList.remove('visible'); action.fn(); });
    t.appendChild(b);
  }
  t.classList.add('visible');
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => t.classList.remove('visible'), action ? 6000 : 2600);
}

/* ---------- Modèles HTML : le HTML des écrans est dans src/html/, pas ici ----------
   Chaque fichier src/html/*.html contient des blocs <template id="nom">…</template>.
   À la compilation, scripts/build.mjs les recopie dans index.html sous forme de
   <script type="text/x-modele" id="m-nom">, que rendre() lit et remplit.

   Dans un modèle :
     {{cle}}               valeur de « cle », caractères spéciaux neutralisés
     {{{cle}}}             valeur insérée telle quelle (morceau déjà rendu par rendre())
     {{#cle}} … {{/cle}}   bloc affiché si « cle » est vraie ; répété pour chaque
                           élément si « cle » est une liste (l'élément devient le contexte)
     {{^cle}} … {{/cle}}   bloc affiché si « cle » est fausse ou une liste vide
     {{>nom}}              insère un autre modèle (icônes, morceaux communs)
     {{.}}                 l'élément courant d'une liste de textes
   Une clé introuvable dans l'élément courant est cherchée dans les niveaux au-dessus. */
/** Morceau d'un modèle analysé : texte fixe, ou valeur / bloc / modèle inséré */
type NoeudModele = string | BlocModele;
interface BlocModele {
  /** « texte », « brut », « > » (autre modèle), « # » (bloc) ou « ^ » (bloc inverse) */
  type: string;
  cle: string;
  enfants: NoeudModele[];
}
const modelesAnalyses = new Map<string, NoeudModele[]>();
// Découpe le texte d'un modèle en morceaux (texte fixe, valeurs, blocs).
function analyserModele(nom: string): NoeudModele[] {
  const dejaVu = modelesAnalyses.get(nom);
  if (dejaVu) return dejaVu;
  const el = document.getElementById('m-' + nom);
  if (!el) throw new Error(`modèle HTML introuvable : ${nom}`);
  const texte = el.textContent || '';
  const racine: NoeudModele[] = [];
  const pile: { cle: string | null; enfants: NoeudModele[] }[] = [{ cle: null, enfants: racine }];
  const motif = /\{\{(\{)?\s*([#^\/>]?)\s*([\w.-]+)\s*\}?\}\}/g;
  let pos = 0, m: RegExpExecArray | null;
  while ((m = motif.exec(texte))) {
    const enfants = pile[pile.length - 1].enfants;
    if (m.index > pos) enfants.push(texte.slice(pos, m.index));
    pos = motif.lastIndex;
    const [, triple, signe, cle] = m;
    if (signe === '#' || signe === '^') { const bloc: BlocModele = { type: signe, cle, enfants: [] }; enfants.push(bloc); pile.push(bloc); }
    else if (signe === '/') { if (pile.pop()?.cle !== cle) throw new Error(`modèle ${nom} : {{/${cle}}} ne ferme pas le bon bloc`); }
    else enfants.push({ type: signe === '>' ? '>' : triple ? 'brut' : 'texte', cle, enfants: [] });
  }
  if (pos < texte.length) pile[pile.length - 1].enfants.push(texte.slice(pos));
  if (pile.length > 1) throw new Error(`modèle ${nom} : bloc {{#${pile[pile.length - 1].cle}}} non fermé`);
  modelesAnalyses.set(nom, racine);
  return racine;
}
// Cherche une valeur dans le contexte courant, puis dans les niveaux au-dessus.
function valeurModele(cle: string, contextes: unknown[]): unknown {
  if (cle === '.') return contextes[contextes.length - 1];
  const [tete, ...suite] = cle.split('.');
  for (let i = contextes.length - 1; i >= 0; i--) {
    const c = contextes[i];
    if (c !== null && typeof c === 'object' && tete in c)
      return suite.reduce<unknown>((o, k) => (o == null ? undefined : (o as DonneesModele)[k]), (c as DonneesModele)[tete]);
  }
  return undefined;
}
const vraiModele = (v: unknown): boolean => Array.isArray(v) ? v.length > 0 : !!v;
function produireModele(noeuds: NoeudModele[], contextes: unknown[]): string {
  let html = '';
  for (const n of noeuds) {
    if (typeof n === 'string') { html += n; continue; }
    if (n.type === '>') { html += produireModele(analyserModele(n.cle), contextes); continue; }
    const v = valeurModele(n.cle, contextes);
    if (n.type === 'texte') html += v == null || v === false ? '' : esc(v);
    else if (n.type === 'brut') html += v == null || v === false ? '' : String(v);
    else if (n.type === '^') { if (!vraiModele(v)) html += produireModele(n.enfants, contextes); }
    else if (Array.isArray(v)) for (const el of v) html += produireModele(n.enfants, [...contextes, el]);
    else if (v) html += produireModele(n.enfants, [...contextes, v]);
  }
  return html;
}
// Renvoie le HTML du modèle « nom » rempli avec « donnees ».
function rendre(nom: string, donnees: object = {}): string {
  return produireModele(analyserModele(nom), [donnees]);
}

/* Nom botanique : genre et épithète en italique, le reste (cultivar, codes) en romain */
// (modèles « nom-botanique » et « nom-cultivar » de src/html/commun.html)
function nomHTML(genre: string | undefined, nom: string | undefined): string {
  const m = String(nom || '').match(/^([a-zé]+)(\b.*)$/s);
  const epithete = m && !['x', 'sp', 'ssp', 'spp', 'var', 'subsp', 'f'].includes(m[1]);
  return rendre('nom-botanique', {
    genre: genre || false,
    epithete: m && epithete ? m[1] : false,
    reste: m && epithete ? m[2] : '',
    nom: nom || '',
  }).trim();
}
function cultivarHTML(e: { genre: string; cultivar: string }): string { return rendre('nom-cultivar', e); }

// Met en forme la valeur d'un champ pour l'affichage sur la fiche.
function formatValeur(k: string, v: string): string {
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
    return /^https?:\/\//i.test(v) ? rendre('lien-externe', { href: v, texte: hote }) : esc(v);
  }
  return esc(v);
}

// Groupe utilisé par les puces de filtre de la Collection.
function groupeFiltre(p: Plante): string {
  if (p.categorie === 'accompagnement') return 'Accompagnement';
  return p.genre && GENRES_PRINCIPAUX.includes(p.genre) ? p.genre : 'Divers';
}

/* Dates (utilisées par les photos, les semis et les tourbières) */
const deux = (n: number): string => String(n).padStart(2, '0');
// Transforme un horodatage en date « AAAA-MM-JJ » (heure du téléphone).
const dateLocale = (t: number): string => { const d = new Date(t); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`; };
// Date de prise de vue lue dans l'EXIF du JPEG d'origine (DateTimeOriginal, sinon DateTime).
// Le redimensionnement efface ces métadonnées : il faut donc la lire avant.
/** Une entrée d'un répertoire EXIF (IFD) */
interface EntreeExif { type: number; nb: number; val: number }
async function dateExif(f: Blob): Promise<string> {
  try {
    const b = new DataView(await f.slice(0, 262144).arrayBuffer());
    if (b.getUint16(0) !== 0xFFD8) return '';
    let o = 2;
    while (o + 4 < b.byteLength) {
      const m = b.getUint16(o), l = b.getUint16(o + 2);
      if (m === 0xFFE1 && b.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = b.getUint16(t) === 0x4949;
        const u16 = (x: number): number => b.getUint16(t + x, le), u32 = (x: number): number => b.getUint32(t + x, le);
        const lire = (ifd: number): Record<number, EntreeExif> => { const r: Record<number, EntreeExif> = {}; const n = u16(ifd);
          for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; r[u16(e)] = { type: u16(e + 2), nb: u32(e + 4), val: u32(e + 8) }; } return r; };
        const texte = (e: EntreeExif): string => { let x = ''; for (let i = 0; i < e.nb - 1; i++) x += String.fromCharCode(b.getUint8(t + e.val + i)); return x; };
        const ifd0 = lire(u32(4));
        const exif: Record<number, EntreeExif> = ifd0[0x8769] ? lire(ifd0[0x8769].val) : {};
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
const datePrise = async (f: File): Promise<string> => (await dateExif(f)) || dateLocale(f.lastModified || Date.now());
// Date lisible : « 2026-05-14 » devient « 14 mai 2026 ».
const dateCourte = (d: string | undefined): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : esc(d || '');
};

/* ---------- Stockage : lire et écrire la collection sur le téléphone ---------- */
// Enregistre toutes les plantes dans le localStorage (appelée après chaque modification).
function sauver(): void {
  try {
    localStorage.setItem(CLE_PLANTES, JSON.stringify(plantes));
    meta.modifie = Date.now();
    localStorage.setItem(CLE_META, JSON.stringify(meta));
  } catch (e) {
    toast('Enregistrement impossible : stockage du téléphone plein ou bloqué');
  }
}
function sauverMeta(): void { localStorage.setItem(CLE_META, JSON.stringify(meta)); }

// Au lancement : reprend les données du téléphone, ou à défaut celles de data/collection.json.
// Charge aussi les conseils de culture, les semis et les tourbières.
async function charger(): Promise<void> {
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
  fetch('data/conseils.json').then(r => r.json()).then((c: ConseilGenre[]) => { conseils = c; }).catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

// Message d'erreur clair quand un fichier de données ne peut pas être lu.
function messageDonnees(quoi: string, err: unknown): string {
  return location.protocol === 'file:'
    ? rendre('alerte-fichier-local', { quoi })
    : rendre('alerte-donnees', { quoi, message: err instanceof Error && err.message || 'erreur inconnue' });
}

// Charge le registre ICPS (gros fichier) seulement quand on en a besoin.
async function chargerRegistre(): Promise<Cultivar[]> {
  if (!registre) {
    const r = await fetch('data/registre.json');
    if (!r.ok) throw new Error(`fichier introuvable (${r.status})`);
    const bruts: CultivarBrut[] = await r.json();
    registre = bruts.map((e, i): Cultivar => Object.assign(e, {
      i,
      n: parseInt(e.annee || '', 10) || null,
      cle: norm(e.genre + e.cultivar),
      cleCourte: norm(e.cultivar),
      recherche: normTexte([e.genre, e.cultivar, e.commentaire, e.auteur].join(' ')),
    }));
  }
  return registre;
}

/* Possession : une plante possède un cultivar si son nom ICPS correspond (sans accents, majuscules ni ponctuation) */
function indexPossession(): IndexPossession {
  const idx: IndexPossession = new Map();
  for (const p of plantes) {
    if (!p.icps_nom) continue;
    const a = norm(p.icps_nom);
    for (const cle of [a, norm((p.genre || '') + p.icps_nom)]) {
      const liste = idx.get(cle) || [];
      if (!idx.has(cle)) idx.set(cle, liste);
      if (!liste.includes(p)) liste.push(p);
    }
  }
  return idx;
}
function plantesDuCultivar(e: Cultivar, idx: IndexPossession): Plante[] { return idx.get(e.cle) || []; }
// Retrouve l'entrée du registre qui correspond à une plante de la collection.
function cultivarDePlante(p: Plante): Cultivar | null {
  if (!registre || !p.icps_nom) return null;
  const a = norm(p.icps_nom), b = norm((p.genre || '') + p.icps_nom);
  return registre.find(e => e.cle === a || e.cle === b) || null;
}
