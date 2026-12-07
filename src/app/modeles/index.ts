/* modeles/index.ts — point d'entrée unique : import { Plante, Semis… } from '../modeles' */
import type { Observation } from './journal';
import type { Plante } from './plante';
import type { Pollinisation } from './pollinisation';
import type { Semis } from './semis';
import type { Tourbiere } from './tourbiere';

export * from './fiche';
export * from './plante';
export * from './semis';
export * from './pollinisation';
export * from './tourbiere';
export * from './journal';
export * from './registre';
export * from './app';

/** N'importe quelle fiche */
export type Fiche = Plante | Semis | Tourbiere;

/** Les 5 sortes de données enregistrées, et la fiche de chacune (voir SORTES dans outils/constantes.ts) */
export interface FichesParSorte {
  plantes: Plante;
  semis: Semis;
  tourbieres: Tourbiere;
  journal: Observation;
  pollinisations: Pollinisation;
}
export type Sorte = keyof FichesParSorte;
