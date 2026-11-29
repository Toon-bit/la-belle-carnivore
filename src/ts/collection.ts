/* collection.ts (compilé en js/collection.js) — Onglet « Collection »
   La liste des plantes, la fiche d'une plante et son formulaire
   Ajouter / Modifier.
*/
'use strict';

/* ---------- Écran Collection (onglet « Collection ») ---------- */
// Liste des plantes : barre de recherche et puces de filtre collées en haut,
// plantes regroupées par genre (titre bordeaux + compteur), miniature de la photo principale.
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

// Vrai si aucune sauvegarde récente : sert au bandeau et à la pastille de l'onglet.
function rappelSauvegarde() {
  if (!meta.modifie) return '';
  const depuis = meta.export ? Date.now() - meta.export : Infinity;
  if (meta.export && meta.export >= meta.modifie) return '';
  if (depuis < 14 * 864e5) return '';
  return meta.export ? 'Des modifications n’ont pas été sauvegardées depuis plus de deux semaines.' : 'Vous avez modifié la collection : pensez à exporter une sauvegarde.';
}

/* ---------- Fiche plante (on y arrive en touchant une plante de la Collection) ---------- */
// Champs d'achat (fournisseur, date…) affichés sur la fiche.
function champsFournisseur(p) {
  const m = /fiche fournisseur[^:]*:\s*(.+)$/.exec(p.infos_completees || '');
  return new Set(m ? m[1].split(',').map(s => s.trim()) : []);
}

// Détail d'une plante : photos, informations, puis l'encart « Culture » en bas,
// qui réunit les valeurs propres à la plante et les conseils de son genre.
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


/* ---------- Édition plante : formulaire « Ajouter » / « Modifier » ---------- */
// Valeurs déjà saisies pour un champ, proposées en suggestion pendant la saisie.
function valeursConnues(k) {
  const base = { emplacement: ['intérieur', 'extérieur'], canal: ['internet', 'portes ouvertes', 'don'], genre: GENRES_PRINCIPAUX };
  const s = new Set(base[k] || []);
  [...plantes, ...semis].forEach(p => { if (p[k]) s.add(p[k]); });
  return [...s].sort(coll.compare);
}

// Formulaire d'une plante, construit à partir de SECTIONS.
// « Annuler » demande confirmation si quelque chose a changé.
async function vueEdition(id: string | null, depuisCultivar?: string) {
  if (depuisCultivar !== undefined) await chargerRegistre().catch(() => {});
  const existante = id ? plantes.find(x => x.id === id) : null;
  const v = $('#view');
  if (id && !existante) { v.innerHTML = `${entete('Plante introuvable')}<p class="vide">Cette plante n’existe plus.</p>`; return; }
  let p: Fiche = existante ? { ...existante } : { categorie: 'carnivore', forme: 'plant' };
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
    const donnees: Fiche = {};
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

// Prochain identifiant libre : P001, P002…
function nouvelId() {
  let max = 0;
  plantes.forEach(p => { const m = /^P(\d+)$/.exec(p.id || ''); if (m) max = Math.max(max, +m[1]); });
  return 'P' + String(max + 1).padStart(3, '0');
}
