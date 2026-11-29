/* outils/zip.ts — l'archive de sauvegarde (fiches + photos), sans bibliothèque */
import { EntreesZip, FichierZip } from '../modeles';

// Somme de contrôle exigée par le format zip.
const TABLE_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8: Uint8Array): number { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = TABLE_CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

/* fichiers : [{ nom, donnees: Uint8Array }] ; stockés sans compression (les JPEG sont déjà compressés) */
export function creerZip(fichiers: FichierZip[]): Blob {
  const enc = new TextEncoder(), morceaux: Uint8Array<ArrayBuffer>[] = [], central: Uint8Array<ArrayBuffer>[] = [];
  let pos = 0;
  const d = new Date();
  const heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of fichiers) {
    const nom = enc.encode(f.nom), crc = crc32(f.donnees), n = f.donnees.length;
    const loc = new DataView(new ArrayBuffer(30));
    loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true);
    loc.setUint16(10, heure, true); loc.setUint16(12, date, true);
    loc.setUint32(14, crc, true); loc.setUint32(18, n, true); loc.setUint32(22, n, true); loc.setUint16(26, nom.length, true);
    morceaux.push(new Uint8Array(loc.buffer), nom, f.donnees);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint16(12, heure, true); cen.setUint16(14, date, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, n, true); cen.setUint32(24, n, true); cen.setUint16(28, nom.length, true);
    cen.setUint32(42, pos, true);
    central.push(new Uint8Array(cen.buffer), nom);
    pos += 30 + nom.length + n;
  }
  const tailleCentral = central.reduce((s, c) => s + c.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentral, true); fin.setUint32(16, pos, true);
  return new Blob([...morceaux, ...central, new Uint8Array(fin.buffer)], { type: 'application/zip' });
}

/* Renvoie une Map nom -> fonction qui donne le contenu (Uint8Array) */
export async function lireZip(fichier: Blob): Promise<EntreesZip> {
  const buf = new Uint8Array(await fichier.arrayBuffer());
  const dv = new DataView(buf.buffer);
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('ce n’est pas un fichier zip');
  const nb = dv.getUint16(fin + 10, true);
  let p = dv.getUint32(fin + 16, true);
  const dec = new TextDecoder(), entrees: EntreesZip = new Map();
  for (let k = 0; k < nb; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip abîmé');
    const methode = dv.getUint16(p + 10, true), taille = dv.getUint32(p + 20, true);
    const lnom = dv.getUint16(p + 28, true), lextra = dv.getUint16(p + 30, true), lcom = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nom = dec.decode(buf.subarray(p + 46, p + 46 + lnom));
    p += 46 + lnom + lextra + lcom;
    if (nom.endsWith('/') || nom.startsWith('__MACOSX/')) continue;
    const debut = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const brut = buf.subarray(debut, debut + taille);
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
