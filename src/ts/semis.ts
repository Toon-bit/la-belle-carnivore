/* semis.ts (compilé en js/semis.js) — Onglet « Semis »
   Liste des semis, fiche d'un semis, formulaire Nouveau / Modifier.
*/
'use strict';

/* ---------- Semis (onglet « Semis ») ---------- */
/* Un semis : genre, nom, code libre, plusieurs dates de semis, photos datées.
   Les graines de la collection (forme « graines ») deviennent des semis, sans rien perdre :
   tous leurs autres champs sont conservés et ressortent dans l'export. */
const CLE_SEMIS = 'lbc.semis.v1';
const CLE_SEMIS_AVANT_IMPORT = 'lbc.semis.avant-import';
const COLONNES_SEMIS: string[] = ['id', 'genre', 'nom', 'code', 'dates', 'groupe', 'fournisseur', 'canal', 'date_acquisition', 'url', 'titre_fiche',
  'notes', 'infos_completees', 'a_verifier', 'categorie', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'origine_geo', 'temperature', 'exposition', 'arrosage', 'substrat', 'emplacement', 'rusticite_c', 'prix_eur', 'id_plante', 'photos'];
let semis: Semis[] = [];

// Enregistre la liste des semis dans le localStorage.
function sauverSemis(): void {
  try {
    localStorage.setItem(CLE_SEMIS, JSON.stringify(semis));
    meta.modifie = Date.now();
    localStorage.setItem(CLE_META, JSON.stringify(meta));
  } catch (e) {
    toast('Enregistrement impossible : stockage du téléphone plein ou bloqué');
  }
}
// Dates de semis d'un semis, sans doublon et dans l'ordre.
const datesDe = (s: Pick<Semis, 'dates'>): string[] => [...new Set((Array.isArray(s.dates) ? s.dates : String(s.dates || '').split('|')).map(d => String(d).trim()).filter(Boolean))].sort();
const derniereDate = (s: Semis): string => datesDe(s).slice(-1)[0] || '';
// Prochain identifiant libre : S001, S002…
function nouvelIdSemis(liste: Semis[] = semis): string {
  let max = 0;
  liste.forEach(s => { const m = /^S(\d+)$/.exec(s.id || ''); if (m) max = Math.max(max, +m[1]); });
  return 'S' + String(max + 1).padStart(3, '0');
}

/* Déplace les plantes « graines » vers les semis. Une graine déjà déplacée (même id_plante) est mise à jour, pas dupliquée. */
function integrerGraines(listePlantes: Plante[], listeSemis: Semis[]): { plantes: Plante[]; semis: Semis[]; n: number } {
  const restent: Plante[] = [], sem = listeSemis.slice();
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
      const s: Semis = { ...champs, id: nouvelIdSemis(sem), code: '', dates: date_semis ? [date_semis] : [] };
      if (!_idGenere && id) s.id_plante = id;
      if (photos) s.photos = photosDe({ photos });
      sem.push(s);
    }
  }
  return { plantes: restent, semis: sem, n };
}

// Écran « Semis » : liste des semis, la plus récente date de semis en premier.
function vueSemis(): void {
  const v = $('#view');
  v.innerHTML = rendre('semis', { nombre: semis.length, q: ui.qs });
  const maj = () => {
    const q = normTexte(ui.qs).trim();
    const l = semis.filter(s => !q || normTexte([nomComplet(s), s.code, s.fournisseur, s.notes].join(' ')).includes(q))
      .sort((a, b) => derniereDate(b).localeCompare(derniereDate(a)) || coll.compare(nomComplet(a), nomComplet(b)));
    if (!l.length) {
      $('#liste').innerHTML = rendre('message-vide', { message: semis.length ? 'Aucun semis ne correspond.' : 'Aucun semis pour l’instant. Touchez + pour en ajouter un.' });
      return;
    }
    $('#liste').innerHTML = rendre('semis-liste', { semis: l.map(s => {
      const d = datesDe(s), ph = photosDe(s);
      return {
        lien: encodeURIComponent(s.id),
        photo: ph.length ? ph[ph.length - 1] : false,
        nom: nomHTML(s.genre, s.nom),
        code: s.code || false,
        quand: d.length > 1 ? `${d.length} semis · dernier le ${dateCourte(d[d.length - 1])}` : d.length ? `semé le ${dateCourte(d[0])}` : 'pas encore semé',
      };
    }) });
    remplirMinis($('#liste'));
  };
  maj();
  const champQ = $<HTMLInputElement>('#q');
  champQ.addEventListener('input', () => { ui.qs = champQ.value; maj(); });
}

// Fiche d'un semis : code, dates de semis, achat, notes et photos datées.
function vueFicheSemis(id: string): void {
  const s = semis.find(x => x.id === id);
  const v = $('#view');
  if (!s) { v.innerHTML = rendre('introuvable', { titre: 'Semis introuvable', message: 'Ce semis n’existe plus.' }); return; }
  const d = datesDe(s);
  const AUTRES: [string, string][] = [['groupe', 'Espèce ou groupe'], ['fournisseur', 'Fournisseur'], ['canal', 'Canal d’achat'], ['date_acquisition', 'Date d’achat'],
    ['url', 'Lien vendeur'], ['notes', 'Notes']];
  const autres = AUTRES.filter(([k]) => s[k] && String(s[k]).trim())
    .map(([k, l]) => ({ label: l, valeur: formatValeur(k, String(s[k])) }));
  v.innerHTML = rendre('fiche-semis', {
    titre: '', modifier: `#/semis/${encodeURIComponent(s.id)}/modifier`, droite: true,
    nom: nomHTML(s.genre, s.nom),
    sousTitre: s.code || 'semis',
    aVerifier: s.a_verifier || false,
    aDates: d.length > 0,
    dates: d.map((x, i) => ({ date: formatValeur('date_semis', x), rang: d.length > 1 ? i + 1 : false, suffixe: i ? 'e' : 'er' })),
    aujourdhui: auj(),
    aAutres: autres.length > 0,
    autres,
    id: s.id,
  });
  $('#ajout-date').addEventListener('submit', e => {
    e.preventDefault();
    const val = $<HTMLInputElement>('#nouvelle-date').value;
    if (!val) return;
    if (datesDe(s).includes(val)) { toast('Cette date est déjà notée'); return; }
    s.dates = datesDe({ dates: [...datesDe(s), val] });
    sauverSemis();
    toast(`Semis du ${dateCourte(val)} ajouté`);
    vueFicheSemis(id);
  });
  rendrePhotos(s, { sauver: sauverSemis, dates: true }).catch(() => { $('#photos').innerHTML = rendre('photos-indisponibles'); });
}

// Formulaire « Nouveau semis » / « Modifier » : genre, nom, code, plusieurs dates,
// fournisseur, canal et date d'achat, notes. Enregistrer ramène à la liste.
function vueEditionSemis(id: string | null): void {
  const existant = id ? semis.find(x => x.id === id) : null;
  const v = $('#view');
  if (id && !existant) { v.innerHTML = rendre('introuvable', { titre: 'Semis introuvable', message: 'Ce semis n’existe plus.' }); return; }
  // Brouillon du semis (le nom n'est pas encore saisi pour un nouveau semis)
  const s: Partial<Semis> = existant ? { ...existant } : { dates: [auj()] };
  const genres = [...new Set([...GENRES_PRINCIPAUX, ...plantes.map(p => p.genre), ...semis.map(x => x.genre)].filter((g): g is string => !!g))].sort(coll.compare);
  const fournisseurs = [...new Set([...plantes, ...semis].map(x => x.fournisseur).filter((f): f is string => !!f))].sort(coll.compare);
  const ligneDate = (val: string): string => rendre('ligne-date', { valeur: val });
  v.innerHTML = rendre('edition-semis', {
    titre: existant ? 'Modifier' : 'Nouveau semis', annuler: true, enregistrer: 'form-semis', droite: true,
    genre: s.genre || '', nom: s.nom || '', code: s.code || '', fournisseur: s.fournisseur || '', canal: s.canal || '',
    dateAchat: s.date_acquisition || '', notes: s.notes || '',
    genres, fournisseurs, canaux: valeursConnues('canal'),
    dates: (datesDe(s).length ? datesDe(s) : ['']).map(x => ({ valeur: x })),
    existant: !!existant,
  });
  const form = $<HTMLFormElement>('#form-semis');
  formModifie = false;
  form.addEventListener('input', () => { formModifie = true; });
  form.addEventListener('change', () => { formModifie = true; });
  const brancherRetirer = () => form.querySelectorAll<HTMLElement>('.retirer').forEach(b => { b.onclick = () => { b.parentElement?.remove(); formModifie = true; }; });
  brancherRetirer();
  $('#plus-date').addEventListener('click', () => {
    $('#dates').insertAdjacentHTML('beforeend', ligneDate(auj()));
    brancherRetirer();
    formModifie = true;
    $('#dates').lastElementChild?.querySelector('input')?.focus();
  });
  $('#annuler').addEventListener('click', () => {
    if (formModifie && !confirm(existant ? 'Abandonner les modifications de ce semis ?' : 'Abandonner ce nouveau semis ?')) return;
    formModifie = false;
    retour(existant ? `#/semis/${encodeURIComponent(existant.id)}` : '#/semis');
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const val = (k: string): string => ((form.elements.namedItem(k) as HTMLInputElement).value || '').trim();
    if (!val('nom')) { $('#err-s-nom').classList.remove('cache'); $('#s-nom').focus(); return; }
    // (le nom vient d'être vérifié, l'identifiant est ajouté plus bas pour un nouveau semis)
    const donnees = { ...s } as Semis;
    for (const k of ['genre', 'nom', 'code', 'fournisseur', 'canal', 'date_acquisition', 'notes']) { if (val(k)) donnees[k] = val(k); else delete donnees[k]; }
    donnees.dates = datesDe({ dates: [...form.querySelectorAll<HTMLInputElement>('input[name="date"]')].map(i => i.value) });
    if (existant) semis[semis.indexOf(existant)] = donnees;
    else { donnees.id = nouvelIdSemis(); semis.push(donnees); }
    formModifie = false;
    sauverSemis();
    toast(existant ? 'Semis enregistré' : 'Semis ajouté');
    revenirA('#/semis');
  });
  const sup = $('#supprimer');
  if (sup && existant) sup.addEventListener('click', () => {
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
