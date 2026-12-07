/* services/chargement.ts — lecture des fichiers JSON de data/ (registre, espèces, offres en vente).
   Ces fichiers sont gros : chacun n'est téléchargé qu'une fois, quand un écran en a besoin. */

// Lit un fichier JSON ; un fichier absent (erreur HTTP) est signalé par une erreur.
export async function lireJson<T>(adresse: string): Promise<T> {
  const reponse = await fetch(adresse);
  if (!reponse.ok) throw new Error(`fichier introuvable (${reponse.status})`);
  return reponse.json();
}

// Fait d'un chargement une fonction qui ne charge qu'une fois : les appels suivants reçoivent
// le même résultat. Après un échec, l'appel suivant réessaie.
export function uneSeuleFois<T>(charger: () => Promise<T>): () => Promise<T> {
  let chargement: Promise<T> | null = null;
  return () => {
    if (!chargement) {
      const enCours = charger();
      chargement = enCours;
      enCours.catch(() => { chargement = null; });
    }
    return chargement;
  };
}

// Texte à afficher quand un chargement a échoué.
export const messageDErreur = (erreur: unknown): string => erreur instanceof Error && erreur.message || 'erreur inconnue';
