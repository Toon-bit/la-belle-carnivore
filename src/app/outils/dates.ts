/* outils/dates.ts — dates (photos, semis, tourbières) */

const surDeuxChiffres = (nombre: number): string => String(nombre).padStart(2, '0');
// Transforme un horodatage en date « AAAA-MM-JJ » (heure du téléphone).
const dateLocale = (horodatage: number): string => { const date = new Date(horodatage); return `${date.getFullYear()}-${surDeuxChiffres(date.getMonth() + 1)}-${surDeuxChiffres(date.getDate())}`; };
// Date du jour, « AAAA-MM-JJ » (heure du téléphone).
export const dateDuJour = (): string => dateLocale(Date.now());

/** Une entrée d'un répertoire EXIF (IFD) */
interface EntreeExif { type: number; nombre: number; valeur: number }
// Date de prise de vue lue dans l'EXIF du JPEG d'origine (DateTimeOriginal, sinon DateTime).
// Le redimensionnement efface ces métadonnées : il faut donc la lire avant.
async function dateExif(fichier: Blob): Promise<string> {
  try {
    const octets = new DataView(await fichier.slice(0, 262144).arrayBuffer());
    if (octets.getUint16(0) !== 0xFFD8) return '';
    let position = 2;
    while (position + 4 < octets.byteLength) {
      const marqueur = octets.getUint16(position), longueur = octets.getUint16(position + 2);
      if (marqueur === 0xFFE1 && octets.getUint32(position + 4) === 0x45786966) {
        const debutTiff = position + 10, petitBoutiste = octets.getUint16(debutTiff) === 0x4949;
        const lireEntier16 = (decalage: number): number => octets.getUint16(debutTiff + decalage, petitBoutiste), lireEntier32 = (decalage: number): number => octets.getUint32(debutTiff + decalage, petitBoutiste);
        const lire = (debutRepertoire: number): Record<number, EntreeExif> => { const entrees: Record<number, EntreeExif> = {}; const nombreEntrees = lireEntier16(debutRepertoire);
          for (let i = 0; i < nombreEntrees; i++) { const debutEntree = debutRepertoire + 2 + i * 12; entrees[lireEntier16(debutEntree)] = { type: lireEntier16(debutEntree + 2), nombre: lireEntier32(debutEntree + 4), valeur: lireEntier32(debutEntree + 8) }; } return entrees; };
        const texte = (entree: EntreeExif): string => { let resultat = ''; for (let i = 0; i < entree.nombre - 1; i++) resultat += String.fromCharCode(octets.getUint8(debutTiff + entree.valeur + i)); return resultat; };
        const ifd0 = lire(lireEntier32(4));
        const exif: Record<number, EntreeExif> = ifd0[0x8769] ? lire(ifd0[0x8769].valeur) : {};
        const entreeDate = exif[0x9003] || exif[0x9004] || ifd0[0x0132];
        const morceaux = entreeDate ? /^(\d{4}):(\d{2}):(\d{2})/.exec(texte(entreeDate)) : null;
        return morceaux && morceaux[1] !== '0000' ? `${morceaux[1]}-${morceaux[2]}-${morceaux[3]}` : '';
      }
      if (marqueur === 0xFFDA || (marqueur & 0xFF00) !== 0xFF00) break;
      position += 2 + longueur;
    }
  } catch (erreur) { /* fichier illisible : pas de date */ }
  return '';
}
// Date d'une photo ajoutée : date de prise (EXIF), sinon celle du fichier, sinon aujourd'hui.
export const datePrise = async (fichier: File): Promise<string> => (await dateExif(fichier)) || dateLocale(fichier.lastModified || Date.now());
// Date lisible : « 2026-05-14 » devient « 14 mai 2026 ».
export const dateCourte = (date: string | undefined): string => {
  const morceaux = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  return morceaux ? new Date(+morceaux[1], +morceaux[2] - 1, +morceaux[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : (date || '');
};
