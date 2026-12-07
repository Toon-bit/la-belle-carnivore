/* Tests de caractérisation de sauvegarde/shared/zip.ts : une archive créée par l'export
   doit se relire à l'identique à l'import. */
import { describe, expect, it } from 'vitest';
import { creerZip, lireEntree, lireZip } from './zip';

const texte = (chaine: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(chaine);

describe('creerZip puis lireZip', () => {
  it('restitue les mêmes noms et les mêmes octets, y compris un nom accentué', async () => {
    const photo = new Uint8Array([0xff, 0xd8, 0x00, 0x01, 0xff, 0xd9]);
    const zip = creerZip([
      { nom: 'collection.csv', donnees: texte('id,nom\r\nP001,capensis\r\n') },
      { nom: 'tourbières.csv', donnees: texte('id,nom\r\n') },
      { nom: 'photos/ph1.jpg', donnees: photo },
    ]);
    const entrees = await lireZip(zip);
    expect([...entrees.keys()]).toEqual(['collection.csv', 'tourbières.csv', 'photos/ph1.jpg']);
    expect(new TextDecoder().decode(await lireEntree(entrees, 'collection.csv'))).toBe('id,nom\r\nP001,capensis\r\n');
    expect([...await lireEntree(entrees, 'photos/ph1.jpg')]).toEqual([...photo]);
  });

  it('accepte une archive vide', async () => {
    const entrees = await lireZip(creerZip([]));
    expect(entrees.size).toBe(0);
  });
});

describe('lireZip', () => {
  it('refuse un fichier qui n’est pas un zip', async () => {
    await expect(lireZip(new Blob(['id,nom\nP001,capensis\n']))).rejects.toThrow('ce n’est pas un fichier zip');
  });
});

describe('lireEntree', () => {
  it('signale un fichier absent de l’archive', async () => {
    const entrees = await lireZip(creerZip([]));
    expect(() => lireEntree(entrees, 'semis.csv')).toThrow('fichier absent du zip : semis.csv');
  });
});
