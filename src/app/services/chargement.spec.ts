/* Tests de services/chargement.ts : message d'un chargement qui a échoué. */
import { describe, expect, it } from 'vitest';
import { messageDErreur } from './chargement';

describe('messageDErreur', () => {
  it('messageDErreur d’une erreur renvoie son message', () => {
    expect(messageDErreur(new Error('fichier introuvable (404)'))).toBe('fichier introuvable (404)');
  });
  it('messageDErreur d’autre chose, ou d’une erreur sans message, renvoie « erreur inconnue »', () => {
    expect(messageDErreur('panne')).toBe('erreur inconnue');
    expect(messageDErreur(new Error(''))).toBe('erreur inconnue');
  });
});
