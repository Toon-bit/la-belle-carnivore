/* Tests de collection/shared/journal.ts : ce qu'on observe selon le genre, et résumé d'une observation. */
import { describe, expect, it } from 'vitest';
import { Observation } from '../../core/modeles';
import { piegesDe, resumeObservation } from './journal';

describe('piegesDe', () => {
  it('piegesDe d’un genre à urnes parle d’urnes, avec nervures et opercule, sans tenir compte de la casse', () => {
    expect(piegesDe({ genre: 'SARRACENIA' })).toEqual({ titre: 'Urnes', nombre: 'Nombre d’urnes', taille: 'Hauteur (cm)', urnes: true });
  });
  it('piegesDe de Dionaea parle de pièges', () => {
    expect(piegesDe({ genre: 'Dionaea' })).toEqual({ titre: 'Pièges', nombre: 'Nombre de pièges', taille: 'Taille (cm)', urnes: false });
  });
  it('piegesDe d’une plante d’accompagnement ne rend rien', () => {
    expect(piegesDe({ genre: 'Sphagnum', categorie: 'accompagnement' })).toBeNull();
  });
  it('piegesDe d’une autre carnivore parle de feuilles', () => {
    expect(piegesDe({ genre: 'Drosera' })?.titre).toBe('Feuilles');
    expect(piegesDe({})?.titre).toBe('Feuilles');
  });
});

describe('resumeObservation', () => {
  const observation = (champs: Partial<Observation>): Observation => ({ id: 'O001', plante: 'P001', nom: 'x', date: '2026-06-01', ...champs });
  const urnes = piegesDe({ genre: 'Sarracenia' });

  it('resumeObservation d’une observation complète donne une ligne par thème, dans l’ordre', () => {
    const lignes = resumeObservation(observation({ nb_fleurs: '3', couleur_fleurs: 'rouge', nb_pieges: '12', taille_pieges: '40', couleur_pieges: 'verte', nervures: 'rouges', opercule: 'ondulé', notes: 'belle' }), urnes);
    expect(lignes).toEqual([
      { label: 'Fleurs', texte: '3 fleurs, rouge' },
      { label: 'Urnes', texte: '12 urnes, 40 cm, verte' },
      { label: 'Nervures', texte: 'rouges' },
      { label: 'Opercule', texte: 'ondulé' },
      { label: 'Notes', texte: 'belle' },
    ]);
  });
  it('resumeObservation écrit « aucune fleur » pour 0 et le singulier pour 1', () => {
    expect(resumeObservation(observation({ nb_fleurs: '0' }), urnes)).toEqual([{ label: 'Fleurs', texte: 'aucune fleur' }]);
    expect(resumeObservation(observation({ nb_fleurs: '1' }), urnes)).toEqual([{ label: 'Fleurs', texte: '1 fleur' }]);
  });
  it('resumeObservation n’ajoute « cm » qu’à une taille en chiffres', () => {
    expect(resumeObservation(observation({ taille_pieges: '2,5' }), urnes)[0].texte).toBe('2,5 cm');
    expect(resumeObservation(observation({ taille_pieges: 'moyenne' }), urnes)[0].texte).toBe('moyenne');
  });
  it('resumeObservation sans genre connu parle de pièges', () => {
    expect(resumeObservation(observation({ nb_pieges: '4' }), null)).toEqual([{ label: 'Pièges', texte: '4 pièges' }]);
  });
  it('resumeObservation laisse de côté les champs vides ou faits d’espaces', () => {
    expect(resumeObservation(observation({ notes: '   ', couleur_fleurs: '' }), urnes)).toEqual([]);
  });
});
