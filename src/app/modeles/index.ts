/* modeles/index.ts — point d'entrée unique : import { Plante, Semis… } from '../modeles' */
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
