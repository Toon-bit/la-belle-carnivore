/* outils/dates.ts — dates (photos, semis, tourbières) */

const deux = (n: number): string => String(n).padStart(2, '0');
// Transforme un horodatage en date « AAAA-MM-JJ » (heure du téléphone).
export const dateLocale = (t: number): string => { const d = new Date(t); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`; };

/** Une entrée d'un répertoire EXIF (IFD) */
interface EntreeExif { type: number; nb: number; val: number }
// Date de prise de vue lue dans l'EXIF du JPEG d'origine (DateTimeOriginal, sinon DateTime).
// Le redimensionnement efface ces métadonnées : il faut donc la lire avant.
export async function dateExif(f: Blob): Promise<string> {
  try {
    const b = new DataView(await f.slice(0, 262144).arrayBuffer());
    if (b.getUint16(0) !== 0xFFD8) return '';
    let o = 2;
    while (o + 4 < b.byteLength) {
      const m = b.getUint16(o), l = b.getUint16(o + 2);
      if (m === 0xFFE1 && b.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = b.getUint16(t) === 0x4949;
        const u16 = (x: number): number => b.getUint16(t + x, le), u32 = (x: number): number => b.getUint32(t + x, le);
        const lire = (ifd: number): Record<number, EntreeExif> => { const r: Record<number, EntreeExif> = {}; const n = u16(ifd);
          for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; r[u16(e)] = { type: u16(e + 2), nb: u32(e + 4), val: u32(e + 8) }; } return r; };
        const texte = (e: EntreeExif): string => { let x = ''; for (let i = 0; i < e.nb - 1; i++) x += String.fromCharCode(b.getUint8(t + e.val + i)); return x; };
        const ifd0 = lire(u32(4));
        const exif: Record<number, EntreeExif> = ifd0[0x8769] ? lire(ifd0[0x8769].val) : {};
        const e = exif[0x9003] || exif[0x9004] || ifd0[0x0132];
        const d = e ? /^(\d{4}):(\d{2}):(\d{2})/.exec(texte(e)) : null;
        return d && d[1] !== '0000' ? `${d[1]}-${d[2]}-${d[3]}` : '';
      }
      if (m === 0xFFDA || (m & 0xFF00) !== 0xFF00) break;
      o += 2 + l;
    }
  } catch (e) { /* fichier illisible : pas de date */ }
  return '';
}
// Date d'une photo ajoutée : date de prise (EXIF), sinon celle du fichier, sinon aujourd'hui.
export const datePrise = async (f: File): Promise<string> => (await dateExif(f)) || dateLocale(f.lastModified || Date.now());
// Date lisible : « 2026-05-14 » devient « 14 mai 2026 ».
export const dateCourte = (d: string | undefined): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : (d || '');
};
