/* ecrans/tourbieres/liste-tourbieres.ts — écran « Tourbières » (#/tourbieres)
   Liste des tourbières avec la dernière photo de chacune (la plus récemment photographiée en premier). */
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Tourbiere } from '../../modeles';
import { IcoChevron, IcoPlus, IcoTourbiere } from '../../partage/icones';
import { Mini } from '../../partage/mini';
import { Separateur } from '../../partage/separateur';
import { dateCourte } from '../../outils/dates';
import { dateDePhoto, photosDe } from '../../outils/fiches';
import { comparateurFrancais } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';

@Component({
  selector: 'lbc-liste-tourbieres',
  imports: [RouterLink, IcoChevron, IcoPlus, IcoTourbiere, Mini, Separateur],
  templateUrl: './liste-tourbieres.html',
})
export class ListeTourbieres {
  protected readonly donnees = inject(DonneesService);

  protected readonly nombre = computed(() => { const n = this.donnees.tourbieres().length; return `${n} tourbière${n > 1 ? 's' : ''}`; });

  protected readonly lignes = computed(() => {
    const derniereDate = (t: Tourbiere): string => photosDe(t).map(id => dateDePhoto(t, id)).sort().pop() || '';
    return this.donnees.tourbieres().slice()
      .sort((a, b) => derniereDate(b).localeCompare(derniereDate(a)) || comparateurFrancais.compare(a.nom, b.nom))
      .map(t => {
        const ph = photosDe(t);
        const derniere = ph[ph.length - 1];
        const quand = ph.length ? `${ph.length} photo${ph.length > 1 ? 's' : ''}${dateDePhoto(t, derniere) ? ` · dernière le ${dateCourte(dateDePhoto(t, derniere))}` : ''}` : 'pas encore de photo';
        return { t, photo: derniere, sous: [t.emplacement || '', quand].filter(Boolean).join(' · ') };
      });
  });
}
