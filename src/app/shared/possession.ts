/* Règle « je l'ai » : quelles plantes de ma collection correspondent à un cultivar
   (« Sarracenia 'Bella' »). Utilisée par les onglets En vente et Cultivars ICPS. */
import { Plante } from '../core/modeles';
import { cleSimplifiee } from './texte';

/** Mes plantes rangées par nom de cultivar simplifié (voir indexerPlantes) */
export type IndexDesPlantes = Map<string, Plante[]>;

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

/* Range mes plantes par nom de cultivar simplifié (sans genre, accents, majuscules ni ponctuation).
   Une plante compte par son nom ICPS s'il est rempli, sinon par le nom entre apostrophes
   de son nom (« leucophylla 'Hurricane Creek White' clone #F »), ou par son nom entier
   (« Bella »). Les croisements et semis (« x », « OP ») ne comptent pas. */
export function indexerPlantes(plantes: Plante[]): IndexDesPlantes {
  const index: IndexDesPlantes = new Map();
  const ajouter = (cle: string, plante: Plante): void => {
    if (cle.length < 3) return;
    const plantesDeLaCle = index.get(cle) || [];
    if (!plantesDeLaCle.includes(plante)) plantesDeLaCle.push(plante);
    index.set(cle, plantesDeLaCle);
  };
  for (const plante of plantes) {
    if (plante.categorie === 'accompagnement' || plante.forme === 'graines') continue;
    if (plante.icps_nom) { ajouter(cleSimplifiee(entreApostrophes(plante.icps_nom) || plante.icps_nom.replace(/^\S+\s+/, '')), plante); continue; }
    if (plante.icps_statut === 'non enregistré' || estCroisement(plante.nom)) continue;
    ajouter(cleSimplifiee(entreApostrophes(plante.nom) || plante.nom), plante);
  }
  return index;
}

/* Mes plantes d'un cultivar (« Sarracenia 'Bella' »). Tolère une faute de frappe
   (une lettre, deux pour les noms longs) en plus des accents, majuscules et ponctuation. */
export function plantesDuCultivar(index: IndexDesPlantes, icps: string): Plante[] {
  const genre = cleSimplifiee(icps.split(/\s/, 1)[0]);
  const cle = cleSimplifiee(entreApostrophes(icps) || icps);
  const memeGenre = (plante: Plante): boolean => !plante.genre || cleSimplifiee(plante.genre) === genre;
  const exact = (index.get(cle) || []).filter(memeGenre);
  if (exact.length || cle.length < 6) return exact;
  const tolere = cle.length >= 12 ? 2 : 1;
  const proches: Plante[] = [];
  for (const [cleIndex, plantes] of index) if (cleIndex.length >= 6 && distance(cleIndex, cle) <= tolere) proches.push(...plantes.filter(memeGenre));
  return [...new Set(proches)];
}
