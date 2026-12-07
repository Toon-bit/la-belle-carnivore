/* registre/shared/en-vente.service.ts — cultivars de Sarracenia en vente sur les sites français
   (data/en-vente.json, relevé des pépinières), affichés dans l'onglet Registre → En vente.
   Rapproche aussi chaque cultivar des plantes de ma collection (tag « je l'ai »). */
import { Injectable, computed, inject, signal } from '@angular/core';
import { FichierEnVente, Plante } from '../../core/modeles';
import { IndexDesPlantes, indexerPlantes, plantesDuCultivar } from '../../shared/possession';
import { lireJson, uneSeuleFois } from '../../shared/chargement';
import { DonneesService } from '../../core/donnees.service';

@Injectable({ providedIn: 'root' })
export class EnVenteService {
  private readonly donnees = inject(DonneesService);
  /** Le fichier une fois chargé (null avant) */
  readonly donneesVente = signal<FichierEnVente | null>(null);

  // Charge le fichier seulement quand on en a besoin (une seule fois).
  readonly charger = uneSeuleFois(async (): Promise<FichierEnVente> => {
    const fichier = await lireJson<FichierEnVente>('data/en-vente.json');
    this.donneesVente.set(fichier);
    return fichier;
  });

  // Mes plantes rangées par nom de cultivar (règle « je l'ai », voir shared/possession.ts).
  private readonly index = computed((): IndexDesPlantes => indexerPlantes(this.donnees.plantes()));

  // Mes plantes d'un cultivar en vente (« Sarracenia 'Bella' »).
  plantesDe(icps: string): Plante[] { return plantesDuCultivar(this.index(), icps); }
}
