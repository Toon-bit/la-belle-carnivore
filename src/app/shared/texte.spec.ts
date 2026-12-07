/* Tests de shared/texte.ts : accord au pluriel, comparaison, découpage du nom, mise en forme des valeurs. */
import { describe, expect, it } from 'vitest';
import { Plante } from '../core/modeles';
import { cleSimplifiee, decouperNom, formatValeur, groupeFiltre, lienDe, pluriel } from './texte';

describe('pluriel', () => {
  it('pluriel de 0 ou 1 garde le singulier', () => {
    expect(pluriel(0, 'plante', 'plantes')).toBe('0 plante');
    expect(pluriel(1, 'plante', 'plantes')).toBe('1 plante');
  });
  it('pluriel de 2 ou plus prend le pluriel', () => {
    expect(pluriel(2, 'tourbière', 'tourbières')).toBe('2 tourbières');
  });
  it('pluriel accepte une expression entière (mot et accord qui suit)', () => {
    expect(pluriel(3, 'lot de graines déplacé', 'lots de graines déplacés')).toBe('3 lots de graines déplacés');
  });
});

describe('cleSimplifiee', () => {
  it('cleSimplifiee retire accents, majuscules, espaces et ponctuation', () => {
    expect(cleSimplifiee("Pépinière d'Été 2")).toBe('pepinieredete2');
  });
  it('cleSimplifiee d’une valeur absente rend un texte vide', () => {
    expect(cleSimplifiee(undefined)).toBe('');
  });
});

describe('decouperNom', () => {
  it('decouperNom sépare l’épithète du reste (cultivar)', () => {
    expect(decouperNom('Drosera', "capensis 'Bainskloof'")).toEqual({ genre: 'Drosera', epithete: 'capensis', reste: " 'Bainskloof'", nom: "capensis 'Bainskloof'" });
  });
  it('decouperNom ne prend pas « x » ou « sp » pour une épithète', () => {
    expect(decouperNom('Sarracenia', 'x moorei').epithete).toBe('');
    expect(decouperNom('Nepenthes', 'sp. Lac').epithete).toBe('');
  });
  it('decouperNom d’un nom qui commence par une majuscule ou une citation n’a pas d’épithète', () => {
    expect(decouperNom('Sarracenia', "'Judith Hindle'")).toEqual({ genre: 'Sarracenia', epithete: '', reste: '', nom: "'Judith Hindle'" });
  });
  it('decouperNom sans genre ni nom rend des textes vides', () => {
    expect(decouperNom(undefined, undefined)).toEqual({ genre: '', epithete: '', reste: '', nom: '' });
  });
});

describe('formatValeur', () => {
  it('formatValeur écrit le mois d’acquisition en toutes lettres', () => {
    expect(formatValeur('date_acquisition', '2025-04')).toBe('avril 2025');
    expect(formatValeur('date_acquisition', 'printemps')).toBe('printemps');
  });
  it('formatValeur écrit la date de semis en toutes lettres', () => {
    expect(formatValeur('date_semis', '2026-03-01')).toBe('1 mars 2026');
  });
  it('formatValeur écrit un prix en euros, sans centimes quand il est rond, et « offert » pour 0', () => {
    const espaces = (texte: string): string => texte.replace(/\s/g, ' ');
    expect(espaces(formatValeur('prix_eur', '12'))).toBe('12 €');
    expect(espaces(formatValeur('prix_eur', '12,5'))).toBe('12,50 €');
    expect(formatValeur('prix_eur', '0')).toBe('offert');
    expect(formatValeur('prix_eur', 'environ 10')).toBe('environ 10');
  });
  it('formatValeur écrit une rusticité en °C avec un vrai signe moins', () => {
    expect(formatValeur('rusticite_c', '-5')).toBe('−5 °C');
    expect(formatValeur('rusticite_c', 'rustique')).toBe('rustique');
  });
  it('formatValeur d’un lien n’en garde que le nom du site, sans « www. »', () => {
    expect(formatValeur('url', 'https://www.exemple.fr/fiche?a=1')).toBe('exemple.fr');
    expect(formatValeur('url', 'voir le catalogue')).toBe('voir le catalogue');
  });
  it('formatValeur d’une autre colonne rend la valeur telle quelle', () => {
    expect(formatValeur('notes', '2025-04')).toBe('2025-04');
  });
});

describe('lienDe', () => {
  it('lienDe rend l’adresse d’une colonne « url » en http ou https seulement', () => {
    expect(lienDe('url', 'https://exemple.fr')).toBe('https://exemple.fr');
    expect(lienDe('url', 'javascript:alert(1)')).toBeUndefined();
    expect(lienDe('notes', 'https://exemple.fr')).toBeUndefined();
  });
});

describe('groupeFiltre', () => {
  const plante = (champs: Partial<Plante>): Plante => ({ id: 'P001', nom: 'x', ...champs });
  it('groupeFiltre range une plante d’accompagnement à part', () => {
    expect(groupeFiltre(plante({ genre: 'Sarracenia', categorie: 'accompagnement' }))).toBe('Accompagnement');
  });
  it('groupeFiltre garde un genre principal, et range les autres dans « Divers »', () => {
    expect(groupeFiltre(plante({ genre: 'Drosera' }))).toBe('Drosera');
    expect(groupeFiltre(plante({ genre: 'Nepenthes' }))).toBe('Divers');
    expect(groupeFiltre(plante({}))).toBe('Divers');
  });
});
