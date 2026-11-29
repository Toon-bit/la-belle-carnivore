/* ecrans/registre/liste-registre.ts — écran « Registre » → « Cultivars ICPS » (#/registre)
   Liste des cultivars enregistrés à l'ICPS, avec recherche, puces de genre et la case
   « Seulement ceux que j'ai ». Le rond plein indique un cultivar présent dans la collection. */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Cultivar } from '../../modeles';
import { IcoChevron, IcoLoupe } from '../../partage/icones';
import { Puces } from '../../partage/puces';
import { Separateur } from '../../partage/separateur';
import { SousMenuRegistre } from '../../partage/sous-menu-registre';
import { GENRES_PRINCIPAUX, PERIODES } from '../../outils/constantes';
import { coll, normTexte } from '../../outils/texte';
import { AffichageService } from '../../services/affichage.service';
import { NavigationService } from '../../services/navigation.service';
import { RegistreService } from '../../services/registre.service';

type Tri = (a: Cultivar, b: Cultivar) => number;

@Component({
  selector: 'lbc-liste-registre',
  imports: [RouterLink, IcoChevron, IcoLoupe, Puces, Separateur, SousMenuRegistre],
  templateUrl: './liste-registre.html',
})
export class ListeRegistre {
  protected readonly registre = inject(RegistreService);
  private readonly nav = inject(NavigationService);
  // Recherche et filtres (gardés quand on change d'écran)
  private readonly r = inject(AffichageService).ui.r;
  protected readonly q = signal(this.r.q);
  protected readonly genre = signal(this.r.genre);
  protected readonly possede = signal(this.r.possede);
  /** Message si le fichier du registre n'a pas pu être lu */
  protected readonly erreur = signal('');

  constructor() {
    const dejaLa = !!this.registre.registre();
    this.registre.charger()
      .then(() => { if (!dejaLa) this.nav.restaurerDefilement(); })
      .catch(err => this.erreur.set(err instanceof Error && err.message || 'erreur inconnue'));
  }

  protected readonly reg = computed(() => this.registre.registre() || []);
  protected readonly filtres = computed(() => {
    const comptes: Record<string, number> = { Tous: this.reg().length };
    this.reg().forEach(e => { comptes[e.genre] = (comptes[e.genre] || 0) + 1; });
    return ['Tous', ...GENRES_PRINCIPAUX].map(f => ({ nom: f, compte: comptes[f] || 0 }));
  });
  protected readonly nbPossedes = computed(() => this.reg().filter(e => this.registre.plantesDuCultivar(e).length).length);

  protected readonly liste = computed(() => {
    const r = this.r, q = normTexte(this.q()).trim(), genre = this.genre(), possede = this.possede();
    const per = PERIODES.find(p => p.k === r.periode);
    let l = this.reg().filter(e =>
      (genre === 'Tous' || e.genre === genre) &&
      (!r.auteur || e.auteur === r.auteur) &&
      (!per || (e.n && per.t(e.n))) &&
      (!q || e.recherche.includes(q)));
    const a = (e: Cultivar): boolean => this.registre.plantesDuCultivar(e).length > 0;
    if (possede !== 'tous') l = l.filter(e => a(e) === (possede === 'oui'));
    const parNom: Tri = (x, y) => coll.compare(x.cultivar.replace(/^'/, ''), y.cultivar.replace(/^'/, '')) || coll.compare(x.genre, y.genre);
    const tris: Record<string, Tri> = {
      nom: parNom,
      annee: (x, y) => (y.n || 0) - (x.n || 0) || parNom(x, y),
      'annee-asc': (x, y) => (x.n || 9999) - (y.n || 9999) || parNom(x, y),
      auteur: (x, y) => coll.compare(x.auteur || '￿', y.auteur || '￿') || parNom(x, y),
      possede: (x, y) => (a(y) ? 1 : 0) - (a(x) ? 1 : 0) || parNom(x, y),
    };
    l.sort(tris[r.tri] || parNom);
    return l.map(e => ({ e, sous: [e.auteur, e.annee].filter(Boolean).join(' · '), possede: a(e) }));
  });

  chercher(ev: Event): void { const v = (ev.target as HTMLInputElement).value; this.q.set(v); this.r.q = v; }
  filtrer(g: string): void { this.genre.set(g); this.r.genre = g; }
  basculerPossede(ev: Event): void { const v = (ev.target as HTMLInputElement).checked ? 'oui' : 'tous'; this.possede.set(v); this.r.possede = v; }
}
