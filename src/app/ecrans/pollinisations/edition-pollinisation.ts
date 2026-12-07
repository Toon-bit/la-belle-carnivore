/* ecrans/pollinisations/edition-pollinisation.ts — formulaire « Nouvelle pollinisation » / « Modifier »
   (#/semis/pollinisations/nouvelle, #/semis/pollinisations/ID/modifier) : mère et père choisis
   dans la collection, statut, date, date de récolte des graines, notes. */
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Plante, Pollinisation, StatutPollinisation } from '../../modeles';
import { Entete } from '../../partage/entete';
import { STATUTS_POLLINISATION } from '../../outils/constantes';
import { nouvelId } from '../../outils/fiches';
import { nomCroisement } from '../../outils/pollinisations';
import { dateDuJour, comparateurFrancais, nomComplet } from '../../outils/texte';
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
  private readonly nav = inject(NavigationService);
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
  protected readonly confirmeSup = signal(false);
  private valeurs: Record<string, string> = {};

  ngOnInit(): void {
    const id = this.id(), liste = this.donnees.pollinisations();
    this.existante = id ? liste.find(x => x.id === id) || null : null;
    if (id && !this.existante) { this.introuvable = true; return; }
    const p: Partial<Pollinisation> = this.existante ? { ...this.existante } : { statut: 'réalisée', date: dateDuJour() };
    for (const k of CHAMPS_POLLINISATION) this.valeurs[k] = String(p[k] ?? '');
    this.statut.set(p.statut || 'réalisée');
    // Les carnivores de la collection, rangées par genre puis par nom
    const parGenre = new Map<string, { id: string; nom: string }[]>();
    const plantes = this.donnees.plantes().filter(x => x.categorie !== 'accompagnement')
      .sort((a, b) => comparateurFrancais.compare(a.genre || '￿', b.genre || '￿') || comparateurFrancais.compare(a.nom, b.nom));
    for (const x of plantes) {
      const g = x.genre || 'Sans genre';
      if (!parGenre.has(g)) parGenre.set(g, []);
      parGenre.get(g)!.push({ id: x.id, nom: nomComplet(x) });
    }
    this.groupes = [...parGenre].map(([genre, l]) => ({ genre, plantes: l }));
    for (const cote of ['mere', 'pere'] as const) {
      const v = p[cote];
      if (v && !plantes.some(x => x.id === v) && !this.absents.some(a => a.id === v)) this.absents.push({ id: v, nom: String(p[`${cote}_nom`] || v) });
    }
    this.nav.formModifie = false;
  }

  protected valeur(k: string): string { return this.valeurs[k] || ''; }

  saisie(e: Event): void {
    const el = e.target as HTMLInputElement;
    if (!el.name) return;
    this.valeurs[el.name] = el.value;
    if (el.name === 'statut') this.statut.set(el.value as StatutPollinisation);
    if (this.erreurs()[el.name]) this.erreurs.update(x => ({ ...x, [el.name]: false }));
    this.nav.formModifie = true;
  }

  annuler(): void {
    const ex = this.existante;
    if (this.nav.formModifie && !confirm(ex ? 'Abandonner les modifications de cette pollinisation ?' : 'Abandonner cette nouvelle pollinisation ?')) return;
    this.nav.formModifie = false;
    this.nav.retour(ex ? `/semis/pollinisations/${ex.id}` : '/semis/pollinisations');
  }

  enregistrer(e: Event): void {
    e.preventDefault();
    const val = (k: string): string => (this.valeurs[k] || '').trim();
    const manque = { mere: !val('mere'), pere: !val('pere') };
    if (manque.mere || manque.pere) {
      this.erreurs.set(manque);
      document.getElementById(manque.mere ? 'po-mere' : 'po-pere')?.focus();
      return;
    }
    const ex = this.existante, plantes = this.donnees.plantes();
    // (la mère et le père viennent d'être vérifiés, l'identifiant est ajouté plus bas)
    const donnees = { ...(ex || {}) } as Pollinisation;
    for (const k of CHAMPS_POLLINISATION) { if (val(k)) donnees[k] = val(k); else delete donnees[k]; }
    // Le nom des parents est gardé avec la fiche : il reste lisible si une plante disparaît.
    const nomDe = (id: string): string => { const pl: Plante | undefined = plantes.find(x => x.id === id); return pl ? nomComplet(pl) : String((ex && (ex.mere === id ? ex.mere_nom : ex.pere === id ? ex.pere_nom : '')) || id); };
    donnees.mere_nom = nomDe(val('mere'));
    donnees.pere_nom = nomDe(val('pere'));
    if (donnees.statut !== 'graines récoltées') delete donnees.date_recolte;
    const liste = this.donnees.pollinisations().slice();
    if (ex) liste[liste.indexOf(ex)] = donnees;
    else { donnees.id = nouvelId(liste, 'X'); liste.push(donnees); }
    this.nav.formModifie = false;
    this.donnees.pollinisations.set(liste);
    this.donnees.sauverPollinisations();
    this.toast.afficher(ex ? 'Pollinisation enregistrée' : 'Pollinisation ajoutée');
    if (ex) this.nav.revenirA(`/semis/pollinisations/${ex.id}`);
    else this.nav.remplacer(`/semis/pollinisations/${donnees.id}`);
  }

  supprimer(): void {
    const ex = this.existante;
    if (!ex) return;
    if (!this.confirmeSup()) {
      this.confirmeSup.set(true);
      setTimeout(() => this.confirmeSup.set(false), 4000);
      return;
    }
    const pos = this.donnees.pollinisations().indexOf(ex);
    this.donnees.pollinisations.set(this.donnees.pollinisations().filter(x => x !== ex));
    this.nav.formModifie = false;
    this.donnees.sauverPollinisations();
    this.toast.afficher(`${nomCroisement(ex, this.donnees.plantes())} supprimée`, { label: 'Annuler', executer: () => {
      const l = this.donnees.pollinisations().slice(); l.splice(pos, 0, ex);
      this.donnees.pollinisations.set(l);
      this.donnees.sauverPollinisations();
      this.toast.afficher('Pollinisation restaurée');
      this.nav.aller(`/semis/pollinisations/${ex.id}`);
    } });
    this.nav.revenirA('/semis/pollinisations');
  }
}
