/* sauvegarde/sauvegarde/sauvegarde.ts — onglet « Sauvegarde » (#/reglages)
   « Exporter » crée un zip (collection, semis, pollinisations, tourbières, journal, photos) ;
   « Importer » lit un zip ou un CSV, puis propose « Ajouter à mes données » ou « Remplacer… » ;
   « Nouvelles plantes » ajoute à la collection les plantes d'un CSV préparé à part.
   Le travail lui-même est fait par sauvegarde/shared/sauvegarde.service.ts. */
import { Component, computed, inject, signal } from '@angular/core';
import { LectureImport, Plante } from '../../core/modeles';
import { Separateur } from '../../shared/separateur/separateur';
import { VERSION } from '../../core/constantes';
import { photosDe } from '../../shared/fiches';
import { pluriel } from '../../shared/texte';
import { DonneesService } from '../../core/donnees.service';
import { SauvegardeService } from '../shared/sauvegarde.service';
import { Pluriel } from '../../shared/pluriel';

/** Résumé du fichier choisi, avant de l'importer */
interface Resume { fichier: string; contenu: string; ignorees: string; graines: string; remplace: string; lecture: LectureImport }
/** Résumé d'un CSV de nouvelles plantes, avant de les ajouter */
interface ResumeNouvelles { fichier: string; plantes: Plante[]; noms: string[]; doublons: string[]; ignorees: number }

@Component({
  selector: 'lbc-sauvegarde',
  imports: [Separateur, Pluriel],
  templateUrl: './sauvegarde.html',
})
export class Sauvegarde {
  protected readonly donnees = inject(DonneesService);
  private readonly sauvegarde = inject(SauvegardeService);
  protected readonly version = VERSION;

  protected readonly pollinisations = computed(() => pluriel(this.donnees.pollinisations().length, 'pollinisation', 'pollinisations'));
  protected readonly tourbieres = computed(() => pluriel(this.donnees.tourbieres().length, 'tourbière', 'tourbières'));
  protected readonly observations = computed(() => pluriel(this.donnees.journal().length, 'observation', 'observations'));
  protected readonly dateExport = computed(() => { const horodatage = this.donnees.meta().export; return horodatage ? new Date(horodatage).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; });
  protected readonly importe = computed(() => { const dateImport = this.donnees.meta().importe; return dateImport ? dateImport.split('-').reverse().join('/') : '—'; });
  // (relu à chaque changement des données : la copie est faite ou effacée en même temps)
  protected readonly avantImport = computed(() => { this.donnees.plantes(); return this.sauvegarde.aCopieAvantImport(); });

  /* Import d'une sauvegarde */
  protected readonly resume = signal<Resume | null>(null);
  protected readonly erreurImport = signal('');
  protected readonly enCours = signal(false);
  /* Nouvelles plantes */
  protected readonly resumeNouvelles = signal<ResumeNouvelles | null>(null);
  protected readonly erreurNouvelles = signal('');

  exporter(): void { this.sauvegarde.exporter(); }

  revenirAvantImport(): void {
    if (!confirm('Remplacer la collection actuelle par celle d’avant le dernier import ?')) return;
    this.sauvegarde.revenirAvantImport();
  }

  // Fichier choisi (zip ou CSV de sauvegarde) : on lit et on résume, sans rien changer encore.
  async choisir(evenement: Event): Promise<void> {
    const champ = evenement.target as HTMLInputElement;
    const fichier = champ.files?.[0];
    champ.value = '';
    if (!fichier) return;
    this.resume.set(null); this.erreurImport.set(''); this.enCours.set(false);
    let lecture: LectureImport;
    try { lecture = await this.sauvegarde.lireFichier(fichier); } catch (erreur) { this.erreurImport.set(`Fichier illisible : ${(erreur as Error).message}`); return; }
    if (lecture.erreur) { this.erreurImport.set(lecture.erreur); return; }
    const plantesLues = lecture.plantes || [], semisLus = lecture.semis || [], tourbieresLues = lecture.tourbieres || [], journalLu = lecture.journal || [], pollinisationsLues = lecture.pollinisations || [];
    const donnees = this.donnees;
    const graines = plantesLues.filter(plante => plante.forme === 'graines').length;
    const nombrePlantes = plantesLues.length - graines, nombreSemis = semisLus.length + graines;
    const nombrePhotos = [...plantesLues, ...semisLus, ...tourbieresLues].reduce((total, fiche) => total + photosDe(fiche).length, 0);
    const contenu = [nombrePlantes ? pluriel(nombrePlantes, 'plante', 'plantes') : '', nombreSemis ? pluriel(nombreSemis, 'semis', 'semis') : '', pollinisationsLues.length ? pluriel(pollinisationsLues.length, 'pollinisation', 'pollinisations') : '', tourbieresLues.length ? pluriel(tourbieresLues.length, 'tourbière', 'tourbières') : '', journalLu.length ? pluriel(journalLu.length, 'observation du journal', 'observations du journal') : '', nombrePhotos ? pluriel(nombrePhotos, 'photo', 'photos') : ''].filter(Boolean).join(', ');
    const remplace = [lecture.plantes ? `les ${donnees.plantes().length} plantes` : '', lecture.semis ? `les ${donnees.semis().length} semis` : '', lecture.pollinisations ? `les ${donnees.pollinisations().length} pollinisations` : '', lecture.tourbieres ? `les ${donnees.tourbieres().length} tourbières` : '', lecture.journal ? `le journal (${pluriel(donnees.journal().length, 'observation', 'observations')})` : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' et $1');
    this.resume.set({
      fichier: fichier.name,
      contenu: contenu || 'rien à importer',
      ignorees: lecture.ignorees ? pluriel(lecture.ignorees, 'ligne sans nom ignorée', 'lignes sans nom ignorées') : '',
      graines: graines ? pluriel(graines, 'lot', 'lots') : '',
      remplace: remplace || 'mes données',
      lecture: lecture,
    });
  }
  // « Ajouter à mes données » (remplacer = false) ou « Remplacer … » (remplacer = true)
  async appliquer(remplacer: boolean): Promise<void> {
    const resume = this.resume();
    if (!resume || this.enCours()) return;
    this.enCours.set(true);
    await this.sauvegarde.appliquer(resume.lecture, remplacer);
  }

  // CSV de nouvelles plantes choisi : on résume ce qui sera ajouté.
  async choisirNouvelles(evenement: Event): Promise<void> {
    const champ = evenement.target as HTMLInputElement;
    const fichier = champ.files?.[0];
    champ.value = '';
    if (!fichier) return;
    this.resumeNouvelles.set(null); this.erreurNouvelles.set(''); this.enCours.set(false);
    try {
      const resultat = await this.sauvegarde.lireNouvellesPlantes(fichier);
      if ('erreur' in resultat) { this.erreurNouvelles.set(resultat.erreur); return; }
      this.resumeNouvelles.set({ fichier: fichier.name, ...resultat, noms: resultat.plantes.map(plante => [plante.genre, plante.nom].filter(Boolean).join(' ')) });
    } catch (erreur) { this.erreurNouvelles.set(`Fichier illisible : ${(erreur as Error).message}`); }
  }
  async ajouterNouvelles(): Promise<void> {
    const resume = this.resumeNouvelles();
    if (!resume || !resume.plantes.length || this.enCours()) return;
    this.enCours.set(true);
    await this.sauvegarde.ajouterNouvellesPlantes(resume.plantes);
  }
}
