/* services/affichage.service.ts — préférences d'affichage gardées pendant que
   l'app est ouverte : recherches, filtres, position de défilement de chaque écran.
   (Rien n'est enregistré sur le téléphone : tout repart à zéro à la réouverture.) */
import { Injectable } from '@angular/core';
import { EtatAffichage } from '../modeles';

@Injectable({ providedIn: 'root' })
export class AffichageService {
  readonly ui: EtatAffichage = {
    q: '', genre: 'Tous', qs: '', po: 'Tous',
    r: { q: '', genre: 'Tous', possede: 'tous', auteur: '', periode: '', tri: 'nom' },
    e: { q: '', espece: 'Toutes' },
    v: { q: '', site: 'Tous', tri: 'cultivar', stock: 'toutes' },
    defilement: {},
  };
}
