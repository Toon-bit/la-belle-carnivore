/* modeles/tourbiere.d.ts — une tourbière suivie en photo (colonnes de tourbieres.csv) */

interface Tourbiere extends FicheBase {
  nom: string;
  emplacement?: string;
  notes?: string;
}
