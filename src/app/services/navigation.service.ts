/* =====================================================================
   services/navigation.service.ts — passage d'un écran à l'autre
   =====================================================================
   Les adresses des écrans sont celles d'avant (#/plante/P012…), voir
   app.routes.ts. Ce service suit chaque changement d'écran pour :
     • colorer le bon onglet de la barre du bas ;
     • cacher la barre d'onglets pendant une saisie (formulaires) ;
     • retrouver la position de défilement de chaque écran ;
     • fermer la visionneuse de photos ;
     • tenir une petite pile de l'historique, pour que « Retour » et
       « Enregistrer » reviennent au bon endroit sans empiler de doublons. */
import { Injectable, Injector, afterNextRender, inject, signal } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { AffichageService } from './affichage.service';
import { VisionneuseService } from './visionneuse.service';

@Injectable({ providedIn: 'root' })
export class NavigationService {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly ui = inject(AffichageService).ui;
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
    this.router.events.subscribe(e => {
      if (e instanceof NavigationStart) {
        // On quitte l'écran : on note où on en était
        if (this.cleCourante) this.ui.defilement[this.cleCourante] = window.scrollY;
        this.visionneuse.fermer();
      } else if (e instanceof NavigationEnd) {
        if (e.id > 1) sessionStorage.setItem('lbc.nav', '1');
        this.arrivee(e.urlAfterRedirects);
      }
    });
    window.addEventListener('beforeunload', e => { if (this.formModifie) { e.preventDefault(); e.returnValue = ''; } });
  }

  // Appelée à chaque changement d'écran.
  private arrivee(url: string): void {
    this.noterPile(url);
    const h = url.replace(/^\/?/, '').replace(/[?#].*$/, '');
    const parts = h.split('/').map(decodeURIComponent);
    this.cleCourante = h || 'collection';
    this.onglet.set(['registre', 'reglages', 'semis', 'tourbieres'].includes(parts[0]) ? parts[0] : 'collection');
    const edition = parts[0] === 'nouvelle' || (parts[0] === 'plante' && parts[2] === 'modifier') ||
      (parts[0] === 'semis' && (parts[1] === 'nouveau' || parts[2] === 'modifier')) ||
      (parts[0] === 'semis' && parts[1] === 'pollinisations' && (parts[2] === 'nouvelle' || parts[3] === 'modifier')) ||
      (parts[0] === 'tourbieres' && (parts[1] === 'nouvelle' || parts[2] === 'modifier'));
    document.body.classList.toggle('en-edition', edition);
    if (!edition) this.formModifie = false;
    this.restaurerDefilement();
  }

  // Remet l'écran à sa position de défilement d'avant (en haut pour un nouvel écran),
  // une fois dessiné. Les écrans qui chargent leurs données plus tard la rappellent ensuite.
  restaurerDefilement(): void {
    const cle = this.cleCourante;
    afterNextRender(() => { if (cle === this.cleCourante) window.scrollTo(0, this.ui.defilement[cle] || 0); }, { injector: this.injector });
  }

  private noterPile(h: string): void {
    const pile = this.pile;
    if (this.saut) { this.saut = false; if (pile[pile.length - 1] !== h) pile.push(h); }
    else if (this.remplacement) { pile[pile.length - 1] = h; this.remplacement = false; }
    else if (pile.length > 1 && pile[pile.length - 2] === h) pile.pop();
    else if (pile[pile.length - 1] !== h) pile.push(h);
  }

  // Revient à « cible » en remontant l'historique si elle y est, sinon remplace la page courante.
  revenirA(cible: string): void {
    const pile = this.pile;
    const i = pile.lastIndexOf(cible);
    if (i >= 0 && i < pile.length - 1) { const pas = i - (pile.length - 1); pile.length = i + 1; this.saut = true; history.go(pas); }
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
