/* =====================================================================
   sauvegarde/shared/sauvegarde.service.ts — export et import des données
   =====================================================================
   « Exporter » crée un zip (collection.csv, semis.csv, pollinisations.csv, tourbieres.csv, journal.csv, photos/)
   ou un simple CSV s'il n'y a que des plantes sans photo.
   « Importer » lit un zip ou un CSV, puis « Ajouter à mes données » (fusion)
   ou « Remplacer… ». Une copie des données d'avant l'import est gardée pour
   pouvoir revenir en arrière. Même format de fichiers qu'avant Angular. */
import { Injectable, inject } from '@angular/core';
import { DatesPhotos, EntreesZip, FicheBase, FichesParSorte, FichierZip, IdPhoto, LectureImport, Observation, Plante, Pollinisation, Semis, Sorte, Tourbiere } from '../../core/modeles';
import { COLONNES_CSV, COLONNES_JOURNAL, COLONNES_POLLINISATIONS, COLONNES_SEMIS, COLONNES_TOURBIERES, SORTES, SORTES_AVEC_PHOTOS, TIROIRS } from '../../core/constantes';
import { csvVersFiches, lireCSV, versCSV, versCSVJournal, versCSVPollinisations, versCSVSemis, versCSVTourbieres } from './csv';
import { fusionner, integrerGraines, normaliser, normaliserPhotos, normaliserSemis, normaliserTourbiere, nouvelIdPhoto, photosDe, sansMarque } from '../../shared/fiches';
import { nomComplet, cleSimplifiee, pluriel } from '../../shared/texte';
import { dateDuJour } from '../../shared/dates';
import { creerZip, lireEntree, lireZip } from './zip';
import { DonneesService } from '../../core/donnees.service';
import { NavigationService } from '../../core/navigation.service';
import { PhotosService } from '../../core/photos.service';
import { ToastService } from '../../core/toast.service';

/** La liste d'une sorte de données d'avant un import, pour « Annuler » (null : rien à remettre) */
type ListeAvant = <S extends Sorte>(sorte: S) => FichesParSorte[S][] | null;

@Injectable({ providedIn: 'root' })
export class SauvegardeService {
  private readonly donnees = inject(DonneesService);
  private readonly photos = inject(PhotosService);
  private readonly toast = inject(ToastService);
  private readonly navigation = inject(NavigationService);

  /** Vrai si une copie des données d'avant le dernier import est gardée */
  aCopieAvantImport(): boolean { return !!localStorage.getItem(TIROIRS.plantes.avantImport); }

  /* ---------- Export ---------- */
  // Fabrique le zip de sauvegarde et le propose au partage (iPhone) ou au téléchargement.
  async exporter(): Promise<void> {
    const donnees = this.donnees;
    const plantes = donnees.plantes(), semis = donnees.semis(), tourbieres = donnees.tourbieres(), journal = donnees.journal(), pollinisations = donnees.pollinisations();
    const ids = SORTES_AVEC_PHOTOS.flatMap(sorte => donnees.liste(sorte)()).flatMap(photosDe);
    let nom = `la-belle-carnivore-${dateDuJour()}.csv`, contenu: string | Blob = versCSV(plantes), type = 'text/csv';
    let photosIllisibles = 0;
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
        else photosIllisibles++;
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
    this.toast.afficher(photosIllisibles ? `Export prêt, mais il manque ${pluriel(photosIllisibles, 'photo illisible', 'photos illisibles')}` : 'Export prêt');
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
    // photos : « photos/xxx.jpg@2026-09-29 » -> nom de fichier + date (rend une nouvelle fiche)
    const separerPhotos = <T extends FicheBase>(fiche: T): T => {
      const dates: DatesPhotos = {};
      const photos = photosDe(fiche).map(photo => { const [nom, date] = photo.split('@'); if (date) dates[nom] = date; return nom; });
      const separee: T = { ...fiche, photos, _datesNoms: dates };
      if (!photos.length) delete separee.photos;
      return separee;
    };
    const lecture: LectureImport & { ignorees: number } = { entrees, ignorees: 0 };
    if (texteCollection !== null) {
      const resultat = csvVersFiches<Plante>(lireCSV(texteCollection), COLONNES_CSV, 'P');
      if (resultat.erreur !== undefined && texteSemis === null && texteTourbieres === null) return { erreur: resultat.erreur };
      if (resultat.erreur === undefined) { lecture.plantes = resultat.plantes.map(normaliserPhotos).map(separerPhotos); lecture.ignorees += resultat.ignorees; }
    }
    if (texteSemis !== null) {
      const resultat = csvVersFiches<Semis>(lireCSV(texteSemis), COLONNES_SEMIS, 'S');
      if (resultat.erreur !== undefined && !lecture.plantes && texteTourbieres === null) return { erreur: resultat.erreur };
      if (resultat.erreur === undefined) {
        lecture.semis = resultat.plantes.map(normaliserSemis).map(separerPhotos); lecture.ignorees += resultat.ignorees;
      }
    }
    if (texteTourbieres !== null) {
      const resultat = csvVersFiches<Tourbiere>(lireCSV(texteTourbieres), COLONNES_TOURBIERES, 'T');
      if (resultat.erreur === undefined) { lecture.tourbieres = resultat.plantes.map(normaliserTourbiere).map(separerPhotos); lecture.ignorees += resultat.ignorees; }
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

  /* Rattache les photos importées : prises dans le zip, ou déjà présentes sur le téléphone (rend une nouvelle fiche) */
  private async resoudrePhotos<T extends FicheBase>(fiche: T, entrees: EntreesZip | null | undefined): Promise<T> {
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
    const resolue: T = { ...fiche, photos: ids };
    delete resolue._datesNoms;
    if (!ids.length) delete resolue.photos;
    if (Object.keys(dates).length) resolue.datesPhotos = dates;
    return resolue;
  }
  // Rattache les photos de chaque fiche, une fiche après l'autre.
  private async resoudrePhotosDe<T extends FicheBase>(fiches: T[], entrees: EntreesZip | null | undefined): Promise<T[]> {
    const resolues: T[] = [];
    for (const fiche of fiches) resolues.push(await this.resoudrePhotos(fiche, entrees));
    return resolues;
  }

  // Applique un import lu par lireFichier : remplacer = true pour « Remplacer », false pour « Ajouter ».
  async appliquer(lecture: LectureImport, remplacer: boolean): Promise<void> {
    const donnees = this.donnees;
    const plantesLues = await this.resoudrePhotosDe(lecture.plantes || [], lecture.entrees);
    const semisLus = await this.resoudrePhotosDe(lecture.semis || [], lecture.entrees);
    const tourbieresLues = await this.resoudrePhotosDe(lecture.tourbieres || [], lecture.entrees);
    const journalLu = lecture.journal || [], pollinisationsLues = lecture.pollinisations || [];
    const plantesAvant = donnees.plantes(), semisAvant = donnees.semis(), tourbieresAvant = donnees.tourbieres(), journalAvant = donnees.journal(), pollinisationsAvant = donnees.pollinisations(), importeAvant = donnees.meta().importe;
    try {
      for (const sorte of SORTES) localStorage.setItem(TIROIRS[sorte].avantImport, JSON.stringify(donnees.liste(sorte)()));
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
    for (const sorte of SORTES) donnees.sauver(sorte);
    const avant: { [S in Sorte]: FichesParSorte[S][] } = { plantes: plantesAvant, semis: semisAvant, tourbieres: tourbieresAvant, journal: journalAvant, pollinisations: pollinisationsAvant };
    this.toast.afficher(bilan, { label: 'Annuler', executer: () => this.annulerImport(sorte => avant[sorte], importeAvant) });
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
    for (const { photos, ...champs } of resultat.plantes) {
      // (pas de photos dans ce fichier : on les ajoute ensuite sur la fiche ; toujours une nouvelle fiche)
      const plante: Plante = { ...champs, _idGenere: true };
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
    const lireCopie: ListeAvant = sorte => {
      const liste: FichesParSorte[typeof sorte][] | null = JSON.parse(localStorage.getItem(TIROIRS[sorte].avantImport) || 'null');
      return liste && liste.map(fiche => normaliser(sorte, fiche));
    };
    this.annulerImport(lireCopie, this.donnees.meta().importe);
  }

  // Bouton « Annuler » après un import : remet les données d'avant (une liste absente reste telle quelle).
  private annulerImport(listeAvant: ListeAvant, importeAvant: string | undefined): void {
    const donnees = this.donnees;
    const remettre = <S extends Sorte>(sorte: S): void => { const liste = listeAvant(sorte); if (liste) donnees.liste(sorte).set(liste); };
    SORTES.forEach(remettre);
    donnees.meta.update(ancienne => ({ ...ancienne, importe: importeAvant }));
    for (const sorte of SORTES) { donnees.sauver(sorte); localStorage.removeItem(TIROIRS[sorte].avantImport); }
    this.toast.afficher(`Données d’avant l’import restaurées (${donnees.plantes().length} plantes, ${donnees.semis().length} semis)`);
    this.navigation.aller('/');
  }
}
