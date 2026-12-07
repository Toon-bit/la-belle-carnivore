/* Tests du service du registre ICPS : chargement de data/registre.json (une seule
   fois) et rapprochement entre les cultivars et les plantes de la collection. */
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CultivarBrut, Plante } from '../modeles';
import { DonneesService } from './donnees.service';
import { RegistreService } from './registre.service';

const REGISTRE: CultivarBrut[] = [
  { genre: 'Sarracenia', cultivar: "'Bella'", annee: '2006', auteur: 'B.Rice', commentaire: 'Hybride célèbre' },
  { genre: 'Dionaea', cultivar: "'B52'" },
];
const reponse = (): Response => new Response(JSON.stringify(structuredClone(REGISTRE)));

let fetchFactice: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchFactice = vi.fn(async () => reponse());
  vi.stubGlobal('fetch', fetchFactice);
});
afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

function service(plantes: Plante[] = []): RegistreService {
  TestBed.inject(DonneesService).plantes.set(plantes);
  return TestBed.inject(RegistreService);
}

describe('RegistreService.charger', () => {
  it('numérote les cultivars, lit l’année en nombre et prépare la recherche sans accents ni majuscules', async () => {
    const registre = await service().charger();
    expect(registre.map(cultivar => [cultivar.position, cultivar.anneeEnNombre, cultivar.cle, cultivar.recherche])).toEqual([
      [0, 2006, 'sarraceniabella', "sarracenia 'bella' hybride celebre b.rice"],
      [1, null, 'dionaeab52', "dionaea 'b52'  "],
    ]);
  });

  it('garde les textes d’origine du registre', async () => {
    const [bella] = await service().charger();
    expect(bella).toMatchObject(REGISTRE[0]);
  });

  it('ne télécharge le fichier qu’une seule fois', async () => {
    const registreService = service();
    await registreService.charger();
    await registreService.charger();
    expect(fetchFactice).toHaveBeenCalledTimes(1);
  });

  it('signale un fichier introuvable, puis permet de réessayer', async () => {
    fetchFactice.mockResolvedValueOnce(new Response('', { status: 404 }));
    const registreService = service();
    await expect(registreService.charger()).rejects.toThrow('fichier introuvable (404)');
    expect(registreService.registre()).toBeNull();
    await expect(registreService.charger()).resolves.toHaveLength(2);
  });
});

describe('RegistreService : cultivars de ma collection', () => {
  const bella: Plante = { id: 'P001', genre: 'Sarracenia', nom: "'Bella'", icps_nom: "Sarracenia 'Bella'" };
  const sansGenre: Plante = { id: 'P002', genre: 'Sarracenia', nom: 'x', icps_nom: "'bella'" };
  const sansNomIcps: Plante = { id: 'P003', genre: 'Sarracenia', nom: "'Bella'" };

  it('rattache une plante à un cultivar par son nom ICPS, avec ou sans le genre, sans tenir compte des majuscules ni de la ponctuation', async () => {
    const registreService = service([bella, sansGenre, sansNomIcps]);
    const [cultivarBella, cultivarB52] = await registreService.charger();
    expect(registreService.plantesDuCultivar(cultivarBella).map(plante => plante.id)).toEqual(['P001', 'P002']);
    expect(registreService.plantesDuCultivar(cultivarB52)).toEqual([]);
  });

  it('retrouve le cultivar d’une plante, ou rien si la plante n’a pas de nom ICPS', async () => {
    const registreService = service();
    await registreService.charger();
    expect(registreService.cultivarDePlante(bella)?.cultivar).toBe("'Bella'");
    expect(registreService.cultivarDePlante(sansNomIcps)).toBeNull();
  });

  it('ne retrouve aucun cultivar tant que le registre n’est pas chargé', () => {
    expect(service().cultivarDePlante(bella)).toBeNull();
  });
});
