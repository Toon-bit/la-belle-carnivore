/* ecrans/sauvegarde/sauvegarde.ts — onglet « Sauvegarde » (#/reglages)
   « Exporter » crée un zip (collection, semis, pollinisations, tourbières, journal, photos) ;
   « Importer » lit un zip ou un CSV, puis propose « Ajouter à mes données » ou « Remplacer… » ;
   « Nouvelles plantes » ajoute à la collection les plantes d'un CSV préparé à part.
   Le travail lui-même est fait par services/sauvegarde.service.ts. */
import { Component, computed, inject, signal } from '@angular/core';
import { LectureImport, Plante } from '../../modeles';
import { Separateur } from '../../partage/separateur';
import { VERSION } from '../../outils/constantes';
import { photosDe } from '../../outils/fiches';
import { pluriel } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { SauvegardeService } from '../../services/sauvegarde.service';

/** Résumé du fichier choisi, avant de l'importer */
interface Resume { fichier: string; contenu: string; ignorees: string; graines: string; remplace: string; lu: LectureImport }
/** Résumé d'un CSV de nouvelles plantes, avant de les ajouter */
interface ResumeNouvelles { fichier: string; plantes: Plante[]; noms: string[]; doublons: string[]; ignorees: number }

@Component({
  selector: 'lbc-sauvegarde',
  imports: [Separateur],
  templateUrl: './sauvegarde.html',
})
export class Sauvegarde {
  protected readonly donnees = inject(DonneesService);
  private readonly sauvegarde = inject(SauvegardeService);
  protected readonly version = VERSION;

  protected readonly pollinisations = computed(() => pluriel(this.donnees.pollinisations().length, 'pollinisation', 'pollinisations'));
  protected readonly tourbieres = computed(() => pluriel(this.donnees.tourbieres().length, 'tourbière', 'tourbières'));
  protected readonly observations = computed(() => pluriel(this.donnees.journal().length, 'observation', 'observations'));
  protected readonly dateExport = computed(() => { const e = this.donnees.meta().export; return e ? new Date(e).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; });
  protected readonly importe = computed(() => { const i = this.donnees.meta().importe; return i ? i.split('-').reverse().join('/') : '—'; });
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
  async choisir(e: Event): Promise<void> {
    const champ = e.target as HTMLInputElement;
    const f = champ.files?.[0];
    champ.value = '';
    if (!f) return;
    this.resume.set(null); this.erreurImport.set(''); this.enCours.set(false);
    let lu: LectureImport;
    try { lu = await this.sauvegarde.lireFichier(f); } catch (err) { this.erreurImport.set(`Fichier illisible : ${(err as Error).message}`); return; }
    if (lu.erreur) { this.erreurImport.set(lu.erreur); return; }
    const pl = lu.plantes || [], se = lu.semis || [], to = lu.tourbieres || [], jo = lu.journal || [], po = lu.pollinisations || [];
    const d = this.donnees;
    const graines = pl.filter(p => p.forme === 'graines').length;
    const nbPl = pl.length - graines, nbSe = se.length + graines;
    const nbPhotos = [...pl, ...se, ...to].reduce((n, p) => n + photosDe(p).length, 0);
    const contenu = [nbPl ? pluriel(nbPl, 'plante', 'plantes') : '', nbSe ? pluriel(nbSe, 'semis', 'semis') : '', po.length ? pluriel(po.length, 'pollinisation', 'pollinisations') : '', to.length ? pluriel(to.length, 'tourbière', 'tourbières') : '', jo.length ? pluriel(jo.length, 'observation du journal', 'observations du journal') : '', nbPhotos ? pluriel(nbPhotos, 'photo', 'photos') : ''].filter(Boolean).join(', ');
    const remplace = [lu.plantes ? `les ${d.plantes().length} plantes` : '', lu.semis ? `les ${d.semis().length} semis` : '', lu.pollinisations ? `les ${d.pollinisations().length} pollinisations` : '', lu.tourbieres ? `les ${d.tourbieres().length} tourbières` : '', lu.journal ? `le journal (${pluriel(d.journal().length, 'observation', 'observations')})` : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' et $1');
    this.resume.set({
      fichier: f.name,
      contenu: contenu || 'rien à importer',
      ignorees: lu.ignorees ? pluriel(lu.ignorees, 'ligne sans nom ignorée', 'lignes sans nom ignorées') : '',
      graines: graines ? pluriel(graines, 'lot', 'lots') : '',
      remplace: remplace || 'mes données',
      lu,
    });
  }
  // « Ajouter à mes données » (remplacer = false) ou « Remplacer … » (remplacer = true)
  async appliquer(remplacer: boolean): Promise<void> {
    const r = this.resume();
    if (!r || this.enCours()) return;
    this.enCours.set(true);
    await this.sauvegarde.appliquer(r.lu, remplacer);
  }

  // CSV de nouvelles plantes choisi : on résume ce qui sera ajouté.
  async choisirNouvelles(e: Event): Promise<void> {
    const champ = e.target as HTMLInputElement;
    const f = champ.files?.[0];
    champ.value = '';
    if (!f) return;
    this.resumeNouvelles.set(null); this.erreurNouvelles.set(''); this.enCours.set(false);
    try {
      const r = await this.sauvegarde.lireNouvellesPlantes(f);
      if ('erreur' in r) { this.erreurNouvelles.set(r.erreur); return; }
      this.resumeNouvelles.set({ fichier: f.name, ...r, noms: r.plantes.map(p => [p.genre, p.nom].filter(Boolean).join(' ')) });
    } catch (err) { this.erreurNouvelles.set(`Fichier illisible : ${(err as Error).message}`); }
  }
  async ajouterNouvelles(): Promise<void> {
    const r = this.resumeNouvelles();
    if (!r || !r.plantes.length || this.enCours()) return;
    this.enCours.set(true);
    await this.sauvegarde.ajouterNouvellesPlantes(r.plantes);
  }
}
