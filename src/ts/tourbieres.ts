/* tourbieres.ts (compilé en js/tourbieres.js) — Onglet « Tourbières »
   Liste des tourbières, fiche avec le suivi photo daté, formulaire.
*/
'use strict';

/* ---------- Tourbières (onglet « Tourbières ») : suivi photo dans le temps ---------- */
const CLE_TOURB = 'lbc.tourbieres.v1';
const CLE_TOURB_AVANT_IMPORT = 'lbc.tourbieres.avant-import';
const COLONNES_TOURB = ['id', 'nom', 'emplacement', 'notes', 'photos'];
let tourbieres: Fiche[] = [];
// Enregistre la liste des tourbières dans le localStorage.
function sauverTourb() {
  try {
    localStorage.setItem(CLE_TOURB, JSON.stringify(tourbieres));
    meta.modifie = Date.now();
    localStorage.setItem(CLE_META, JSON.stringify(meta));
  } catch (e) {
    toast('Enregistrement impossible : stockage du téléphone plein ou bloqué');
  }
}
// Prochain identifiant libre : T001, T002…
function nouvelIdTourb() {
  let max = 0;
  tourbieres.forEach(t => { const m = /^T(\d+)$/.exec(t.id || ''); if (m) max = Math.max(max, +m[1]); });
  return 'T' + String(max + 1).padStart(3, '0');
}
const icoTourb = '<svg viewBox="0 0 24 24"><path d="M3 17.5c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2M5 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1"/><path d="M8 15V7.5M8 10C6.6 9.6 5.7 8.4 5.4 6.8M13 15V5M13 8.5c1.5-.4 2.6-1.6 2.9-3.4M17.5 15v-4.5"/></svg>';
// Date associée à une photo de tourbière.
const dateDePhoto = (t, id) => (t.datesPhotos || {})[id] || '';

// Écran « Tourbières » : liste avec la dernière photo de chacune.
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

// Fiche d'une tourbière : bouton « Ajouter une photo » et grille des photos datées.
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
      <label class="bouton" for="t-photo">${icoAppareil}Ajouter une photo</label>
      <input id="t-photo" type="file" accept="image/*" multiple class="cache-visuel">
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
  // Sans « capture », l'iPhone propose lui-même : Prendre une photo / Photothèque / Fichiers
  $('#t-photo').addEventListener('change', e => ajouter([...e.target.files]));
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

// Formulaire « Nouvelle tourbière » / « Modifier » : nom, emplacement, notes.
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
