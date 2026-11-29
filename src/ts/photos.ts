/* photos.ts (compilé en js/photos.js) — Photos (plantes, semis, tourbières)
   Stockage dans IndexedDB, réduction à 1600 px, miniatures,
   bandeau de photos d'une fiche et visionneuse plein écran.
*/
'use strict';

/* ---------- Photos (IndexedDB : trop lourdes pour le localStorage) ---------- */
/* Chaque plante garde la liste de ses photos dans p.photos (identifiants) ;
   les images elles-mêmes sont dans la base « lbc-photos ». */
let basePhotos: Promise<IDBDatabase> | null = null;
// Ouvre (ou crée) la base de photos « lbc-photos » du navigateur.
function ouvrirPhotos(): Promise<IDBDatabase> {
  if (!basePhotos) basePhotos = new Promise<IDBDatabase>((ok, ko) => {
    const r = indexedDB.open('lbc-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return basePhotos;
}
// Lit, écrit ou efface une photo dans la base.
async function opPhotos<T = unknown>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  const db = await ouvrirPhotos();
  return new Promise<T>((ok, ko) => {
    const tx = db.transaction('photos', mode);
    const req = fn(tx.objectStore('photos'));
    tx.oncomplete = () => ok((req ? req.result : undefined) as T);
    tx.onerror = () => ko(tx.error);
  });
}
const lirePhoto = (id: string) => opPhotos<Blob | undefined>('readonly', s => s.get(id));
const ecrirePhoto = (id: string, blob: Blob) => opPhotos('readwrite', s => s.put(blob, id));
const effacerPhoto = (id: string) => opPhotos('readwrite', s => s.delete(id));
const clesPhotos = () => opPhotos<string[]>('readonly', s => s.getAllKeys());
// Identifiant unique d'une nouvelle photo (ex. « phm1x2y3abcd »).
const nouvelIdPhoto = (): IdPhoto => 'ph' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// Liste des identifiants de photos d'une fiche (plante, semis ou tourbière).
const photosDe = (p: Pick<FicheBase, 'photos'>): IdPhoto[] => Array.isArray(p.photos) ? p.photos : (p.photos ? String(p.photos).split('|').filter(Boolean) : []);

/* Réduit la photo (1600 px de côté au plus, JPEG) pour ménager la place sur le téléphone */
async function reduirePhoto(fichier: Blob, max = 1600, qualite = 0.82): Promise<Blob> {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('image illisible')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    (c.getContext('2d') as CanvasRenderingContext2D).drawImage(img, 0, 0, c.width, c.height);
    // (toBlob ne renvoie null que pour une image vide, ce qui ne peut pas arriver ici)
    return await new Promise<Blob>(ok => c.toBlob(b => ok(b as Blob), 'image/jpeg', qualite));
  } finally { URL.revokeObjectURL(url); }
}

/* Supprime les images qui ne sont plus rattachées à aucune plante (ni à la copie d'avant import) */
async function nettoyerPhotos(): Promise<void> {
  const utiles = new Set<IdPhoto>([...plantes, ...semis, ...tourbieres].flatMap(photosDe));
  for (const cle of [CLE_AVANT_IMPORT, CLE_SEMIS_AVANT_IMPORT, CLE_TOURB_AVANT_IMPORT]) {
    try { JSON.parse(localStorage.getItem(cle) || '[]').forEach((p: Fiche) => photosDe(p).forEach(id => utiles.add(id))); } catch (e) { /* copie illisible */ }
  }
  for (const id of await clesPhotos()) if (!utiles.has(id.replace(/-m$/, ''))) await effacerPhoto(id);
}

// Adresses temporaires des photos affichées, libérées en changeant d'écran.
let urlsPhotos: string[] = [];
function libererUrls(): void { urlsPhotos.forEach(u => URL.revokeObjectURL(u)); urlsPhotos = []; }
// Adresse affichable d'une photo en grand.
async function urlPhoto(id: IdPhoto): Promise<string | null> {
  const b = await lirePhoto(id);
  if (!b) return null;
  const u = URL.createObjectURL(b);
  urlsPhotos.push(u);
  return u;
}

/* Enregistre une photo et sa miniature (160 px) pour la liste */
async function enregistrerPhoto(id: IdPhoto, source: Blob): Promise<void> {
  await ecrirePhoto(id, await reduirePhoto(source, 1600, 0.82));
  await ecrirePhoto(id + '-m', await reduirePhoto(source, 160, 0.75));
}
// Miniatures (160 px) de la liste Collection, gardées en mémoire pour aller vite.
const cacheMinis = new Map<IdPhoto, Promise<string | null>>();
async function urlMini(id: IdPhoto): Promise<string | null> {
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
  return cacheMinis.get(id) as Promise<string | null>;
}
// Charge les miniatures des lignes visibles de la liste.
function remplirMinis(el: ParentNode): void {
  el.querySelectorAll<HTMLElement>('.mini[data-photo]').forEach(async m => {
    const u = await urlMini(m.dataset.photo || '');
    if (u && m.isConnected) m.innerHTML = rendre('miniature', { url: u });
  });
}

/* opts.sauver : fonction d'enregistrement (plantes ou semis) ; opts.dates : photos datées, dans l'ordre chronologique */
// Bandeau de photos d'une fiche (plante ou semis) avec le bouton « Ajouter une photo ».
// Chaque nouvelle photo reçoit automatiquement sa date de prise de vue.
async function rendrePhotos(p: Fiche, opts: OptionsPhotos = {}): Promise<void> {
  const zone = $('#photos');
  if (!zone) return;
  const enreg = opts.sauver || sauver;
  const ids = photosDe(p);
  const dateDe = (id: IdPhoto): string => (p.datesPhotos || {})[id] || '';
  const urls = await Promise.all(ids.map(urlPhoto));
  // (les photos introuvables dans la base sont sautées)
  const vignettes = ids.flatMap((id, i) => !urls[i] ? [] : [opts.dates
    ? { i, url: urls[i], etiquette: `Voir la photo ${i + 1}${dateDe(id) ? ` du ${dateCourte(dateDe(id))}` : ''}`, badge: dateDe(id) ? dateCourte(dateDe(id)) : false }
    : { i, url: urls[i], etiquette: `Voir la photo ${i + 1}${i === 0 ? ', photo principale' : ''}`, badge: i === 0 && ids.length > 1 ? 'principale' : false }]);
  zone.innerHTML = rendre('bande-photos', { vignettes, ajouter: ids.length ? 'Ajouter' : 'Ajouter une photo' });
  zone.querySelectorAll<HTMLElement>('button.vignette').forEach(b => b.addEventListener('click', () => visionneuse(p, Number(b.dataset.i), urls, opts)));
  const choix = $<HTMLInputElement>('#photo-fichier');
  choix.addEventListener('change', async () => {
    const fichiers = [...(choix.files || [])];
    if (!fichiers.length) return;
    toast(fichiers.length > 1 ? `Ajout de ${fichiers.length} photos…` : 'Ajout de la photo…');
    const nouveaux: IdPhoto[] = [];
    for (const f of fichiers) {
      try {
        const id = nouvelIdPhoto();
        await enregistrerPhoto(id, f);
        nouveaux.push(id);
        // Date automatique : date de prise (EXIF), sinon celle du fichier, sinon aujourd'hui
        p.datesPhotos = { ...(p.datesPhotos || {}), [id]: await datePrise(f) };
      } catch (err) { toast(`Photo non ajoutée : ${(err as Error).message}`); }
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

// Photo en plein écran : date en haut, glisser pour passer à la suivante,
// boutons « Supprimer » et « Définir comme principale » (la miniature de la liste).
function visionneuse(p: Fiche, depart: number, urls: (string | null)[], opts: OptionsPhotos = {}): void {
  const enreg = opts.sauver || sauver;
  const dateDe = (id: IdPhoto): string => (p.datesPhotos || {})[id] || '';
  const rerendre = opts.rendre || (() => rendrePhotos(p, opts));
  const ids = photosDe(p);
  const v = document.createElement('div');
  v.className = 'visionneuse';
  v.setAttribute('role', 'dialog');
  v.setAttribute('aria-label', opts.dates ? 'Photos du semis' : 'Photos de la plante');
  v.innerHTML = rendre('visionneuse', {
    photos: ids.map((id, i) => ({ url: urls[i] || '', n: i + 1, nom: nomComplet(p) })),
    dates: !!opts.dates,
  });
  document.body.appendChild(v);
  document.body.classList.add('sans-defilement');
  const d = $('.v-defile', v);
  const courant = () => Math.round(d.scrollLeft / d.clientWidth);
  const majPos = () => {
    const dt = dateDe(ids[courant()]) ? dateCourte(dateDe(ids[courant()])) : '';
    $('#v-pos', v).textContent = [dt, ids.length > 1 ? `${courant() + 1} / ${ids.length}` : ''].filter(Boolean).join(' · ');
    const b = $<HTMLButtonElement>('#v-principale', v);
    const est = courant() === 0;
    b.innerHTML = rendre('bouton-principale', { est });
    b.disabled = est;
  };
  d.scrollLeft = depart * d.clientWidth;
  majPos();
  d.addEventListener('scroll', majPos, { passive: true });
  const fermer = () => { v.remove(); document.body.classList.remove('sans-defilement'); document.removeEventListener('keydown', clavier); };
  const clavier = (e: KeyboardEvent): void => { if (e.key === 'Escape') fermer(); };
  document.addEventListener('keydown', clavier);
  $('#v-fermer', v).addEventListener('click', fermer);
  $('#v-principale', v).addEventListener('click', () => {
    const i = courant();
    if (i === 0) return;
    const l = ids.slice(); const [ph] = l.splice(i, 1); l.unshift(ph);
    p.photos = l;
    enreg();
    fermer(); libererUrls(); rerendre();
    toast('Photo principale choisie : elle apparaît dans la liste');
  });
  const sup = $('#v-suppr', v);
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
