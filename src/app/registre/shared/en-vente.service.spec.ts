/* Tests du chargement de data/en-vente.json par EnVenteService : une seule fois, et
   possible à nouveau après un échec. */
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EnVenteService } from './en-vente.service';

const CONTENU = { releve: '2026-12-02', offres: [] };
let fetchFactice: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchFactice = vi.fn(async () => new Response(JSON.stringify(CONTENU)));
  vi.stubGlobal('fetch', fetchFactice);
});
afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

describe('EnVenteService.charger', () => {
  it('charger lit data/en-vente.json et garde son contenu', async () => {
    const service = TestBed.inject(EnVenteService);
    expect(service.donneesVente()).toBeNull();
    expect(await service.charger()).toEqual(CONTENU);
    expect(fetchFactice).toHaveBeenCalledWith('data/en-vente.json');
    expect(service.donneesVente()).toEqual(CONTENU);
  });
  it('charger appelé deux fois ne télécharge le fichier qu’une seule fois', async () => {
    const service = TestBed.inject(EnVenteService);
    await Promise.all([service.charger(), service.charger()]);
    await service.charger();
    expect(fetchFactice).toHaveBeenCalledTimes(1);
  });
  it('charger d’un fichier introuvable échoue, puis un nouvel appel réessaie', async () => {
    fetchFactice.mockResolvedValueOnce(new Response('', { status: 404 }));
    const service = TestBed.inject(EnVenteService);
    await expect(service.charger()).rejects.toThrow('fichier introuvable (404)');
    expect(await service.charger()).toEqual(CONTENU);
    expect(fetchFactice).toHaveBeenCalledTimes(2);
  });
});
