/* registre.ts (compilé en js/registre.js) — Onglet « Registre »
   Liste des cultivars du registre ICPS et fiche d'un cultivar.
*/
'use strict';

/* ---------- Registre ICPS (onglet « Registre ») ---------- */
// Liste des cultivars enregistrés à l'ICPS, avec recherche et la case
// « Seulement ceux que j'ai ». Le rond plein indique un cultivar présent dans la collection.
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

// Fiche d'un cultivar du registre, avec un lien vers ma plante si je l'ai.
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
