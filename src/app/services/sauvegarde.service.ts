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
import { CLE_AVANT_IMPORT, CLE_JOURNAL_AVANT_IMPORT, CLE_POLLINISATIONS_AVANT_IMPORT, CLE_SEMIS_AVANT_IMPORT, CLE_TOURBIERES_AVANT_IMPORT, COLONNES_CSV, COLONNES_JOURNAL, COLONNES_POLLINISATIONS, COLONNES_SEMIS, COLONNES_TOURBIERES } from '../outils/constantes';
import { csvVersFiches, lireCSV, versCSV, versCSVJournal, versCSVPollinisations, versCSVSemis, versCSVTourbieres } from '../outils/csv';
import { fusionner, integrerGraines, normaliserPhotos, normaliserSemis, normaliserTourbiere, nouvelIdPhoto, photosDe, sansMarque } from '../outils/fiches';
import { nomComplet, cleSimplifiee, pluriel } from '../outils/texte';
import { dateDuJour } from '../outils/dates';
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
  private readonly navigation = inject(NavigationService);

  /** Vrai si une copie des données d'avant le dernier import est gardée */
  aCopieAvantImport(): boolean { return !!localStorage.getItem(CLE_AVANT_IMPORT); }

  /* ---------- Export ---------- */
  // Fabrique le zip de sauvegarde et le propose au partage (iPhone) ou au téléchargement.
  async exporter(): Promise<void> {
    const donnees = this.donnees;
    const plantes = donnees.plantes(), semis = donnees.semis(), tourbieres = donnees.tourbieres(), journal = donnees.journal(), pollinisations = donnees.pollinisations();
    const ids = [...plantes, ...semis, ...tourbieres].flatMap(photosDe);
    let nom = `la-belle-carnivore-${dateDuJour()}.csv`, contenu: string | Blob = versCSV(plantes), type = 'text/csv';
    if (ids.length || semis.length || tourbieres.length || journal.length || pollinisations.length) {
      if (ids.length) this.toast.afficher('Préparation de l’export avec les photos…');
      const encodeur = new TextEncoder();
      const fichiers: FichierZip[] = [{ nom: 'collection.csv', donnees: encodeur.encode(contenu) }];
      if (semis.length) fichiers.push({ nom: 'semis.csv', donnees: encodeur.encode(versCSVSemis(semis)) });
      if (pollinisations.length) fichiers.push({ nom: 'pollinisations.csv', donnees: encodeur.encode(versCSVPollinisations(pollinisations)) });
      if (tourbieres.length) fichiers.push({ nom: 'tourbieres.csv', donnees: encodeur.encode(versCSVTourbieres(tourbieres)) });
      if (journal.length) fichiers.push({ nom: 'journal.csv', donnees: encodeur.encode(versCSVJournal(journal)) });
      for (const id of ids) {
        const photo = await this.photos.lire(id).catch(() => null);
        if (photo) fichiers.push({ nom: `photos/${id}.jpg`, donnees: new Uint8Array(await photo.arrayBuffer()) });
      }
      nom = `la-belle-carnivore-${dateDuJour()}.zip`; contenu = creerZip(fichiers); type = 'application/zip';
    }
    const fichier = new File([contenu], nom, { type });
    let fait = false;
    if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
      try {
        await navigator.share({ files: [fichier], title: nom });
        fait = true;
      } catch (erreur) {
        if ((erreur as Error).name === 'AbortError') return; // partage annulé
      }
    }
    if (!fait) {
      const url = URL.createObjectURL(new Blob([contenu], { type }));
      const lien = document.createElement('a');
      lien.href = url; lien.download = nom;
      document.body.appendChild(lien); lien.click(); lien.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    donnees.mettreAJourMeta({ export: Date.now() });
    this.toast.afficher('Export prêt');
  }

  /* ---------- Import ---------- */
  /* Lit un zip (collection.csv, semis.csv, pollinisations.csv, tourbieres.csv, journal.csv, photos/) ou un CSV seul */
  async lireFichier(fichier: File): Promise<LectureImport> {
    const tete = new Uint8Array(await fichier.slice(0, 4).arrayBuffer());
    let entrees: EntreesZip | null = null;
    let texteCollection: string | null = null, texteSemis: string | null = null, texteTourbieres: string | null = null, texteJournal: string | null = null, textePollinisations: string | null = null;
    if (tete[0] === 0x50 && tete[1] === 0x4b) {
      entrees = await lireZip(fichier);
      const noms = [...entrees.keys()];
      const nomSemis = noms.find(nom => /(^|\/)semis\.csv$/i.test(nom));
      const nomTourbieres = noms.find(nom => /(^|\/)tourbieres\.csv$/i.test(nom));
      const nomJournal = noms.find(nom => /(^|\/)journal\.csv$/i.test(nom));
      const nomPollinisations = noms.find(nom => /(^|\/)pollinisations\.csv$/i.test(nom));
      const nomCollection = noms.find(nom => /\.csv$/i.test(nom) && nom !== nomSemis && nom !== nomTourbieres && nom !== nomJournal && nom !== nomPollinisations);
      if (!nomSemis && !nomCollection && !nomTourbieres && !nomJournal && !nomPollinisations) throw new Error('aucun fichier CSV dans le zip');
      if (nomPollinisations) textePollinisations = new TextDecoder().decode(await lireEntree(entrees, nomPollinisations));
      if (nomJournal) texteJournal = new TextDecoder().decode(await lireEntree(entrees, nomJournal));
      if (nomTourbieres) texteTourbieres = new TextDecoder().decode(await lireEntree(entrees, nomTourbieres));
      if (nomCollection) texteCollection = new TextDecoder().decode(await lireEntree(entrees, nomCollection));
      if (nomSemis) texteSemis = new TextDecoder().decode(await lireEntree(entrees, nomSemis));
    } else {
      const texte = await fichier.text();
      const entetes = (lireCSV(texte)[0] || []).map(entete => entete.trim().toLowerCase());
      if (entetes.includes('mere') && entetes.includes('pere')) textePollinisations = texte;
      else if (entetes.includes('dates') || entetes.includes('code')) texteSemis = texte;
      else if (entetes.includes('plante') && entetes.includes('date')) texteJournal = texte;
      else if (!entetes.includes('genre') && entetes.every(entete => COLONNES_TOURBIERES.includes(entete))) texteTourbieres = texte;
      else texteCollection = texte;
    }
    // photos : « photos/xxx.jpg@2026-09-29 » -> nom de fichier + date
    const separerPhotos = (fiche: FicheBase): void => {
      const dates: DatesPhotos = {};
      fiche.photos = photosDe(fiche).map(photo => { const [nom, date] = photo.split('@'); if (date) dates[nom] = date; return nom; });
      if (!fiche.photos.length) delete fiche.photos;
      fiche._datesNoms = dates;
    };
    const lecture: LectureImport & { ignorees: number } = { entrees, ignorees: 0 };
    if (texteCollection !== null) {
      const resultat = csvVersFiches<Plante>(lireCSV(texteCollection), COLONNES_CSV, 'P');
      if (resultat.erreur !== undefined && texteSemis === null && texteTourbieres === null) return { erreur: resultat.erreur };
      if (resultat.erreur === undefined) { lecture.plantes = resultat.plantes.map(normaliserPhotos); lecture.plantes.forEach(separerPhotos); lecture.ignorees += resultat.ignorees; }
    }
    if (texteSemis !== null) {
      const resultat = csvVersFiches<Semis>(lireCSV(texteSemis), COLONNES_SEMIS, 'S');
      if (resultat.erreur !== undefined && !lecture.plantes && texteTourbieres === null) return { erreur: resultat.erreur };
      if (resultat.erreur === undefined) {
        lecture.semis = resultat.plantes.map(normaliserSemis); lecture.semis.forEach(separerPhotos); lecture.ignorees += resultat.ignorees;
      }
    }
    if (texteTourbieres !== null) {
      const resultat = csvVersFiches<Tourbiere>(lireCSV(texteTourbieres), COLONNES_TOURBIERES, 'T');
      if (resultat.erreur === undefined) { lecture.tourbieres = resultat.plantes.map(normaliserTourbiere); lecture.tourbieres.forEach(separerPhotos); lecture.ignorees += resultat.ignorees; }
    }
    if (texteJournal !== null) {
      // (identifiants O001… ; une observation sans date ou sans plante est laissée de côté)
      const resultat = csvVersFiches<Observation>(lireCSV(texteJournal), COLONNES_JOURNAL, 'O');
      if (resultat.erreur === undefined) {
        const valides = resultat.plantes.filter(observation => observation.plante && observation.date);
        lecture.journal = valides; lecture.ignorees += resultat.ignorees + resultat.plantes.length - valides.length;
      }
    }
    if (textePollinisations !== null) {
      const resultat = csvVersFiches<Pollinisation>(lireCSV(textePollinisations), COLONNES_POLLINISATIONS, 'X', 'mere');
      if (resultat.erreur === undefined) { lecture.pollinisations = resultat.plantes; lecture.ignorees += resultat.ignorees; }
      else if (!lecture.plantes && !lecture.semis && !lecture.tourbieres && !lecture.journal) return { erreur: resultat.erreur };
    }
    if (!lecture.plantes && !lecture.semis && !lecture.tourbieres && !lecture.journal && !lecture.pollinisations) return { erreur: 'Aucune fiche avec un nom dans ce fichier.' };
    return lecture;
  }

  /* Rattache les photos importées : prises dans le zip, ou déjà présentes sur le téléphone */
  private async resoudrePhotos(fiche: FicheBase, entrees: EntreesZip | null | undefined): Promise<void> {
    const ids: IdPhoto[] = [], dates: DatesPhotos = {};
    for (const nom of photosDe(fiche)) {
      const base = nom.replace(/^.*\//, '').replace(/\.jpe?g$/i, '');
      let id: IdPhoto | null = null;
      try {
        if (await this.photos.lire(base)) id = base;
        else if (entrees && entrees.has(nom)) {
          id = nouvelIdPhoto();
          await this.photos.enregistrer(id, new Blob([await lireEntree(entrees, nom)], { type: 'image/jpeg' }));
        }
      } catch (erreur) { /* photo illisible : ignorée */ }
      if (id) { ids.push(id); if (fiche._datesNoms && fiche._datesNoms[nom]) dates[id] = fiche._datesNoms[nom]; }
    }
    delete fiche._datesNoms;
    if (ids.length) fiche.photos = ids; else delete fiche.photos;
    if (Object.keys(dates).length) fiche.datesPhotos = dates;
  }

  // Applique un import lu par lireFichier : remplacer = true pour « Remplacer », false pour « Ajouter ».
  async appliquer(lecture: LectureImport, remplacer: boolean): Promise<void> {
    const donnees = this.donnees;
    const plantesLues = lecture.plantes || [], semisLus = lecture.semis || [], tourbieresLues = lecture.tourbieres || [], journalLu = lecture.journal || [], pollinisationsLues = lecture.pollinisations || [];
    for (const fiche of [...plantesLues, ...semisLus, ...tourbieresLues]) await this.resoudrePhotos(fiche, lecture.entrees);
    const plantesAvant = donnees.plantes(), semisAvant = donnees.semis(), tourbieresAvant = donnees.tourbieres(), journalAvant = donnees.journal(), pollinisationsAvant = donnees.pollinisations(), importeAvant = donnees.meta().importe;
    try {
      localStorage.setItem(CLE_AVANT_IMPORT, JSON.stringify(plantesAvant));
      localStorage.setItem(CLE_SEMIS_AVANT_IMPORT, JSON.stringify(semisAvant));
      localStorage.setItem(CLE_TOURBIERES_AVANT_IMPORT, JSON.stringify(tourbieresAvant));
      localStorage.setItem(CLE_JOURNAL_AVANT_IMPORT, JSON.stringify(journalAvant));
      localStorage.setItem(CLE_POLLINISATIONS_AVANT_IMPORT, JSON.stringify(pollinisationsAvant));
    } catch (erreur) { /* place insuffisante : l'annulation immédiate reste possible */ }
    let nouvellesPlantes: Plante[], nouveauxSemis: Semis[], nouvellesTourbieres: Tourbiere[], nouveauJournal: Observation[], nouvellesPollinisations: Pollinisation[], bilan: string;
    if (remplacer) {
      nouvellesPlantes = lecture.plantes ? plantesLues : plantesAvant;
      nouveauxSemis = lecture.semis ? semisLus : semisAvant;
      nouvellesTourbieres = lecture.tourbieres ? tourbieresLues : tourbieresAvant;
      nouveauJournal = lecture.journal ? journalLu : journalAvant;
      nouvellesPollinisations = lecture.pollinisations ? pollinisationsLues : pollinisationsAvant;
      bilan = 'Import terminé';
    } else {
      const fusionPlantes = fusionner(plantesAvant, plantesLues, 'P'), fusionSemis = fusionner(semisAvant, semisLus, 'S'), fusionTourbieres = fusionner(tourbieresAvant, tourbieresLues, 'T'), fusionPollinisations = fusionner(pollinisationsAvant, pollinisationsLues, 'X');
      // (le journal n'entre pas dans le bilan : ce sont des observations, pas des fiches)
      nouvellesPlantes = fusionPlantes.liste; nouveauxSemis = fusionSemis.liste; nouvellesTourbieres = fusionTourbieres.liste; nouveauJournal = fusionner(journalAvant, journalLu, 'O').liste; nouvellesPollinisations = fusionPollinisations.liste;
      const ajouts = fusionPlantes.ajout + fusionSemis.ajout + fusionTourbieres.ajout + fusionPollinisations.ajout, misesAJour = fusionPlantes.misesAJour + fusionSemis.misesAJour + fusionTourbieres.misesAJour + fusionPollinisations.misesAJour;
      bilan = [ajouts ? pluriel(ajouts, 'ajouté', 'ajoutés') : '', misesAJour ? `${misesAJour} mis à jour` : ''].filter(Boolean).join(', ') || 'Rien à importer';
    }
    const migration = integrerGraines(nouvellesPlantes, nouveauxSemis);
    donnees.plantes.set(migration.plantes.map(sansMarque));
    donnees.semis.set(migration.semis.map(sansMarque));
    donnees.tourbieres.set(nouvellesTourbieres.map(sansMarque));
    donnees.journal.set(nouveauJournal.map(sansMarque));
    donnees.pollinisations.set(nouvellesPollinisations.map(sansMarque));
    donnees.meta.update(ancienne => ({ ...ancienne, importe: dateDuJour() }));
    donnees.sauver(); donnees.sauverSemis(); donnees.sauverTourbieres(); donnees.sauverJournal(); donnees.sauverPollinisations();
    this.toast.afficher(bilan, { label: 'Annuler', executer: () => this.annulerImport(plantesAvant, importeAvant, semisAvant, tourbieresAvant, journalAvant, pollinisationsAvant) });
    this.navigation.aller('/');
  }

  /* ---------- Import de nouvelles plantes (CSV) ----------
     Un CSV de plantes à AJOUTER à la collection (format : docs/format-nouvelles-plantes.md).
     Toutes les lignes deviennent de nouvelles fiches (P0xx suivants), la colonne « id »
     éventuelle est ignorée : rien n'est remplacé ni supprimé. Une plante déjà présente
     (même genre + nom et même fournisseur ou même lien vendeur) est laissée de côté,
     pour qu'un fichier importé deux fois ne crée pas de doublons. */
  async lireNouvellesPlantes(fichier: File): Promise<{ plantes: Plante[]; doublons: string[]; ignorees: number } | { erreur: string }> {
    const resultat = csvVersFiches<Plante>(lireCSV(await fichier.text()), COLONNES_CSV, 'P');
    if (resultat.erreur !== undefined) return { erreur: resultat.erreur };
    const cle = (plante: Plante): string => cleSimplifiee(nomComplet(plante));
    const deja = this.donnees.plantes();
    const plantes: Plante[] = [], doublons: string[] = [];
    for (const plante of resultat.plantes) {
      delete plante.photos; // pas de photos dans ce fichier : on les ajoute ensuite sur la fiche
      plante._idGenere = true; // toujours une nouvelle fiche
      const present = [...deja, ...plantes].some(autre => cle(autre) === cle(plante) &&
        ((!!plante.url && autre.url === plante.url) || cleSimplifiee(autre.fournisseur) === cleSimplifiee(plante.fournisseur)));
      if (present) doublons.push(nomComplet(plante)); else plantes.push(plante);
    }
    return { plantes, doublons, ignorees: resultat.ignorees };
  }
  // Ajoute les nouvelles plantes lues par lireNouvellesPlantes (avec « Annuler » ensuite).
  ajouterNouvellesPlantes(plantes: Plante[]): Promise<void> {
    return this.appliquer({ plantes }, false);
  }

  // « Revenir aux données d'avant le dernier import » (copie gardée sur le téléphone).
  revenirAvantImport(): void {
    const lire = <T>(cle: string): T | null => JSON.parse(localStorage.getItem(cle) || 'null');
    const semisAvant = lire<Semis[]>(CLE_SEMIS_AVANT_IMPORT), tourbieresAvant = lire<Tourbiere[]>(CLE_TOURBIERES_AVANT_IMPORT);
    this.annulerImport((lire<Plante[]>(CLE_AVANT_IMPORT) || []).map(normaliserPhotos), this.donnees.meta().importe, semisAvant && semisAvant.map(normaliserSemis),
      tourbieresAvant && tourbieresAvant.map(normaliserTourbiere), lire<Observation[]>(CLE_JOURNAL_AVANT_IMPORT), lire<Pollinisation[]>(CLE_POLLINISATIONS_AVANT_IMPORT));
  }

  // Bouton « Annuler » après un import : remet les données d'avant.
  private annulerImport(plantesAvant: Plante[], importeAvant: string | undefined, semisAvant: Semis[] | null, tourbieresAvant: Tourbiere[] | null, journalAvant: Observation[] | null, pollinisationsAvant: Pollinisation[] | null = null): void {
    const donnees = this.donnees;
    donnees.plantes.set(plantesAvant);
    if (semisAvant) donnees.semis.set(semisAvant);
    if (tourbieresAvant) donnees.tourbieres.set(tourbieresAvant);
    if (journalAvant) donnees.journal.set(journalAvant);
    if (pollinisationsAvant) donnees.pollinisations.set(pollinisationsAvant);
    donnees.meta.update(ancienne => ({ ...ancienne, importe: importeAvant }));
    donnees.sauver(); donnees.sauverSemis(); donnees.sauverTourbieres(); donnees.sauverJournal(); donnees.sauverPollinisations();
    localStorage.removeItem(CLE_AVANT_IMPORT);
    localStorage.removeItem(CLE_SEMIS_AVANT_IMPORT);
    localStorage.removeItem(CLE_TOURBIERES_AVANT_IMPORT);
    localStorage.removeItem(CLE_JOURNAL_AVANT_IMPORT);
    localStorage.removeItem(CLE_POLLINISATIONS_AVANT_IMPORT);
    this.toast.afficher(`Données d’avant l’import restaurées (${donnees.plantes().length} plantes, ${donnees.semis().length} semis)`);
    this.navigation.aller('/');
  }
}
