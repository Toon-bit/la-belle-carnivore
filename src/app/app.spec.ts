/* Tests du cadre de l'app (app.html) : écran en cours, ou message d'erreur si
   les données du téléphone n'ont pas pu être chargées au démarrage. */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './app';
import { DonneesService } from './services/donnees.service';

async function afficher(erreurDemarrage: string | null): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.inject(DonneesService).erreurDemarrage.set(erreurDemarrage);
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

afterEach(() => TestBed.resetTestingModule());

describe('Cadre de l’app', () => {
  it('affiche l’écran en cours quand les données sont chargées', async () => {
    const racine = await afficher(null);
    expect(racine.querySelector('#view router-outlet')).not.toBeNull();
    expect(racine.querySelector('#view .alerte')).toBeNull();
  });

  it('affiche la raison à la place de l’app quand les données n’ont pas pu être chargées', async () => {
    const racine = await afficher('stockage illisible');
    expect(racine.querySelector('#view router-outlet')).toBeNull();
    expect(racine.querySelector('#view .alerte')?.textContent).toBe('Impossible de charger la collection : stockage illisible');
  });

  it('garde la barre d’onglets dans les deux cas', async () => {
    const racine = await afficher('stockage illisible');
    expect([...racine.querySelectorAll('.tabbar a span:not(.point)')].map(libelle => libelle.textContent)).toEqual(['Collection', 'Semis', 'Tourbières', 'Registre', 'Sauvegarde']);
  });
});
