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
  private readonly navigation = inject(NavigationService);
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
  protected readonly confirmeSuppression = signal(false);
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
    this.existante = id ? this.donnees.plantes().find(plante => plante.id === id) || null : null;
    if (id && !this.existante) { this.introuvable = true; this.pret.set(true); return; }
    // Brouillon de la fiche (le nom n'est pas encore saisi pour une nouvelle plante)
    const brouillon: Partial<Plante> = this.existante ? { ...this.existante } : { categorie: 'carnivore', forme: 'plant' };
    const registre = this.registre.registre();
    if (!this.existante && depuisCultivar !== undefined && registre && registre[+depuisCultivar]) {
      const cultivar = registre[+depuisCultivar];
      Object.assign(brouillon, { genre: cultivar.genre, nom: cultivar.cultivar, icps_statut: 'enregistré', icps_nom: `${cultivar.genre} ${cultivar.cultivar}`,
        icps_obtenteur: cultivar.auteur || '', icps_annee: cultivar.annee || '' });
      if (cultivar.genre === 'Dionaea') brouillon.groupe = 'muscipula';
    }
    for (const champDefini of CHAMPS) this.valeurs[champDefini.colonne] = String(brouillon[champDefini.colonne] ?? '');
    // Genre : un genre de la liste (sans tenir compte des majuscules), sinon « Autre » avec la valeur reprise
    const genreSaisi = this.valeurs['genre'].trim();
    const connu = GENRES_FORMULAIRE.find(genre => genre.toLowerCase() === genreSaisi.toLowerCase());
    if (connu) { this.valeurs['genre'] = connu; this.genreChoix.set(connu); }
    else if (genreSaisi) { this.genreChoix.set('Autre'); this.genreAutre = genreSaisi; }
    this.genre.set(this.valeurs['genre']);
    // Données d'un champ pour le modèle « champ » de edition-plante.html
    const champ = (champDefini: Champ): ChampFormulaire => {
      const valeur = this.valeurs[champDefini.colonne];
      return { ...champDefini, id: `f-${champDefini.colonne}`, valeur: valeur,
        autre: champDefini.type === 'select' && valeur && !(champDefini.options || []).includes(valeur) ? valeur : '',
        suggestions: champDefini.liste ? this.donnees.valeursConnues(champDefini.colonne) : [] };
    };
    // Deux champs « demi » qui se suivent partagent une ligne.
    this.sections = SECTIONS.map(section => {
      const rangees: Rangee[] = [];
      for (let i = 0; i < section.champs.length; i++) {
        const champCourant = section.champs[i], suivant = section.champs[i + 1];
        if (champCourant.demi && suivant && suivant.demi) { rangees.push({ champs: [champ(champCourant), champ(suivant)] }); i++; }
        else rangees.push({ champs: [champ(champCourant)] });
      }
      return { titre: section.titre, rangees };
    });
    this.navigation.formModifie = false;
    this.pret.set(true);
  }

  // Chaque saisie (dans n'importe quel champ) est notée.
  saisie(evenement: Event): void {
    const element = evenement.target as HTMLInputElement;
    if (!element.name) return;
    if (element.name === 'genre_choix') {
      this.genreChoix.set(element.value);
      this.valeurs['genre'] = element.value === 'Autre' ? this.genreAutre : element.value;
    } else if (element.name === 'genre_autre') {
      this.genreAutre = element.value;
      this.valeurs['genre'] = element.value;
    } else this.valeurs[element.name] = element.value;
    this.genre.set(this.valeurs['genre'].trim());
    this.navigation.formModifie = true;
  }

  annuler(): void {
    const existante = this.existante;
    if (this.navigation.formModifie && !confirm(existante ? 'Abandonner les modifications de cette fiche ?' : 'Abandonner cette nouvelle plante ?')) return;
    this.navigation.formModifie = false;
    this.navigation.retour(existante ? `/plante/${existante.id}` : '/');
  }

  enregistrer(evenement: Event): void {
    evenement.preventDefault();
    const existante = this.existante;
    // (le nom est vérifié juste en dessous, l'identifiant ajouté à la fin)
    const donnees = {} as Plante;
    for (const champDefini of CHAMPS) {
      const valeur = (this.valeurs[champDefini.colonne] || '').trim();
      // (un champ réservé à un genre, comme le type des Drosera, n'est gardé que pour ce genre)
      if (valeur && (!champDefini.siGenre || (this.valeurs['genre'] || '').trim() === champDefini.siGenre)) donnees[champDefini.colonne] = valeur;
    }
    if (!donnees.nom) {
      this.erreurNom.set(true);
      document.getElementById('f-nom')?.focus();
      return;
    }
    const plantes = this.donnees.plantes().slice();
    if (existante) {
      // Un champ repris de la fiche fournisseur et modifié par vous n'est plus marqué « fournisseur »
      const champsDuFournisseur = champsFournisseur(existante);
      let infos = existante.infos_completees || '';
      if (champsDuFournisseur.size) {
        for (const colonne of [...champsDuFournisseur]) if ((existante[colonne] || '') !== (donnees[colonne] || '')) champsDuFournisseur.delete(colonne);
        const prefixe = (/^(.*?fiche fournisseur[^:]*:)/.exec(infos) || [])[1];
        infos = champsDuFournisseur.size ? `${prefixe} ${[...champsDuFournisseur].join(', ')}` : '';
      }
      if (infos) donnees.infos_completees = infos;
      if (photosDe(existante).length) { donnees.photos = photosDe(existante); if (existante.datesPhotos) donnees.datesPhotos = existante.datesPhotos; }
      if (existante.prix_eur) donnees.prix_eur = existante.prix_eur; // plus affiché, mais conservé dans l'export
      donnees.id = existante.id;
      plantes[plantes.indexOf(existante)] = donnees;
    } else {
      donnees.id = nouvelId(plantes, 'P');
      plantes.push(donnees);
    }
    this.navigation.formModifie = false;
    this.donnees.plantes.set(plantes);
    this.donnees.sauver('plantes');
    this.toast.afficher(existante ? 'Fiche enregistrée' : 'Plante ajoutée');
    this.navigation.revenirA(existante ? `/plante/${donnees.id}` : '/');
  }

  // Supprimer : il faut toucher deux fois (le deuxième toucher dans les 4 secondes).
  supprimer(): void {
    const existante = this.existante;
    if (!existante) return;
    if (!this.confirmeSuppression()) {
      this.confirmeSuppression.set(true);
      setTimeout(() => this.confirmeSuppression.set(false), 4000);
      return;
    }
    const position = this.donnees.plantes().indexOf(existante);
    this.donnees.plantes.set(this.donnees.plantes().filter(plante => plante !== existante));
    this.navigation.formModifie = false;
    this.donnees.sauver('plantes');
    this.toast.afficher(`${nomComplet(existante)} supprimée`, { label: 'Annuler', executer: () => {
      const plantes = this.donnees.plantes().slice(); plantes.splice(position, 0, existante);
      this.donnees.plantes.set(plantes);
      this.donnees.sauver('plantes');
      this.toast.afficher('Plante restaurée');
      this.navigation.aller(`/plante/${existante.id}`);
    } });
    this.navigation.revenirA('/');
  }
}
