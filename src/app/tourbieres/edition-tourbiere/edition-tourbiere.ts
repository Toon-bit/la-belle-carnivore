/* tourbieres/edition-tourbiere/edition-tourbiere.ts — formulaire « Nouvelle tourbière » / « Modifier »
   (#/tourbieres/nouvelle, #/tourbieres/ID/modifier) : nom, emplacement, notes,
   puis les plantes de la collection qui sont dans la tourbière (cases à cocher par genre). */
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Tourbiere } from '../../core/modeles';
import { Entete } from '../../shared/entete/entete';
import { IcoLoupe } from '../../shared/icones/icones';
import { NomBotanique } from '../../shared/nom-botanique/nom-botanique';
import { nouvelId, plantesDe } from '../../shared/fiches';
import { comparateurFrancais, nomComplet, texteSimplifie } from '../../shared/texte';
import { DonneesService } from '../../core/donnees.service';
import { NavigationService } from '../../core/navigation.service';
import { ToastService } from '../../core/toast.service';
import { Pluriel } from '../../shared/pluriel';
import { ConfirmationSuppression } from '../../shared/confirmation-suppression';

@Component({
  selector: 'lbc-edition-tourbiere',
  imports: [Entete, IcoLoupe, NomBotanique, Pluriel],
  templateUrl: './edition-tourbiere.html',
})
export class EditionTourbiere implements OnInit {
  protected readonly donnees = inject(DonneesService);
  private readonly navigation = inject(NavigationService);
  private readonly toast = inject(ToastService);

  /** Identifiant de la tourbière à modifier (rien pour une nouvelle) */
  readonly id = input<string>();
  protected existante: Tourbiere | null = null;
  protected introuvable = false;
  private brouillon: Partial<Tourbiere> = {};
  private valeurs: Record<string, string> = {};
  protected readonly erreurNom = signal(false);
  protected readonly confirmationSuppression = new ConfirmationSuppression();

  /** Plantes cochées (identifiants) et recherche dans la liste */
  protected readonly choisies = signal<Set<string>>(new Set());
  protected readonly recherche = signal('');

  // Plantes de la collection, regroupées par genre ; « ailleurs » : autre tourbière où elle est déjà
  protected readonly groupesPlantes = computed(() => {
    const idCourante = this.existante?.id;
    const ailleurs = new Map<string, string>();
    for (const tourbiere of this.donnees.tourbieres()) if (tourbiere.id !== idCourante) for (const id of plantesDe(tourbiere)) ailleurs.set(id, tourbiere.nom);
    const rechercheSimplifiee = texteSimplifie(this.recherche()).trim();
    const plantes = this.donnees.plantes().filter(plante => !rechercheSimplifiee || texteSimplifie([nomComplet(plante), plante.groupe].join(' ')).includes(rechercheSimplifiee))
      .sort((planteA, planteB) => comparateurFrancais.compare(nomComplet(planteA), nomComplet(planteB)));
    const groupes: { genre: string; plantes: { id: string; genre: string; nom: string; ailleurs: string }[] }[] = [];
    for (const plante of plantes) {
      const genre = plante.genre || 'Sans genre';
      if (!groupes.length || groupes[groupes.length - 1].genre !== genre) groupes.push({ genre, plantes: [] });
      groupes[groupes.length - 1].plantes.push({ id: plante.id, genre: plante.genre || '', nom: plante.nom, ailleurs: ailleurs.get(plante.id) || '' });
    }
    return groupes;
  });

  ngOnInit(): void {
    const id = this.id();
    this.existante = id ? this.donnees.tourbieres().find(tourbiere => tourbiere.id === id) || null : null;
    if (id && !this.existante) { this.introuvable = true; return; }
    // Brouillon de la tourbière (le nom n'est pas encore saisi pour une nouvelle)
    this.brouillon = this.existante ? { ...this.existante } : {};
    for (const champ of ['nom', 'emplacement', 'notes']) this.valeurs[champ] = String(this.brouillon[champ] ?? '');
    this.choisies.set(new Set(plantesDe(this.brouillon)));
    this.navigation.formModifie = false;
  }

  protected valeur(champ: string): string { return this.valeurs[champ] || ''; }
  saisie(evenement: Event): void {
    const element = evenement.target as HTMLInputElement;
    if (element.name) this.valeurs[element.name] = element.value;
    this.navigation.formModifie = true;
  }

  chercher(evenement: Event): void { evenement.stopPropagation(); this.recherche.set((evenement.target as HTMLInputElement).value); }
  cocher(id: string, evenement: Event): void {
    const choisies = new Set(this.choisies());
    if ((evenement.target as HTMLInputElement).checked) choisies.add(id); else choisies.delete(id);
    this.choisies.set(choisies);
    this.navigation.formModifie = true;
  }

  annuler(): void {
    this.navigation.abandonnerFormulaire('Abandonner les modifications ?', this.existante ? `/tourbieres/${this.existante.id}` : '/tourbieres');
  }

  enregistrer(evenement: Event): void {
    evenement.preventDefault();
    const valeurSaisie = (champ: string): string => (this.valeurs[champ] || '').trim();
    if (!valeurSaisie('nom')) { this.erreurNom.set(true); document.getElementById('t-nom')?.focus(); return; }
    // (le nom vient d'être vérifié, l'identifiant est ajouté plus bas pour une nouvelle)
    const donnees = { ...this.brouillon } as Tourbiere;
    for (const champ of ['nom', 'emplacement', 'notes']) { if (valeurSaisie(champ)) donnees[champ] = valeurSaisie(champ); else delete donnees[champ]; }
    // Plantes cochées, dans l'ordre des identifiants (une plante supprimée de la collection ne reste pas)
    const existe = new Set(this.donnees.plantes().map(plante => plante.id));
    const plantes = [...this.choisies()].filter(id => existe.has(id)).sort(comparateurFrancais.compare);
    if (plantes.length) donnees.plantes = plantes; else delete donnees.plantes;
    const liste = this.donnees.tourbieres().slice(), existante = this.existante;
    if (existante) liste[liste.indexOf(existante)] = donnees;
    else { donnees.id = nouvelId(liste, 'T'); liste.push(donnees); }
    this.navigation.formModifie = false;
    this.donnees.tourbieres.set(liste);
    this.donnees.sauver('tourbieres');
    this.toast.afficher(existante ? 'Tourbière enregistrée' : 'Tourbière ajoutée');
    if (existante) this.navigation.revenirA(`/tourbieres/${donnees.id}`);
    else this.navigation.remplacer(`/tourbieres/${donnees.id}`); // nouvelle : directement sur sa fiche, pour la première photo
  }

  supprimer(): void {
    const existante = this.existante;
    if (!existante) return;
    if (!this.confirmationSuppression.estConfirmee()) return;
    const remettre = this.donnees.retirer('tourbieres', existante);
    this.navigation.formModifie = false;
    this.toast.afficher(`${existante.nom} supprimée`, { label: 'Annuler', executer: () => {
      remettre();
      this.toast.afficher('Tourbière restaurée');
      this.navigation.aller(`/tourbieres/${existante.id}`);
    } });
    this.navigation.revenirA('/tourbieres');
  }
}
