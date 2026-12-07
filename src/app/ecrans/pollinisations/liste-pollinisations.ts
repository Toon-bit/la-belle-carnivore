/* ecrans/pollinisations/liste-pollinisations.ts — Semis → « Pollinisation » (#/semis/pollinisations)
   Les croisements prévus et réalisés, la date la plus récente en premier, avec des puces
   par statut (prévue, réalisée, graines récoltées, échouée). */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IcoChevron, IcoPlus } from '../../partage/icones';
import { NomBotanique } from '../../partage/nom-botanique';
import { Puces } from '../../partage/puces';
import { Separateur } from '../../partage/separateur';
import { SousMenuSemis } from '../../partage/sous-menu-semis';
import { STATUTS_POLLINISATION } from '../../outils/constantes';
import { parentsDe, resumeStatut } from '../../outils/pollinisations';
import { comparateurFrancais, pluriel } from '../../outils/texte';
import { AffichageService } from '../../services/affichage.service';
import { DonneesService } from '../../services/donnees.service';

@Component({
  selector: 'lbc-liste-pollinisations',
  imports: [RouterLink, IcoChevron, IcoPlus, NomBotanique, Puces, Separateur, SousMenuSemis],
  templateUrl: './liste-pollinisations.html',
})
export class ListePollinisations {
  protected readonly donnees = inject(DonneesService);
  private readonly ui = inject(AffichageService).preferences;
  /** Statut choisi (gardé quand on change d'écran) */
  protected readonly statut = signal(this.ui.statutPollinisation);

  protected readonly filtres = computed(() => {
    const l = this.donnees.pollinisations();
    return ['Tous', ...STATUTS_POLLINISATION].map(nom => ({ nom, libelle: nom.charAt(0).toUpperCase() + nom.slice(1), compte: nom === 'Tous' ? l.length : l.filter(p => (p.statut || 'réalisée') === nom).length }));
  });

  protected readonly lignes = computed(() => {
    const plantes = this.donnees.plantes(), semis = this.donnees.semis(), st = this.statut();
    const quand = (d?: string, r?: string): string => r || d || '';
    return this.donnees.pollinisations()
      .filter(p => st === 'Tous' || (p.statut || 'réalisée') === st)
      .sort((a, b) => quand(b.date, b.date_recolte).localeCompare(quand(a.date, a.date_recolte)) || comparateurFrancais.compare(b.id, a.id))
      .map(p => {
        const n = semis.filter(s => s.id_pollinisation === p.id).length;
        return {
          p, ...parentsDe(p, plantes),
          sous: [resumeStatut(p), n ? pluriel(n, 'semis', 'semis') : ''].filter(Boolean).join(' · '),
        };
      });
  });

  filtrer(s: string): void { this.statut.set(s); this.ui.statutPollinisation = s; }
}
