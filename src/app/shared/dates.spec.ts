import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { datePrise, dateDuJour } from './dates';

/** Entrée EXIF de type texte (ASCII) : étiquette et valeur « AAAA:MM:JJ hh:mm:ss » */
interface DateExif { etiquette: number; texte: string }

/* Construit un petit JPEG dont l'en-tête EXIF (TIFF petit-boutiste) contient les dates données :
   celles de IFD0 directement, celles du sous-répertoire EXIF via le pointeur 0x8769. */
function jpegAvecExif(ifd0: DateExif[], exif: DateExif[] = []): Uint8Array<ArrayBuffer> {
  const tiff: number[] = [];
  const ecrireEntier16 = (valeur: number): void => { tiff.push(valeur & 0xFF, (valeur >> 8) & 0xFF); };
  const ecrireEntier32 = (valeur: number): void => { ecrireEntier16(valeur & 0xFFFF); ecrireEntier16(valeur >>> 16); };
  const entrees0 = ifd0.length + (exif.length ? 1 : 0);
  const debutExif = 8 + 2 + entrees0 * 12 + 4;
  const debutTextes = debutExif + (exif.length ? 2 + exif.length * 12 + 4 : 0);
  const textes: number[] = [];
  const ecrireEntree = (date: DateExif): void => {
    ecrireEntier16(date.etiquette); ecrireEntier16(2); ecrireEntier32(date.texte.length + 1); ecrireEntier32(debutTextes + textes.length);
    textes.push(...[...date.texte].map(caractere => caractere.charCodeAt(0)), 0);
  };
  tiff.push(0x49, 0x49); ecrireEntier16(42); ecrireEntier32(8);
  ecrireEntier16(entrees0);
  ifd0.forEach(ecrireEntree);
  if (exif.length) { ecrireEntier16(0x8769); ecrireEntier16(4); ecrireEntier32(1); ecrireEntier32(debutExif); }
  ecrireEntier32(0);
  if (exif.length) { ecrireEntier16(exif.length); exif.forEach(ecrireEntree); ecrireEntier32(0); }
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff, ...textes];
  const longueur = app1.length + 2;
  return new Uint8Array([0xFF, 0xD8, 0xFF, 0xE1, longueur >> 8, longueur & 0xFF, ...app1, 0xFF, 0xD9]);
}

const fichier = (contenu: Uint8Array<ArrayBuffer> | string, lastModified: number): File =>
  new File([contenu], 'photo.jpg', { type: 'image/jpeg', lastModified });

// 3 mars 2024 à midi, heure du téléphone
const DATE_FICHIER = new Date(2024, 2, 3, 12).getTime();

describe('datePrise', () => {
  it('datePrise avec une date de prise de vue EXIF renvoie cette date', async () => {
    const photo = fichier(jpegAvecExif([{ etiquette: 0x0132, texte: '2020:01:01 08:00:00' }], [{ etiquette: 0x9003, texte: '2025:06:14 10:30:00' }]), DATE_FICHIER);
    expect(await datePrise(photo)).toBe('2025-06-14');
  });

  it('datePrise sans date de prise de vue utilise la date de numérisation, puis celle de IFD0', async () => {
    const numerisee = fichier(jpegAvecExif([], [{ etiquette: 0x9004, texte: '2023:11:02 09:00:00' }]), DATE_FICHIER);
    const modifiee = fichier(jpegAvecExif([{ etiquette: 0x0132, texte: '2022:07:21 18:00:00' }]), DATE_FICHIER);
    expect(await datePrise(numerisee)).toBe('2023-11-02');
    expect(await datePrise(modifiee)).toBe('2022-07-21');
  });

  it('datePrise avec une date EXIF vide (0000) prend la date du fichier', async () => {
    const photo = fichier(jpegAvecExif([{ etiquette: 0x0132, texte: '0000:00:00 00:00:00' }]), DATE_FICHIER);
    expect(await datePrise(photo)).toBe('2024-03-03');
  });

  it('datePrise sur un fichier qui n’est pas un JPEG prend la date du fichier', async () => {
    expect(await datePrise(fichier('pas une image', DATE_FICHIER))).toBe('2024-03-03');
  });

  it('datePrise sur un JPEG sans EXIF prend la date du fichier', async () => {
    expect(await datePrise(fichier(new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]), DATE_FICHIER))).toBe('2024-03-03');
  });
});

describe('dateDuJour', () => {
  // (téléphone réglé sur l'heure de Paris, quel que soit le fuseau de la machine de test)
  beforeEach(() => { vi.stubEnv('TZ', 'Europe/Paris'); vi.useFakeTimers({ toFake: ['Date'] }); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

  it('dateDuJour à 0 h 30 heure de Paris renvoie la date de Paris, pas celle de la veille en UTC', () => {
    vi.setSystemTime(new Date('2026-06-15T22:30:00Z')); // 16 juin à 0 h 30 à Paris (heure d'été)
    expect(dateDuJour()).toBe('2026-06-16');
  });
  it('dateDuJour en journée renvoie la date du jour', () => {
    vi.setSystemTime(new Date('2026-06-15T10:00:00Z'));
    expect(dateDuJour()).toBe('2026-06-15');
  });
});
