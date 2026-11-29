/* collection.ts (compilé en js/collection.js) — Onglet « Collection »
   La liste des plantes, la fiche d'une plante et son formulaire
   Ajouter / Modifier.
*/
'use strict';

/* ---------- Écran Collection (onglet « Collection ») ---------- */
// Liste des plantes : barre de recherche et puces de filtre collées en haut,
// plantes regroupées par genre (titre bordeaux + compteur), miniature de la photo principale.
function vueCollection(): void {
  const v = $('#view');
  const comptes: Record<string, number> = { Tous: plantes.length };
  for (const p of plantes) { const g = groupeFiltre(p); comptes[g] = (comptes[g] || 0) + 1; }
  const filtres = ['Tous', ...GENRES_PRINCIPAUX, 'Divers', 'Accompagnement'];
  const rappel = rappelSauvegarde();

  v.innerHTML = rendre('collection', {
    q: ui.q,
    rappel,
    filtres: filtres.map(f => ({ nom: f, actif: String(ui.genre === f), compte: comptes[f] || 0 })),
  });

  const majListe = () => {
    const q = normTexte(ui.q).trim();
    let l = plantes.filter(p => ui.genre === 'Tous' || groupeFiltre(p) === ui.genre);
    if (q) l = l.filter(p => normTexte([nomComplet(p), p.groupe, p.fournisseur, p.icps_nom, p.notes, p.origine_geo].join(' ')).includes(q));
    l.sort((a, b) => coll.compare(nomComplet(a), nomComplet(b)));
    $('#compteur').textContent = `${plantes.length} plante${plantes.length > 1 ? 's' : ''} dans la collection`;
    if (!l.length) { $('#liste').innerHTML = rendre('message-vide', { message: plantes.length ? 'Aucune plante ne correspond.' : 'La collection est vide. Touchez + pour ajouter une plante.' }); return; }
    // Regroupe les plantes (déjà triées) par genre
    const groupes: { genre: string; plantes: object[]; n?: number; pluriel?: boolean }[] = [];
    for (const p of l) {
      const g = p.genre || 'Sans genre';
      if (!groupes.length || groupes[groupes.length - 1].genre !== g) groupes.push({ genre: g, plantes: [] });
      groupes[groupes.length - 1].plantes.push({
        lien: encodeURIComponent(p.id),
        photo: photosDe(p)[0] || false,
        nom: nomHTML('', p.nom),
        graines: p.forme === 'graines',
        icps: p.icps_statut === 'enregistré',
        sous: p.groupe && p.groupe !== p.nom ? p.groupe : false,
      });
    }
    groupes.forEach(g => { g.n = g.plantes.length; g.pluriel = g.n > 1; });
    $('#liste').innerHTML = rendre('collection-liste', { groupes });
    remplirMinis($('#liste'));
  };
  majListe();
  initPuces(v);
  const champQ = $<HTMLInputElement>('#q');
  champQ.addEventListener('input', () => { ui.q = champQ.value; majListe(); });
  v.querySelectorAll<HTMLElement>('.puce').forEach(b => b.addEventListener('click', () => {
    ui.genre = b.dataset.g || '';
    v.querySelectorAll('.puce').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    majListe();
  }));
}

// Vrai si aucune sauvegarde récente : sert au bandeau et à la pastille de l'onglet.
function rappelSauvegarde(): string {
  if (!meta.modifie) return '';
  const depuis = meta.export ? Date.now() - meta.export : Infinity;
  if (meta.export && meta.export >= meta.modifie) return '';
  if (depuis < 14 * 864e5) return '';
  return meta.export ? 'Des modifications n’ont pas été sauvegardées depuis plus de deux semaines.' : 'Vous avez modifié la collection : pensez à exporter une sauvegarde.';
}

/* ---------- Fiche plante (on y arrive en touchant une plante de la Collection) ---------- */
// Champs d'achat (fournisseur, date…) affichés sur la fiche.
function champsFournisseur(p: Plante): Set<string> {
  const m = /fiche fournisseur[^:]*:\s*(.+)$/.exec(p.infos_completees || '');
  return new Set(m ? m[1].split(',').map(s => s.trim()) : []);
}

// Détail d'une plante : photos, informations, puis l'encart « Culture » en bas,
// qui réunit les valeurs propres à la plante et les conseils de son genre.
async function vueFiche(id: string): Promise<void> {
  const p = plantes.find(x => x.id === id);
  const v = $('#view');
  if (!p) { v.innerHTML = rendre('introuvable', { titre: 'Plante introuvable', message: 'Cette plante n’existe plus.' }); return; }
  await chargerRegistre().catch(() => {});
  const fourn = champsFournisseur(p);
  let aMarque = false;
  const ORDRE_FICHE = ['Acquisition', 'Identité', 'Registre ICPS', 'Liens et notes'];
  // genre, catégorie et forme sont déjà dans le titre et le sous-titre ; le groupe aussi quand le nom commence par lui
  const redit = (c: Champ): boolean => c.k === 'genre' || c.k === 'categorie' || c.k === 'forme' ||
    (c.k === 'groupe' && normTexte(p.nom || '').startsWith(normTexte(p.groupe || '')));
  // Une ligne de la fiche, avec la mention « ❦ fournisseur » si la valeur vient du site du fournisseur
  const ligne = (label: string, k: string, repere = '') => {
    const marque = fourn.has(k);
    if (marque) aMarque = true;
    return { label, valeur: formatValeur(k, String(p[k])), marque, repere };
  };
  const sections = ORDRE_FICHE.flatMap(t => SECTIONS.filter(s => s.titre === t)).map(s => ({
    titre: s.titre,
    lignes: s.champs.filter(c => c.k !== 'nom' && c.k !== 'a_verifier' && !redit(c) && !(c.k === 'icps_statut' && p[c.k] === 'sans objet') && p[c.k] !== undefined && String(p[c.k]).trim() !== '')
      .map(c => ligne(c.label, c.k)),
  })).filter(s => s.lignes.length);
  const cultivar = cultivarDePlante(p);
  const conseil = conseils.find(c => c.genre && c.genre === p.genre);
  /* Culture : une seule section en bas. Une valeur saisie sur la fiche remplace le conseil général du genre. */
  const LIGNES_CULTURE: { label: string; k?: string; c: keyof ConseilGenre | 'rusticite' }[] = [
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
  const valeurConseil = (c: keyof ConseilGenre | 'rusticite'): string => {
    if (!conseil) return '';
    if (c === 'rusticite') {
      const m = /^\s*(-?\d+)/.exec(conseil.temperature || '');
      return m ? `${m[1].replace('-', '−')} °C` : '';
    }
    return (conseil[c] || '').replace(/^[^:]{3,12}:\s*/, '').replace(/(^|\s)-(\d)/g, '$1−$2');
  };
  const lignesCulture = LIGNES_CULTURE.map(l => {
    const k = l.k;
    if (k && p[k] !== undefined && String(p[k]).trim() !== '') {
      // Températures et rusticité : on garde aussi la valeur du genre en repère quand elle diffère
      const genre = (l.c === 'temperature' || l.c === 'rusticite') ? valeurConseil(l.c) : '';
      const repere = genre && norm(genre) !== norm(p[k]) ? genre : '';
      if (repere) ligneGenre = true;
      return ligne(l.label, k, repere);
    }
    const v = l.c ? valeurConseil(l.c) : '';
    if (v) {
      ligneGenre = true;
      return { label: l.label, valeur: esc(v), marque: false, repere: '' };
    }
    return null;
  }).filter(Boolean);
  const sousTitre = [p.categorie === 'accompagnement' ? 'plante d’accompagnement' : 'plante carnivore', p.forme === 'graines' ? 'graines' : ''].filter(Boolean).join(' · ');

  v.innerHTML = rendre('fiche-plante', {
    titre: '', modifier: `#/plante/${encodeURIComponent(p.id)}/modifier`, droite: true,
    nom: nomHTML(p.genre, p.nom),
    sousTitre,
    aVerifier: p.a_verifier || false,
    sections,
    cultivar: cultivar ? { i: cultivar.i, nomCultivar: cultivar.cultivar } : false,
    culture: lignesCulture.length > 0,
    lignesCulture,
    conseil: conseil || false,
    ligneGenre,
    aMarque,
    infos: p.infos_completees && !fourn.size ? p.infos_completees : false,
    id: p.id,
  });
  rendrePhotos(p).catch(() => { $('#photos').innerHTML = rendre('photos-indisponibles'); });
}


/* ---------- Édition plante : formulaire « Ajouter » / « Modifier » ---------- */
// Valeurs déjà saisies pour un champ, proposées en suggestion pendant la saisie.
function valeursConnues(k: string): string[] {
  const base: Record<string, string[]> = { emplacement: ['intérieur', 'extérieur'], canal: ['internet', 'portes ouvertes', 'don'], genre: GENRES_PRINCIPAUX };
  const s = new Set<string>(base[k] || []);
  [...plantes, ...semis].forEach(p => { const val = p[k]; if (val) s.add(String(val)); });
  return [...s].sort(coll.compare);
}

// Formulaire d'une plante, construit à partir de SECTIONS.
// « Annuler » demande confirmation si quelque chose a changé.
async function vueEdition(id: string | null, depuisCultivar?: string): Promise<void> {
  if (depuisCultivar !== undefined) await chargerRegistre().catch(() => {});
  const existante = id ? plantes.find(x => x.id === id) : null;
  const v = $('#view');
  if (id && !existante) { v.innerHTML = rendre('introuvable', { titre: 'Plante introuvable', message: 'Cette plante n’existe plus.' }); return; }
  // Brouillon de la fiche (le nom n'est pas encore saisi pour une nouvelle plante)
  const p: Partial<Plante> = existante ? { ...existante } : { categorie: 'carnivore', forme: 'plant' };
  if (!existante && depuisCultivar !== undefined && registre && registre[+depuisCultivar]) {
    const e = registre[+depuisCultivar];
    Object.assign(p, { genre: e.genre, nom: e.cultivar, icps_statut: 'enregistré', icps_nom: `${e.genre} ${e.cultivar}`,
      icps_obtenteur: e.auteur || '', icps_annee: e.annee || '' });
    if (e.genre === 'Dionaea') p.groupe = 'muscipula';
  }

  // Données d'un champ pour le modèle « champ-formulaire » (toutes les clés sont présentes).
  const champ = (c: Champ) => {
    const val = String(p[c.k] ?? '');
    const t = c.type || 'text';
    return {
      id: `f-${c.k}`, k: c.k, label: c.label, requis: !!c.requis, aide: c.aide || false, valeur: val,
      select: c.type === 'select',
      options: (c.options || []).map(o => ({ libelle: o, choisie: o === val })),
      autre: c.type === 'select' && val && !(c.options || []).includes(val) ? val : false,
      zone: c.type === 'textarea',
      saisie: c.type !== 'select' && c.type !== 'textarea',
      type: t, nombre: t === 'number', step: c.step || '', texte: t === 'text',
      liste: !!c.liste, suggestions: c.liste ? valeursConnues(c.k) : [],
    };
  };
  // Deux champs « demi » qui se suivent partagent une ligne.
  const rangees = (champs: Champ[]) => {
    const r: { double: boolean; deux: object[]; seul: object | false }[] = [];
    let i = 0;
    while (i < champs.length) {
      if (champs[i].demi && champs[i + 1] && champs[i + 1].demi) { r.push({ double: true, deux: [champ(champs[i]), champ(champs[i + 1])], seul: false }); i += 2; }
      else { r.push({ double: false, deux: [], seul: champ(champs[i]) }); i++; }
    }
    return r;
  };

  v.innerHTML = rendre('edition-plante', {
    titre: existante ? 'Modifier' : 'Nouvelle plante', annuler: true, enregistrer: 'form-plante', droite: true,
    sections: SECTIONS.map(s => ({ titre: s.titre, rangees: rangees(s.champs) })),
    existante: !!existante,
  });

  const form = $<HTMLFormElement>('#form-plante');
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
    // (le nom est vérifié juste en dessous, l'identifiant ajouté à la fin)
    const donnees = {} as Plante;
    for (const c of CHAMPS) {
      const val = ((form.elements.namedItem(c.k) as HTMLInputElement).value || '').trim();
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
  if (sup && existante) sup.addEventListener('click', () => {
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
function nouvelId(): string {
  let max = 0;
  plantes.forEach(p => { const m = /^P(\d+)$/.exec(p.id || ''); if (m) max = Math.max(max, +m[1]); });
  return 'P' + String(max + 1).padStart(3, '0');
}
