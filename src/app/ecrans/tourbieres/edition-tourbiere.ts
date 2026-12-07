/* ecrans/tourbieres/edition-tourbiere.ts — formulaire « Nouvelle tourbière » / « Modifier »
   (#/tourbieres/nouvelle, #/tourbieres/ID/modifier) : nom, emplacement, notes,
   puis les plantes de la collection qui sont dans la tourbière (cases à cocher par genre). */
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Tourbiere } from '../../modeles';
import { Entete } from '../../partage/entete';
import { IcoLoupe } from '../../partage/icones';
import { NomBotanique } from '../../partage/nom-botanique';
import { nouvelId, plantesDe } from '../../outils/fiches';
import { comparateurFrancais, nomComplet, texteSimplifie } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { NavigationService } from '../../services/navigation.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'lbc-edition-tourbiere',
  imports: [Entete, IcoLoupe, NomBotanique],
  templateUrl: './edition-tourbiere.html',
})
export class EditionTourbiere implements OnInit {
  protected readonly donnees = inject(DonneesService);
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

  /** Plantes cochées (identifiants) et recherche dans la liste */
  protected readonly choisies = signal<Set<string>>(new Set());
  protected readonly q = signal('');

  // Plantes de la collection, regroupées par genre ; « ailleurs » : autre tourbière où elle est déjà
  protected readonly groupesPlantes = computed(() => {
    const ici = this.existante?.id;
    const ailleurs = new Map<string, string>();
    for (const t of this.donnees.tourbieres()) if (t.id !== ici) for (const id of plantesDe(t)) ailleurs.set(id, t.nom);
    const q = texteSimplifie(this.q()).trim();
    const l = this.donnees.plantes().filter(p => !q || texteSimplifie([nomComplet(p), p.groupe].join(' ')).includes(q))
      .sort((a, b) => comparateurFrancais.compare(nomComplet(a), nomComplet(b)));
    const groupes: { genre: string; plantes: { id: string; genre: string; nom: string; ailleurs: string }[] }[] = [];
    for (const p of l) {
      const g = p.genre || 'Sans genre';
      if (!groupes.length || groupes[groupes.length - 1].genre !== g) groupes.push({ genre: g, plantes: [] });
      groupes[groupes.length - 1].plantes.push({ id: p.id, genre: p.genre || '', nom: p.nom, ailleurs: ailleurs.get(p.id) || '' });
    }
    return groupes;
  });

  ngOnInit(): void {
    const id = this.id();
    this.existante = id ? this.donnees.tourbieres().find(x => x.id === id) || null : null;
    if (id && !this.existante) { this.introuvable = true; return; }
    // Brouillon de la tourbière (le nom n'est pas encore saisi pour une nouvelle)
    this.t = this.existante ? { ...this.existante } : {};
    for (const k of ['nom', 'emplacement', 'notes']) this.valeurs[k] = String(this.t[k] ?? '');
    this.choisies.set(new Set(plantesDe(this.t)));
    this.nav.formModifie = false;
  }

  protected valeur(k: string): string { return this.valeurs[k] || ''; }
  saisie(e: Event): void {
    const el = e.target as HTMLInputElement;
    if (el.name) this.valeurs[el.name] = el.value;
    this.nav.formModifie = true;
  }

  chercher(e: Event): void { e.stopPropagation(); this.q.set((e.target as HTMLInputElement).value); }
  cocher(id: string, e: Event): void {
    const s = new Set(this.choisies());
    if ((e.target as HTMLInputElement).checked) s.add(id); else s.delete(id);
    this.choisies.set(s);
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
    // Plantes cochées, dans l'ordre des identifiants (une plante supprimée de la collection ne reste pas)
    const existe = new Set(this.donnees.plantes().map(p => p.id));
    const plantes = [...this.choisies()].filter(id => existe.has(id)).sort(comparateurFrancais.compare);
    if (plantes.length) donnees.plantes = plantes.join('|'); else delete donnees.plantes;
    const liste = this.donnees.tourbieres().slice(), ex = this.existante;
    if (ex) liste[liste.indexOf(ex)] = donnees;
    else { donnees.id = nouvelId(liste, 'T'); liste.push(donnees); }
    this.nav.formModifie = false;
    this.donnees.tourbieres.set(liste);
    this.donnees.sauverTourbieres();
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
    this.donnees.sauverTourbieres();
    this.toast.afficher(`${ex.nom} supprimée`, { label: 'Annuler', executer: () => {
      const l = this.donnees.tourbieres().slice(); l.splice(pos, 0, ex);
      this.donnees.tourbieres.set(l);
      this.donnees.sauverTourbieres();
      this.toast.afficher('Tourbière restaurée');
      this.nav.aller(`/tourbieres/${ex.id}`);
    } });
    this.nav.revenirA('/tourbieres');
  }
}
