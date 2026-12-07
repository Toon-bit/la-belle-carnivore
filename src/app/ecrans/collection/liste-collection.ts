/* ecrans/collection/liste-collection.ts — écran « Collection » (#/)
   Liste des plantes : barre de recherche et puces de filtre collées en haut,
   plantes regroupées par genre (titre bordeaux + compteur), miniature de la photo principale. */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron, IcoFeuille, IcoLoupe, IcoPlus } from '../../partage/icones';
import { Mini } from '../../partage/mini';
import { NomBotanique } from '../../partage/nom-botanique';
import { Puces } from '../../partage/puces';
import { Separateur } from '../../partage/separateur';
import { GENRES_PRINCIPAUX } from '../../outils/constantes';
import { photosDe } from '../../outils/fiches';
import { comparateurFrancais, groupeFiltre, nomComplet, texteSimplifie } from '../../outils/texte';
import { AffichageService } from '../../services/affichage.service';
import { DonneesService } from '../../services/donnees.service';

/** Une ligne de la liste */
interface LignePlante { id: string; photo: string | undefined; nom: string; graines: boolean; icps: boolean; sous: string }
/** Un genre et ses plantes */
interface GroupeGenre { genre: string; plantes: LignePlante[] }

@Component({
  selector: 'lbc-liste-collection',
  imports: [RouterLink, IcoChevron, IcoFeuille, IcoLoupe, IcoPlus, Mini, NomBotanique, Puces, Separateur],
  templateUrl: './liste-collection.html',
})
export class ListeCollection {
  protected readonly donnees = inject(DonneesService);
  private readonly ui = inject(AffichageService).preferences;

  /** Recherche et filtre de genre (gardés quand on change d'écran) */
  protected readonly q = signal(this.ui.rechercheCollection);
  protected readonly genre = signal(this.ui.genre);

  // Puces de filtre, avec le nombre de plantes de chaque groupe
  protected readonly filtres = computed(() => {
    const plantes = this.donnees.plantes();
    const comptes: Record<string, number> = { Tous: plantes.length };
    for (const p of plantes) { const g = groupeFiltre(p); comptes[g] = (comptes[g] || 0) + 1; }
    return ['Tous', ...GENRES_PRINCIPAUX, 'Divers', 'Accompagnement'].map(f => ({ nom: f, compte: comptes[f] || 0 }));
  });

  // Plantes qui correspondent à la recherche et au filtre, triées puis regroupées par genre
  protected readonly groupes = computed((): GroupeGenre[] => {
    const q = texteSimplifie(this.q()).trim(), genre = this.genre();
    let l = this.donnees.plantes().filter(p => genre === 'Tous' || groupeFiltre(p) === genre);
    if (q) l = l.filter(p => texteSimplifie([nomComplet(p), p.groupe, p.fournisseur, p.icps_nom, p.notes, p.origine_geo].join(' ')).includes(q));
    l.sort((a, b) => comparateurFrancais.compare(nomComplet(a), nomComplet(b)));
    const groupes: GroupeGenre[] = [];
    for (const p of l) {
      const g = p.genre || 'Sans genre';
      if (!groupes.length || groupes[groupes.length - 1].genre !== g) groupes.push({ genre: g, plantes: [] });
      groupes[groupes.length - 1].plantes.push({
        id: p.id,
        photo: photosDe(p)[0],
        nom: p.nom,
        graines: p.forme === 'graines',
        icps: p.icps_statut === 'enregistré',
        sous: p.groupe && p.groupe !== p.nom ? p.groupe : '',
      });
    }
    return groupes;
  });

  chercher(e: Event): void { const v = (e.target as HTMLInputElement).value; this.q.set(v); this.ui.rechercheCollection = v; }
  filtrer(g: string): void { this.genre.set(g); this.ui.genre = g; }
}
