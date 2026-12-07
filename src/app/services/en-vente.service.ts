/* services/en-vente.service.ts — cultivars de Sarracenia en vente sur les sites français
   (data/en-vente.json, relevé des pépinières), affichés dans l'onglet Registre → En vente.
   Rapproche aussi chaque cultivar des plantes de ma collection (tag « je l'ai »). */
import { Injectable, computed, inject, signal } from '@angular/core';
import { FichierEnVente, Plante } from '../modeles';
import { cleSimplifiee } from '../outils/texte';
import { DonneesService } from './donnees.service';

// Partie entre apostrophes d'un nom (de la première à la dernière, pour garder « Brook's Hybrid »).
const entreApostrophes = (s: string): string => (/['‘’](.+)['‘’]/.exec(s) || [])[1] || '';
// Vrai si le nom décrit un croisement (« flava X, 'Leah Wilkerson' », « 'Helen Mary' x (…) »),
// sans compter le « x » d'un hybride nommé en tête (« x moorei 'Adrian Slack' »).
const estCroisement = (s: string): boolean => /(^|[\s,(])x([\s,(]|$)/i.test(s.replace(/^\s*x\s+/i, '')) || /\bOP\b|O\.P\./.test(s);

// Distance d'édition entre deux clés (lettres ajoutées, retirées ou changées).
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cour = [i];
    for (let j = 1; j <= b.length; j++) cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prec = cour;
  }
  return prec[b.length];
}

@Injectable({ providedIn: 'root' })
export class EnVenteService {
  private readonly donnees = inject(DonneesService);
  /** Le fichier une fois chargé (null avant) */
  readonly donneesVente = signal<FichierEnVente | null>(null);
  private chargement: Promise<FichierEnVente> | null = null;

  // Charge le fichier seulement quand on en a besoin (une seule fois).
  charger(): Promise<FichierEnVente> {
    if (!this.chargement) {
      this.chargement = fetch('data/en-vente.json').then(async r => {
        if (!r.ok) throw new Error(`fichier introuvable (${r.status})`);
        const d: FichierEnVente = await r.json();
        this.donneesVente.set(d);
        return d;
      });
      this.chargement.catch(() => { this.chargement = null; });
    }
    return this.chargement;
  }

  /* Mes plantes rangées par nom de cultivar simplifié (sans genre, accents, majuscules ni ponctuation).
     Une plante compte par son nom ICPS s'il est rempli, sinon par le nom entre apostrophes
     de son nom (« leucophylla 'Hurricane Creek White' clone #F »), ou par son nom entier
     (« Bella »). Les croisements et semis (« x », « OP ») ne comptent pas. */
  private readonly index = computed((): Map<string, Plante[]> => {
    const idx = new Map<string, Plante[]>();
    const ajouter = (cle: string, p: Plante): void => {
      if (cle.length < 3) return;
      const l = idx.get(cle) || [];
      if (!l.includes(p)) l.push(p);
      idx.set(cle, l);
    };
    for (const p of this.donnees.plantes()) {
      if (p.categorie === 'accompagnement' || p.forme === 'graines') continue;
      if (p.icps_nom) { ajouter(cleSimplifiee(entreApostrophes(p.icps_nom) || p.icps_nom.replace(/^\S+\s+/, '')), p); continue; }
      if (p.icps_statut === 'non enregistré' || estCroisement(p.nom)) continue;
      ajouter(cleSimplifiee(entreApostrophes(p.nom) || p.nom), p);
    }
    return idx;
  });

  // Mes plantes d'un cultivar en vente (« Sarracenia 'Bella' »). Tolère une faute de frappe
  // (une lettre, deux pour les noms longs) en plus des accents, majuscules et ponctuation.
  plantesDe(icps: string): Plante[] {
    const genre = cleSimplifiee(icps.split(/\s/, 1)[0]);
    const cle = cleSimplifiee(entreApostrophes(icps) || icps);
    const memeGenre = (p: Plante): boolean => !p.genre || cleSimplifiee(p.genre) === genre;
    const exact = (this.index().get(cle) || []).filter(memeGenre);
    if (exact.length || cle.length < 6) return exact;
    const tolere = cle.length >= 12 ? 2 : 1;
    const proches: Plante[] = [];
    for (const [k, l] of this.index()) if (k.length >= 6 && distance(k, cle) <= tolere) proches.push(...l.filter(memeGenre));
    return [...new Set(proches)];
  }
}
