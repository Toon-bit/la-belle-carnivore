/* Tests de ce que la navigation déduit de l'écran affiché : l'onglet en surbrillance,
   et le mode « formulaire » qui cache la barre d'onglets. */
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
