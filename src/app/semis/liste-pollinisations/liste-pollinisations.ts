/* semis/liste-pollinisations/liste-pollinisations.ts — Semis → « Pollinisation » (#/semis/pollinisations)
   Les croisements prévus et réalisés, la date la plus récente en premier, avec des puces
   par statut (prévue, réalisée, graines récoltées, échouée). */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron, IcoPlus } from '../../shared/icones/icones';
import { NomBotanique } from '../../shared/nom-botanique/nom-botanique';
import { Puces } from '../../shared/puces/puces';
import { Separateur } from '../../shared/separateur/separateur';
import { SousMenuSemis } from '../shared/sous-menu-semis/sous-menu-semis';
import { STATUTS_POLLINISATION } from '../../core/constantes';
import { parentsDe, resumeStatut } from '../shared/pollinisations';
import { comparateurFrancais, pluriel } from '../../shared/texte';
import { AffichageService } from '../../core/affichage.service';
import { DonneesService } from '../../core/donnees.service';
import { Pluriel } from '../../shared/pluriel';

@Component({
  selector: 'lbc-liste-pollinisations',
  imports: [RouterLink, IcoChevron, IcoPlus, NomBotanique, Puces, Separateur, SousMenuSemis, Pluriel],
  templateUrl: './liste-pollinisations.html',
})
export class ListePollinisations {
  protected readonly donnees = inject(DonneesService);
  private readonly preferences = inject(AffichageService).preferences;
  /** Statut choisi (gardé quand on change d'écran) */
  protected readonly statut = signal(this.preferences.statutPollinisation);

  protected readonly filtres = computed(() => {
    const pollinisations = this.donnees.pollinisations();
    return ['Tous', ...STATUTS_POLLINISATION].map(nom => ({ nom, libelle: nom.charAt(0).toUpperCase() + nom.slice(1), compte: nom === 'Tous' ? pollinisations.length : pollinisations.filter(pollinisation => (pollinisation.statut || 'réalisée') === nom).length }));
  });

  protected readonly lignes = computed(() => {
    const plantes = this.donnees.plantes(), semis = this.donnees.semis(), statut = this.statut();
    const quand = (date?: string, dateRecolte?: string): string => dateRecolte || date || '';
    return this.donnees.pollinisations()
      .filter(pollinisation => statut === 'Tous' || (pollinisation.statut || 'réalisée') === statut)
      .sort((pollinisationA, pollinisationB) => quand(pollinisationB.date, pollinisationB.date_recolte).localeCompare(quand(pollinisationA.date, pollinisationA.date_recolte)) || comparateurFrancais.compare(pollinisationB.id, pollinisationA.id))
      .map(pollinisation => {
        const nombreSemis = semis.filter(unSemis => unSemis.id_pollinisation === pollinisation.id).length;
        return {
          pollinisation, ...parentsDe(pollinisation, plantes),
          sous: [resumeStatut(pollinisation), nombreSemis ? pluriel(nombreSemis, 'semis', 'semis') : ''].filter(Boolean).join(' · '),
        };
      });
  });

  filtrer(statut: string): void { this.statut.set(statut); this.preferences.statutPollinisation = statut; }
}
