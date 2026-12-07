/* Tests du filtre de gabarit « pluriel ». */
import { describe, expect, it } from 'vitest';
import { Pluriel } from './pluriel';

describe('Pluriel (filtre de gabarit)', () => {
  it('filtre pluriel donne le même accord que pluriel()', () => {
    const filtre = new Pluriel();
    expect(filtre.transform(1, 'offre', 'offres')).toBe('1 offre');
    expect(filtre.transform(12, 'offre', 'offres')).toBe('12 offres');
  });
});
