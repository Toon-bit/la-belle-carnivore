/* ecrans/semis/edition-semis.ts — formulaire « Nouveau semis » / « Modifier »
   (#/semis/nouveau, #/semis/ID/modifier) : genre, nom, code, plusieurs dates,
   fournisseur, canal et date d'achat, notes. Enregistrer ramène à la liste. */
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Semis } from '../../modeles';
import { Entete } from '../../partage/entete';
import { IcoCroix } from '../../partage/icones';
import { GENRES_PRINCIPAUX } from '../../outils/constantes';
import { datesDe, nouvelId } from '../../outils/fiches';
import { auj, coll, nomComplet } from '../../outils/texte';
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
  private readonly nav = inject(NavigationService);
  private readonly toast = inject(ToastService);

  /** Identifiant du semis à modifier (rien pour un nouveau semis) */
  readonly id = input<string>();

  protected existant: Semis | null = null;
  protected introuvable = false;
  // Brouillon du semis (le nom n'est pas encore saisi pour un nouveau semis)
  protected s: Partial<Semis> = {};
  protected genres: string[] = [];
  protected fournisseurs: string[] = [];
  protected canaux: string[] = [];
  /** Dates de semis du formulaire (une ligne chacune, avec un bouton « retirer ») */
  protected readonly dates = signal<{ n: number; valeur: string }[]>([]);
  private prochaine = 0;
  protected readonly erreurNom = signal(false);
  protected readonly confirmeSup = signal(false);
  private valeurs: Record<string, string> = {};

  ngOnInit(): void {
    const id = this.id();
    this.existant = id ? this.donnees.semis().find(x => x.id === id) || null : null;
    if (id && !this.existant) { this.introuvable = true; return; }
    this.s = this.existant ? { ...this.existant } : { dates: [auj()] };
    const plantes = this.donnees.plantes(), semis = this.donnees.semis();
    this.genres = [...new Set([...GENRES_PRINCIPAUX, ...plantes.map(p => p.genre), ...semis.map(x => x.genre)].filter((g): g is string => !!g))].sort(coll.compare);
    this.fournisseurs = [...new Set([...plantes, ...semis].map(x => x.fournisseur).filter((f): f is string => !!f))].sort(coll.compare);
    this.canaux = this.donnees.valeursConnues('canal');
    for (const k of CHAMPS_SEMIS) this.valeurs[k] = String(this.s[k] ?? '');
    this.dates.set((datesDe(this.s).length ? datesDe(this.s) : ['']).map(valeur => ({ n: this.prochaine++, valeur })));
    this.nav.formModifie = false;
  }

  protected valeur(k: string): string { return this.valeurs[k] || ''; }

  saisie(e: Event): void {
    const el = e.target as HTMLInputElement;
    if (el.name && el.name !== 'date') this.valeurs[el.name] = el.value;
    this.nav.formModifie = true;
  }
  // Une date modifiée dans sa ligne
  majDate(n: number, e: Event): void {
    const valeur = (e.target as HTMLInputElement).value;
    this.dates.update(l => l.map(d => d.n === n ? { n, valeur } : d));
  }
  // « + Ajouter une date » : nouvelle ligne à la date du jour, prête à être modifiée
  plusDate(): void {
    const n = this.prochaine++;
    this.dates.update(l => [...l, { n, valeur: auj() }]);
    this.nav.formModifie = true;
    setTimeout(() => document.querySelector<HTMLInputElement>('#dates .ligne-date:last-child input')?.focus());
  }
  retirerDate(n: number): void {
    this.dates.update(l => l.filter(d => d.n !== n));
    this.nav.formModifie = true;
  }

  annuler(): void {
    const ex = this.existant;
    if (this.nav.formModifie && !confirm(ex ? 'Abandonner les modifications de ce semis ?' : 'Abandonner ce nouveau semis ?')) return;
    this.nav.formModifie = false;
    this.nav.retour(ex ? `/semis/${ex.id}` : '/semis');
  }

  enregistrer(e: Event): void {
    e.preventDefault();
    const val = (k: string): string => (this.valeurs[k] || '').trim();
    if (!val('nom')) { this.erreurNom.set(true); document.getElementById('s-nom')?.focus(); return; }
    // (le nom vient d'être vérifié, l'identifiant est ajouté plus bas pour un nouveau semis)
    const donnees = { ...this.s } as Semis;
    for (const k of CHAMPS_SEMIS) { if (val(k)) donnees[k] = val(k); else delete donnees[k]; }
    donnees.dates = datesDe({ dates: this.dates().map(d => d.valeur) });
    const semis = this.donnees.semis().slice(), ex = this.existant;
    if (ex) semis[semis.indexOf(ex)] = donnees;
    else { donnees.id = nouvelId(semis, 'S'); semis.push(donnees); }
    this.nav.formModifie = false;
    this.donnees.semis.set(semis);
    this.donnees.sauverSemis();
    this.toast.afficher(ex ? 'Semis enregistré' : 'Semis ajouté');
    this.nav.revenirA('/semis');
  }

  supprimer(): void {
    const ex = this.existant;
    if (!ex) return;
    if (!this.confirmeSup()) {
      this.confirmeSup.set(true);
      setTimeout(() => this.confirmeSup.set(false), 4000);
      return;
    }
    const pos = this.donnees.semis().indexOf(ex);
    this.donnees.semis.set(this.donnees.semis().filter(x => x !== ex));
    this.nav.formModifie = false;
    this.donnees.sauverSemis();
    this.toast.afficher(`${nomComplet(ex)} supprimé`, { label: 'Annuler', fn: () => {
      const l = this.donnees.semis().slice(); l.splice(pos, 0, ex);
      this.donnees.semis.set(l);
      this.donnees.sauverSemis();
      this.toast.afficher('Semis restauré');
      this.nav.aller(`/semis/${ex.id}`);
    } });
    this.nav.revenirA('/semis');
  }
}
