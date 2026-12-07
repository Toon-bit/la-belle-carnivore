/* Tests de ce que la navigation déduit de l'écran affiché (l'onglet en surbrillance,
   le mode « formulaire » qui cache la barre d'onglets), et de la pile d'historique
   qui fait revenir « Retour » et « Enregistrer » au bon écran. */
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MockInstance, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../app.routes';
import { NavigationService } from './navigation.service';

let navigation: NavigationService;
let router: Router;

beforeEach(() => {
  TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  navigation = TestBed.inject(NavigationService);
  router = TestBed.inject(Router);
});
afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
  document.body.classList.remove('en-edition');
  TestBed.resetTestingModule();
});

const ECRANS: [adresse: string, onglet: string, formulaire: boolean][] = [
  ['/', 'collection', false],
  ['/plante/P012', 'collection', false],
  ['/plante/P012/modifier', 'collection', true],
  ['/nouvelle', 'collection', true],
  ['/nouvelle/12', 'collection', true],
  ['/semis', 'semis', false],
  ['/semis/S003', 'semis', false],
  ['/semis/nouveau', 'semis', true],
  ['/semis/nouveau/X003', 'semis', true],
  ['/semis/S003/modifier', 'semis', true],
  ['/semis/pollinisations', 'semis', false],
  ['/semis/pollinisations/X003', 'semis', false],
  ['/semis/pollinisations/nouvelle', 'semis', true],
  ['/semis/pollinisations/X003/modifier', 'semis', true],
  ['/tourbieres', 'tourbieres', false],
  ['/tourbieres/T001', 'tourbieres', false],
  ['/tourbieres/nouvelle', 'tourbieres', true],
  ['/tourbieres/T001/modifier', 'tourbieres', true],
  ['/registre', 'registre', false],
  ['/registre/especes', 'registre', false],
  ['/registre/en-vente', 'registre', false],
  ['/registre/12', 'registre', false],
  ['/reglages', 'reglages', false],
  ['/inconnue', 'collection', false],
];

describe('NavigationService, à l’arrivée sur un écran', () => {
  for (const [adresse, onglet, formulaire] of ECRANS) {
    it(`${adresse} met l’onglet « ${onglet} » en surbrillance et ${formulaire ? 'cache' : 'montre'} la barre d’onglets`, async () => {
      await router.navigateByUrl(adresse);
      expect(navigation.onglet()).toBe(onglet);
      expect(document.body.classList.contains('en-edition')).toBe(formulaire);
    });
  }

  it('quitter un formulaire oublie ses changements non enregistrés', async () => {
    await router.navigateByUrl('/semis/nouveau');
    navigation.formModifie = true;
    await router.navigateByUrl('/semis');
    expect(navigation.formModifie).toBe(false);
  });

  it('passer d’un formulaire à un autre garde ses changements non enregistrés', async () => {
    await router.navigateByUrl('/semis/S003/modifier');
    navigation.formModifie = true;
    await router.navigateByUrl('/semis/nouveau');
    expect(navigation.formModifie).toBe(true);
  });
});

describe('NavigationService, pile d’historique', () => {
  const visiter = async (...adresses: string[]): Promise<void> => { for (const adresse of adresses) await router.navigateByUrl(adresse); };
  let remonter: MockInstance<History['go']>;
  beforeEach(() => { remonter = vi.spyOn(history, 'go').mockImplementation(() => undefined); });

  it('revenirA d’un écran déjà visité remonte l’historique du bon nombre de pas', async () => {
    await visiter('/', '/semis', '/semis/S001', '/semis/S001/modifier');
    navigation.revenirA('/semis');
    expect(remonter).toHaveBeenCalledWith(-2);
  });

  it('revenirA d’un écran jamais visité le met à la place de l’écran courant', async () => {
    await visiter('/', '/semis/nouveau');
    const naviguer = vi.spyOn(router, 'navigateByUrl');
    navigation.revenirA('/semis/S004');
    expect(remonter).not.toHaveBeenCalled();
    expect(naviguer).toHaveBeenCalledWith('/semis/S004', { replaceUrl: true });
  });

  it('revenirA de l’écran courant ne remonte pas l’historique', async () => {
    await visiter('/', '/semis');
    navigation.revenirA('/semis');
    expect(remonter).not.toHaveBeenCalled();
  });

  it('un écran remplacé disparaît de la pile', async () => {
    await visiter('/', '/semis/nouveau');
    navigation.remplacer('/semis/S004');
    await router.navigateByUrl('/semis/S004'); // (attend la fin du remplacement)
    navigation.revenirA('/semis/nouveau');
    expect(remonter).not.toHaveBeenCalled();
  });

  it('revenir à l’écran d’avant le retire de la pile au lieu d’empiler un doublon', async () => {
    await visiter('/', '/semis', '/');
    const naviguer = vi.spyOn(router, 'navigateByUrl');
    navigation.revenirA('/semis');
    expect(remonter).not.toHaveBeenCalled();
    expect(naviguer).toHaveBeenCalledWith('/semis', { replaceUrl: true });
  });

  it('retour revient à l’écran précédent quand l’app a déjà changé d’écran', async () => {
    const reculer = vi.spyOn(history, 'back').mockImplementation(() => undefined);
    vi.spyOn(history, 'length', 'get').mockReturnValue(3);
    await visiter('/', '/semis');
    navigation.retour('/');
    expect(reculer).toHaveBeenCalled();
  });

  it('retour sans écran précédent dans l’app affiche l’écran par défaut', async () => {
    const reculer = vi.spyOn(history, 'back').mockImplementation(() => undefined);
    const naviguer = vi.spyOn(router, 'navigateByUrl');
    navigation.retour('/semis');
    expect(reculer).not.toHaveBeenCalled();
    expect(naviguer).toHaveBeenCalledWith('/semis');
  });
});
