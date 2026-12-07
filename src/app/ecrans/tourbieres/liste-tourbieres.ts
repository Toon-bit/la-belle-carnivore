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

  protected readonly nombre = computed(() => { const total = this.donnees.tourbieres().length; return `${total} tourbière${total > 1 ? 's' : ''}`; });

  protected readonly lignes = computed(() => {
    const derniereDate = (tourbiere: Tourbiere): string => photosDe(tourbiere).map(id => dateDePhoto(tourbiere, id)).sort().pop() || '';
    return this.donnees.tourbieres().slice()
      .sort((tourbiereA, tourbiereB) => derniereDate(tourbiereB).localeCompare(derniereDate(tourbiereA)) || comparateurFrancais.compare(tourbiereA.nom, tourbiereB.nom))
      .map(tourbiere => {
        const photos = photosDe(tourbiere);
        const derniere = photos[photos.length - 1];
        const quand = photos.length ? `${photos.length} photo${photos.length > 1 ? 's' : ''}${dateDePhoto(tourbiere, derniere) ? ` · dernière le ${dateCourte(dateDePhoto(tourbiere, derniere))}` : ''}` : 'pas encore de photo';
        return { tourbiere, photo: derniere, sous: [tourbiere.emplacement || '', quand].filter(Boolean).join(' · ') };
      });
  });
}
