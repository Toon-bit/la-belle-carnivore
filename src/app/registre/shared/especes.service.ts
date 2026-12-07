/* registre/shared/especes.service.ts — espèces, sous-espèces, variétés et formes de Sarracenia
   (data/especes.json, d'après sarracenia.fr), affichées dans l'onglet Registre → Espèces. */
import { Injectable, signal } from '@angular/core';
import { FichierEspeces } from '../../core/modeles';
import { lireJson, uneSeuleFois } from '../../shared/chargement';

@Injectable({ providedIn: 'root' })
export class EspecesService {
  /** Le fichier une fois chargé (null avant) */
  readonly donnees = signal<FichierEspeces | null>(null);

  // Charge le fichier seulement quand on en a besoin (une seule fois).
  readonly charger = uneSeuleFois(async (): Promise<FichierEspeces> => {
    const fichier = await lireJson<FichierEspeces>('data/especes.json');
    this.donnees.set(fichier);
    return fichier;
  });
}
