/* ecrans/registre/en-vente.ts — onglet Registre → « En vente » (#/registre/en-vente)
   Les cultivars de Sarracenia proposés par les pépinières françaises (data/en-vente.json) :
   recherche, puces par site, tri (par cultivar, par site ou par prix) et disponibilité.
   Tag « moins chère » : l'offre en stock la moins chère de chaque cultivar (tous sites confondus).
   Tag « je l'ai » : le cultivar est dans ma collection (rapprochement dans en-vente.service.ts). */
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OffreVente, Plante } from '../../modeles';
import { IcoLoupe } from '../../partage/icones';
import { Puces } from '../../partage/puces';
import { Separateur } from '../../partage/separateur';
import { SousMenuRegistre } from '../../partage/sous-menu-registre';
import { MOIS } from '../../outils/constantes';
import { comparateurFrancais, texteSimplifie } from '../../outils/texte';
import { AffichageService } from '../../services/affichage.service';
import { EnVenteService } from '../../services/en-vente.service';
import { NavigationService } from '../../services/navigation.service';

/** Une offre prête à afficher */
interface LigneVente {
  o: OffreVente;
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

const euros = (n: number | null): string => n === null ? 'prix non affiché'
  : n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0 });

@Component({
  selector: 'lbc-en-vente',
  imports: [RouterLink, IcoLoupe, Puces, Separateur, SousMenuRegistre],
  templateUrl: './en-vente.html',
})
export class EnVente {
  protected readonly vente = inject(EnVenteService);
  private readonly nav = inject(NavigationService);
  // Recherche et filtres (gardés quand on change d'écran)
  private readonly v = inject(AffichageService).preferences.enVente;
  protected readonly q = signal(this.v.recherche);
  protected readonly site = signal(this.v.site);
  protected readonly tri = signal(this.v.tri);
  protected readonly stock = signal(this.v.stock);
  /** Message si le fichier n'a pas pu être lu */
  protected readonly erreur = signal('');

  constructor() {
    const dejaLa = !!this.vente.donneesVente();
    this.vente.charger()
      .then(() => { if (!dejaLa) this.nav.restaurerDefilement(); })
      .catch(err => this.erreur.set(err instanceof Error && err.message || 'erreur inconnue'));
  }

  // Date du relevé, ex. « 2 décembre 2026 »
  protected readonly releve = computed(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(this.vente.donneesVente()?.releve || '');
    return m ? `${+m[3]} ${MOIS[+m[2] - 1]} ${m[1]}` : '';
  });

  // Toutes les offres, avec les tags calculés sur l'ensemble (indépendamment des filtres)
  private readonly toutes = computed((): LigneVente[] => {
    const offres = this.vente.donneesVente()?.offres || [];
    const min = new Map<string, number>();
    for (const o of offres) if (o.stock && o.prix !== null && o.prix < (min.get(o.icps) ?? Infinity)) min.set(o.icps, o.prix);
    const miennes = new Map<string, Plante[]>();
    return offres.map(o => {
      if (!miennes.has(o.icps)) miennes.set(o.icps, this.vente.plantesDe(o.icps));
      const [genre, ...reste] = o.icps.split(' ');
      return { o, genre, cultivar: reste.join(' '), prix: euros(o.prix), moinsChere: o.stock && o.prix !== null && o.prix === min.get(o.icps), miennes: miennes.get(o.icps)! };
    });
  });

  // Puces : « Tous » puis un par site, avec le nombre d'offres
  protected readonly filtres = computed(() => {
    const comptes = new Map<string, number>();
    this.toutes().forEach(l => comptes.set(l.o.site, (comptes.get(l.o.site) || 0) + 1));
    return [{ nom: 'Tous', compte: this.toutes().length }, ...[...comptes].sort((a, b) => comparateurFrancais.compare(a[0], b[0])).map(([nom, compte]) => ({ nom, compte }))];
  });

  protected readonly lignes = computed(() => {
    const q = texteSimplifie(this.q()).trim(), site = this.site(), stock = this.stock();
    return this.toutes().filter(l =>
      (site === 'Tous' || l.o.site === site) &&
      (stock !== 'stock' || l.o.stock) &&
      (!q || texteSimplifie(`${l.o.icps} ${l.o.nom} ${l.o.site} ${l.o.taille}`).includes(q)));
  });

  // Compteur : cultivars affichés, et combien sont dans ma collection
  protected readonly nbCultivars = computed(() => new Set(this.lignes().map(l => l.o.icps)).size);
  protected readonly nbPossedes = computed(() => new Set(this.lignes().filter(l => l.miennes.length).map(l => l.o.icps)).size);

  // Liste regroupée selon le tri : par cultivar, par site, ou une seule liste par prix
  protected readonly groupes = computed((): GroupeVente[] => {
    const tri = this.tri();
    const parPrix = (a: LigneVente, b: LigneVente): number => (a.o.prix ?? Infinity) - (b.o.prix ?? Infinity);
    const parCultivar = (a: LigneVente, b: LigneVente): number => comparateurFrancais.compare(a.cultivar.replace(/^'/, ''), b.cultivar.replace(/^'/, ''));
    const l = [...this.lignes()];
    if (tri === 'prix') return [{ cle: 'prix', genre: '', titre: '', miennes: [], lignes: l.sort((a, b) => parPrix(a, b) || parCultivar(a, b)) }];
    const groupes = new Map<string, GroupeVente>();
    for (const x of l) {
      const cle = tri === 'site' ? x.o.site : x.o.icps;
      if (!groupes.has(cle)) groupes.set(cle, tri === 'site'
        ? { cle, genre: '', titre: x.o.site, miennes: [], lignes: [] }
        : { cle, genre: x.genre, titre: x.cultivar, miennes: x.miennes, lignes: [] });
      groupes.get(cle)!.lignes.push(x);
    }
    const g = [...groupes.values()];
    if (tri === 'site') {
      g.sort((a, b) => comparateurFrancais.compare(a.titre, b.titre));
      g.forEach(x => x.lignes.sort((a, b) => parCultivar(a, b) || parPrix(a, b)));
    } else {
      g.sort((a, b) => comparateurFrancais.compare(a.titre.replace(/^'/, ''), b.titre.replace(/^'/, '')));
      g.forEach(x => x.lignes.sort((a, b) => Number(b.o.stock) - Number(a.o.stock) || parPrix(a, b) || comparateurFrancais.compare(a.o.site, b.o.site)));
    }
    return g;
  });

  // Ligne grise sous le nom : site (tri par prix), taille, nom écrit sur le site
  sous(l: LigneVente): string { return [this.tri() === 'prix' ? l.o.site : '', l.o.taille, l.o.nom].filter(Boolean).join(' · '); }

  chercher(ev: Event): void { const v = (ev.target as HTMLInputElement).value; this.q.set(v); this.v.recherche = v; }
  filtrer(s: string): void { this.site.set(s); this.v.site = s; }
  trier(ev: Event): void { const v = (ev.target as HTMLSelectElement).value; this.tri.set(v); this.v.tri = v; }
  dispo(ev: Event): void { const v = (ev.target as HTMLSelectElement).value; this.stock.set(v); this.v.stock = v; }
}
