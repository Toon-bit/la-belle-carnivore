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
export function champsFournisseur(plante: Plante): Set<string> {
  const correspondance = /fiche fournisseur[^:]*:\s*(.+)$/.exec(plante.infos_completees || '');
  return new Set(correspondance ? correspondance[1].split(',').map(colonne => colonne.trim()) : []);
}

/* Culture : une seule section en bas. Une valeur saisie sur la fiche remplace le conseil général du genre. */
const LIGNES_CULTURE: { label: string; colonne?: string; champConseil: keyof ConseilGenre | 'rusticite' }[] = [
  { label: 'Croissance', champConseil: 'croissance' },
  { label: 'Dormance', champConseil: 'dormance' },
  { label: 'Emplacement', colonne: 'emplacement', champConseil: 'emplacement' },
  { label: 'Exposition', colonne: 'exposition', champConseil: 'exposition' },
  { label: 'Arrosage', colonne: 'arrosage', champConseil: 'arrosage' },
  { label: 'Substrat', colonne: 'substrat', champConseil: 'substrat' },
  { label: 'Rusticité', colonne: 'rusticite_c', champConseil: 'rusticite' },
  { label: 'Températures acceptées', colonne: 'temperature', champConseil: 'temperature' },
  { label: 'Origine', colonne: 'origine_geo', champConseil: 'origine' },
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
  choisirOnglet(onglet: OngletFiche): void { this.onglet.set(onglet); dernierOnglet = onglet; }
  /** Nombre d'observations, affiché sur l'onglet Journal */
  protected readonly nombreObservations = computed(() => this.donnees.journal().filter(observation => observation.plante === this.id()).length);

  protected readonly plante = computed(() => this.donnees.plantes().find(plante => plante.id === this.id()) || null);

  // Tout ce qu'affiche la fiche, recalculé quand la plante ou les conseils changent
  protected readonly vue = computed(() => {
    const plante = this.plante();
    if (!plante) return null;
    const champsDuFournisseur = champsFournisseur(plante);
    let aMarque = false, marqueFiche = false;
    // genre, catégorie, espèce ou groupe, type et forme sont déjà dans le titre et le sous-titre
    const redit = (champDefini: Champ): boolean => champDefini.colonne === 'genre' || champDefini.colonne === 'categorie' || champDefini.colonne === 'forme' || champDefini.colonne === 'groupe' || champDefini.colonne === 'type';
    // Une ligne de la fiche, avec la mention « ❦ fournisseur » si la valeur vient du site du fournisseur
    const ligne = (label: string, colonne: string, repere = ''): LigneFiche => {
      const marque = champsDuFournisseur.has(colonne);
      if (marque) aMarque = true;
      const valeur = String(plante[colonne]);
      return { label, texte: formatValeur(colonne, valeur), lien: lienDe(colonne, valeur), marque, repere };
    };
    const rempli = (colonne: string): boolean => plante[colonne] !== undefined && String(plante[colonne]).trim() !== '';
    const sections = ORDRE_FICHE.flatMap(titre => SECTIONS.filter(section => section.titre === titre)).map(section => ({
      titre: section.titre,
      lignes: section.champs.filter(champDefini => champDefini.colonne !== 'nom' && champDefini.colonne !== 'a_verifier' && !redit(champDefini) && !(champDefini.colonne === 'icps_statut' && plante[champDefini.colonne] === 'sans objet') && rempli(champDefini.colonne))
        .map(champDefini => ligne(champDefini.label, champDefini.colonne)),
    })).filter(section => section.lignes.length);
    marqueFiche = aMarque; aMarque = false;

    const conseil = this.donnees.conseils().find(conseilGenre => conseilGenre.genre && conseilGenre.genre === plante.genre) || null;
    let ligneGenre = false;
    // Rusticité du genre : le minimum de la plage de températures des conseils (ex. « -15 à 45 °C » -> −15 °C)
    const valeurConseil = (cleConseil: keyof ConseilGenre | 'rusticite'): string => {
      if (!conseil) return '';
      if (cleConseil === 'rusticite') {
        const correspondance = /^\s*(-?\d+)/.exec(conseil.temperature || '');
        return correspondance ? `${correspondance[1].replace('-', '−')} °C` : '';
      }
      return (conseil[cleConseil] || '').replace(/^[^:]{3,12}:\s*/, '').replace(/(^|\s)-(\d)/g, '$1−$2');
    };
    const lignesCulture = LIGNES_CULTURE.flatMap((ligneCulture): LigneFiche[] => {
      const colonne = ligneCulture.colonne;
      if (colonne && rempli(colonne)) {
        // Températures et rusticité : on garde aussi la valeur du genre en repère quand elle diffère
        const genre = (ligneCulture.champConseil === 'temperature' || ligneCulture.champConseil === 'rusticite') ? valeurConseil(ligneCulture.champConseil) : '';
        const repere = genre && cleSimplifiee(genre) !== cleSimplifiee(plante[colonne]) ? genre : '';
        if (repere) ligneGenre = true;
        return [ligne(ligneCulture.label, colonne, repere)];
      }
      const valeur = valeurConseil(ligneCulture.champConseil);
      if (valeur) { ligneGenre = true; return [{ label: ligneCulture.label, texte: valeur }]; }
      return [];
    });
    const cultivar = this.registre.cultivarDePlante(plante);
    return {
      plante,
      // Sous-titre : catégorie · espèce ou groupe · type (ex. « plante carnivore · capensis · sub-tropical »)
      sousTitre: [plante.categorie === 'accompagnement' ? 'plante d’accompagnement' : 'plante carnivore', plante.groupe || '', plante.genre === 'Drosera' ? plante.type || '' : '', plante.forme === 'graines' ? 'graines' : ''].filter(Boolean).join(' · '),
      sections,
      cultivar,
      lignesCulture,
      conseil,
      ligneGenre,
      marqueFiche,
      marqueCulture: aMarque,
      infos: plante.infos_completees && !champsDuFournisseur.size ? plante.infos_completees : '',
    };
  });
}
