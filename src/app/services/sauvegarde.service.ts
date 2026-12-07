/* =====================================================================
   services/sauvegarde.service.ts — export et import des données
   =====================================================================
   « Exporter » crée un zip (collection.csv, semis.csv, pollinisations.csv, tourbieres.csv, journal.csv, photos/)
   ou un simple CSV s'il n'y a que des plantes sans photo.
   « Importer » lit un zip ou un CSV, puis « Ajouter à mes données » (fusion)
   ou « Remplacer… ». Une copie des données d'avant l'import est gardée pour
   pouvoir revenir en arrière. Même format de fichiers qu'avant Angular. */
import { Injectable, inject } from '@angular/core';
import { DatesPhotos, EntreesZip, FicheBase, FichierZip, IdPhoto, LectureImport, Observation, Plante, Pollinisation, Semis, Tourbiere } from '../modeles';
import { CLE_AVANT_IMPORT, CLE_JOURNAL_AVANT_IMPORT, CLE_POLLIN_AVANT_IMPORT, CLE_SEMIS_AVANT_IMPORT, CLE_TOURB_AVANT_IMPORT, COLONNES_CSV, COLONNES_JOURNAL, COLONNES_POLLIN, COLONNES_SEMIS, COLONNES_TOURB } from '../outils/constantes';
import { csvVersFiches, lireCSV, versCSV, versCSVJournal, versCSVPollin, versCSVSemis, versCSVTourb } from '../outils/csv';
import { datesDe, fusionner, integrerGraines, nouvelIdPhoto, photosDe, sansMarque } from '../outils/fiches';
import { dateDuJour, nomComplet, cleSimplifiee } from '../outils/texte';
import { creerZip, lireEntree, lireZip } from '../outils/zip';
import { DonneesService } from './donnees.service';
import { NavigationService } from './navigation.service';
import { PhotosService } from './photos.service';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class SauvegardeService {
  private readonly donnees = inject(DonneesService);
  private readonly photos = inject(PhotosService);
  private readonly toast = inject(ToastService);
  private readonly nav = inject(NavigationService);

  /** Vrai si une copie des données d'avant le dernier import est gardée */
  aCopieAvantImport(): boolean { return !!localStorage.getItem(CLE_AVANT_IMPORT); }

  /* ---------- Export ---------- */
  // Fabrique le zip de sauvegarde et le propose au partage (iPhone) ou au téléchargement.
  async exporter(): Promise<void> {
    const d = this.donnees;
    const plantes = d.plantes(), semis = d.semis(), tourbieres = d.tourbieres(), journal = d.journal(), pollinisations = d.pollinisations();
    const ids = [...plantes, ...semis, ...tourbieres].flatMap(photosDe);
    let nom = `la-belle-carnivore-${dateDuJour()}.csv`, contenu: string | Blob = versCSV(plantes), type = 'text/csv';
    if (ids.length || semis.length || tourbieres.length || journal.length || pollinisations.length) {
      if (ids.length) this.toast.afficher('Préparation de l’export avec les photos…');
      const enc = new TextEncoder();
      const fichiers: FichierZip[] = [{ nom: 'collection.csv', donnees: enc.encode(contenu) }];
      if (semis.length) fichiers.push({ nom: 'semis.csv', donnees: enc.encode(versCSVSemis(semis)) });
      if (pollinisations.length) fichiers.push({ nom: 'pollinisations.csv', donnees: enc.encode(versCSVPollin(pollinisations)) });
      if (tourbieres.length) fichiers.push({ nom: 'tourbieres.csv', donnees: enc.encode(versCSVTourb(tourbieres)) });
      if (journal.length) fichiers.push({ nom: 'journal.csv', donnees: enc.encode(versCSVJournal(journal)) });
      for (const id of ids) {
        const b = await this.photos.lire(id).catch(() => null);
        if (b) fichiers.push({ nom: `photos/${id}.jpg`, donnees: new Uint8Array(await b.arrayBuffer()) });
      }
      nom = `la-belle-carnivore-${dateDuJour()}.zip`; contenu = creerZip(fichiers); type = 'application/zip';
    }
    const fichier = new File([contenu], nom, { type });
    let fait = false;
    if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
      try {
        await navigator.share({ files: [fichier], title: nom });
        fait = true;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // partage annulé
      }
    }
    if (!fait) {
      const url = URL.createObjectURL(new Blob([contenu], { type }));
      const a = document.createElement('a');
      a.href = url; a.download = nom;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    d.majMeta({ export: Date.now() });
    this.toast.afficher('Export prêt');
  }

  /* ---------- Import ---------- */
  /* Lit un zip (collection.csv, semis.csv, pollinisations.csv, tourbieres.csv, journal.csv, photos/) ou un CSV seul */
  async lireFichier(f: File): Promise<LectureImport> {
    const tete = new Uint8Array(await f.slice(0, 4).arrayBuffer());
    let entrees: EntreesZip | null = null;
    let texteCollection: string | null = null, texteSemis: string | null = null, texteTourb: string | null = null, texteJournal: string | null = null, textePollin: string | null = null;
    if (tete[0] === 0x50 && tete[1] === 0x4b) {
      entrees = await lireZip(f);
      const noms = [...entrees.keys()];
      const nSemis = noms.find(n => /(^|\/)semis\.csv$/i.test(n));
      const nTourb = noms.find(n => /(^|\/)tourbieres\.csv$/i.test(n));
      const nJournal = noms.find(n => /(^|\/)journal\.csv$/i.test(n));
      const nPollin = noms.find(n => /(^|\/)pollinisations\.csv$/i.test(n));
      const nColl = noms.find(n => /\.csv$/i.test(n) && n !== nSemis && n !== nTourb && n !== nJournal && n !== nPollin);
      if (!nSemis && !nColl && !nTourb && !nJournal && !nPollin) throw new Error('aucun fichier CSV dans le zip');
      if (nPollin) textePollin = new TextDecoder().decode(await lireEntree(entrees, nPollin));
      if (nJournal) texteJournal = new TextDecoder().decode(await lireEntree(entrees, nJournal));
      if (nTourb) texteTourb = new TextDecoder().decode(await lireEntree(entrees, nTourb));
      if (nColl) texteCollection = new TextDecoder().decode(await lireEntree(entrees, nColl));
      if (nSemis) texteSemis = new TextDecoder().decode(await lireEntree(entrees, nSemis));
    } else {
      const t = await f.text();
      const entetes = (lireCSV(t)[0] || []).map(h => h.trim().toLowerCase());
      if (entetes.includes('mere') && entetes.includes('pere')) textePollin = t;
      else if (entetes.includes('dates') || entetes.includes('code')) texteSemis = t;
      else if (entetes.includes('plante') && entetes.includes('date')) texteJournal = t;
      else if (!entetes.includes('genre') && entetes.every(h => COLONNES_TOURB.includes(h))) texteTourb = t;
      else texteCollection = t;
    }
    // photos : « photos/xxx.jpg@2026-09-29 » -> nom de fichier + date
    const separerPhotos = (p: FicheBase): void => {
      const d: DatesPhotos = {};
      p.photos = photosDe(p).map(x => { const [nom, date] = x.split('@'); if (date) d[nom] = date; return nom; });
      if (!p.photos.length) delete p.photos;
      p._datesNoms = d;
    };
    const res: LectureImport & { ignorees: number } = { entrees, ignorees: 0 };
    if (texteCollection !== null) {
      const r = csvVersFiches<Plante>(lireCSV(texteCollection), COLONNES_CSV, 'P');
      if (r.erreur !== undefined && texteSemis === null && texteTourb === null) return { erreur: r.erreur };
      if (r.erreur === undefined) { r.plantes.forEach(separerPhotos); res.plantes = r.plantes; res.ignorees += r.ignorees; }
    }
    if (texteSemis !== null) {
      const r = csvVersFiches<Semis>(lireCSV(texteSemis), COLONNES_SEMIS, 'S');
      if (r.erreur !== undefined && !res.plantes && texteTourb === null) return { erreur: r.erreur };
      if (r.erreur === undefined) {
        r.plantes.forEach(s => { s.dates = datesDe(s); separerPhotos(s); });
        res.semis = r.plantes; res.ignorees += r.ignorees;
      }
    }
    if (texteTourb !== null) {
      const r = csvVersFiches<Tourbiere>(lireCSV(texteTourb), COLONNES_TOURB, 'T');
      if (r.erreur === undefined) { r.plantes.forEach(separerPhotos); res.tourbieres = r.plantes; res.ignorees += r.ignorees; }
    }
    if (texteJournal !== null) {
      // (identifiants O001… ; une observation sans date ou sans plante est laissée de côté)
      const r = csvVersFiches<Observation>(lireCSV(texteJournal), COLONNES_JOURNAL, 'O');
      if (r.erreur === undefined) {
        const valides = r.plantes.filter(o => o.plante && o.date);
        res.journal = valides; res.ignorees += r.ignorees + r.plantes.length - valides.length;
      }
    }
    if (textePollin !== null) {
      const r = csvVersFiches<Pollinisation>(lireCSV(textePollin), COLONNES_POLLIN, 'X', 'mere');
      if (r.erreur === undefined) { res.pollinisations = r.plantes; res.ignorees += r.ignorees; }
      else if (!res.plantes && !res.semis && !res.tourbieres && !res.journal) return { erreur: r.erreur };
    }
    if (!res.plantes && !res.semis && !res.tourbieres && !res.journal && !res.pollinisations) return { erreur: 'Aucune fiche avec un nom dans ce fichier.' };
    return res;
  }

  /* Rattache les photos importées : prises dans le zip, ou déjà présentes sur le téléphone */
  private async resoudrePhotos(p: FicheBase, entrees: EntreesZip | null | undefined): Promise<void> {
    const ids: IdPhoto[] = [], dates: DatesPhotos = {};
    for (const nom of photosDe(p)) {
      const base = nom.replace(/^.*\//, '').replace(/\.jpe?g$/i, '');
      let id: IdPhoto | null = null;
      try {
        if (await this.photos.lire(base)) id = base;
        else if (entrees && entrees.has(nom)) {
          id = nouvelIdPhoto();
          await this.photos.enregistrer(id, new Blob([await lireEntree(entrees, nom)], { type: 'image/jpeg' }));
        }
      } catch (e) { /* photo illisible : ignorée */ }
      if (id) { ids.push(id); if (p._datesNoms && p._datesNoms[nom]) dates[id] = p._datesNoms[nom]; }
    }
    delete p._datesNoms;
    if (ids.length) p.photos = ids; else delete p.photos;
    if (Object.keys(dates).length) p.datesPhotos = dates;
  }

  // Applique un import lu par lireFichier : remplacer = true pour « Remplacer », false pour « Ajouter ».
  async appliquer(lu: LectureImport, remplacer: boolean): Promise<void> {
    const d = this.donnees;
    const pl = lu.plantes || [], se = lu.semis || [], to = lu.tourbieres || [], jo = lu.journal || [], po = lu.pollinisations || [];
    for (const p of [...pl, ...se, ...to]) await this.resoudrePhotos(p, lu.entrees);
    const avant = d.plantes(), semisAvant = d.semis(), tourbAvant = d.tourbieres(), journalAvant = d.journal(), pollinAvant = d.pollinisations(), importeAvant = d.meta().importe;
    try {
      localStorage.setItem(CLE_AVANT_IMPORT, JSON.stringify(avant));
      localStorage.setItem(CLE_SEMIS_AVANT_IMPORT, JSON.stringify(semisAvant));
      localStorage.setItem(CLE_TOURB_AVANT_IMPORT, JSON.stringify(tourbAvant));
      localStorage.setItem(CLE_JOURNAL_AVANT_IMPORT, JSON.stringify(journalAvant));
      localStorage.setItem(CLE_POLLIN_AVANT_IMPORT, JSON.stringify(pollinAvant));
    } catch (err) { /* place insuffisante : l'annulation immédiate reste possible */ }
    let nouvPl: Plante[], nouvSe: Semis[], nouvTo: Tourbiere[], nouvJo: Observation[], nouvPo: Pollinisation[], bilan: string;
    if (remplacer) {
      nouvPl = lu.plantes ? pl : avant;
      nouvSe = lu.semis ? se : semisAvant;
      nouvTo = lu.tourbieres ? to : tourbAvant;
      nouvJo = lu.journal ? jo : journalAvant;
      nouvPo = lu.pollinisations ? po : pollinAvant;
      bilan = 'Import terminé';
    } else {
      const a = fusionner(avant, pl, 'P'), b = fusionner(semisAvant, se, 'S'), c = fusionner(tourbAvant, to, 'T'), e = fusionner(pollinAvant, po, 'X');
      // (le journal n'entre pas dans le bilan : ce sont des observations, pas des fiches)
      nouvPl = a.liste; nouvSe = b.liste; nouvTo = c.liste; nouvJo = fusionner(journalAvant, jo, 'O').liste; nouvPo = e.liste;
      const ajout = a.ajout + b.ajout + c.ajout + e.ajout, maj = a.misesAJour + b.misesAJour + c.misesAJour + e.misesAJour;
      bilan = [ajout ? `${ajout} ajouté${ajout > 1 ? 's' : ''}` : '', maj ? `${maj} mis à jour` : ''].filter(Boolean).join(', ') || 'Rien à importer';
    }
    const mig = integrerGraines(nouvPl, nouvSe);
    d.plantes.set(mig.plantes.map(sansMarque));
    d.semis.set(mig.semis.map(sansMarque));
    d.tourbieres.set(nouvTo.map(sansMarque));
    d.journal.set(nouvJo.map(sansMarque));
    d.pollinisations.set(nouvPo.map(sansMarque));
    d.meta.update(m => ({ ...m, importe: dateDuJour() }));
    d.sauver(); d.sauverSemis(); d.sauverTourb(); d.sauverJournal(); d.sauverPollinisations();
    this.toast.afficher(bilan, { label: 'Annuler', executer: () => this.annulerImport(avant, importeAvant, semisAvant, tourbAvant, journalAvant, pollinAvant) });
    this.nav.aller('/');
  }

  /* ---------- Import de nouvelles plantes (CSV) ----------
     Un CSV de plantes à AJOUTER à la collection (format : docs/format-nouvelles-plantes.md).
     Toutes les lignes deviennent de nouvelles fiches (P0xx suivants), la colonne « id »
     éventuelle est ignorée : rien n'est remplacé ni supprimé. Une plante déjà présente
     (même genre + nom et même fournisseur ou même lien vendeur) est laissée de côté,
     pour qu'un fichier importé deux fois ne crée pas de doublons. */
  async lireNouvellesPlantes(f: File): Promise<{ plantes: Plante[]; doublons: string[]; ignorees: number } | { erreur: string }> {
    const r = csvVersFiches<Plante>(lireCSV(await f.text()), COLONNES_CSV, 'P');
    if (r.erreur !== undefined) return { erreur: r.erreur };
    const cle = (p: Plante): string => cleSimplifiee(nomComplet(p));
    const deja = this.donnees.plantes();
    const plantes: Plante[] = [], doublons: string[] = [];
    for (const p of r.plantes) {
      delete p.photos; // pas de photos dans ce fichier : on les ajoute ensuite sur la fiche
      p._idGenere = true; // toujours une nouvelle fiche
      const present = [...deja, ...plantes].some(x => cle(x) === cle(p) &&
        ((!!p.url && x.url === p.url) || cleSimplifiee(x.fournisseur) === cleSimplifiee(p.fournisseur)));
      if (present) doublons.push(nomComplet(p)); else plantes.push(p);
    }
    return { plantes, doublons, ignorees: r.ignorees };
  }
  // Ajoute les nouvelles plantes lues par lireNouvellesPlantes (avec « Annuler » ensuite).
  ajouterNouvellesPlantes(plantes: Plante[]): Promise<void> {
    return this.appliquer({ plantes }, false);
  }

  // « Revenir aux données d'avant le dernier import » (copie gardée sur le téléphone).
  revenirAvantImport(): void {
    const lire = <T>(cle: string): T | null => JSON.parse(localStorage.getItem(cle) || 'null');
    this.annulerImport(lire<Plante[]>(CLE_AVANT_IMPORT) || [], this.donnees.meta().importe, lire<Semis[]>(CLE_SEMIS_AVANT_IMPORT), lire<Tourbiere[]>(CLE_TOURB_AVANT_IMPORT), lire<Observation[]>(CLE_JOURNAL_AVANT_IMPORT), lire<Pollinisation[]>(CLE_POLLIN_AVANT_IMPORT));
  }

  // Bouton « Annuler » après un import : remet les données d'avant.
  private annulerImport(avant: Plante[], importeAvant: string | undefined, semisAvant: Semis[] | null, tourbAvant: Tourbiere[] | null, journalAvant: Observation[] | null, pollinAvant: Pollinisation[] | null = null): void {
    const d = this.donnees;
    d.plantes.set(avant);
    if (semisAvant) d.semis.set(semisAvant);
    if (tourbAvant) d.tourbieres.set(tourbAvant);
    if (journalAvant) d.journal.set(journalAvant);
    if (pollinAvant) d.pollinisations.set(pollinAvant);
    d.meta.update(m => ({ ...m, importe: importeAvant }));
    d.sauver(); d.sauverSemis(); d.sauverTourb(); d.sauverJournal(); d.sauverPollinisations();
    localStorage.removeItem(CLE_AVANT_IMPORT);
    localStorage.removeItem(CLE_SEMIS_AVANT_IMPORT);
    localStorage.removeItem(CLE_TOURB_AVANT_IMPORT);
    localStorage.removeItem(CLE_JOURNAL_AVANT_IMPORT);
    localStorage.removeItem(CLE_POLLIN_AVANT_IMPORT);
    this.toast.afficher(`Données d’avant l’import restaurées (${d.plantes().length} plantes, ${d.semis().length} semis)`);
    this.nav.aller('/');
  }
}
