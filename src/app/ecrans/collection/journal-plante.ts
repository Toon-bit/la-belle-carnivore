/* ecrans/collection/journal-plante.ts — section « Journal » de la fiche plante :
   <section lbc-journal [plante]="p"></section>
   Observations datées (fleurs, urnes ou pièges, notes), de la plus récente à la
   plus ancienne. « Ajouter une observation » ou « Modifier » ouvre un petit
   formulaire sur place ; les champs des urnes (nervures, opercule) n'apparaissent
   que pour les plantes à urnes (voir outils/journal.ts). */
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Observation, Plante } from '../../modeles';
import { dateCourte } from '../../outils/dates';
import { nouvelId } from '../../outils/fiches';
import { piegesDe, resumeObservation } from '../../outils/journal';
import { dateDuJour, comparateurFrancais, nomComplet } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { NavigationService } from '../../services/navigation.service';
import { ToastService } from '../../services/toast.service';

/** Champs du formulaire (la date est obligatoire) */
const CHAMPS_OBS = ['date', 'nb_fleurs', 'couleur_fleurs', 'nb_pieges', 'taille_pieges', 'couleur_pieges', 'nervures', 'opercule', 'notes'] as const;
type ChampObs = typeof CHAMPS_OBS[number];
// Champs proposant les valeurs déjà saisies dans le journal
const SUGGESTIONS: ChampObs[] = ['couleur_fleurs', 'couleur_pieges', 'nervures', 'opercule'];

@Component({
  selector: 'section[lbc-journal]',
  imports: [NgTemplateOutlet],
  host: { class: 'section journal' },
  templateUrl: './journal-plante.html',
})
export class JournalPlante {
  private readonly donnees = inject(DonneesService);
  private readonly nav = inject(NavigationService);
  private readonly toast = inject(ToastService);
  readonly plante = input.required<Plante>();

  /** Urnes, pièges ou feuilles selon le genre (null : rien à observer de ce côté) */
  protected readonly pieges = computed(() => piegesDe(this.plante()));

  /** Observations de la plante, de la plus récente à la plus ancienne */
  protected readonly entrees = computed(() => {
    const id = this.plante().id, pieges = this.pieges();
    return this.donnees.journal().filter(o => o.plante === id)
      .sort((a, b) => b.date.localeCompare(a.date) || comparateurFrancais.compare(b.id, a.id))
      .map(o => ({ o, date: dateCourte(o.date), lignes: resumeObservation(o, pieges) }));
  });

  /** Valeurs déjà saisies dans tout le journal, proposées pendant la saisie */
  protected readonly connues = computed(() => {
    const r: Record<string, string[]> = {};
    for (const k of SUGGESTIONS) r[k] = [...new Set(this.donnees.journal().map(o => String(o[k] ?? '').trim()).filter(Boolean))].sort(comparateurFrancais.compare);
    return r;
  });

  /** Formulaire ouvert : '' pour une nouvelle observation, l'identifiant pour une modification, null fermé */
  protected readonly ouvert = signal<string | null>(null);
  protected readonly erreurDate = signal(false);
  protected readonly confirmeSup = signal(false);
  private valeurs: Partial<Record<ChampObs, string>> = {};

  protected valeur(k: ChampObs): string { return this.valeurs[k] || ''; }

  ouvrir(o?: Observation): void {
    this.valeurs = {};
    for (const k of CHAMPS_OBS) this.valeurs[k] = o ? String(o[k] ?? '') : '';
    if (!o) this.valeurs.date = dateDuJour();
    this.erreurDate.set(false); this.confirmeSup.set(false);
    this.ouvert.set(o ? o.id : '');
    setTimeout(() => document.getElementById('journal-form')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  fermer(): void { this.ouvert.set(null); this.nav.formModifie = false; }

  saisie(e: Event): void {
    const el = e.target as HTMLInputElement;
    if (el.name) this.valeurs[el.name as ChampObs] = el.value;
    if (el.name === 'date' && el.value) this.erreurDate.set(false);
    this.nav.formModifie = true;
  }

  enregistrer(e: Event): void {
    e.preventDefault();
    const id = this.ouvert(), p = this.plante();
    if (id === null) return;
    const val = (k: ChampObs): string => (this.valeurs[k] || '').trim();
    if (!val('date')) { this.erreurDate.set(true); document.getElementById('j-date')?.focus(); return; }
    const journal = this.donnees.journal().slice();
    const ex = id ? journal.find(o => o.id === id) : undefined;
    const o: Observation = { ...(ex || {}), id: ex ? ex.id : nouvelId(journal, 'O'), plante: p.id, nom: nomComplet(p), date: val('date') };
    for (const k of CHAMPS_OBS) { if (k !== 'date') { if (val(k)) o[k] = val(k); else delete o[k]; } }
    if (ex) journal[journal.indexOf(ex)] = o; else journal.push(o);
    this.donnees.journal.set(journal);
    this.donnees.sauverJournal();
    this.fermer();
    this.toast.afficher(ex ? 'Observation enregistrée' : `Observation du ${dateCourte(o.date)} ajoutée`);
  }

  supprimer(): void {
    const id = this.ouvert();
    const ex = id ? this.donnees.journal().find(o => o.id === id) : undefined;
    if (!ex) return;
    if (!this.confirmeSup()) {
      this.confirmeSup.set(true);
      setTimeout(() => this.confirmeSup.set(false), 4000);
      return;
    }
    const pos = this.donnees.journal().indexOf(ex);
    this.donnees.journal.set(this.donnees.journal().filter(o => o !== ex));
    this.donnees.sauverJournal();
    this.fermer();
    this.toast.afficher('Observation supprimée', { label: 'Annuler', executer: () => {
      const l = this.donnees.journal().slice(); l.splice(pos, 0, ex);
      this.donnees.journal.set(l);
      this.donnees.sauverJournal();
      this.toast.afficher('Observation restaurée');
    } });
  }
}
