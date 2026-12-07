/* services/en-vente.service.ts — cultivars de Sarracenia en vente sur les sites français
   (data/en-vente.json, relevé des pépinières), affichés dans l'onglet Registre → En vente.
   Rapproche aussi chaque cultivar des plantes de ma collection (tag « je l'ai »). */
import { Injectable, computed, inject, signal } from '@angular/core';
import { FichierEnVente, Plante } from '../modeles';
import { cleSimplifiee } from '../outils/texte';
import { DonneesService } from './donnees.service';

// Partie entre apostrophes d'un nom (de la première à la dernière, pour garder « Brook's Hybrid »).
const entreApostrophes = (nom: string): string => (/['‘’](.+)['‘’]/.exec(nom) || [])[1] || '';
// Vrai si le nom décrit un croisement (« flava X, 'Leah Wilkerson' », « 'Helen Mary' x (…) »),
// sans compter le « x » d'un hybride nommé en tête (« x moorei 'Adrian Slack' »).
const estCroisement = (nom: string): boolean => /(^|[\s,(])x([\s,(]|$)/i.test(nom.replace(/^\s*x\s+/i, '')) || /\bOP\b|O\.P\./.test(nom);

// Distance d'édition entre deux clés (lettres ajoutées, retirées ou changées).
function distance(texteA: string, texteB: string): number {
  if (Math.abs(texteA.length - texteB.length) > 2) return 99;
  let lignePrecedente = Array.from({ length: texteB.length + 1 }, (valeurIgnoree, colonne) => colonne);
  for (let i = 1; i <= texteA.length; i++) {
    const ligneCourante = [i];
    for (let j = 1; j <= texteB.length; j++) ligneCourante[j] = Math.min(lignePrecedente[j] + 1, ligneCourante[j - 1] + 1, lignePrecedente[j - 1] + (texteA[i - 1] === texteB[j - 1] ? 0 : 1));
    lignePrecedente = ligneCourante;
  }
  return lignePrecedente[texteB.length];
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
      this.chargement = fetch('data/en-vente.json').then(async reponse => {
        if (!reponse.ok) throw new Error(`fichier introuvable (${reponse.status})`);
        const fichier: FichierEnVente = await reponse.json();
        this.donneesVente.set(fichier);
        return fichier;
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
    const index = new Map<string, Plante[]>();
    const ajouter = (cle: string, plante: Plante): void => {
      if (cle.length < 3) return;
      const plantes = index.get(cle) || [];
      if (!plantes.includes(plante)) plantes.push(plante);
      index.set(cle, plantes);
    };
    for (const plante of this.donnees.plantes()) {
      if (plante.categorie === 'accompagnement' || plante.forme === 'graines') continue;
      if (plante.icps_nom) { ajouter(cleSimplifiee(entreApostrophes(plante.icps_nom) || plante.icps_nom.replace(/^\S+\s+/, '')), plante); continue; }
      if (plante.icps_statut === 'non enregistré' || estCroisement(plante.nom)) continue;
      ajouter(cleSimplifiee(entreApostrophes(plante.nom) || plante.nom), plante);
    }
    return index;
  });

  // Mes plantes d'un cultivar en vente (« Sarracenia 'Bella' »). Tolère une faute de frappe
  // (une lettre, deux pour les noms longs) en plus des accents, majuscules et ponctuation.
  plantesDe(icps: string): Plante[] {
    const genre = cleSimplifiee(icps.split(/\s/, 1)[0]);
    const cle = cleSimplifiee(entreApostrophes(icps) || icps);
    const memeGenre = (plante: Plante): boolean => !plante.genre || cleSimplifiee(plante.genre) === genre;
    const exact = (this.index().get(cle) || []).filter(memeGenre);
    if (exact.length || cle.length < 6) return exact;
    const tolere = cle.length >= 12 ? 2 : 1;
    const proches: Plante[] = [];
    for (const [cleIndex, plantes] of this.index()) if (cleIndex.length >= 6 && distance(cleIndex, cle) <= tolere) proches.push(...plantes.filter(memeGenre));
    return [...new Set(proches)];
  }
}
