import { describe, expect, it } from 'vitest';
import { datePrise } from './dates';

/** Entrée EXIF de type texte (ASCII) : étiquette et valeur « AAAA:MM:JJ hh:mm:ss » */
interface DateExif { etiquette: number; texte: string }

/* Construit un petit JPEG dont l'en-tête EXIF (TIFF petit-boutiste) contient les dates données :
   celles de IFD0 directement, celles du sous-répertoire EXIF via le pointeur 0x8769. */
function jpegAvecExif(ifd0: DateExif[], exif: DateExif[] = []): Uint8Array<ArrayBuffer> {
  const tiff: number[] = [];
  const u16 = (n: number): void => { tiff.push(n & 0xFF, (n >> 8) & 0xFF); };
  const u32 = (n: number): void => { u16(n & 0xFFFF); u16(n >>> 16); };
  const entrees0 = ifd0.length + (exif.length ? 1 : 0);
  const debutExif = 8 + 2 + entrees0 * 12 + 4;
  const debutTextes = debutExif + (exif.length ? 2 + exif.length * 12 + 4 : 0);
  const textes: number[] = [];
  const ecrireEntree = (d: DateExif): void => {
    u16(d.etiquette); u16(2); u32(d.texte.length + 1); u32(debutTextes + textes.length);
    textes.push(...[...d.texte].map(c => c.charCodeAt(0)), 0);
  };
  tiff.push(0x49, 0x49); u16(42); u32(8);
  u16(entrees0);
  ifd0.forEach(ecrireEntree);
  if (exif.length) { u16(0x8769); u16(4); u32(1); u32(debutExif); }
  u32(0);
  if (exif.length) { u16(exif.length); exif.forEach(ecrireEntree); u32(0); }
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
    const f = fichier(jpegAvecExif([{ etiquette: 0x0132, texte: '2020:01:01 08:00:00' }], [{ etiquette: 0x9003, texte: '2025:06:14 10:30:00' }]), DATE_FICHIER);
    expect(await datePrise(f)).toBe('2025-06-14');
  });

  it('datePrise sans date de prise de vue utilise la date de numérisation, puis celle de IFD0', async () => {
    const numerisee = fichier(jpegAvecExif([], [{ etiquette: 0x9004, texte: '2023:11:02 09:00:00' }]), DATE_FICHIER);
    const modifiee = fichier(jpegAvecExif([{ etiquette: 0x0132, texte: '2022:07:21 18:00:00' }]), DATE_FICHIER);
    expect(await datePrise(numerisee)).toBe('2023-11-02');
    expect(await datePrise(modifiee)).toBe('2022-07-21');
  });

  it('datePrise avec une date EXIF vide (0000) prend la date du fichier', async () => {
    const f = fichier(jpegAvecExif([{ etiquette: 0x0132, texte: '0000:00:00 00:00:00' }]), DATE_FICHIER);
    expect(await datePrise(f)).toBe('2024-03-03');
  });

  it('datePrise sur un fichier qui n’est pas un JPEG prend la date du fichier', async () => {
    expect(await datePrise(fichier('pas une image', DATE_FICHIER))).toBe('2024-03-03');
  });

  it('datePrise sur un JPEG sans EXIF prend la date du fichier', async () => {
    expect(await datePrise(fichier(new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]), DATE_FICHIER))).toBe('2024-03-03');
  });
});
