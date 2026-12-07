/* Tests de la visionneuse plein écran (photos d'une plante) : position, photo principale,
   suppression en deux touchers et fermeture. La suppression sur un semis, avec « Annuler »,
   est testée dans fiche-semis.spec.ts. */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { Plante } from '../../core/modeles';
import { CLE_PLANTES } from '../../core/constantes';
import { DonneesService } from '../../core/donnees.service';
import { ToastService } from '../../core/toast.service';
import { VisionneuseService } from '../../core/visionneuse.service';
import { Visionneuse } from './visionneuse';

const PLANTE: Plante = { id: 'P001', genre: 'Sarracenia', nom: 'flava', photos: ['phA', 'phB', 'phC'] };

async function ouvrir(depart: number): Promise<{ fixture: ComponentFixture<Visionneuse>; element: HTMLElement; donnees: DonneesService }> {
  const donnees = TestBed.inject(DonneesService);
  donnees.plantes.set([PLANTE]);
  const fixture = TestBed.createComponent(Visionneuse);
  TestBed.inject(VisionneuseService).ouvrir({ fiche: PLANTE, sorte: 'plantes', depart, urls: ['blob:a', 'blob:b', 'blob:c'], dates: false });
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement, donnees };
}
const cliquer = async (fixture: ComponentFixture<unknown>, id: string): Promise<void> => {
  (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`#${id}`)?.click();
  await fixture.whenStable();
};

afterEach(() => {
  localStorage.clear();
  TestBed.resetTestingModule();
});

describe('Visionneuse', () => {
  it('s’ouvre sur la photo touchée et montre sa position', async () => {
    const { element } = await ouvrir(1);
    expect(element.querySelector('#v-pos')?.textContent).toBe('2 / 3');
    expect([...element.querySelectorAll('img')].map(image => image.getAttribute('alt'))).toEqual(['Photo 1 de Sarracenia flava', 'Photo 2 de Sarracenia flava', 'Photo 3 de Sarracenia flava']);
  });

  it('« Définir comme principale » met la photo en premier, enregistre et ferme', async () => {
    const { fixture, element, donnees } = await ouvrir(2);
    await cliquer(fixture, 'v-principale');
    expect(donnees.plantes()[0].photos).toEqual(['phC', 'phA', 'phB']);
    expect(JSON.parse(localStorage.getItem(CLE_PLANTES) || '[]')[0].photos).toEqual(['phC', 'phA', 'phB']);
    expect(TestBed.inject(ToastService).message()).toBe('Photo principale choisie : elle apparaît dans la liste');
    expect(element.querySelector('.visionneuse')).toBeNull();
  });

  it('la première photo est déjà la principale : le bouton est désactivé', async () => {
    const { element } = await ouvrir(0);
    const bouton = element.querySelector<HTMLButtonElement>('#v-principale');
    expect(bouton?.disabled).toBe(true);
    expect(bouton?.textContent?.trim()).toBe('Photo principale');
  });

  it('« Supprimer » demande un deuxième toucher, puis retire la photo affichée', async () => {
    const { fixture, element, donnees } = await ouvrir(1);
    await cliquer(fixture, 'v-suppr');
    expect(element.querySelector('#v-suppr')?.textContent).toBe('Confirmer');
    expect(donnees.plantes()[0].photos).toEqual(['phA', 'phB', 'phC']);
    await cliquer(fixture, 'v-suppr');
    expect(donnees.plantes()[0].photos).toEqual(['phA', 'phC']);
    expect(TestBed.inject(ToastService).message()).toBe('Photo supprimée');
  });

  it('« Fermer » ferme sans rien changer', async () => {
    const { fixture, element, donnees } = await ouvrir(1);
    await cliquer(fixture, 'v-fermer');
    expect(element.querySelector('.visionneuse')).toBeNull();
    expect(donnees.plantes()[0]).toBe(PLANTE);
  });
});
