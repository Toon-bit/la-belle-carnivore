/* core/registre.service.ts — registre ICPS (data/registre.json, gros fichier chargé
   à la demande) et rapprochement avec les plantes de la collection. */
import { Injectable, computed, inject, signal } from '@angular/core';
import { Cultivar, CultivarBrut, Plante } from './modeles';
import { indexerPlantes, plantesDuCultivar } from '../outils/possession';
import { texteSimplifie } from '../outils/texte';
import { lireJson, uneSeuleFois } from '../services/chargement';
import { DonneesService } from './donnees.service';

@Injectable({ providedIn: 'root' })
export class RegistreService {
  private readonly donnees = inject(DonneesService);
  /** Le registre une fois chargé (null avant) */
  readonly registre = signal<Cultivar[] | null>(null);

  // Charge le registre ICPS seulement quand on en a besoin (une seule fois).
  readonly charger = uneSeuleFois(async (): Promise<Cultivar[]> => {
    const bruts = await lireJson<CultivarBrut[]>('data/registre.json');
    const registre = bruts.map((brut, rang): Cultivar => Object.assign(brut, {
      position: rang,
      anneeEnNombre: parseInt(brut.annee || '', 10) || null,
      recherche: texteSimplifie([brut.genre, brut.cultivar, brut.commentaire, brut.auteur].join(' ')),
    }));
    this.registre.set(registre);
    return registre;
  });

  /* Mes plantes de chaque cultivar du registre, selon la règle « je l'ai » de l'onglet En vente
     (voir outils/possession.ts). Calculé une fois pour tout le registre (la tolérance aux fautes
     de frappe coûte cher), puis recalculé seulement quand la collection change. */
  private readonly possessions = computed((): Map<Cultivar, Plante[]> => {
    const index = indexerPlantes(this.donnees.plantes());
    return new Map((this.registre() || []).map(cultivar => [cultivar, plantesDuCultivar(index, `${cultivar.genre} ${cultivar.cultivar}`)]));
  });
  // Mes plantes d'un cultivar du registre.
  plantesDuCultivar(cultivar: Cultivar): Plante[] { return this.possessions().get(cultivar) || []; }
  // Retrouve l'entrée du registre qui correspond à une plante de la collection.
  cultivarDePlante(plante: Plante): Cultivar | null {
    for (const [cultivar, plantes] of this.possessions()) if (plantes.includes(plante)) return cultivar;
    return null;
  }
}
