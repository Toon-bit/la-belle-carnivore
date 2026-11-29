/* services/especes.service.ts — espèces, sous-espèces, variétés et formes de Sarracenia
   (data/especes.json, d'après sarracenia.fr), affichées dans l'onglet Registre → Espèces. */
import { Injectable, signal } from '@angular/core';
import { FichierEspeces } from '../modeles';

@Injectable({ providedIn: 'root' })
export class EspecesService {
  /** Le fichier une fois chargé (null avant) */
  readonly donnees = signal<FichierEspeces | null>(null);
  private chargement: Promise<FichierEspeces> | null = null;

  // Charge le fichier seulement quand on en a besoin (une seule fois).
  charger(): Promise<FichierEspeces> {
    if (!this.chargement) {
      this.chargement = fetch('data/especes.json').then(async r => {
        if (!r.ok) throw new Error(`fichier introuvable (${r.status})`);
        const d: FichierEspeces = await r.json();
        this.donnees.set(d);
        return d;
      });
      this.chargement.catch(() => { this.chargement = null; });
    }
    return this.chargement;
  }
}
