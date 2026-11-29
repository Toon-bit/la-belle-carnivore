/* tourbieres.ts (compilé en js/tourbieres.js) — Onglet « Tourbières »
   Liste des tourbières, fiche avec le suivi photo daté, formulaire.
*/
'use strict';

/* ---------- Tourbières (onglet « Tourbières ») : suivi photo dans le temps ---------- */
const CLE_TOURB = 'lbc.tourbieres.v1';
const CLE_TOURB_AVANT_IMPORT = 'lbc.tourbieres.avant-import';
const COLONNES_TOURB: string[] = ['id', 'nom', 'emplacement', 'notes', 'photos'];
let tourbieres: Tourbiere[] = [];
// Enregistre la liste des tourbières dans le localStorage.
function sauverTourb(): void {
  try {
    localStorage.setItem(CLE_TOURB, JSON.stringify(tourbieres));
    meta.modifie = Date.now();
    localStorage.setItem(CLE_META, JSON.stringify(meta));
  } catch (e) {
    toast('Enregistrement impossible : stockage du téléphone plein ou bloqué');
  }
}
// Prochain identifiant libre : T001, T002…
function nouvelIdTourb(): string {
  let max = 0;
  tourbieres.forEach(t => { const m = /^T(\d+)$/.exec(t.id || ''); if (m) max = Math.max(max, +m[1]); });
  return 'T' + String(max + 1).padStart(3, '0');
}
// Date associée à une photo de tourbière.
const dateDePhoto = (t: Tourbiere, id: IdPhoto): string => (t.datesPhotos || {})[id] || '';

// Écran « Tourbières » : liste avec la dernière photo de chacune.
function vueTourbieres(): void {
  const v = $('#view');
  const l = tourbieres.slice().sort((a, b) => {
    const da = photosDe(a).map(id => dateDePhoto(a, id)).sort().pop() || '', db = photosDe(b).map(id => dateDePhoto(b, id)).sort().pop() || '';
    return db.localeCompare(da) || coll.compare(a.nom, b.nom);
  });
  v.innerHTML = rendre('tourbieres', {
    nombre: `${tourbieres.length} tourbière${tourbieres.length > 1 ? 's' : ''}`,
    aListe: l.length > 0,
    liste: l.map(t => {
      const ph = photosDe(t);
      const derniere = ph[ph.length - 1];
      const quand = ph.length ? `${ph.length} photo${ph.length > 1 ? 's' : ''}${dateDePhoto(t, derniere) ? ` · dernière le ${dateCourte(dateDePhoto(t, derniere))}` : ''}` : 'pas encore de photo';
      return { lien: encodeURIComponent(t.id), photo: derniere || false, nom: t.nom, sous: [t.emplacement || '', quand].filter(Boolean).join(' · ') };
    }),
  });
  remplirMinis(v);
}

// Fiche d'une tourbière : bouton « Ajouter une photo » et grille des photos datées.
function vueFicheTourb(id: string): void {
  const t = tourbieres.find(x => x.id === id);
  const v = $('#view');
  if (!t) { v.innerHTML = rendre('introuvable', { titre: 'Tourbière introuvable', message: 'Cette tourbière n’existe plus.' }); return; }
  const ph = photosDe(t);
  const premiere = ph.length ? dateDePhoto(t, ph[0]) : '';
  v.innerHTML = rendre('fiche-tourbiere', {
    titre: '', modifier: `#/tourbieres/${encodeURIComponent(t.id)}/modifier`, droite: true,
    nom: t.nom,
    sousTitre: ph.length ? `${ph.length} photo${ph.length > 1 ? 's' : ''}${premiere ? ` depuis le ${dateCourte(premiere)}` : ''}` : 'tourbière',
    aNotes: !!(t.emplacement || t.notes),
    emplacement: t.emplacement || false,
    notes: t.notes || false,
  });
  const ajouter = async (fichiers: File[]): Promise<void> => {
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
      } catch (err) { toast(`Photo non ajoutée : ${(err as Error).message}`); }
    }
    if (!n) return;
    photosDe(t).sort((a, b) => dateDePhoto(t, a).localeCompare(dateDePhoto(t, b)));
    sauverTourb();
    libererUrls();
    vueFicheTourb(id);
    toast(n > 1 ? `${n} photos ajoutées` : 'Photo ajoutée');
  };
  // Sans « capture », l'iPhone propose lui-même : Prendre une photo / Photothèque / Fichiers
  const choix = $<HTMLInputElement>('#t-photo');
  choix.addEventListener('change', () => ajouter([...(choix.files || [])]));
  rendreSuivi(t).catch(() => { $('#suivi').innerHTML = rendre('photos-indisponibles'); });
}

/* Photos de la plus récente à la plus ancienne, chacune avec sa date */
async function rendreSuivi(t: Tourbiere): Promise<void> {
  const zone = $('#suivi');
  if (!zone) return;
  const ids = photosDe(t);
  if (!ids.length) { zone.innerHTML = rendre('suivi-vide'); return; }
  const urls = await Promise.all(ids.map(urlPhoto));
  const ordre = ids.map((id, i) => i).reverse();
  const photos = ordre.filter(i => urls[i]).map(i => {
    const d = dateDePhoto(t, ids[i]);
    return { i, url: urls[i], date: d ? dateCourte(d) : false };
  });
  zone.innerHTML = rendre('suivi-photos', { photos });
  const opts: OptionsPhotos = { sauver: sauverTourb, dates: true, rendre: () => vueFicheTourb(t.id) };
  zone.querySelectorAll<HTMLElement>('button.vignette').forEach(b => b.addEventListener('click', () => visionneuse(t, Number(b.dataset.i), urls, opts)));
}

// Formulaire « Nouvelle tourbière » / « Modifier » : nom, emplacement, notes.
function vueEditionTourb(id: string | null): void {
  const existante = id ? tourbieres.find(x => x.id === id) : null;
  const v = $('#view');
  if (id && !existante) { v.innerHTML = rendre('introuvable', { titre: 'Tourbière introuvable', message: 'Cette tourbière n’existe plus.' }); return; }
  // Brouillon de la tourbière (le nom n'est pas encore saisi pour une nouvelle)
  const t: Partial<Tourbiere> = existante ? { ...existante } : {};
  v.innerHTML = rendre('edition-tourbiere', {
    titre: existante ? 'Modifier' : 'Nouvelle tourbière', annuler: true, enregistrer: 'form-tourb', droite: true,
    nom: t.nom || '', emplacement: t.emplacement || '', notes: t.notes || '',
    existante: !!existante,
  });
  const form = $<HTMLFormElement>('#form-tourb');
  formModifie = false;
  form.addEventListener('input', () => { formModifie = true; });
  $('#annuler').addEventListener('click', () => {
    if (formModifie && !confirm('Abandonner les modifications ?')) return;
    formModifie = false;
    retour(existante ? `#/tourbieres/${encodeURIComponent(existante.id)}` : '#/tourbieres');
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const val = (k: string): string => ((form.elements.namedItem(k) as HTMLInputElement).value || '').trim();
    if (!val('nom')) { $('#err-t-nom').classList.remove('cache'); $('#t-nom').focus(); return; }
    // (le nom vient d'être vérifié, l'identifiant est ajouté plus bas pour une nouvelle)
    const donnees = { ...t } as Tourbiere;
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
  if (sup && existante) sup.addEventListener('click', () => {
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
