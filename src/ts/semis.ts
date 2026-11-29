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
const COLONNES_SEMIS = ['id', 'genre', 'nom', 'code', 'dates', 'groupe', 'fournisseur', 'canal', 'date_acquisition', 'url', 'titre_fiche',
  'notes', 'infos_completees', 'a_verifier', 'categorie', 'icps_statut', 'icps_nom', 'icps_obtenteur', 'icps_annee', 'icps_remarque',
  'origine_geo', 'temperature', 'exposition', 'arrosage', 'substrat', 'emplacement', 'rusticite_c', 'prix_eur', 'id_plante', 'photos'];
let semis: Fiche[] = [];

// Enregistre la liste des semis dans le localStorage.
function sauverSemis() {
  try {
    localStorage.setItem(CLE_SEMIS, JSON.stringify(semis));
    meta.modifie = Date.now();
    localStorage.setItem(CLE_META, JSON.stringify(meta));
  } catch (e) {
    toast('Enregistrement impossible : stockage du téléphone plein ou bloqué');
  }
}
// Dates de semis d'un semis, sans doublon et dans l'ordre.
const datesDe = (s: Fiche): string[] => [...new Set((Array.isArray(s.dates) ? s.dates : String(s.dates || '').split('|')).map(d => String(d).trim()).filter(Boolean))].sort();
const derniereDate = s => datesDe(s).slice(-1)[0] || '';
// Prochain identifiant libre : S001, S002…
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

// Écran « Semis » : liste des semis, la plus récente date de semis en premier.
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

// Fiche d'un semis : code, dates de semis, achat, notes et photos datées.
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

// Formulaire « Nouveau semis » / « Modifier » : genre, nom, code, plusieurs dates,
// fournisseur, canal et date d'achat, notes. Enregistrer ramène à la liste.
function vueEditionSemis(id) {
  const existant = id ? semis.find(x => x.id === id) : null;
  const v = $('#view');
  if (id && !existant) { v.innerHTML = `${entete('Semis introuvable')}<p class="vide">Ce semis n’existe plus.</p>`; return; }
  const s: Fiche = existant ? { ...existant } : { dates: [auj()] };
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
