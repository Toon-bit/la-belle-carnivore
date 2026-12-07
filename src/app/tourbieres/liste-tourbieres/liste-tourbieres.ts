/* tourbieres/liste-tourbieres/liste-tourbieres.ts — écran « Tourbières » (#/tourbieres)
   Liste des tourbières avec la dernière photo de chacune (la plus récemment photographiée en premier). */
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Tourbiere } from '../../core/modeles';
import { IcoChevron, IcoPlus, IcoTourbiere } from '../../shared/icones/icones';
import { Mini } from '../../shared/mini/mini';
import { Separateur } from '../../shared/separateur/separateur';
import { dateCourte } from '../../shared/dates';
import { dateDePhoto, photosDe } from '../../shared/fiches';
import { comparateurFrancais, pluriel } from '../../shared/texte';
import { DonneesService } from '../../core/donnees.service';

@Component({
  selector: 'lbc-liste-tourbieres',
  imports: [RouterLink, IcoChevron, IcoPlus, IcoTourbiere, Mini, Separateur],
  templateUrl: './liste-tourbieres.html',
})
export class ListeTourbieres {
  protected readonly donnees = inject(DonneesService);

  protected readonly nombre = computed(() => pluriel(this.donnees.tourbieres().length, 'tourbière', 'tourbières'));

  protected readonly lignes = computed(() => {
    const derniereDate = (tourbiere: Tourbiere): string => photosDe(tourbiere).map(id => dateDePhoto(tourbiere, id)).sort().pop() || '';
    return this.donnees.tourbieres().slice()
      .sort((tourbiereA, tourbiereB) => derniereDate(tourbiereB).localeCompare(derniereDate(tourbiereA)) || comparateurFrancais.compare(tourbiereA.nom, tourbiereB.nom))
      .map(tourbiere => {
        const photos = photosDe(tourbiere);
        const derniere = photos[photos.length - 1];
        const quand = photos.length ? `${pluriel(photos.length, 'photo', 'photos')}${dateDePhoto(tourbiere, derniere) ? ` · dernière le ${dateCourte(dateDePhoto(tourbiere, derniere))}` : ''}` : 'pas encore de photo';
        return { tourbiere, photo: derniere, sous: [tourbiere.emplacement || '', quand].filter(Boolean).join(' · ') };
      });
  });
}
