/* ecrans/semis/liste-semis.ts — écran « Semis » → « Semis » (#/semis)
   L'autre sous-menu de l'onglet, « Pollinisation », est dans ecrans/pollinisations/.
   Liste des semis, la plus récente date de semis en premier, avec recherche. */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron, IcoLoupe, IcoPlus, IcoPot } from '../../partage/icones';
import { Mini } from '../../partage/mini';
import { NomBotanique } from '../../partage/nom-botanique';
import { Separateur } from '../../partage/separateur';
import { SousMenuSemis } from '../../partage/sous-menu-semis';
import { dateCourte } from '../../outils/dates';
import { datesDe, derniereDate, photosDe } from '../../outils/fiches';
import { coll, nomComplet, normTexte } from '../../outils/texte';
import { AffichageService } from '../../services/affichage.service';
import { DonneesService } from '../../services/donnees.service';

@Component({
  selector: 'lbc-liste-semis',
  imports: [RouterLink, IcoChevron, IcoLoupe, IcoPlus, IcoPot, Mini, NomBotanique, Separateur, SousMenuSemis],
  templateUrl: './liste-semis.html',
})
export class ListeSemis {
  protected readonly donnees = inject(DonneesService);
  private readonly ui = inject(AffichageService).ui;
  /** Recherche (gardée quand on change d'écran) */
  protected readonly q = signal(this.ui.qs);

  protected readonly lignes = computed(() => {
    const q = normTexte(this.q()).trim();
    return this.donnees.semis()
      .filter(s => !q || normTexte([nomComplet(s), s.code, s.fournisseur, s.notes].join(' ')).includes(q))
      .sort((a, b) => derniereDate(b).localeCompare(derniereDate(a)) || coll.compare(nomComplet(a), nomComplet(b)))
      .map(s => {
        const d = datesDe(s), ph = photosDe(s);
        return {
          s,
          // la miniature est la photo la plus récente
          photo: ph.length ? ph[ph.length - 1] : undefined,
          quand: d.length > 1 ? `${d.length} semis · dernier le ${dateCourte(d[d.length - 1])}` : d.length ? `semé le ${dateCourte(d[0])}` : 'pas encore semé',
        };
      });
  });

  chercher(e: Event): void { const v = (e.target as HTMLInputElement).value; this.q.set(v); this.ui.qs = v; }
}
