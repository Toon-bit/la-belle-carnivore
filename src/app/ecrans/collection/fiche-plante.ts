/* ecrans/collection/fiche-plante.ts — fiche d'une plante (#/plante/ID)
   Photos, puis trois onglets pour garder la page courte :
     Fiche ..... identité, acquisition, registre ICPS, liens et notes ;
     Journal ... observations datées (journal-plante.ts) ;
     Culture ... valeurs propres à la plante et conseils de son genre.
   L'onglet choisi est gardé d'une fiche à l'autre tant que l'app est ouverte. */
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Champ, ConseilGenre, LigneFiche, Plante } from '../../modeles';
import { BandePhotos } from '../../partage/bande-photos';
import { ChampFiche } from '../../partage/champ';
import { Entete } from '../../partage/entete';
import { NomBotanique } from '../../partage/nom-botanique';
import { Separateur } from '../../partage/separateur';
import { JournalPlante } from './journal-plante';
import { SECTIONS } from '../../outils/constantes';
import { formatValeur, lienDe, cleSimplifiee } from '../../outils/texte';
import { DonneesService } from '../../services/donnees.service';
import { RegistreService } from '../../services/registre.service';

// Champs repris de la fiche du fournisseur (« … depuis la fiche fournisseur … : a, b »).
export function champsFournisseur(p: Plante): Set<string> {
  const m = /fiche fournisseur[^:]*:\s*(.+)$/.exec(p.infos_completees || '');
  return new Set(m ? m[1].split(',').map(s => s.trim()) : []);
}

/* Culture : une seule section en bas. Une valeur saisie sur la fiche remplace le conseil général du genre. */
const LIGNES_CULTURE: { label: string; k?: string; c: keyof ConseilGenre | 'rusticite' }[] = [
  { label: 'Croissance', c: 'croissance' },
  { label: 'Dormance', c: 'dormance' },
  { label: 'Emplacement', k: 'emplacement', c: 'emplacement' },
  { label: 'Exposition', k: 'exposition', c: 'exposition' },
  { label: 'Arrosage', k: 'arrosage', c: 'arrosage' },
  { label: 'Substrat', k: 'substrat', c: 'substrat' },
  { label: 'Rusticité', k: 'rusticite_c', c: 'rusticite' },
  { label: 'Températures acceptées', k: 'temperature', c: 'temperature' },
  { label: 'Origine', k: 'origine_geo', c: 'origine' },
];
/** Les trois onglets de la fiche */
type OngletFiche = 'fiche' | 'journal' | 'culture';
// Dernier onglet choisi (gardé quand on passe à une autre fiche ou qu'on revient de Modifier)
let dernierOnglet: OngletFiche = 'fiche';

// Ordre des sections sur la fiche (différent du formulaire)
const ORDRE_FICHE = ['Acquisition', 'Identité', 'Registre ICPS', 'Liens et notes'];

@Component({
  selector: 'lbc-fiche-plante',
  imports: [RouterLink, BandePhotos, ChampFiche, Entete, JournalPlante, NomBotanique, Separateur],
  templateUrl: './fiche-plante.html',
})
export class FichePlante {
  private readonly donnees = inject(DonneesService);
  private readonly registre = inject(RegistreService);
  /** Identifiant de la plante, pris dans l'adresse */
  readonly id = input.required<string>();

  constructor() { this.registre.charger().catch(() => {}); }

  protected readonly onglet = signal<OngletFiche>(dernierOnglet);
  choisirOnglet(o: OngletFiche): void { this.onglet.set(o); dernierOnglet = o; }
  /** Nombre d'observations, affiché sur l'onglet Journal */
  protected readonly nbObservations = computed(() => this.donnees.journal().filter(o => o.plante === this.id()).length);

  protected readonly plante = computed(() => this.donnees.plantes().find(x => x.id === this.id()) || null);

  // Tout ce qu'affiche la fiche, recalculé quand la plante ou les conseils changent
  protected readonly vue = computed(() => {
    const p = this.plante();
    if (!p) return null;
    const fourn = champsFournisseur(p);
    let aMarque = false, marqueFiche = false;
    // genre, catégorie, espèce ou groupe, type et forme sont déjà dans le titre et le sous-titre
    const redit = (c: Champ): boolean => c.colonne === 'genre' || c.colonne === 'categorie' || c.colonne === 'forme' || c.colonne === 'groupe' || c.colonne === 'type';
    // Une ligne de la fiche, avec la mention « ❦ fournisseur » si la valeur vient du site du fournisseur
    const ligne = (label: string, k: string, repere = ''): LigneFiche => {
      const marque = fourn.has(k);
      if (marque) aMarque = true;
      const v = String(p[k]);
      return { label, texte: formatValeur(k, v), lien: lienDe(k, v), marque, repere };
    };
    const rempli = (k: string): boolean => p[k] !== undefined && String(p[k]).trim() !== '';
    const sections = ORDRE_FICHE.flatMap(t => SECTIONS.filter(s => s.titre === t)).map(s => ({
      titre: s.titre,
      lignes: s.champs.filter(c => c.colonne !== 'nom' && c.colonne !== 'a_verifier' && !redit(c) && !(c.colonne === 'icps_statut' && p[c.colonne] === 'sans objet') && rempli(c.colonne))
        .map(c => ligne(c.label, c.colonne)),
    })).filter(s => s.lignes.length);
    marqueFiche = aMarque; aMarque = false;

    const conseil = this.donnees.conseils().find(c => c.genre && c.genre === p.genre) || null;
    let ligneGenre = false;
    // Rusticité du genre : le minimum de la plage de températures des conseils (ex. « -15 à 45 °C » -> −15 °C)
    const valeurConseil = (c: keyof ConseilGenre | 'rusticite'): string => {
      if (!conseil) return '';
      if (c === 'rusticite') {
        const m = /^\s*(-?\d+)/.exec(conseil.temperature || '');
        return m ? `${m[1].replace('-', '−')} °C` : '';
      }
      return (conseil[c] || '').replace(/^[^:]{3,12}:\s*/, '').replace(/(^|\s)-(\d)/g, '$1−$2');
    };
    const lignesCulture = LIGNES_CULTURE.flatMap((l): LigneFiche[] => {
      const k = l.k;
      if (k && rempli(k)) {
        // Températures et rusticité : on garde aussi la valeur du genre en repère quand elle diffère
        const genre = (l.c === 'temperature' || l.c === 'rusticite') ? valeurConseil(l.c) : '';
        const repere = genre && cleSimplifiee(genre) !== cleSimplifiee(p[k]) ? genre : '';
        if (repere) ligneGenre = true;
        return [ligne(l.label, k, repere)];
      }
      const v = valeurConseil(l.c);
      if (v) { ligneGenre = true; return [{ label: l.label, texte: v }]; }
      return [];
    });
    const cultivar = this.registre.cultivarDePlante(p);
    return {
      p,
      // Sous-titre : catégorie · espèce ou groupe · type (ex. « plante carnivore · capensis · sub-tropical »)
      sousTitre: [p.categorie === 'accompagnement' ? 'plante d’accompagnement' : 'plante carnivore', p.groupe || '', p.genre === 'Drosera' ? p.type || '' : '', p.forme === 'graines' ? 'graines' : ''].filter(Boolean).join(' · '),
      sections,
      cultivar,
      lignesCulture,
      conseil,
      ligneGenre,
      marqueFiche,
      marqueCulture: aMarque,
      infos: p.infos_completees && !fourn.size ? p.infos_completees : '',
    };
  });
}
