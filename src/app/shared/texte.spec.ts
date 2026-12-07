/* Tests de shared/texte.ts : accord au pluriel. */
import { describe, expect, it } from 'vitest';
import { pluriel } from './texte';

describe('pluriel', () => {
  it('pluriel de 0 ou 1 garde le singulier', () => {
    expect(pluriel(0, 'plante', 'plantes')).toBe('0 plante');
    expect(pluriel(1, 'plante', 'plantes')).toBe('1 plante');
  });
  it('pluriel de 2 ou plus prend le pluriel', () => {
    expect(pluriel(2, 'tourbière', 'tourbières')).toBe('2 tourbières');
  });
  it('pluriel accepte une expression entière (mot et accord qui suit)', () => {
    expect(pluriel(3, 'lot de graines déplacé', 'lots de graines déplacés')).toBe('3 lots de graines déplacés');
  });
});
