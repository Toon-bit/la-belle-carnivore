/* collection/liste-collection/liste-collection.ts — écran « Collection » (#/)
   Liste des plantes : barre de recherche et puces de filtre collées en haut,
   plantes regroupées par genre (titre bordeaux + compteur), miniature de la photo principale. */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron, IcoFeuille, IcoLoupe, IcoPlus } from '../../shared/icones/icones';
import { Mini } from '../../shared/mini/mini';
import { NomBotanique } from '../../shared/nom-botanique/nom-botanique';
import { Puces } from '../../shared/puces/puces';
import { Separateur } from '../../shared/separateur/separateur';
import { GENRES_PRINCIPAUX } from '../../core/constantes';
import { photosDe } from '../../shared/fiches';
import { comparateurFrancais, groupeFiltre, nomComplet, texteSimplifie } from '../../shared/texte';
import { AffichageService } from '../../core/affichage.service';
import { DonneesService } from '../../core/donnees.service';
import { Pluriel } from '../../shared/pluriel';

/** Une ligne de la liste */
interface LignePlante { id: string; photo: string | undefined; nom: string; graines: boolean; icps: boolean; sous: string }
/** Un genre et ses plantes */
interface GroupeGenre { genre: string; plantes: LignePlante[] }

@Component({
  selector: 'lbc-liste-collection',
  imports: [RouterLink, IcoChevron, IcoFeuille, IcoLoupe, IcoPlus, Mini, NomBotanique, Puces, Separateur, Pluriel],
  templateUrl: './liste-collection.html',
})
export class ListeCollection {
  protected readonly donnees = inject(DonneesService);
  private readonly preferences = inject(AffichageService).preferences;

  /** Recherche et filtre de genre (gardés quand on change d'écran) */
  protected readonly recherche = signal(this.preferences.rechercheCollection);
  protected readonly genre = signal(this.preferences.genre);

  // Puces de filtre, avec le nombre de plantes de chaque groupe
  protected readonly filtres = computed(() => {
    const plantes = this.donnees.plantes();
    const comptes: Record<string, number> = { Tous: plantes.length };
    for (const plante of plantes) { const groupe = groupeFiltre(plante); comptes[groupe] = (comptes[groupe] || 0) + 1; }
    return ['Tous', ...GENRES_PRINCIPAUX, 'Divers', 'Accompagnement'].map(filtre => ({ nom: filtre, compte: comptes[filtre] || 0 }));
  });

  // Plantes qui correspondent à la recherche et au filtre, triées puis regroupées par genre
  protected readonly groupes = computed((): GroupeGenre[] => {
    const rechercheSimplifiee = texteSimplifie(this.recherche()).trim(), genre = this.genre();
    let plantes = this.donnees.plantes().filter(plante => genre === 'Tous' || groupeFiltre(plante) === genre);
    if (rechercheSimplifiee) plantes = plantes.filter(plante => texteSimplifie([nomComplet(plante), plante.groupe, plante.fournisseur, plante.icps_nom, plante.notes, plante.origine_geo].join(' ')).includes(rechercheSimplifiee));
    plantes.sort((planteA, planteB) => comparateurFrancais.compare(nomComplet(planteA), nomComplet(planteB)));
    const groupes: GroupeGenre[] = [];
    for (const plante of plantes) {
      const genreAffiche = plante.genre || 'Sans genre';
      if (!groupes.length || groupes[groupes.length - 1].genre !== genreAffiche) groupes.push({ genre: genreAffiche, plantes: [] });
      groupes[groupes.length - 1].plantes.push({
        id: plante.id,
        photo: photosDe(plante)[0],
        nom: plante.nom,
        graines: plante.forme === 'graines',
        icps: plante.icps_statut === 'enregistré',
        sous: plante.groupe && plante.groupe !== plante.nom ? plante.groupe : '',
      });
    }
    return groupes;
  });

  chercher(evenement: Event): void { const texte = (evenement.target as HTMLInputElement).value; this.recherche.set(texte); this.preferences.rechercheCollection = texte; }
  filtrer(groupe: string): void { this.genre.set(groupe); this.preferences.genre = groupe; }
}
