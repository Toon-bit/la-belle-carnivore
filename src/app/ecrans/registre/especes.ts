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
import { messageDErreur } from '../../services/chargement';

@Component({
  selector: 'lbc-especes',
  imports: [RouterLink, ChampFiche, IcoLoupe, NomBotanique, Puces, Separateur, SousMenuRegistre],
  templateUrl: './especes.html',
})
export class Especes {
  protected readonly especes = inject(EspecesService);
  private readonly donnees = inject(DonneesService);
  private readonly navigation = inject(NavigationService);
  // Recherche et espèce choisie (gardées quand on change d'écran)
  private readonly preferences = inject(AffichageService).preferences;
  protected readonly recherche = signal(this.preferences.especes.recherche);
  protected readonly choix = signal(this.preferences.especes.espece);
  /** Message si le fichier n'a pas pu être lu */
  protected readonly erreur = signal('');

  constructor() {
    const dejaLa = !!this.especes.donnees();
    this.especes.charger()
      .then(() => { if (!dejaLa) this.navigation.restaurerDefilement(); })
      .catch(erreur => this.erreur.set(messageDErreur(erreur)));
  }

  protected readonly source = computed(() => this.especes.donnees()?.source || '');
  // Puces : « Toutes » puis une par espèce
  protected readonly filtres = computed(() => ['Toutes', ...(this.especes.donnees()?.especes || []).map(espece => espece.espece)]);

  // Espèces affichées : filtre de la puce, puis recherche dans les noms et descriptions
  protected readonly liste = computed(() => {
    const rechercheSimplifiee = texteSimplifie(this.recherche()).trim(), choix = this.choix();
    const plantes = this.donnees.plantes().filter(plante => plante.genre === 'Sarracenia');
    return (this.especes.donnees()?.especes || [])
      .filter(espece => choix === 'Toutes' || espece.espece === choix)
      .map(espece => {
        const titre = texteSimplifie(`sarracenia ${espece.espece}`);
        const taxons = espece.taxons.filter(taxon => !rechercheSimplifiee || titre.includes(rechercheSimplifiee) || texteSimplifie(`${taxon.nom} ${taxon.description}`).includes(rechercheSimplifiee));
        return {
          espece,
          lignes: taxons.map((taxon): LigneFiche => ({ label: taxon.nom, texte: taxon.description })),
          // mes plantes de cette espèce (champ « Espèce ou groupe », ou nom qui commence par l'espèce)
          miennes: plantes.filter(plante => texteSimplifie(plante.groupe) === espece.espece || texteSimplifie(plante.nom).split(/[\s,]/)[0] === espece.espece)
            .sort((planteA, planteB) => comparateurFrancais.compare(planteA.nom, planteB.nom)),
          trouve: !rechercheSimplifiee || taxons.length > 0 || texteSimplifie(espece.note).includes(rechercheSimplifiee),
        };
      })
      .filter(section => section.trouve);
  });

  chercher(evenement: Event): void { const texte = (evenement.target as HTMLInputElement).value; this.recherche.set(texte); this.preferences.especes.recherche = texte; }
  filtrer(filtre: string): void { this.choix.set(filtre); this.preferences.especes.espece = filtre; }
}
