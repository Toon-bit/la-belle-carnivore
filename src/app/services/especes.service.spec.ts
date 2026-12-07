/* Tests du chargement de data/especes.json par EspecesService : une seule fois, et
   possible à nouveau après un échec. */
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EspecesService } from './especes.service';

const CONTENU = { source: 'https://exemple.fr', especes: [] };
let fetchFactice: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchFactice = vi.fn(async () => new Response(JSON.stringify(CONTENU)));
  vi.stubGlobal('fetch', fetchFactice);
});
afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe('EspecesService.charger', () => {
  it('charger lit data/especes.json et garde son contenu', async () => {
    const service = TestBed.inject(EspecesService);
    expect(service.donnees()).toBeNull();
    expect(await service.charger()).toEqual(CONTENU);
    expect(fetchFactice).toHaveBeenCalledWith('data/especes.json');
    expect(service.donnees()).toEqual(CONTENU);
  });
  it('charger appelé deux fois ne télécharge le fichier qu’une seule fois', async () => {
    const service = TestBed.inject(EspecesService);
    await Promise.all([service.charger(), service.charger()]);
    await service.charger();
    expect(fetchFactice).toHaveBeenCalledTimes(1);
  });
  it('charger d’un fichier introuvable échoue, puis un nouvel appel réessaie', async () => {
    fetchFactice.mockResolvedValueOnce(new Response('', { status: 404 }));
    const service = TestBed.inject(EspecesService);
    await expect(service.charger()).rejects.toThrow('fichier introuvable (404)');
    expect(await service.charger()).toEqual(CONTENU);
    expect(fetchFactice).toHaveBeenCalledTimes(2);
  });
});
