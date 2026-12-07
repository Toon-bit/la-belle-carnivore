/* Tests de la suppression en deux touchers. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmationSuppression } from './confirmation-suppression';

beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); });
afterEach(() => { vi.useRealTimers(); });

describe('ConfirmationSuppression', () => {
  it('premier toucher demande confirmation sans confirmer', () => {
    const confirmation = new ConfirmationSuppression();
    expect(confirmation.estConfirmee()).toBe(false);
    expect(confirmation.demandee()).toBe(true);
  });
  it('second toucher dans les 4 secondes confirme', () => {
    const confirmation = new ConfirmationSuppression();
    confirmation.estConfirmee();
    vi.advanceTimersByTime(3999);
    expect(confirmation.estConfirmee()).toBe(true);
  });
  it('second toucher après 4 secondes redemande confirmation', () => {
    const confirmation = new ConfirmationSuppression();
    confirmation.estConfirmee();
    vi.advanceTimersByTime(4000);
    expect(confirmation.demandee()).toBe(false);
    expect(confirmation.estConfirmee()).toBe(false);
  });
  it('oublier puis toucher de nouveau laisse 4 secondes pleines au nouveau toucher', () => {
    const confirmation = new ConfirmationSuppression();
    confirmation.estConfirmee();
    vi.advanceTimersByTime(3000);
    confirmation.oublier();
    expect(confirmation.demandee()).toBe(false);
    confirmation.estConfirmee();
    vi.advanceTimersByTime(3000);
    expect(confirmation.demandee()).toBe(true);
  });
});
