/* ecrans/registre/especes.ts — onglet Registre → « Espèces de Sarracenia » (#/registre/especes)
   Les 8 espèces de Sarracenia avec leurs sous-espèces, variétés et formes, d'après
   sarracenia.fr (data/especes.json). Recherche, puces par espèce, et pour chaque
   espèce les plantes de ma collection rattachées à elle (champ « Espèce ou groupe »). */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChampFiche } from '../../partage/champ';
import { IcoLoupe } from '../../partage/icones';
import { NomBotanique } from '../../partage/nom-botanique';
import { Puces } from '../../partage/puces';
import { Separateur } from '../../partage/separateur';
import { SousMenuRegistre } from '../../partage/sous-menu-registre';
import { LigneFiche } from '../../modeles';
import { comparateurFrancais, texteSimplifie } from '../../outils/texte';
import { AffichageService } from '../../services/affichage.service';
import { DonneesService } from '../../services/donnees.service';
import { EspecesService } from '../../services/especes.service';
import { NavigationService } from '../../services/navigation.service';

@Component({
  selector: 'lbc-especes',
  imports: [RouterLink, ChampFiche, IcoLoupe, NomBotanique, Puces, Separateur, SousMenuRegistre],
  templateUrl: './especes.html',
})
export class Especes {
  protected readonly especes = inject(EspecesService);
  private readonly donnees = inject(DonneesService);
  private readonly nav = inject(NavigationService);
  // Recherche et espèce choisie (gardées quand on change d'écran)
  private readonly ui = inject(AffichageService).preferences;
  protected readonly q = signal(this.ui.especes.recherche);
  protected readonly choix = signal(this.ui.especes.espece);
  /** Message si le fichier n'a pas pu être lu */
  protected readonly erreur = signal('');

  constructor() {
    const dejaLa = !!this.especes.donnees();
    this.especes.charger()
      .then(() => { if (!dejaLa) this.nav.restaurerDefilement(); })
      .catch(err => this.erreur.set(err instanceof Error && err.message || 'erreur inconnue'));
  }

  protected readonly source = computed(() => this.especes.donnees()?.source || '');
  // Puces : « Toutes » puis une par espèce
  protected readonly filtres = computed(() => ['Toutes', ...(this.especes.donnees()?.especes || []).map(e => e.espece)]);

  // Espèces affichées : filtre de la puce, puis recherche dans les noms et descriptions
  protected readonly liste = computed(() => {
    const q = texteSimplifie(this.q()).trim(), choix = this.choix();
    const plantes = this.donnees.plantes().filter(p => p.genre === 'Sarracenia');
    return (this.especes.donnees()?.especes || [])
      .filter(e => choix === 'Toutes' || e.espece === choix)
      .map(e => {
        const titre = texteSimplifie(`sarracenia ${e.espece}`);
        const taxons = e.taxons.filter(t => !q || titre.includes(q) || texteSimplifie(`${t.nom} ${t.description}`).includes(q));
        return {
          e,
          lignes: taxons.map((t): LigneFiche => ({ label: t.nom, texte: t.description })),
          // mes plantes de cette espèce (champ « Espèce ou groupe », ou nom qui commence par l'espèce)
          miennes: plantes.filter(p => texteSimplifie(p.groupe) === e.espece || texteSimplifie(p.nom).split(/[\s,]/)[0] === e.espece)
            .sort((a, b) => comparateurFrancais.compare(a.nom, b.nom)),
          trouve: !q || taxons.length > 0 || texteSimplifie(e.note).includes(q),
        };
      })
      .filter(x => x.trouve);
  });

  chercher(ev: Event): void { const v = (ev.target as HTMLInputElement).value; this.q.set(v); this.ui.especes.recherche = v; }
  filtrer(f: string): void { this.choix.set(f); this.ui.especes.espece = f; }
}
