/* Tests de l'écran Tourbières : la plus récemment photographiée en premier, et le résumé des photos. */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { DonneesService } from '../../core/donnees.service';
import { dateCourte } from '../../shared/dates';
import { ListeTourbieres } from './liste-tourbieres';

afterEach(() => TestBed.resetTestingModule());

describe('ListeTourbieres', () => {
  it('range par photo la plus récente puis par nom, et résume emplacement et photos', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(DonneesService).tourbieres.set([
      { id: 'T001', nom: 'Bac', emplacement: 'jardin' },
      { id: 'T002', nom: 'Auge', photos: ['ph1', 'ph2'], datesPhotos: { ph1: '2026-03-01', ph2: '2026-06-01' } },
      { id: 'T003', nom: 'Baignoire', photos: ['ph3'] },
      { id: 'T004', nom: 'Abreuvoir' },
    ]);
    const fixture = TestBed.createComponent(ListeTourbieres);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect([...element.querySelectorAll('a.ligne')].map(lien => lien.getAttribute('href'))).toEqual(['/tourbieres/T002', '/tourbieres/T004', '/tourbieres/T001', '/tourbieres/T003']);
    expect([...element.querySelectorAll('.sous')].map(sous => sous.textContent?.trim())).toEqual([
      `2 photos · dernière le ${dateCourte('2026-06-01')}`, 'pas encore de photo', 'jardin · pas encore de photo', '1 photo',
    ]);
    expect(element.querySelector('.capitales')?.textContent).toBe('4 tourbières');
  });
});
