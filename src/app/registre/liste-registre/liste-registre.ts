/* registre/liste-registre/liste-registre.ts — écran « Registre » → « Cultivars ICPS » (#/registre)
   Liste des cultivars enregistrés à l'ICPS, avec recherche, puces de genre et la case
   « Seulement ceux que j'ai ». Le rond plein indique un cultivar présent dans la collection. */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Cultivar } from '../../core/modeles';
import { IcoChevron, IcoLoupe } from '../../shared/icones/icones';
import { Puces } from '../../shared/puces/puces';
import { Separateur } from '../../shared/separateur/separateur';
import { SousMenuRegistre } from '../shared/sous-menu-registre/sous-menu-registre';
import { GENRES_PRINCIPAUX } from '../../core/constantes';
import { comparateurFrancais, texteSimplifie } from '../../shared/texte';
import { AffichageService } from '../../core/affichage.service';
import { NavigationService } from '../../core/navigation.service';
import { RegistreService } from '../../core/registre.service';
import { Pluriel } from '../../shared/pluriel';
import { messageDErreur } from '../../shared/chargement';

@Component({
  selector: 'lbc-liste-registre',
  imports: [RouterLink, IcoChevron, IcoLoupe, Puces, Separateur, SousMenuRegistre, Pluriel],
  templateUrl: './liste-registre.html',
})
export class ListeRegistre {
  protected readonly registre = inject(RegistreService);
  private readonly navigation = inject(NavigationService);
  // Recherche et filtres (gardés quand on change d'écran)
  private readonly preferences = inject(AffichageService).preferences.registre;
  protected readonly recherche = signal(this.preferences.recherche);
  protected readonly genre = signal(this.preferences.genre);
  protected readonly possede = signal(this.preferences.possede);
  /** Message si le fichier du registre n'a pas pu être lu */
  protected readonly erreur = signal('');

  constructor() {
    const dejaLa = !!this.registre.registre();
    this.registre.charger()
      .then(() => { if (!dejaLa) this.navigation.restaurerDefilement(); })
      .catch(erreur => this.erreur.set(messageDErreur(erreur)));
  }

  protected readonly cultivars = computed(() => this.registre.registre() || []);
  protected readonly filtres = computed(() => {
    const comptes: Record<string, number> = { Tous: this.cultivars().length };
    this.cultivars().forEach(cultivar => { comptes[cultivar.genre] = (comptes[cultivar.genre] || 0) + 1; });
    return ['Tous', ...GENRES_PRINCIPAUX].map(filtre => ({ nom: filtre, compte: comptes[filtre] || 0 }));
  });
  protected readonly nombrePossedes = computed(() => this.cultivars().filter(cultivar => this.registre.plantesDuCultivar(cultivar).length).length);

  protected readonly liste = computed(() => {
    const rechercheSimplifiee = texteSimplifie(this.recherche()).trim(), genre = this.genre(), possede = this.possede();
    let liste = this.cultivars().filter(cultivar =>
      (genre === 'Tous' || cultivar.genre === genre) &&
      (!rechercheSimplifiee || cultivar.recherche.includes(rechercheSimplifiee)));
    const estPossede = (cultivar: Cultivar): boolean => this.registre.plantesDuCultivar(cultivar).length > 0;
    if (possede !== 'tous') liste = liste.filter(cultivar => estPossede(cultivar) === (possede === 'oui'));
    // Par nom de cultivar (sans l'apostrophe du début), puis par genre
    liste.sort((cultivarA, cultivarB) => comparateurFrancais.compare(cultivarA.cultivar.replace(/^'/, ''), cultivarB.cultivar.replace(/^'/, '')) || comparateurFrancais.compare(cultivarA.genre, cultivarB.genre));
    return liste.map(cultivar => ({ cultivar, sous: [cultivar.auteur, cultivar.annee].filter(Boolean).join(' · '), possede: estPossede(cultivar) }));
  });

  chercher(evenement: Event): void { const texte = (evenement.target as HTMLInputElement).value; this.recherche.set(texte); this.preferences.recherche = texte; }
  filtrer(genre: string): void { this.genre.set(genre); this.preferences.genre = genre; }
  basculerPossede(evenement: Event): void { const choix = (evenement.target as HTMLInputElement).checked ? 'oui' : 'tous'; this.possede.set(choix); this.preferences.possede = choix; }
}
