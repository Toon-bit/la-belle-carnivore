/* services/registre.service.ts — registre ICPS (data/registre.json, gros fichier chargé
   à la demande) et rapprochement avec les plantes de la collection. */
import { Injectable, computed, inject, signal } from '@angular/core';
import { Cultivar, CultivarBrut, Plante } from '../modeles';
import { cleSimplifiee, texteSimplifie } from '../outils/texte';
import { DonneesService } from './donnees.service';

@Injectable({ providedIn: 'root' })
export class RegistreService {
  private readonly donnees = inject(DonneesService);
  /** Le registre une fois chargé (null avant) */
  readonly registre = signal<Cultivar[] | null>(null);
  private chargement: Promise<Cultivar[]> | null = null;

  // Charge le registre ICPS seulement quand on en a besoin (une seule fois).
  charger(): Promise<Cultivar[]> {
    if (!this.chargement) {
      this.chargement = (async () => {
        const r = await fetch('data/registre.json');
        if (!r.ok) throw new Error(`fichier introuvable (${r.status})`);
        const bruts: CultivarBrut[] = await r.json();
        const reg = bruts.map((e, i): Cultivar => Object.assign(e, {
          position: i,
          anneeEnNombre: parseInt(e.annee || '', 10) || null,
          cle: cleSimplifiee(e.genre + e.cultivar),
          recherche: texteSimplifie([e.genre, e.cultivar, e.commentaire, e.auteur].join(' ')),
        }));
        this.registre.set(reg);
        return reg;
      })();
      // En cas d'échec, on pourra réessayer plus tard
      this.chargement.catch(() => { this.chargement = null; });
    }
    return this.chargement;
  }

  /* Possession : une plante possède un cultivar si son nom ICPS correspond
     (sans accents, majuscules ni ponctuation). Recalculé quand la collection change. */
  readonly index = computed((): Map<string, Plante[]> => {
    const idx = new Map<string, Plante[]>();
    for (const p of this.donnees.plantes()) {
      if (!p.icps_nom) continue;
      const a = cleSimplifiee(p.icps_nom);
      for (const cle of [a, cleSimplifiee((p.genre || '') + p.icps_nom)]) {
        const liste = idx.get(cle) || [];
        if (!idx.has(cle)) idx.set(cle, liste);
        if (!liste.includes(p)) liste.push(p);
      }
    }
    return idx;
  });
  // Mes plantes d'un cultivar du registre.
  plantesDuCultivar(e: Cultivar): Plante[] { return this.index().get(e.cle) || []; }
  // Retrouve l'entrée du registre qui correspond à une plante de la collection.
  cultivarDePlante(p: Plante): Cultivar | null {
    const reg = this.registre();
    if (!reg || !p.icps_nom) return null;
    const a = cleSimplifiee(p.icps_nom), b = cleSimplifiee((p.genre || '') + p.icps_nom);
    return reg.find(e => e.cle === a || e.cle === b) || null;
  }
}
