/* sauvegarde.ts (compilé en js/sauvegarde.js) — Onglet « Sauvegarde »
   Écran d'export / import, fusion des données, annulation,
   fabrication et lecture du zip, conversion en CSV.
*/
'use strict';

/* ---------- Sauvegarde (onglet « Sauvegarde ») : export, import, annulation ---------- */
// Écran Sauvegarde : « Exporter » crée un zip (collection, semis, tourbières, photos) ;
// « Importer » lit un zip ou un CSV, puis propose « Ajouter à mes données » ou « Remplacer… ».
function vueReglages() {
  const v = $('#view');
  const dateExport = meta.export ? new Date(meta.export).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  v.innerHTML = `
    <div class="fiche-tete"><h1>Sauvegarde</h1><p class="capitales">export et import</p></div>
    ${separateur}
    <div class="reglages">
      <p>Vos ${plantes.length} plantes, ${semis.length} semis et ${tourbieres.length} tourbière${tourbieres.length > 1 ? 's' : ''} sont enregistrés uniquement sur ce téléphone. Exportez régulièrement (un zip dès qu’il y a des semis, des tourbières ou des photos, sinon un CSV) et rangez le fichier dans l’app Fichiers (iCloud Drive) : c’est votre seule sauvegarde.</p>
      <p class="petit">${dateExport ? `Dernier export : ${dateExport}.` : 'Aucun export pour l’instant.'}${rappelSauvegarde() ? ' Des modifications ne sont pas encore sauvegardées.' : ''}</p>
      <div class="actions"><button class="bouton" id="exporter" type="button">Exporter toutes mes données</button></div>

      <section class="section"><h2>Importer un fichier</h2>
        <p>Choisissez un fichier au format de l’export : le zip (collection, semis, tourbières et photos) ou un CSV seul. Vous pourrez ensuite l’ajouter à vos données ou les remplacer.</p>
        <label class="bouton secondaire" for="fichier">Choisir un fichier (CSV ou zip)</label>
        <input id="fichier" type="file" accept=".csv,.zip,text/csv,text/plain,application/zip" class="cache">
        <div id="import-resume"></div>
      </section>

      ${localStorage.getItem(CLE_AVANT_IMPORT) ? `<p><button class="bouton secondaire" type="button" id="defaire-import">Revenir aux données d’avant le dernier import</button></p>` : ''}

      <section class="section"><h2>À propos</h2>
        <p class="petit">La Belle Carnivore, version ${VERSION}. Collection importée le ${esc(meta.importe ? meta.importe.split('-').reverse().join('/') : '—')}.
        Registre ICPS : 627 cultivars de Sarracenia, Dionaea, Drosera et Pinguicula, d’après cpnames.carnivorousplants.org.</p>
      </section>
    </div>`;

  $('#exporter').addEventListener('click', exporter);
  const defaire = $('#defaire-import');
  if (defaire) defaire.addEventListener('click', () => {
    if (!confirm('Remplacer la collection actuelle par celle d’avant le dernier import ?')) return;
    annulerImport(JSON.parse(localStorage.getItem(CLE_AVANT_IMPORT)), meta.importe, JSON.parse(localStorage.getItem(CLE_SEMIS_AVANT_IMPORT) || 'null'), JSON.parse(localStorage.getItem(CLE_TOURB_AVANT_IMPORT) || 'null'));
  });
  $('#fichier').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    const zone = $('#import-resume');
    let lu;
    try { lu = await lireFichierImport(f); } catch (err) { zone.innerHTML = `<p class="alerte">Fichier illisible : ${esc(err.message)}</p>`; return; }
    if (lu.erreur) { zone.innerHTML = `<p class="alerte">${esc(lu.erreur)}</p>`; return; }
    const pl = lu.plantes || [], se = lu.semis || [], to = lu.tourbieres || [];
    const graines = pl.filter(p => p.forme === 'graines').length;
    const nbPl = pl.length - graines, nbSe = se.length + graines;
    const nbPhotos = [...pl, ...se, ...to].reduce((n, p) => n + photosDe(p).length, 0);
    const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
    const contenu = [nbPl ? pluriel(nbPl, 'plante', 'plantes') : '', nbSe ? pluriel(nbSe, 'semis', 'semis') : '', to.length ? pluriel(to.length, 'tourbière', 'tourbières') : '', nbPhotos ? pluriel(nbPhotos, 'photo', 'photos') : ''].filter(Boolean).join(', ');
    const remplace = [lu.plantes ? `les ${plantes.length} plantes` : '', lu.semis ? `les ${semis.length} semis` : '', lu.tourbieres ? `les ${tourbieres.length} tourbières` : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' et $1');
    zone.innerHTML = `<div class="encart"><p><strong>${esc(f.name)}</strong> : ${contenu || 'rien à importer'}.${lu.ignorees ? ` ${pluriel(lu.ignorees, 'ligne sans nom ignorée', 'lignes sans nom ignorées')}.` : ''}</p>
      ${graines ? `<p class="petit" style="margin:2px 0 0">Les ${pluriel(graines, 'lot', 'lots')} de graines iront dans Semis.</p>` : ''}
      <div class="actions" style="margin:12px 0 4px">
        <button class="bouton" id="ajouter-import" type="button">Ajouter à mes données</button>
        <button class="bouton danger" id="confirmer-import" type="button">Remplacer ${remplace || 'mes données'}</button></div>
      <p class="petit">Ajouter : une fiche dont l’identifiant (P001…, S001…) existe déjà est mise à jour, les autres sont ajoutées. Rien n’est supprimé.</p></div>`;
    const appliquer = async remplacer => {
      zone.querySelectorAll('button').forEach(b => { b.disabled = true; });
      for (const p of pl) await resoudrePhotos(p, lu.entrees);
      for (const s of [...se, ...to]) await resoudrePhotos(s, lu.entrees);
      const avant = plantes, semisAvant = semis, tourbAvant = tourbieres, importeAvant = meta.importe;
      try {
        localStorage.setItem(CLE_AVANT_IMPORT, JSON.stringify(avant));
        localStorage.setItem(CLE_SEMIS_AVANT_IMPORT, JSON.stringify(semisAvant));
        localStorage.setItem(CLE_TOURB_AVANT_IMPORT, JSON.stringify(tourbAvant));
      } catch (err) { /* place insuffisante : l'annulation immédiate reste possible */ }
      let nouvPl, nouvSe, nouvTo, bilan;
      if (remplacer) {
        nouvPl = lu.plantes ? pl : plantes;
        nouvSe = lu.semis ? se : semis;
        nouvTo = lu.tourbieres ? to : tourbieres;
        bilan = 'Import terminé';
      } else {
        const a = fusionner(plantes, pl, 'P'), b = fusionner(semis, se, 'S'), c = fusionner(tourbieres, to, 'T');
        nouvPl = a.liste; nouvSe = b.liste; nouvTo = c.liste;
        const ajout = a.ajout + b.ajout + c.ajout, maj = a.maj + b.maj + c.maj;
        bilan = [ajout ? `${ajout} ajouté${ajout > 1 ? 's' : ''}` : '', maj ? `${maj} mis à jour` : ''].filter(Boolean).join(', ') || 'Rien à importer';
      }
      const mig = integrerGraines(nouvPl, nouvSe);
      plantes = mig.plantes.map(({ _idGenere, ...p }) => p);
      semis = mig.semis.map(({ _idGenere, ...p }) => p);
      tourbieres = nouvTo.map(({ _idGenere, ...p }) => p);
      meta.importe = auj();
      sauver(); sauverSemis(); sauverTourb();
      toast(bilan, { label: 'Annuler', fn: () => annulerImport(avant, importeAvant, semisAvant, tourbAvant) });
      location.hash = '#/';
    };
    $('#confirmer-import').addEventListener('click', () => appliquer(true));
    $('#ajouter-import').addEventListener('click', () => appliquer(false));
  });
}

/* Fusion « Ajouter » : même identifiant = mise à jour (les photos existantes restent si le fichier n'en a pas), sinon ajout */
function fusionner(actuelle, importee, prefixe) {
  const liste = actuelle.slice();
  let ajout = 0, maj = 0;
  const prochain = () => {
    let max = 0;
    liste.forEach(x => { const m = new RegExp(`^${prefixe}(\\d+)$`).exec(x.id || ''); if (m) max = Math.max(max, +m[1]); });
    return prefixe + String(max + 1).padStart(3, '0');
  };
  for (const p of importee) {
    const i = p._idGenere ? -1 : liste.findIndex(x => x.id === p.id);
    if (i >= 0) {
      if (!photosDe(p).length && photosDe(liste[i]).length) { p.photos = photosDe(liste[i]); if (liste[i].datesPhotos) p.datesPhotos = liste[i].datesPhotos; }
      if (p.forme === 'graines') { liste.push(p); continue; } // ira dans Semis
      liste[i] = p; maj++; continue;
    }
    if (p._idGenere || liste.some(x => x.id === p.id)) p.id = prochain();
    liste.push(p); if (p.forme !== 'graines') ajout++;
  }
  return { liste, ajout, maj };
}

/* Lit un zip (collection.csv, semis.csv, photos/) ou un CSV seul */
async function lireFichierImport(f) {
  const tete = new Uint8Array(await f.slice(0, 4).arrayBuffer());
  let entrees = null, texteCollection = null, texteSemis = null, texteTourb = null;
  if (tete[0] === 0x50 && tete[1] === 0x4b) {
    entrees = await lireZip(f);
    const noms = [...entrees.keys()];
    const nSemis = noms.find(n => /(^|\/)semis\.csv$/i.test(n));
    const nTourb = noms.find(n => /(^|\/)tourbieres\.csv$/i.test(n));
    const nColl = noms.find(n => /\.csv$/i.test(n) && n !== nSemis && n !== nTourb);
    if (!nSemis && !nColl && !nTourb) throw new Error('aucun fichier CSV dans le zip');
    if (nTourb) texteTourb = new TextDecoder().decode(await entrees.get(nTourb)());
    if (nColl) texteCollection = new TextDecoder().decode(await entrees.get(nColl)());
    if (nSemis) texteSemis = new TextDecoder().decode(await entrees.get(nSemis)());
  } else {
    const t = await f.text();
    const entetes = (lireCSV(t)[0] || []).map(h => h.trim().toLowerCase());
    if (entetes.includes('dates') || entetes.includes('code')) texteSemis = t;
    else if (!entetes.includes('genre') && entetes.every(h => COLONNES_TOURB.includes(h))) texteTourb = t;
    else texteCollection = t;
  }
  const res: any = { entrees, ignorees: 0 };
  if (texteCollection !== null) {
    const r = csvVersPlantes(lireCSV(texteCollection));
    if (r.erreur && texteSemis === null && texteTourb === null) return r;
    if (!r.erreur) {
      r.plantes.forEach(p => {
        const d: Fiche = {};
        p.photos = photosDe(p).map(x => { const [nom, date] = x.split('@'); if (date) d[nom] = date; return nom; });
        if (!p.photos.length) delete p.photos;
        p._datesNoms = d;
      });
      res.plantes = r.plantes; res.ignorees += r.ignorees;
    }
  }
  if (texteSemis !== null) {
    const r = csvVersFiches(lireCSV(texteSemis), COLONNES_SEMIS, 'S');
    if (r.erreur && !res.plantes && texteTourb === null) return r;
    if (!r.erreur) {
      r.plantes.forEach(s => {
        s.dates = datesDe(s);
        // photos : « photos/xxx.jpg@2026-09-29 » -> nom de fichier + date
        const d: Fiche = {};
        s.photos = photosDe(s).map(x => { const [nom, date] = x.split('@'); if (date) d[nom] = date; return nom; });
        if (!s.photos.length) delete s.photos;
        s._datesNoms = d;
      });
      res.semis = r.plantes; res.ignorees += r.ignorees;
    }
  }
  if (texteTourb !== null) {
    const r = csvVersFiches(lireCSV(texteTourb), COLONNES_TOURB, 'T');
    if (!r.erreur) {
      r.plantes.forEach(t => {
        const d: Fiche = {};
        t.photos = photosDe(t).map(x => { const [nom, date] = x.split('@'); if (date) d[nom] = date; return nom; });
        if (!t.photos.length) delete t.photos;
        t._datesNoms = d;
      });
      res.tourbieres = r.plantes; res.ignorees += r.ignorees;
    }
  }
  if (!res.plantes && !res.semis && !res.tourbieres) return { erreur: 'Aucune fiche avec un nom dans ce fichier.' };
  return res;
}

/* Rattache les photos importées : prises dans le zip, ou déjà présentes sur le téléphone */
async function resoudrePhotos(p, entrees) {
  const ids = [], dates = {};
  for (const nom of photosDe(p)) {
    const base = nom.replace(/^.*\//, '').replace(/\.jpe?g$/i, '');
    let id = null;
    try {
      if (await lirePhoto(base)) id = base;
      else if (entrees && entrees.has(nom)) {
        id = nouvelIdPhoto();
        await enregistrerPhoto(id, new Blob([await entrees.get(nom)()], { type: 'image/jpeg' }));
      }
    } catch (e) { /* photo illisible : ignorée */ }
    if (id) { ids.push(id); if (p._datesNoms && p._datesNoms[nom]) dates[id] = p._datesNoms[nom]; }
  }
  delete p._datesNoms;
  if (ids.length) p.photos = ids; else delete p.photos;
  if (Object.keys(dates).length) p.datesPhotos = dates;
}

// Bouton « Annuler » après un import : remet les données d'avant.
function annulerImport(avant, importeAvant, semisAvant, tourbAvant) {
  plantes = avant;
  if (semisAvant) semis = semisAvant;
  if (tourbAvant) tourbieres = tourbAvant;
  meta.importe = importeAvant;
  sauver(); sauverSemis(); sauverTourb();
  localStorage.removeItem(CLE_AVANT_IMPORT);
  localStorage.removeItem(CLE_SEMIS_AVANT_IMPORT);
  localStorage.removeItem(CLE_TOURB_AVANT_IMPORT);
  toast(`Données d’avant l’import restaurées (${plantes.length} plantes, ${semis.length} semis)`);
  if (location.hash === '#/' || location.hash === '') route(); else location.hash = '#/';
}

/* ---------- Zip : l'archive de sauvegarde (fiches + photos), sans bibliothèque ---------- */
// Somme de contrôle exigée par le format zip.
const TABLE_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = TABLE_CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

/* fichiers : [{ nom, donnees: Uint8Array }] ; stockés sans compression (les JPEG sont déjà compressés) */
function creerZip(fichiers) {
  const enc = new TextEncoder(), morceaux = [], central = [];
  let pos = 0;
  const d = new Date();
  const heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of fichiers) {
    const nom = enc.encode(f.nom), crc = crc32(f.donnees), n = f.donnees.length;
    const loc = new DataView(new ArrayBuffer(30));
    loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true);
    loc.setUint16(10, heure, true); loc.setUint16(12, date, true);
    loc.setUint32(14, crc, true); loc.setUint32(18, n, true); loc.setUint32(22, n, true); loc.setUint16(26, nom.length, true);
    morceaux.push(new Uint8Array(loc.buffer), nom, f.donnees);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint16(12, heure, true); cen.setUint16(14, date, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, n, true); cen.setUint32(24, n, true); cen.setUint16(28, nom.length, true);
    cen.setUint32(42, pos, true);
    central.push(new Uint8Array(cen.buffer), nom);
    pos += 30 + nom.length + n;
  }
  const tailleCentral = central.reduce((s, c) => s + c.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentral, true); fin.setUint32(16, pos, true);
  return new Blob([...morceaux, ...central, new Uint8Array(fin.buffer)], { type: 'application/zip' });
}

/* Renvoie une Map nom -> fonction qui donne le contenu (Uint8Array) */
async function lireZip(fichier) {
  const buf = new Uint8Array(await fichier.arrayBuffer());
  const dv = new DataView(buf.buffer);
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('ce n’est pas un fichier zip');
  const nb = dv.getUint16(fin + 10, true);
  let p = dv.getUint32(fin + 16, true);
  const dec = new TextDecoder(), entrees = new Map();
  for (let k = 0; k < nb; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip abîmé');
    const methode = dv.getUint16(p + 10, true), taille = dv.getUint32(p + 20, true);
    const lnom = dv.getUint16(p + 28, true), lextra = dv.getUint16(p + 30, true), lcom = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nom = dec.decode(buf.subarray(p + 46, p + 46 + lnom));
    p += 46 + lnom + lextra + lcom;
    if (nom.endsWith('/') || nom.startsWith('__MACOSX/')) continue;
    const debut = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const brut = buf.subarray(debut, debut + taille);
    entrees.set(nom, async () => {
      if (methode === 0) return brut;
      if (methode === 8 && 'DecompressionStream' in window) {
        const flux = new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(flux).arrayBuffer());
      }
      throw new Error('compression du zip non prise en charge');
    });
  }
  return entrees;
}

/* ---------- CSV : conversion fiches ⇄ tableau (lisible dans Excel ou Numbers) ---------- */
// Protège une valeur (guillemets, virgules, retours à la ligne) pour le CSV.
const champCSV = v => {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
// Une fonction par fichier : collection.csv, tourbieres.csv, semis.csv.
function versCSV() {
  const lignes = [COLONNES_CSV.join(',')];
  const tri = [...plantes].sort((a, b) => coll.compare(a.id || '', b.id || ''));
  for (const p of tri) lignes.push(COLONNES_CSV.map(k => champCSV(k === 'photos' ? photosDe(p).map(id => `photos/${id}.jpg${(p.datesPhotos || {})[id] ? '@' + p.datesPhotos[id] : ''}`).join('|') : p[k])).join(','));
  return '﻿' + lignes.join('\r\n') + '\r\n';
}
function versCSVTourb() {
  const lignes = [COLONNES_TOURB.join(',')];
  for (const t of [...tourbieres].sort((a, b) => coll.compare(a.id || '', b.id || ''))) lignes.push(COLONNES_TOURB.map(k => champCSV(
    k === 'photos' ? photosDe(t).map(id => `photos/${id}.jpg${dateDePhoto(t, id) ? '@' + dateDePhoto(t, id) : ''}`).join('|') : t[k])).join(','));
  return '\ufeff' + lignes.join('\r\n') + '\r\n';
}
function versCSVSemis() {
  const lignes = [COLONNES_SEMIS.join(',')];
  const tri = [...semis].sort((a, b) => coll.compare(a.id || '', b.id || ''));
  for (const s of tri) lignes.push(COLONNES_SEMIS.map(k => champCSV(
    k === 'photos' ? photosDe(s).map(id => `photos/${id}.jpg${(s.datesPhotos || {})[id] ? '@' + s.datesPhotos[id] : ''}`).join('|')
      : k === 'dates' ? datesDe(s).join('|') : s[k])).join(','));
  return '﻿' + lignes.join('\r\n') + '\r\n';
}

// Fabrique le zip de sauvegarde et le propose au téléchargement / partage.
async function exporter() {
  const ids = [...plantes, ...semis, ...tourbieres].flatMap(photosDe);
  let nom = `la-belle-carnivore-${auj()}.csv`, contenu: string | Blob = versCSV(), type = 'text/csv';
  if (ids.length || semis.length || tourbieres.length) {
    if (ids.length) toast('Préparation de l’export avec les photos…');
    const enc = new TextEncoder();
    const fichiers = [{ nom: 'collection.csv', donnees: enc.encode(contenu) }];
    if (semis.length) fichiers.push({ nom: 'semis.csv', donnees: enc.encode(versCSVSemis()) });
    if (tourbieres.length) fichiers.push({ nom: 'tourbieres.csv', donnees: enc.encode(versCSVTourb()) });
    for (const id of ids) {
      const b = await lirePhoto(id).catch(() => null);
      if (b) fichiers.push({ nom: `photos/${id}.jpg`, donnees: new Uint8Array(await b.arrayBuffer()) });
    }
    nom = `la-belle-carnivore-${auj()}.zip`; contenu = creerZip(fichiers); type = 'application/zip';
  }
  const fichier = new File([contenu], nom, { type });
  let fait = false;
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: nom });
      fait = true;
    } catch (e) {
      if (e.name === 'AbortError') return; // partage annulé
    }
  }
  if (!fait) {
    const url = URL.createObjectURL(new Blob([contenu], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  meta.export = Date.now();
  sauverMeta();
  majPointSauvegarde();
  toast('Export prêt');
  if (location.hash.startsWith('#/reglages')) vueReglages();
}

// Découpe le texte d'un CSV en lignes et colonnes.
function lireCSV(texte) {
  texte = texte.replace(/^﻿/, '');
  const premiere = texte.split(/\r?\n/, 1)[0];
  const sep = (premiere.match(/;/g) || []).length > (premiere.match(/,/g) || []).length ? ';' : ',';
  const lignes = []; let ligne = [], champ = '', guil = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guil) {
      if (c === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else guil = false; }
      else champ += c;
    } else if (c === '"' && champ === '') guil = true;
    else if (c === sep) { ligne.push(champ); champ = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
    } else champ += c;
  }
  if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes.filter(l => l.some(x => x.trim() !== ''));
}

function csvVersPlantes(lignes) { return csvVersFiches(lignes, COLONNES_CSV, 'P'); }
// Transforme les lignes du CSV en fiches (plantes, semis ou tourbières).
function csvVersFiches(lignes, colonnes, prefixe) {
  if (lignes.length < 1) return { erreur: 'Le fichier est vide.' };
  const entetes = lignes[0].map(h => h.trim().toLowerCase());
  const iNom = entetes.indexOf('nom');
  if (iNom < 0) return { erreur: 'Colonne « nom » introuvable : ce fichier ne vient pas de l’app.' };
  const connues = new Set(colonnes);
  const res = []; let ignorees = 0; const ids = new Set();
  for (const l of lignes.slice(1)) {
    const p: Fiche = {};
    entetes.forEach((h, i) => { if (connues.has(h) && l[i] && l[i].trim()) p[h] = l[i].trim(); });
    if (!p.nom) { ignorees++; continue; }
    res.push(p);
  }
  // identifiants manquants ou en double : on en génère
  let max = 0;
  const motif = new RegExp(`^${prefixe}(\\d+)$`);
  res.forEach(p => { const m = motif.exec(p.id || ''); if (m) max = Math.max(max, +m[1]); });
  res.forEach(p => {
    if (!p.id || ids.has(p.id)) { p.id = prefixe + String(++max).padStart(3, '0'); p._idGenere = true; }
    ids.add(p.id);
  });
  if (!res.length) return { erreur: 'Aucune fiche avec un nom dans ce fichier.' };
  return { plantes: res, ignorees };
}
