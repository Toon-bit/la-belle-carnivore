/* shared/icones/icones.ts — petits dessins réutilisés (chevron, loupe, +, appareil photo…)
   Chacun s'utilise sur une balise <svg>, par exemple : <svg lbc-chevron></svg>. */
import { Component } from '@angular/core';

// Chevron « › » au bout des lignes de liste
@Component({
  selector: 'svg[lbc-chevron]',
  host: { class: 'chevron', viewBox: '0 0 9 14', 'aria-hidden': 'true' },
  template: '<svg:path d="M1.5 1.5 7 7l-5.5 5.5"/>',
})
export class IcoChevron {}

// Loupe de la barre de recherche
@Component({
  selector: 'svg[lbc-loupe]',
  host: { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  template: '<svg:circle cx="10.5" cy="10.5" r="6.5"/><svg:path d="m15.5 15.5 5 5"/>',
})
export class IcoLoupe {}

// « + » du bouton rond d'ajout
@Component({
  selector: 'svg[lbc-plus]',
  host: { viewBox: '0 0 24 24' },
  template: '<svg:path d="M12 5v14M5 12h14"/>',
})
export class IcoPlus {}

// Feuille : plante sans photo (Collection)
@Component({
  selector: 'svg[lbc-feuille]',
  host: { viewBox: '0 0 24 24' },
  template: '<svg:path d="M12 21c-.5-4-.4-8 .6-11.5M12.6 9.5C13 6 15.5 3.6 19 3c-.2 3.6-2.6 6.2-6.4 6.5ZM12 14c-1-2.8-3.4-4.4-6.8-4.6.3 3.1 2.6 5 6.8 4.6Z"/>',
})
export class IcoFeuille {}

// Pot de semis
@Component({
  selector: 'svg[lbc-pot]',
  host: { viewBox: '0 0 24 24' },
  template: '<svg:path d="M4 14h16l-1.6 6.5H5.6z"/><svg:path d="M12 14V9.5M12 9.5c0-2.6 1.6-4.3 4.5-4.5-.1 2.8-1.7 4.4-4.5 4.5ZM12 11.5C11.6 9.4 10 8 7.5 8c.2 2.3 1.8 3.6 4.5 3.5Z"/>',
})
export class IcoPot {}

// Tourbière (eau et plantes)
@Component({
  selector: 'svg[lbc-tourbiere]',
  host: { viewBox: '0 0 24 24' },
  template: '<svg:path d="M3 17.5c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2M5 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1"/><svg:path d="M8 15V7.5M8 10C6.6 9.6 5.7 8.4 5.4 6.8M13 15V5M13 8.5c1.5-.4 2.6-1.6 2.9-3.4M17.5 15v-4.5"/>',
})
export class IcoTourbiere {}

// Appareil photo (ajout de photos)
@Component({
  selector: 'svg[lbc-appareil]',
  host: { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  template: '<svg:path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><svg:circle cx="12" cy="13.5" r="3.5"/>',
})
export class IcoAppareil {}

// Croix « retirer »
@Component({
  selector: 'svg[lbc-croix]',
  host: { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  template: '<svg:path d="M6 6l12 12M18 6 6 18"/>',
})
export class IcoCroix {}

// Étoile du bouton « photo principale »
@Component({
  selector: 'svg[lbc-etoile]',
  host: { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  template: '<svg:path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
})
export class IcoEtoile {}
