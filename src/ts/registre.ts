/* registre.ts (compilé en js/registre.js) — Onglet « Registre »
   Liste des cultivars du registre ICPS et fiche d'un cultivar.
*/
'use strict';

/* ---------- Registre ICPS (onglet « Registre ») ---------- */
// Liste des cultivars enregistrés à l'ICPS, avec recherche et la case
// « Seulement ceux que j'ai ». Le rond plein indique un cultivar présent dans la collection.
async function vueRegistre(): Promise<void> {
  const v = $('#view');
  v.innerHTML = rendre('registre-chargement');
  let reg: Cultivar[];
  try { reg = await chargerRegistre(); } catch (err) { v.innerHTML = messageDonnees('le registre ICPS (data/registre.json)', err); return; }
  const idx = indexPossession();
  const r = ui.r;
  const auteurs = new Map<string, number>();
  reg.forEach(e => { if (e.auteur) auteurs.set(e.auteur, (auteurs.get(e.auteur) || 0) + 1); });
  const listeAuteurs = [...auteurs.entries()].sort((a, b) => coll.compare(a[0], b[0]));
  const comptes: Record<string, number> = { Tous: reg.length };
  reg.forEach(e => { comptes[e.genre] = (comptes[e.genre] || 0) + 1; });
  const nbPossedes = reg.filter(e => plantesDuCultivar(e, idx).length).length;

  v.innerHTML = rendre('registre', {
    q: r.q,
    filtres: ['Tous', ...GENRES_PRINCIPAUX].map(f => ({ nom: f, actif: String(r.genre === f), compte: comptes[f] || 0 })),
    possede: r.possede === 'oui',
    nbPossedes,
  });

  const maj = () => {
    const q = normTexte(r.q).trim();
    const per = PERIODES.find(p => p.k === r.periode);
    let l = reg.filter(e =>
      (r.genre === 'Tous' || e.genre === r.genre) &&
      (!r.auteur || e.auteur === r.auteur) &&
      (!per || (e.n && per.t(e.n))) &&
      (!q || e.recherche.includes(q)));
    if (r.possede !== 'tous') l = l.filter(e => !!plantesDuCultivar(e, idx).length === (r.possede === 'oui'));
    type Tri = (a: Cultivar, b: Cultivar) => number;
    const parNom: Tri = (a, b) => coll.compare(a.cultivar.replace(/^'/, ''), b.cultivar.replace(/^'/, '')) || coll.compare(a.genre, b.genre);
    const tris: Record<string, Tri> = {
      nom: parNom,
      annee: (a, b) => (b.n || 0) - (a.n || 0) || parNom(a, b),
      'annee-asc': (a, b) => (a.n || 9999) - (b.n || 9999) || parNom(a, b),
      auteur: (a, b) => coll.compare(a.auteur || '￿', b.auteur || '￿') || parNom(a, b),
      possede: (a, b) => (plantesDuCultivar(b, idx).length ? 1 : 0) - (plantesDuCultivar(a, idx).length ? 1 : 0) || parNom(a, b),
    };
    l.sort(tris[r.tri] || parNom);
    $('#compteur').textContent = `${l.length} cultivar${l.length > 1 ? 's' : ''} sur ${reg.length} · ${nbPossedes} dans ma collection`;
    $('#liste').innerHTML = rendre('registre-liste', { cultivars: l.map(e => ({
      i: e.i, genre: e.genre, cultivar: e.cultivar,
      sous: [e.auteur, e.annee].filter(Boolean).join(' · '),
      possede: plantesDuCultivar(e, idx).length > 0,
    })) });
  };
  maj();
  initPuces(v);
  const champQ = $<HTMLInputElement>('#q'), casePossede = $<HTMLInputElement>('#possede');
  champQ.addEventListener('input', () => { r.q = champQ.value; maj(); });
  casePossede.addEventListener('change', () => { r.possede = casePossede.checked ? 'oui' : 'tous'; maj(); });
  v.querySelectorAll<HTMLElement>('.puce').forEach(b => b.addEventListener('click', () => {
    r.genre = b.dataset.g || '';
    v.querySelectorAll('.puce').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    maj();
  }));
}

// Fiche d'un cultivar du registre, avec un lien vers ma plante si je l'ai.
async function vueCultivar(i: number): Promise<void> {
  const v = $('#view');
  let reg: Cultivar[];
  try { reg = await chargerRegistre(); } catch (err) { v.innerHTML = rendre('entete', { titre: 'Registre ICPS' }) + messageDonnees('le registre ICPS (data/registre.json)', err); return; }
  const e = reg[i];
  if (!e) { v.innerHTML = rendre('introuvable', { titre: 'Introuvable', message: 'Ce cultivar n’existe pas.' }); return; }
  const miennes = plantesDuCultivar(e, indexPossession());
  const champs = ([
    ['annee', 'Année'], ['obtenteur', 'Obtenteur'], ['deposant', 'Déposant'], ['date_enregistrement', 'Enregistré le'],
    ['parentage', 'Parentage'], ['commentaire', 'Synonymes et remarques'], ['multiplication', 'Multiplication'],
    ['etymologie', 'Étymologie'], ['distinctions', 'Distinctions'], ['publication', 'Publication'], ['description', 'Description'],
  ] satisfies [keyof CultivarBrut, string][]).filter(([k]) => e[k]);
  v.innerHTML = rendre('fiche-cultivar', {
    titre: 'Registre ICPS',
    i: e.i, genre: e.genre, cultivar: e.cultivar, auteur: e.auteur || '',
    aMiennes: miennes.length > 0,
    miennes: miennes.map(p => ({ lien: encodeURIComponent(p.id), nomPlante: nomHTML(p.genre, p.nom), sous: [p.fournisseur, p.id].filter(Boolean).join(' · ') })),
    champs: champs.map(([k, l]) => ({ label: l, valeur: esc(e[k]) })),
    genreUrl: encodeURIComponent(e.genre),
  });
}
