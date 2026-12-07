/* ecrans/collection/edition-plante.ts — formulaire « Ajouter » / « Modifier » une plante
   (#/nouvelle, #/nouvelle/N depuis le cultivar N du registre, #/plante/ID/modifier).
   Les champs viennent de SECTIONS (outils/constantes.ts). « Annuler » demande
   confirmation si quelque chose a changé. */
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Champ, Plante } from '../../modeles';
import { Entete } from '../../partage/entete';
import { CHAMPS, GENRES_FORMULAIRE, SECTIONS } from '../../outils/constantes';
import { photosDe, nouvelId } from '../../outils/fiches';
import { nomComplet } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { NavigationService } from '../../services/navigation.service';
import { RegistreService } from '../../services/registre.service';
import { ToastService } from '../../services/toast.service';
import { champsFournisseur } from './fiche-plante';

/** Un champ prêt à afficher dans le formulaire */
interface ChampFormulaire extends Champ { id: string; valeur: string; autre: string; suggestions: string[] }
/** Une rangée du formulaire : un champ, ou deux « demi » côte à côte */
interface Rangee { champs: ChampFormulaire[] }

@Component({
  selector: 'lbc-edition-plante',
  imports: [Entete, NgTemplateOutlet],
  templateUrl: './edition-plante.html',
})
export class EditionPlante implements OnInit {
  private readonly donnees = inject(DonneesService);
  private readonly registre = inject(RegistreService);
  private readonly nav = inject(NavigationService);
  private readonly toast = inject(ToastService);

  /** Identifiant de la plante à modifier (rien pour une nouvelle plante) */
  readonly id = input<string>();
  /** Numéro du cultivar du registre d'où l'on vient (« Ajouter à ma collection ») */
  readonly cultivar = input<string>();

  protected existante: Plante | null = null;
  protected introuvable = false;
  protected readonly pret = signal(false);
  protected sections: { titre: string; rangees: Rangee[] }[] = [];
  protected readonly erreurNom = signal(false);
  protected readonly confirmeSup = signal(false);
  /** Genre choisi dans la liste : un des GENRES_FORMULAIRE, « Autre » ou rien */
  protected readonly genreChoix = signal('');
  /** Genre saisi à la main quand « Autre » est choisi */
  protected genreAutre = '';
  /** Genre retenu (sert à n'afficher le type que pour les Drosera) */
  protected readonly genre = signal('');
  // Valeurs du formulaire, mises à jour à chaque saisie (clé = colonne CSV)
  private valeurs: Record<string, string> = {};

  async ngOnInit(): Promise<void> {
    const id = this.id(), depuisCultivar = this.cultivar();
    if (depuisCultivar !== undefined) await this.registre.charger().catch(() => {});
    this.existante = id ? this.donnees.plantes().find(x => x.id === id) || null : null;
    if (id && !this.existante) { this.introuvable = true; this.pret.set(true); return; }
    // Brouillon de la fiche (le nom n'est pas encore saisi pour une nouvelle plante)
    const p: Partial<Plante> = this.existante ? { ...this.existante } : { categorie: 'carnivore', forme: 'plant' };
    const reg = this.registre.registre();
    if (!this.existante && depuisCultivar !== undefined && reg && reg[+depuisCultivar]) {
      const e = reg[+depuisCultivar];
      Object.assign(p, { genre: e.genre, nom: e.cultivar, icps_statut: 'enregistré', icps_nom: `${e.genre} ${e.cultivar}`,
        icps_obtenteur: e.auteur || '', icps_annee: e.annee || '' });
      if (e.genre === 'Dionaea') p.groupe = 'muscipula';
    }
    for (const c of CHAMPS) this.valeurs[c.colonne] = String(p[c.colonne] ?? '');
    // Genre : un genre de la liste (sans tenir compte des majuscules), sinon « Autre » avec la valeur reprise
    const g = this.valeurs['genre'].trim();
    const connu = GENRES_FORMULAIRE.find(x => x.toLowerCase() === g.toLowerCase());
    if (connu) { this.valeurs['genre'] = connu; this.genreChoix.set(connu); }
    else if (g) { this.genreChoix.set('Autre'); this.genreAutre = g; }
    this.genre.set(this.valeurs['genre']);
    // Données d'un champ pour le modèle « champ » de edition-plante.html
    const champ = (c: Champ): ChampFormulaire => {
      const val = this.valeurs[c.colonne];
      return { ...c, id: `f-${c.colonne}`, valeur: val,
        autre: c.type === 'select' && val && !(c.options || []).includes(val) ? val : '',
        suggestions: c.liste ? this.donnees.valeursConnues(c.colonne) : [] };
    };
    // Deux champs « demi » qui se suivent partagent une ligne.
    this.sections = SECTIONS.map(s => {
      const rangees: Rangee[] = [];
      for (let i = 0; i < s.champs.length; i++) {
        const c = s.champs[i], suivant = s.champs[i + 1];
        if (c.demi && suivant && suivant.demi) { rangees.push({ champs: [champ(c), champ(suivant)] }); i++; }
        else rangees.push({ champs: [champ(c)] });
      }
      return { titre: s.titre, rangees };
    });
    this.nav.formModifie = false;
    this.pret.set(true);
  }

  // Chaque saisie (dans n'importe quel champ) est notée.
  saisie(e: Event): void {
    const el = e.target as HTMLInputElement;
    if (!el.name) return;
    if (el.name === 'genre_choix') {
      this.genreChoix.set(el.value);
      this.valeurs['genre'] = el.value === 'Autre' ? this.genreAutre : el.value;
    } else if (el.name === 'genre_autre') {
      this.genreAutre = el.value;
      this.valeurs['genre'] = el.value;
    } else this.valeurs[el.name] = el.value;
    this.genre.set(this.valeurs['genre'].trim());
    this.nav.formModifie = true;
  }

  annuler(): void {
    const ex = this.existante;
    if (this.nav.formModifie && !confirm(ex ? 'Abandonner les modifications de cette fiche ?' : 'Abandonner cette nouvelle plante ?')) return;
    this.nav.formModifie = false;
    this.nav.retour(ex ? `/plante/${ex.id}` : '/');
  }

  enregistrer(e: Event): void {
    e.preventDefault();
    const ex = this.existante;
    // (le nom est vérifié juste en dessous, l'identifiant ajouté à la fin)
    const donnees = {} as Plante;
    for (const c of CHAMPS) {
      const val = (this.valeurs[c.colonne] || '').trim();
      // (un champ réservé à un genre, comme le type des Drosera, n'est gardé que pour ce genre)
      if (val && (!c.siGenre || (this.valeurs['genre'] || '').trim() === c.siGenre)) donnees[c.colonne] = val;
    }
    if (!donnees.nom) {
      this.erreurNom.set(true);
      document.getElementById('f-nom')?.focus();
      return;
    }
    const plantes = this.donnees.plantes().slice();
    if (ex) {
      // Un champ repris de la fiche fournisseur et modifié par vous n'est plus marqué « fournisseur »
      const fourn = champsFournisseur(ex);
      let infos = ex.infos_completees || '';
      if (fourn.size) {
        for (const k of [...fourn]) if ((ex[k] || '') !== (donnees[k] || '')) fourn.delete(k);
        const prefixe = (/^(.*?fiche fournisseur[^:]*:)/.exec(infos) || [])[1];
        infos = fourn.size ? `${prefixe} ${[...fourn].join(', ')}` : '';
      }
      if (infos) donnees.infos_completees = infos;
      if (photosDe(ex).length) { donnees.photos = photosDe(ex); if (ex.datesPhotos) donnees.datesPhotos = ex.datesPhotos; }
      if (ex.prix_eur) donnees.prix_eur = ex.prix_eur; // plus affiché, mais conservé dans l'export
      donnees.id = ex.id;
      plantes[plantes.indexOf(ex)] = donnees;
    } else {
      donnees.id = nouvelId(plantes, 'P');
      plantes.push(donnees);
    }
    this.nav.formModifie = false;
    this.donnees.plantes.set(plantes);
    this.donnees.sauver();
    this.toast.afficher(ex ? 'Fiche enregistrée' : 'Plante ajoutée');
    this.nav.revenirA(ex ? `/plante/${donnees.id}` : '/');
  }

  // Supprimer : il faut toucher deux fois (le deuxième toucher dans les 4 secondes).
  supprimer(): void {
    const ex = this.existante;
    if (!ex) return;
    if (!this.confirmeSup()) {
      this.confirmeSup.set(true);
      setTimeout(() => this.confirmeSup.set(false), 4000);
      return;
    }
    const pos = this.donnees.plantes().indexOf(ex);
    this.donnees.plantes.set(this.donnees.plantes().filter(x => x !== ex));
    this.nav.formModifie = false;
    this.donnees.sauver();
    this.toast.afficher(`${nomComplet(ex)} supprimée`, { label: 'Annuler', executer: () => {
      const l = this.donnees.plantes().slice(); l.splice(pos, 0, ex);
      this.donnees.plantes.set(l);
      this.donnees.sauver();
      this.toast.afficher('Plante restaurée');
      this.nav.aller(`/plante/${ex.id}`);
    } });
    this.nav.revenirA('/');
  }
}
