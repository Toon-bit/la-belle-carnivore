/* ecrans/semis/edition-semis.ts — formulaire « Nouveau semis » / « Modifier »
   (#/semis/nouveau, #/semis/ID/modifier) : genre, nom, code, plusieurs dates,
   fournisseur, canal et date d'achat, notes. Enregistrer ramène à la liste.
   Depuis une pollinisation (#/semis/nouveau/X003, bouton « Semer ces graines ») : le genre
   et le nom du croisement sont préremplis, et le semis garde le lien (id_pollinisation). */
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Pollinisation, Semis } from '../../modeles';
import { Entete } from '../../partage/entete';
import { IcoCroix } from '../../partage/icones';
import { GENRES_PRINCIPAUX } from '../../outils/constantes';
import { datesDe, nouvelId, remplacerFiche } from '../../outils/fiches';
import { nomCroisement, parentDe } from '../../outils/pollinisations';
import { comparateurFrancais, nomComplet } from '../../outils/texte';
import { dateDuJour } from '../../outils/dates';
import { DonneesService } from '../../services/donnees.service';
import { NavigationService } from '../../services/navigation.service';
import { ToastService } from '../../services/toast.service';

/** Champs texte du formulaire (les dates sont à part) */
const CHAMPS_SEMIS = ['genre', 'nom', 'code', 'fournisseur', 'canal', 'date_acquisition', 'notes'];

@Component({
  selector: 'lbc-edition-semis',
  imports: [Entete, IcoCroix],
  templateUrl: './edition-semis.html',
})
export class EditionSemis implements OnInit {
  private readonly donnees = inject(DonneesService);
  private readonly navigation = inject(NavigationService);
  private readonly toast = inject(ToastService);

  /** Identifiant du semis à modifier (rien pour un nouveau semis) */
  readonly id = input<string>();
  /** Pollinisation dont viennent les graines (nouveau semis depuis « Semer ces graines ») */
  readonly pollinisation = input<string>();
  /** Pollinisation reliée au semis, et son nom (« Sarracenia flava × purpurea ») */
  protected origine: { pollinisation: Pollinisation; nom: string } | null = null;

  protected existant: Semis | null = null;
  protected introuvable = false;
  // Brouillon du semis (le nom n'est pas encore saisi pour un nouveau semis)
  protected brouillon: Partial<Semis> = {};
  protected genres: string[] = [];
  protected fournisseurs: string[] = [];
  protected canaux: string[] = [];
  /** Dates de semis du formulaire (une ligne chacune, avec un bouton « retirer ») */
  protected readonly dates = signal<{ numero: number; valeur: string }[]>([]);
  private prochaine = 0;
  protected readonly erreurNom = signal(false);
  protected readonly confirmeSuppression = signal(false);
  private valeurs: Record<string, string> = {};

  ngOnInit(): void {
    const id = this.id();
    this.existant = id ? this.donnees.semis().find(candidat => candidat.id === id) || null : null;
    if (id && !this.existant) { this.introuvable = true; return; }
    this.brouillon = this.existant ? { ...this.existant } : { dates: [dateDuJour()] };
    const plantes = this.donnees.plantes(), semis = this.donnees.semis();
    const idPollinisation = this.existant ? this.existant.id_pollinisation : this.pollinisation();
    const pollinisation = idPollinisation ? this.donnees.pollinisations().find(candidate => candidate.id === idPollinisation) : undefined;
    if (pollinisation) {
      this.origine = { pollinisation: pollinisation, nom: nomCroisement(pollinisation, plantes) };
      if (!this.existant) {
        // Nouveau semis : genre de la mère, nom « mère × père » (sans répéter le genre)
        const mere = parentDe(pollinisation, 'mere', plantes), pere = parentDe(pollinisation, 'pere', plantes);
        this.brouillon.id_pollinisation = pollinisation.id;
        if (mere.genre) this.brouillon.genre = mere.genre;
        this.brouillon.nom = `${mere.nom} × ${pere.genre && pere.genre !== mere.genre ? `${pere.genre} ` : ''}${pere.nom}`;
      }
    }
    this.genres = [...new Set([...GENRES_PRINCIPAUX, ...plantes.map(plante => plante.genre), ...semis.map(unSemis => unSemis.genre)].filter((genre): genre is string => !!genre))].sort(comparateurFrancais.compare);
    this.fournisseurs = [...new Set([...plantes, ...semis].map(fiche => fiche.fournisseur).filter((fournisseur): fournisseur is string => !!fournisseur))].sort(comparateurFrancais.compare);
    this.canaux = this.donnees.valeursConnues('canal');
    for (const champ of CHAMPS_SEMIS) this.valeurs[champ] = String(this.brouillon[champ] ?? '');
    this.dates.set((datesDe(this.brouillon).length ? datesDe(this.brouillon) : ['']).map(valeur => ({ numero: this.prochaine++, valeur })));
    this.navigation.formModifie = false;
  }

  protected valeur(champ: string): string { return this.valeurs[champ] || ''; }

  saisie(evenement: Event): void {
    const element = evenement.target as HTMLInputElement;
    if (element.name && element.name !== 'date') this.valeurs[element.name] = element.value;
    this.navigation.formModifie = true;
  }
  // Une date modifiée dans sa ligne
  modifierDate(numero: number, evenement: Event): void {
    const valeur = (evenement.target as HTMLInputElement).value;
    this.dates.update(dates => dates.map(date => date.numero === numero ? { numero: numero, valeur } : date));
  }
  // « + Ajouter une date » : nouvelle ligne à la date du jour, prête à être modifiée
  plusDate(): void {
    const numero = this.prochaine++;
    this.dates.update(dates => [...dates, { numero: numero, valeur: dateDuJour() }]);
    this.navigation.formModifie = true;
    setTimeout(() => document.querySelector<HTMLInputElement>('#dates .ligne-date:last-child input')?.focus());
  }
  retirerDate(numero: number): void {
    this.dates.update(dates => dates.filter(date => date.numero !== numero));
    this.navigation.formModifie = true;
  }

  annuler(): void {
    const existant = this.existant;
    if (this.navigation.formModifie && !confirm(existant ? 'Abandonner les modifications de ce semis ?' : 'Abandonner ce nouveau semis ?')) return;
    this.navigation.formModifie = false;
    this.navigation.retour(existant ? `/semis/${existant.id}` : '/semis');
  }

  enregistrer(evenement: Event): void {
    evenement.preventDefault();
    const valeurSaisie = (champ: string): string => (this.valeurs[champ] || '').trim();
    if (!valeurSaisie('nom')) { this.erreurNom.set(true); document.getElementById('s-nom')?.focus(); return; }
    // (le nom vient d'être vérifié, l'identifiant est ajouté plus bas pour un nouveau semis)
    const donnees = { ...this.brouillon } as Semis;
    for (const champ of CHAMPS_SEMIS) { if (valeurSaisie(champ)) donnees[champ] = valeurSaisie(champ); else delete donnees[champ]; }
    donnees.dates = datesDe({ dates: this.dates().map(date => date.valeur) });
    const semis = this.donnees.semis().slice(), existant = this.existant;
    if (existant) semis[semis.indexOf(existant)] = donnees;
    else { donnees.id = nouvelId(semis, 'S'); semis.push(donnees); }
    this.navigation.formModifie = false;
    this.donnees.semis.set(semis);
    this.donnees.sauver('semis');
    // Graines semées : la pollinisation d'origine passe à « graines récoltées » si ce n'était pas fait
    const pollinisationOrigine = !existant && this.origine ? this.origine.pollinisation : null;
    if (pollinisationOrigine && (pollinisationOrigine.statut === 'prévue' || pollinisationOrigine.statut === 'réalisée' || !pollinisationOrigine.statut)) {
      const recoltee: Pollinisation = { ...pollinisationOrigine, statut: 'graines récoltées', date_recolte: pollinisationOrigine.date_recolte || dateDuJour() };
      this.donnees.pollinisations.set(remplacerFiche(this.donnees.pollinisations(), recoltee));
      this.donnees.sauver('pollinisations');
    }
    this.toast.afficher(existant ? 'Semis enregistré' : 'Semis ajouté');
    // (un semis fait depuis une pollinisation ramène à la fiche de celle-ci)
    this.navigation.revenirA(!existant && this.origine ? `/semis/pollinisations/${this.origine.pollinisation.id}` : '/semis');
  }

  supprimer(): void {
    const existant = this.existant;
    if (!existant) return;
    if (!this.confirmeSuppression()) {
      this.confirmeSuppression.set(true);
      setTimeout(() => this.confirmeSuppression.set(false), 4000);
      return;
    }
    const position = this.donnees.semis().indexOf(existant);
    this.donnees.semis.set(this.donnees.semis().filter(semis => semis !== existant));
    this.navigation.formModifie = false;
    this.donnees.sauver('semis');
    this.toast.afficher(`${nomComplet(existant)} supprimé`, { label: 'Annuler', executer: () => {
      const listeSemis = this.donnees.semis().slice(); listeSemis.splice(position, 0, existant);
      this.donnees.semis.set(listeSemis);
      this.donnees.sauver('semis');
      this.toast.afficher('Semis restauré');
      this.navigation.aller(`/semis/${existant.id}`);
    } });
    this.navigation.revenirA('/semis');
  }
}
