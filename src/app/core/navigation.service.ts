/* =====================================================================
   core/navigation.service.ts — passage d'un écran à l'autre
   =====================================================================
   Les adresses des écrans sont celles d'avant (#/plante/P012…), voir
   app.routes.ts. Ce service suit chaque changement d'écran pour :
     • colorer le bon onglet de la barre du bas ;
     • cacher la barre d'onglets pendant une saisie (formulaires) ;
       (ces deux informations sont dans le champ « data » des routes) ;
     • retrouver la position de défilement de chaque écran ;
     • fermer la visionneuse de photos ;
     • tenir une petite pile de l'historique, pour que « Retour » et
       « Enregistrer » reviennent au bon endroit sans empiler de doublons. */
import { Injectable, Injector, afterNextRender, inject, signal } from '@angular/core';
import { Data, NavigationEnd, NavigationStart, Router } from '@angular/router';
import { AffichageService } from './affichage.service';
import { VisionneuseService } from './visionneuse.service';

@Injectable({ providedIn: 'root' })
export class NavigationService {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly preferences = inject(AffichageService).preferences;
  private readonly visionneuse = inject(VisionneuseService);

  /** Onglet en surbrillance : collection, semis, tourbieres, registre ou reglages */
  readonly onglet = signal('collection');
  /** Vrai quand un formulaire a des changements non enregistrés : on prévient avant de quitter */
  formModifie = false;

  // Pile approximative de l'historique de la session (adresses « /plante/P012 »)
  private readonly pile: string[] = [];
  private remplacement = false;
  private saut = false;
  // Écran affiché (clé de sa position de défilement)
  private cleCourante = '';

  constructor() {
    this.router.events.subscribe(evenement => {
      if (evenement instanceof NavigationStart) {
        // On quitte l'écran : on note où on en était
        if (this.cleCourante) this.preferences.defilement[this.cleCourante] = window.scrollY;
        this.visionneuse.fermer();
      } else if (evenement instanceof NavigationEnd) {
        if (evenement.id > 1) sessionStorage.setItem('lbc.nav', '1');
        this.arrivee(evenement.urlAfterRedirects);
      }
    });
    window.addEventListener('beforeunload', evenement => { if (this.formModifie) { evenement.preventDefault(); evenement.returnValue = ''; } });
  }

  /** Bouton « Annuler » d'un formulaire : après une saisie, demande `question` ; puis revient à `cible`. */
  abandonnerFormulaire(question: string, cible: string): void {
    if (this.formModifie && !confirm(question)) return;
    this.formModifie = false;
    this.retour(cible);
  }

  // Appelée à chaque changement d'écran. L'onglet et le mode formulaire viennent du
  // champ « data » de la route affichée (voir app.routes.ts).
  private arrivee(url: string): void {
    this.noterPile(url);
    const chemin = url.replace(/^\/?/, '').replace(/[?#].*$/, '');
    this.cleCourante = chemin || 'collection';
    const donneesRoute = this.donneesDeLaRouteAffichee();
    const onglet = donneesRoute['onglet'];
    this.onglet.set(typeof onglet === 'string' ? onglet : 'collection');
    const formulaire = donneesRoute['formulaire'] === true;
    document.body.classList.toggle('en-edition', formulaire);
    if (!formulaire) this.formModifie = false;
    this.restaurerDefilement();
  }

  // Champ « data » de la route de l'écran affiché (la plus profonde).
  private donneesDeLaRouteAffichee(): Data {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return route.data;
  }

  // Remet l'écran à sa position de défilement d'avant (en haut pour un nouvel écran),
  // une fois dessiné. Les écrans qui chargent leurs données plus tard la rappellent ensuite.
  restaurerDefilement(): void {
    const cle = this.cleCourante;
    afterNextRender(() => { if (cle === this.cleCourante) window.scrollTo(0, this.preferences.defilement[cle] || 0); }, { injector: this.injector });
  }

  private noterPile(chemin: string): void {
    const pile = this.pile;
    if (this.saut) { this.saut = false; if (pile[pile.length - 1] !== chemin) pile.push(chemin); }
    else if (this.remplacement) { pile[pile.length - 1] = chemin; this.remplacement = false; }
    else if (pile.length > 1 && pile[pile.length - 2] === chemin) pile.pop();
    else if (pile[pile.length - 1] !== chemin) pile.push(chemin);
  }

  // Revient à « cible » en remontant l'historique si elle y est, sinon remplace la page courante.
  revenirA(cible: string): void {
    const pile = this.pile;
    const position = pile.lastIndexOf(cible);
    if (position >= 0 && position < pile.length - 1) { const pas = position - (pile.length - 1); pile.length = position + 1; this.saut = true; history.go(pas); }
    else this.remplacer(cible);
  }
  // Affiche « cible » à la place de l'écran courant (sans l'empiler dans l'historique).
  remplacer(cible: string): void {
    this.remplacement = true;
    this.router.navigateByUrl(cible, { replaceUrl: true });
  }
  // Affiche un écran (comme un lien touché).
  aller(cible: string): void { this.router.navigateByUrl(cible); }

  // Bouton Retour : revient à l'écran précédent, ou à l'écran par défaut.
  retour(defaut = '/'): void {
    if (history.length > 1 && sessionStorage.getItem('lbc.nav')) history.back();
    else this.router.navigateByUrl(defaut);
  }
}
