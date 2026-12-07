/* sauvegarde/shared/zip.ts — l'archive de sauvegarde (fiches + photos), sans bibliothèque */
import { EntreesZip, FichierZip } from '../../core/modeles';

// Somme de contrôle exigée par le format zip.
const TABLE_CRC = (() => { const table = new Uint32Array(256); for (let octet = 0; octet < 256; octet++) { let valeur = octet; for (let bit = 0; bit < 8; bit++) valeur = valeur & 1 ? 0xEDB88320 ^ (valeur >>> 1) : valeur >>> 1; table[octet] = valeur >>> 0; } return table; })();
function crc32(octets: Uint8Array): number { let somme = 0xFFFFFFFF; for (let i = 0; i < octets.length; i++) somme = TABLE_CRC[(somme ^ octets[i]) & 0xFF] ^ (somme >>> 8); return (somme ^ 0xFFFFFFFF) >>> 0; }

/* fichiers : [{ nom, donnees: Uint8Array }] ; stockés sans compression (les JPEG sont déjà compressés) */
export function creerZip(fichiers: FichierZip[]): Blob {
  const encodeur = new TextEncoder(), morceaux: Uint8Array<ArrayBuffer>[] = [], central: Uint8Array<ArrayBuffer>[] = [];
  let position = 0;
  const maintenant = new Date();
  const heure = (maintenant.getHours() << 11) | (maintenant.getMinutes() << 5) | (maintenant.getSeconds() >> 1);
  const date = ((maintenant.getFullYear() - 1980) << 9) | ((maintenant.getMonth() + 1) << 5) | maintenant.getDate();
  for (const fichier of fichiers) {
    const nom = encodeur.encode(fichier.nom), crc = crc32(fichier.donnees), taille = fichier.donnees.length;
    const enteteLocal = new DataView(new ArrayBuffer(30));
    enteteLocal.setUint32(0, 0x04034b50, true); enteteLocal.setUint16(4, 20, true); enteteLocal.setUint16(6, 0x0800, true);
    enteteLocal.setUint16(10, heure, true); enteteLocal.setUint16(12, date, true);
    enteteLocal.setUint32(14, crc, true); enteteLocal.setUint32(18, taille, true); enteteLocal.setUint32(22, taille, true); enteteLocal.setUint16(26, nom.length, true);
    morceaux.push(new Uint8Array(enteteLocal.buffer), nom, fichier.donnees);
    const enteteCentral = new DataView(new ArrayBuffer(46));
    enteteCentral.setUint32(0, 0x02014b50, true); enteteCentral.setUint16(4, 20, true); enteteCentral.setUint16(6, 20, true); enteteCentral.setUint16(8, 0x0800, true);
    enteteCentral.setUint16(12, heure, true); enteteCentral.setUint16(14, date, true);
    enteteCentral.setUint32(16, crc, true); enteteCentral.setUint32(20, taille, true); enteteCentral.setUint32(24, taille, true); enteteCentral.setUint16(28, nom.length, true);
    enteteCentral.setUint32(42, position, true);
    central.push(new Uint8Array(enteteCentral.buffer), nom);
    position += 30 + nom.length + taille;
  }
  const tailleCentral = central.reduce((total, morceau) => total + morceau.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentral, true); fin.setUint32(16, position, true);
  return new Blob([...morceaux, ...central, new Uint8Array(fin.buffer)], { type: 'application/zip' });
}

/* Renvoie une Map nom -> fonction qui donne le contenu (Uint8Array) */
export async function lireZip(fichier: Blob): Promise<EntreesZip> {
  const octets = new Uint8Array(await fichier.arrayBuffer());
  const lecteur = new DataView(octets.buffer);
  let fin = -1;
  for (let i = octets.length - 22; i >= Math.max(0, octets.length - 65557); i--) if (lecteur.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('ce n’est pas un fichier zip');
  const nombreEntrees = lecteur.getUint16(fin + 10, true);
  let position = lecteur.getUint32(fin + 16, true);
  const decodeur = new TextDecoder(), entrees: EntreesZip = new Map();
  for (let rang = 0; rang < nombreEntrees; rang++) {
    if (lecteur.getUint32(position, true) !== 0x02014b50) throw new Error('zip abîmé');
    const methode = lecteur.getUint16(position + 10, true), taille = lecteur.getUint32(position + 20, true);
    const longueurNom = lecteur.getUint16(position + 28, true), longueurExtra = lecteur.getUint16(position + 30, true), longueurCommentaire = lecteur.getUint16(position + 32, true);
    const enteteLocal = lecteur.getUint32(position + 42, true);
    const nom = decodeur.decode(octets.subarray(position + 46, position + 46 + longueurNom));
    position += 46 + longueurNom + longueurExtra + longueurCommentaire;
    if (nom.endsWith('/') || nom.startsWith('__MACOSX/')) continue;
    const debut = enteteLocal + 30 + lecteur.getUint16(enteteLocal + 26, true) + lecteur.getUint16(enteteLocal + 28, true);
    const brut = octets.subarray(debut, debut + taille);
    entrees.set(nom, async () => {
      if (methode === 0) return brut;
      if (methode === 8 && 'DecompressionStream' in window) {
        const flux = new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(flux).arrayBuffer());
      }
      throw new Error('compression du zip non prise en charge');
    });
  }
  return entrees;
}
// Contenu d'un fichier du zip (le nom vient de la liste du zip : il est toujours présent).
export function lireEntree(entrees: EntreesZip, nom: string): Promise<Uint8Array<ArrayBuffer>> {
  const lire = entrees.get(nom);
  if (!lire) throw new Error(`fichier absent du zip : ${nom}`);
  return lire();
}
