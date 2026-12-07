/* ecrans/pollinisations/edition-pollinisation.ts — formulaire « Nouvelle pollinisation » / « Modifier »
   (#/semis/pollinisations/nouvelle, #/semis/pollinisations/ID/modifier) : mère et père choisis
   dans la collection, statut, date, date de récolte des graines, notes. */
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Plante, Pollinisation, StatutPollinisation } from '../../modeles';
import { Entete } from '../../partage/entete';
import { STATUTS_POLLINISATION } from '../../outils/constantes';
import { nouvelId } from '../../outils/fiches';
import { nomCroisement } from '../../outils/pollinisations';
import { comparateurFrancais, nomComplet } from '../../outils/texte';
import { dateDuJour } from '../../outils/dates';
import { DonneesService } from '../../services/donnees.service';
import { NavigationService } from '../../services/navigation.service';
import { ToastService } from '../../services/toast.service';

/** Champs du formulaire */
const CHAMPS_POLLINISATION = ['mere', 'pere', 'statut', 'date', 'date_recolte', 'notes'];

/** Plantes proposées comme parents, regroupées par genre */
interface GroupeParents { genre: string; plantes: { id: string; nom: string }[] }

@Component({
  selector: 'lbc-edition-pollinisation',
  imports: [Entete],
  templateUrl: './edition-pollinisation.html',
})
export class EditionPollinisation implements OnInit {
  private readonly donnees = inject(DonneesService);
  private readonly navigation = inject(NavigationService);
  private readonly toast = inject(ToastService);

  /** Identifiant de la pollinisation à modifier (rien pour une nouvelle) */
  readonly id = input<string>();
  protected existante: Pollinisation | null = null;
  protected introuvable = false;
  protected readonly statuts = STATUTS_POLLINISATION;
  protected groupes: GroupeParents[] = [];
  /** Parent noté sur la fiche mais qui n'est plus dans la collection */
  protected absents: { id: string; nom: string }[] = [];
  protected readonly statut = signal<StatutPollinisation>('réalisée');
  protected readonly erreurs = signal<Record<string, boolean>>({});
  protected readonly confirmeSuppression = signal(false);
  private valeurs: Record<string, string> = {};

  ngOnInit(): void {
    const id = this.id(), liste = this.donnees.pollinisations();
    this.existante = id ? liste.find(pollinisation => pollinisation.id === id) || null : null;
    if (id && !this.existante) { this.introuvable = true; return; }
    const brouillon: Partial<Pollinisation> = this.existante ? { ...this.existante } : { statut: 'réalisée', date: dateDuJour() };
    for (const champ of CHAMPS_POLLINISATION) this.valeurs[champ] = String(brouillon[champ] ?? '');
    this.statut.set(brouillon.statut || 'réalisée');
    // Les carnivores de la collection, rangées par genre puis par nom
    const parGenre = new Map<string, { id: string; nom: string }[]>();
    const plantes = this.donnees.plantes().filter(plante => plante.categorie !== 'accompagnement')
      .sort((planteA, planteB) => comparateurFrancais.compare(planteA.genre || '￿', planteB.genre || '￿') || comparateurFrancais.compare(planteA.nom, planteB.nom));
    for (const plante of plantes) {
      const genre = plante.genre || 'Sans genre';
      if (!parGenre.has(genre)) parGenre.set(genre, []);
      parGenre.get(genre)!.push({ id: plante.id, nom: nomComplet(plante) });
    }
    this.groupes = [...parGenre].map(([genre, plantesDuGenre]) => ({ genre, plantes: plantesDuGenre }));
    for (const cote of ['mere', 'pere'] as const) {
      const idParent = brouillon[cote];
      if (idParent && !plantes.some(plante => plante.id === idParent) && !this.absents.some(absent => absent.id === idParent)) this.absents.push({ id: idParent, nom: String(brouillon[`${cote}_nom`] || idParent) });
    }
    this.navigation.formModifie = false;
  }

  protected valeur(champ: string): string { return this.valeurs[champ] || ''; }

  saisie(evenement: Event): void {
    const element = evenement.target as HTMLInputElement;
    if (!element.name) return;
    this.valeurs[element.name] = element.value;
    if (element.name === 'statut') this.statut.set(element.value as StatutPollinisation);
    if (this.erreurs()[element.name]) this.erreurs.update(erreurs => ({ ...erreurs, [element.name]: false }));
    this.navigation.formModifie = true;
  }

  annuler(): void {
    const existante = this.existante;
    if (this.navigation.formModifie && !confirm(existante ? 'Abandonner les modifications de cette pollinisation ?' : 'Abandonner cette nouvelle pollinisation ?')) return;
    this.navigation.formModifie = false;
    this.navigation.retour(existante ? `/semis/pollinisations/${existante.id}` : '/semis/pollinisations');
  }

  enregistrer(evenement: Event): void {
    evenement.preventDefault();
    const valeurSaisie = (champ: string): string => (this.valeurs[champ] || '').trim();
    const manque = { mere: !valeurSaisie('mere'), pere: !valeurSaisie('pere') };
    if (manque.mere || manque.pere) {
      this.erreurs.set(manque);
      document.getElementById(manque.mere ? 'po-mere' : 'po-pere')?.focus();
      return;
    }
    const existante = this.existante, plantes = this.donnees.plantes();
    // (la mère et le père viennent d'être vérifiés, l'identifiant est ajouté plus bas)
    const donnees = { ...(existante || {}) } as Pollinisation;
    for (const champ of CHAMPS_POLLINISATION) { if (valeurSaisie(champ)) donnees[champ] = valeurSaisie(champ); else delete donnees[champ]; }
    // Le nom des parents est gardé avec la fiche : il reste lisible si une plante disparaît.
    const nomDe = (id: string): string => { const plante: Plante | undefined = plantes.find(candidate => candidate.id === id); return plante ? nomComplet(plante) : String((existante && (existante.mere === id ? existante.mere_nom : existante.pere === id ? existante.pere_nom : '')) || id); };
    donnees.mere_nom = nomDe(valeurSaisie('mere'));
    donnees.pere_nom = nomDe(valeurSaisie('pere'));
    if (donnees.statut !== 'graines récoltées') delete donnees.date_recolte;
    const liste = this.donnees.pollinisations().slice();
    if (existante) liste[liste.indexOf(existante)] = donnees;
    else { donnees.id = nouvelId(liste, 'X'); liste.push(donnees); }
    this.navigation.formModifie = false;
    this.donnees.pollinisations.set(liste);
    this.donnees.sauver('pollinisations');
    this.toast.afficher(existante ? 'Pollinisation enregistrée' : 'Pollinisation ajoutée');
    if (existante) this.navigation.revenirA(`/semis/pollinisations/${existante.id}`);
    else this.navigation.remplacer(`/semis/pollinisations/${donnees.id}`);
  }

  supprimer(): void {
    const existante = this.existante;
    if (!existante) return;
    if (!this.confirmeSuppression()) {
      this.confirmeSuppression.set(true);
      setTimeout(() => this.confirmeSuppression.set(false), 4000);
      return;
    }
    const position = this.donnees.pollinisations().indexOf(existante);
    this.donnees.pollinisations.set(this.donnees.pollinisations().filter(pollinisation => pollinisation !== existante));
    this.navigation.formModifie = false;
    this.donnees.sauver('pollinisations');
    this.toast.afficher(`${nomCroisement(existante, this.donnees.plantes())} supprimée`, { label: 'Annuler', executer: () => {
      const pollinisations = this.donnees.pollinisations().slice(); pollinisations.splice(position, 0, existante);
      this.donnees.pollinisations.set(pollinisations);
      this.donnees.sauver('pollinisations');
      this.toast.afficher('Pollinisation restaurée');
      this.navigation.aller(`/semis/pollinisations/${existante.id}`);
    } });
    this.navigation.revenirA('/semis/pollinisations');
  }
}
