/* registre/en-vente/en-vente.ts — onglet Registre → « En vente » (#/registre/en-vente)
   Les cultivars de Sarracenia proposés par les pépinières françaises (data/en-vente.json) :
   recherche, puces par site, tri (par cultivar, par site ou par prix) et disponibilité.
   Tag « moins chère » : l'offre en stock la moins chère de chaque cultivar (tous sites confondus).
   Tag « je l'ai » : le cultivar est dans ma collection (rapprochement dans en-vente.service.ts). */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OffreVente, Plante } from '../../core/modeles';
import { IcoLoupe } from '../../shared/icones/icones';
import { Puces } from '../../shared/puces/puces';
import { Separateur } from '../../shared/separateur/separateur';
import { SousMenuRegistre } from '../shared/sous-menu-registre/sous-menu-registre';
import { MOIS } from '../../core/constantes';
import { comparateurFrancais, texteSimplifie } from '../../shared/texte';
import { AffichageService } from '../../core/affichage.service';
import { EnVenteService } from '../shared/en-vente.service';
import { NavigationService } from '../../core/navigation.service';
import { Pluriel } from '../../shared/pluriel';
import { messageDErreur } from '../../shared/chargement';

/** Une offre prête à afficher */
interface LigneVente {
  offre: OffreVente;
  /** Nom du cultivar sans le genre, ex. « 'Bella' » */
  cultivar: string;
  genre: string;
  prix: string;
  moinsChere: boolean;
  miennes: Plante[];
}
/** Un groupe de la liste (un cultivar ou un site) */
interface GroupeVente {
  cle: string;
  /** Titre : le site, ou le cultivar (genre en italique) */
  genre: string;
  titre: string;
  miennes: Plante[];
  lignes: LigneVente[];
}

const euros = (montant: number | null): string => montant === null ? 'prix non affiché'
  : montant.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: montant % 1 ? 2 : 0 });

@Component({
  selector: 'lbc-en-vente',
  imports: [RouterLink, IcoLoupe, Puces, Separateur, SousMenuRegistre, Pluriel],
  templateUrl: './en-vente.html',
})
export class EnVente {
  protected readonly vente = inject(EnVenteService);
  private readonly navigation = inject(NavigationService);
  // Recherche et filtres (gardés quand on change d'écran)
  private readonly preferences = inject(AffichageService).preferences.enVente;
  protected readonly recherche = signal(this.preferences.recherche);
  protected readonly site = signal(this.preferences.site);
  protected readonly tri = signal(this.preferences.tri);
  protected readonly stock = signal(this.preferences.stock);
  /** Message si le fichier n'a pas pu être lu */
  protected readonly erreur = signal('');

  constructor() {
    const dejaLa = !!this.vente.donneesVente();
    this.vente.charger()
      .then(() => { if (!dejaLa) this.navigation.restaurerDefilement(); })
      .catch(erreur => this.erreur.set(messageDErreur(erreur)));
  }

  // Date du relevé, ex. « 2 décembre 2026 »
  protected readonly releve = computed(() => {
    const morceaux = /^(\d{4})-(\d{2})-(\d{2})$/.exec(this.vente.donneesVente()?.releve || '');
    return morceaux ? `${+morceaux[3]} ${MOIS[+morceaux[2] - 1]} ${morceaux[1]}` : '';
  });

  // Toutes les offres, avec les tags calculés sur l'ensemble (indépendamment des filtres)
  private readonly toutes = computed((): LigneVente[] => {
    const offres = this.vente.donneesVente()?.offres || [];
    const min = new Map<string, number>();
    for (const offre of offres) if (offre.stock && offre.prix !== null && offre.prix < (min.get(offre.icps) ?? Infinity)) min.set(offre.icps, offre.prix);
    const miennes = new Map<string, Plante[]>();
    return offres.map(offre => {
      if (!miennes.has(offre.icps)) miennes.set(offre.icps, this.vente.plantesDe(offre.icps));
      const [genre, ...reste] = offre.icps.split(' ');
      return { offre, genre, cultivar: reste.join(' '), prix: euros(offre.prix), moinsChere: offre.stock && offre.prix !== null && offre.prix === min.get(offre.icps), miennes: miennes.get(offre.icps)! };
    });
  });

  // Puces : « Tous » puis un par site, avec le nombre d'offres
  protected readonly filtres = computed(() => {
    const comptes = new Map<string, number>();
    this.toutes().forEach(ligne => comptes.set(ligne.offre.site, (comptes.get(ligne.offre.site) || 0) + 1));
    return [{ nom: 'Tous', compte: this.toutes().length }, ...[...comptes].sort((siteA, siteB) => comparateurFrancais.compare(siteA[0], siteB[0])).map(([nom, compte]) => ({ nom, compte }))];
  });

  protected readonly lignes = computed(() => {
    const rechercheSimplifiee = texteSimplifie(this.recherche()).trim(), site = this.site(), stock = this.stock();
    return this.toutes().filter(ligne =>
      (site === 'Tous' || ligne.offre.site === site) &&
      (stock !== 'stock' || ligne.offre.stock) &&
      (!rechercheSimplifiee || texteSimplifie(`${ligne.offre.icps} ${ligne.offre.nom} ${ligne.offre.site} ${ligne.offre.taille}`).includes(rechercheSimplifiee)));
  });

  // Compteur : cultivars affichés, et combien sont dans ma collection
  protected readonly nombreCultivars = computed(() => new Set(this.lignes().map(ligne => ligne.offre.icps)).size);
  protected readonly nombrePossedes = computed(() => new Set(this.lignes().filter(ligne => ligne.miennes.length).map(ligne => ligne.offre.icps)).size);

  // Liste regroupée selon le tri : par cultivar, par site, ou une seule liste par prix
  protected readonly groupes = computed((): GroupeVente[] => {
    const tri = this.tri();
    const parPrix = (ligneA: LigneVente, ligneB: LigneVente): number => (ligneA.offre.prix ?? Infinity) - (ligneB.offre.prix ?? Infinity);
    const parCultivar = (ligneA: LigneVente, ligneB: LigneVente): number => comparateurFrancais.compare(ligneA.cultivar.replace(/^'/, ''), ligneB.cultivar.replace(/^'/, ''));
    const lignes = [...this.lignes()];
    if (tri === 'prix') return [{ cle: 'prix', genre: '', titre: '', miennes: [], lignes: lignes.sort((ligneA, ligneB) => parPrix(ligneA, ligneB) || parCultivar(ligneA, ligneB)) }];
    const groupes = new Map<string, GroupeVente>();
    for (const ligne of lignes) {
      const cle = tri === 'site' ? ligne.offre.site : ligne.offre.icps;
      if (!groupes.has(cle)) groupes.set(cle, tri === 'site'
        ? { cle, genre: '', titre: ligne.offre.site, miennes: [], lignes: [] }
        : { cle, genre: ligne.genre, titre: ligne.cultivar, miennes: ligne.miennes, lignes: [] });
      groupes.get(cle)!.lignes.push(ligne);
    }
    const listeGroupes = [...groupes.values()];
    if (tri === 'site') {
      listeGroupes.sort((groupeA, groupeB) => comparateurFrancais.compare(groupeA.titre, groupeB.titre));
      listeGroupes.forEach(groupe => groupe.lignes.sort((ligneA, ligneB) => parCultivar(ligneA, ligneB) || parPrix(ligneA, ligneB)));
    } else {
      listeGroupes.sort((groupeA, groupeB) => comparateurFrancais.compare(groupeA.titre.replace(/^'/, ''), groupeB.titre.replace(/^'/, '')));
      listeGroupes.forEach(groupe => groupe.lignes.sort((ligneA, ligneB) => Number(ligneB.offre.stock) - Number(ligneA.offre.stock) || parPrix(ligneA, ligneB) || comparateurFrancais.compare(ligneA.offre.site, ligneB.offre.site)));
    }
    return listeGroupes;
  });

  // Ligne grise sous le nom : site (tri par prix), taille, nom écrit sur le site
  sous(ligne: LigneVente): string { return [this.tri() === 'prix' ? ligne.offre.site : '', ligne.offre.taille, ligne.offre.nom].filter(Boolean).join(' · '); }

  chercher(evenement: Event): void { const texte = (evenement.target as HTMLInputElement).value; this.recherche.set(texte); this.preferences.recherche = texte; }
  filtrer(site: string): void { this.site.set(site); this.preferences.site = site; }
  trier(evenement: Event): void { const choix = (evenement.target as HTMLSelectElement).value; this.tri.set(choix); this.preferences.tri = choix; }
  filtrerDisponibilite(evenement: Event): void { const choix = (evenement.target as HTMLSelectElement).value; this.stock.set(choix); this.preferences.stock = choix; }
}
