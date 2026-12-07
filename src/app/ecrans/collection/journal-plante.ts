/* ecrans/collection/journal-plante.ts — section « Journal » de la fiche plante :
   <section lbc-journal [plante]="p"></section>
   Observations datées (fleurs, urnes ou pièges, notes), de la plus récente à la
   plus ancienne. « Ajouter une observation » ou « Modifier » ouvre un petit
   formulaire sur place ; les champs des urnes (nervures, opercule) n'apparaissent
   que pour les plantes à urnes (voir outils/journal.ts). */
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Observation, Plante } from '../../modeles';
import { dateCourte, dateDuJour } from '../../outils/dates';
import { nouvelId } from '../../outils/fiches';
import { piegesDe, resumeObservation } from '../../outils/journal';
import { comparateurFrancais, nomComplet } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { NavigationService } from '../../services/navigation.service';
import { ToastService } from '../../services/toast.service';

/** Champs du formulaire (la date est obligatoire) */
const CHAMPS_OBSERVATION = ['date', 'nb_fleurs', 'couleur_fleurs', 'nb_pieges', 'taille_pieges', 'couleur_pieges', 'nervures', 'opercule', 'notes'] as const;
type ChampObs = typeof CHAMPS_OBSERVATION[number];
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
  private readonly navigation = inject(NavigationService);
  private readonly toast = inject(ToastService);
  readonly plante = input.required<Plante>();

  /** Urnes, pièges ou feuilles selon le genre (null : rien à observer de ce côté) */
  protected readonly pieges = computed(() => piegesDe(this.plante()));

  /** Observations de la plante, de la plus récente à la plus ancienne */
  protected readonly entrees = computed(() => {
    const id = this.plante().id, pieges = this.pieges();
    return this.donnees.journal().filter(observation => observation.plante === id)
      .sort((observationA, observationB) => observationB.date.localeCompare(observationA.date) || comparateurFrancais.compare(observationB.id, observationA.id))
      .map(observation => ({ observation, date: dateCourte(observation.date), lignes: resumeObservation(observation, pieges) }));
  });

  /** Valeurs déjà saisies dans tout le journal, proposées pendant la saisie */
  protected readonly connues = computed(() => {
    const suggestions: Record<string, string[]> = {};
    for (const champ of SUGGESTIONS) suggestions[champ] = [...new Set(this.donnees.journal().map(observation => String(observation[champ] ?? '').trim()).filter(Boolean))].sort(comparateurFrancais.compare);
    return suggestions;
  });

  /** Formulaire ouvert : '' pour une nouvelle observation, l'identifiant pour une modification, null fermé */
  protected readonly ouvert = signal<string | null>(null);
  protected readonly erreurDate = signal(false);
  protected readonly confirmeSuppression = signal(false);
  private valeurs: Partial<Record<ChampObs, string>> = {};

  protected valeur(champ: ChampObs): string { return this.valeurs[champ] || ''; }

  ouvrir(observation?: Observation): void {
    this.valeurs = {};
    for (const champ of CHAMPS_OBSERVATION) this.valeurs[champ] = observation ? String(observation[champ] ?? '') : '';
    if (!observation) this.valeurs.date = dateDuJour();
    this.erreurDate.set(false); this.confirmeSuppression.set(false);
    this.ouvert.set(observation ? observation.id : '');
    setTimeout(() => document.getElementById('journal-form')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  fermer(): void { this.ouvert.set(null); this.navigation.formModifie = false; }

  saisie(evenement: Event): void {
    const element = evenement.target as HTMLInputElement;
    if (element.name) this.valeurs[element.name as ChampObs] = element.value;
    if (element.name === 'date' && element.value) this.erreurDate.set(false);
    this.navigation.formModifie = true;
  }

  enregistrer(evenement: Event): void {
    evenement.preventDefault();
    const id = this.ouvert(), plante = this.plante();
    if (id === null) return;
    const valeurSaisie = (champ: ChampObs): string => (this.valeurs[champ] || '').trim();
    if (!valeurSaisie('date')) { this.erreurDate.set(true); document.getElementById('j-date')?.focus(); return; }
    const journal = this.donnees.journal().slice();
    const existante = id ? journal.find(observation => observation.id === id) : undefined;
    const observation: Observation = { ...(existante || {}), id: existante ? existante.id : nouvelId(journal, 'O'), plante: plante.id, nom: nomComplet(plante), date: valeurSaisie('date') };
    for (const champ of CHAMPS_OBSERVATION) { if (champ !== 'date') { if (valeurSaisie(champ)) observation[champ] = valeurSaisie(champ); else delete observation[champ]; } }
    if (existante) journal[journal.indexOf(existante)] = observation; else journal.push(observation);
    this.donnees.journal.set(journal);
    this.donnees.sauver('journal');
    this.fermer();
    this.toast.afficher(existante ? 'Observation enregistrée' : `Observation du ${dateCourte(observation.date)} ajoutée`);
  }

  supprimer(): void {
    const id = this.ouvert();
    const existante = id ? this.donnees.journal().find(observation => observation.id === id) : undefined;
    if (!existante) return;
    if (!this.confirmeSuppression()) {
      this.confirmeSuppression.set(true);
      setTimeout(() => this.confirmeSuppression.set(false), 4000);
      return;
    }
    const position = this.donnees.journal().indexOf(existante);
    this.donnees.journal.set(this.donnees.journal().filter(observation => observation !== existante));
    this.donnees.sauver('journal');
    this.fermer();
    this.toast.afficher('Observation supprimée', { label: 'Annuler', executer: () => {
      const journal = this.donnees.journal().slice(); journal.splice(position, 0, existante);
      this.donnees.journal.set(journal);
      this.donnees.sauver('journal');
      this.toast.afficher('Observation restaurée');
    } });
  }
}
