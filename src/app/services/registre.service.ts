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
        const reponse = await fetch('data/registre.json');
        if (!reponse.ok) throw new Error(`fichier introuvable (${reponse.status})`);
        const bruts: CultivarBrut[] = await reponse.json();
        const registre = bruts.map((brut, rang): Cultivar => Object.assign(brut, {
          position: rang,
          anneeEnNombre: parseInt(brut.annee || '', 10) || null,
          cle: cleSimplifiee(brut.genre + brut.cultivar),
          recherche: texteSimplifie([brut.genre, brut.cultivar, brut.commentaire, brut.auteur].join(' ')),
        }));
        this.registre.set(registre);
        return registre;
      })();
      // En cas d'échec, on pourra réessayer plus tard
      this.chargement.catch(() => { this.chargement = null; });
    }
    return this.chargement;
  }

  /* Possession : une plante possède un cultivar si son nom ICPS correspond
     (sans accents, majuscules ni ponctuation). Recalculé quand la collection change. */
  readonly index = computed((): Map<string, Plante[]> => {
    const index = new Map<string, Plante[]>();
    for (const plante of this.donnees.plantes()) {
      if (!plante.icps_nom) continue;
      const cleNom = cleSimplifiee(plante.icps_nom);
      for (const cle of [cleNom, cleSimplifiee((plante.genre || '') + plante.icps_nom)]) {
        const liste = index.get(cle) || [];
        if (!index.has(cle)) index.set(cle, liste);
        if (!liste.includes(plante)) liste.push(plante);
      }
    }
    return index;
  });
  // Mes plantes d'un cultivar du registre.
  plantesDuCultivar(cultivar: Cultivar): Plante[] { return this.index().get(cultivar.cle) || []; }
  // Retrouve l'entrée du registre qui correspond à une plante de la collection.
  cultivarDePlante(plante: Plante): Cultivar | null {
    const registre = this.registre();
    if (!registre || !plante.icps_nom) return null;
    const cleNom = cleSimplifiee(plante.icps_nom), cleGenreEtNom = cleSimplifiee((plante.genre || '') + plante.icps_nom);
    return registre.find(cultivar => cultivar.cle === cleNom || cultivar.cle === cleGenreEtNom) || null;
  }
}
