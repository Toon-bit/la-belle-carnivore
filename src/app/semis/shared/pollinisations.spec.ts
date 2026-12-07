/* Tests de semis/shared/pollinisations.ts : parents d'un croisement, nom, résumé et étape suivante. */
import { describe, expect, it } from 'vitest';
import { Plante, Pollinisation } from '../../core/modeles';
import { dateCourte } from '../../shared/dates';
import { nomCroisement, parentDe, parentsDe, resumeStatut, statutSuivant } from './pollinisations';

const PLANTES: Plante[] = [
  { id: 'P001', genre: 'Sarracenia', nom: 'flava' },
  { id: 'P002', genre: 'Sarracenia', nom: 'purpurea' },
  { id: 'P003', genre: 'Drosera', nom: 'capensis' },
];

describe('parentDe', () => {
  it('parentDe d’une plante encore dans la collection rend la plante, son genre et son nom', () => {
    expect(parentDe({ id: 'X001', mere: 'P001' }, 'mere', PLANTES)).toEqual({ plante: PLANTES[0], genre: 'Sarracenia', nom: 'flava' });
  });
  it('parentDe d’une plante qui n’est plus dans la collection rend le nom noté à l’enregistrement', () => {
    expect(parentDe({ id: 'X001', pere: 'P099', pere_nom: 'Sarracenia alata' }, 'pere', PLANTES)).toEqual({ genre: '', nom: 'Sarracenia alata' });
  });
  it('parentDe sans plante ni nom noté rend « inconnue »', () => {
    expect(parentDe({ id: 'X001' }, 'mere', PLANTES)).toEqual({ genre: '', nom: 'inconnue' });
  });
});

describe('parentsDe', () => {
  it('parentsDe vide le genre du père quand c’est celui de la mère', () => {
    const { mere, pere } = parentsDe({ id: 'X001', mere: 'P001', pere: 'P002' }, PLANTES);
    expect([mere.genre, pere.genre, pere.nom]).toEqual(['Sarracenia', '', 'purpurea']);
  });
  it('parentsDe garde le genre du père quand il diffère de celui de la mère', () => {
    expect(parentsDe({ id: 'X001', mere: 'P001', pere: 'P003' }, PLANTES).pere.genre).toBe('Drosera');
  });
});

describe('nomCroisement', () => {
  it('nomCroisement de deux parents du même genre ne répète pas le genre', () => {
    expect(nomCroisement({ id: 'X001', mere: 'P001', pere: 'P002' }, PLANTES)).toBe('Sarracenia flava × purpurea');
  });
  it('nomCroisement de deux genres différents écrit les deux noms complets', () => {
    expect(nomCroisement({ id: 'X001', mere: 'P001', pere: 'P003' }, PLANTES)).toBe('Sarracenia flava × Drosera capensis');
  });
  it('nomCroisement d’un parent disparu utilise le nom noté', () => {
    expect(nomCroisement({ id: 'X001', mere: 'P001', pere: 'P099', pere_nom: 'alata' }, PLANTES)).toBe('Sarracenia flava × alata');
  });
});

describe('resumeStatut', () => {
  const le = (date: string): string => ` le ${dateCourte(date)}`;
  it('resumeStatut d’une pollinisation prévue donne sa date', () => {
    expect(resumeStatut({ id: 'X001', statut: 'prévue', date: '2026-05-12' })).toBe(`prévue${le('2026-05-12')}`);
  });
  it('resumeStatut de graines récoltées donne la date de récolte', () => {
    expect(resumeStatut({ id: 'X001', statut: 'graines récoltées', date: '2026-05-12', date_recolte: '2026-07-01' })).toBe(`graines récoltées${le('2026-07-01')}`);
  });
  it('resumeStatut d’une pollinisation échouée rappelle la date de pollinisation, ou rien', () => {
    expect(resumeStatut({ id: 'X001', statut: 'échouée', date: '2026-05-12' })).toBe(`échouée (pollinisée${le('2026-05-12')})`);
    expect(resumeStatut({ id: 'X001', statut: 'échouée' })).toBe('échouée');
  });
  it('resumeStatut d’une pollinisation réalisée ou sans statut dit « pollinisée »', () => {
    expect(resumeStatut({ id: 'X001', statut: 'réalisée', date: '2026-05-12' })).toBe(`pollinisée${le('2026-05-12')}`);
    expect(resumeStatut({ id: 'X001' })).toBe('pollinisée');
  });
});

describe('statutSuivant', () => {
  const avec = (statut: Pollinisation['statut']): Pollinisation => ({ id: 'X001', statut });
  it('statutSuivant propose « réalisée » après « prévue »', () => {
    expect(statutSuivant(avec('prévue'))).toBe('réalisée');
  });
  it('statutSuivant propose « graines récoltées » après « réalisée » ou sans statut', () => {
    expect(statutSuivant(avec('réalisée'))).toBe('graines récoltées');
    expect(statutSuivant(avec(undefined))).toBe('graines récoltées');
  });
  it('statutSuivant ne propose rien après « graines récoltées » ou « échouée »', () => {
    expect(statutSuivant(avec('graines récoltées'))).toBeNull();
    expect(statutSuivant(avec('échouée'))).toBeNull();
  });
});
