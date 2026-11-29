/* ecrans/tourbieres/edition-tourbiere.ts — formulaire « Nouvelle tourbière » / « Modifier »
   (#/tourbieres/nouvelle, #/tourbieres/ID/modifier) : nom, emplacement, notes. */
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Tourbiere } from '../../modeles';
import { Entete } from '../../partage/entete';
import { nouvelId } from '../../outils/fiches';
import { DonneesService } from '../../services/donnees.service';
import { NavigationService } from '../../services/navigation.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'lbc-edition-tourbiere',
  imports: [Entete],
  templateUrl: './edition-tourbiere.html',
})
export class EditionTourbiere implements OnInit {
  private readonly donnees = inject(DonneesService);
  private readonly nav = inject(NavigationService);
  private readonly toast = inject(ToastService);

  /** Identifiant de la tourbière à modifier (rien pour une nouvelle) */
  readonly id = input<string>();
  protected existante: Tourbiere | null = null;
  protected introuvable = false;
  private t: Partial<Tourbiere> = {};
  private valeurs: Record<string, string> = {};
  protected readonly erreurNom = signal(false);
  protected readonly confirmeSup = signal(false);

  ngOnInit(): void {
    const id = this.id();
    this.existante = id ? this.donnees.tourbieres().find(x => x.id === id) || null : null;
    if (id && !this.existante) { this.introuvable = true; return; }
    // Brouillon de la tourbière (le nom n'est pas encore saisi pour une nouvelle)
    this.t = this.existante ? { ...this.existante } : {};
    for (const k of ['nom', 'emplacement', 'notes']) this.valeurs[k] = String(this.t[k] ?? '');
    this.nav.formModifie = false;
  }

  protected valeur(k: string): string { return this.valeurs[k] || ''; }
  saisie(e: Event): void {
    const el = e.target as HTMLInputElement;
    if (el.name) this.valeurs[el.name] = el.value;
    this.nav.formModifie = true;
  }

  annuler(): void {
    if (this.nav.formModifie && !confirm('Abandonner les modifications ?')) return;
    this.nav.formModifie = false;
    this.nav.retour(this.existante ? `/tourbieres/${this.existante.id}` : '/tourbieres');
  }

  enregistrer(e: Event): void {
    e.preventDefault();
    const val = (k: string): string => (this.valeurs[k] || '').trim();
    if (!val('nom')) { this.erreurNom.set(true); document.getElementById('t-nom')?.focus(); return; }
    // (le nom vient d'être vérifié, l'identifiant est ajouté plus bas pour une nouvelle)
    const donnees = { ...this.t } as Tourbiere;
    for (const k of ['nom', 'emplacement', 'notes']) { if (val(k)) donnees[k] = val(k); else delete donnees[k]; }
    const liste = this.donnees.tourbieres().slice(), ex = this.existante;
    if (ex) liste[liste.indexOf(ex)] = donnees;
    else { donnees.id = nouvelId(liste, 'T'); liste.push(donnees); }
    this.nav.formModifie = false;
    this.donnees.tourbieres.set(liste);
    this.donnees.sauverTourb();
    this.toast.afficher(ex ? 'Tourbière enregistrée' : 'Tourbière ajoutée');
    if (ex) this.nav.revenirA(`/tourbieres/${donnees.id}`);
    else this.nav.remplacer(`/tourbieres/${donnees.id}`); // nouvelle : directement sur sa fiche, pour la première photo
  }

  supprimer(): void {
    const ex = this.existante;
    if (!ex) return;
    if (!this.confirmeSup()) {
      this.confirmeSup.set(true);
      setTimeout(() => this.confirmeSup.set(false), 4000);
      return;
    }
    const pos = this.donnees.tourbieres().indexOf(ex);
    this.donnees.tourbieres.set(this.donnees.tourbieres().filter(x => x !== ex));
    this.nav.formModifie = false;
    this.donnees.sauverTourb();
    this.toast.afficher(`${ex.nom} supprimée`, { label: 'Annuler', fn: () => {
      const l = this.donnees.tourbieres().slice(); l.splice(pos, 0, ex);
      this.donnees.tourbieres.set(l);
      this.donnees.sauverTourb();
      this.toast.afficher('Tourbière restaurée');
      this.nav.aller(`/tourbieres/${ex.id}`);
    } });
    this.nav.revenirA('/tourbieres');
  }
}
