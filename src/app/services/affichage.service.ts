/* services/affichage.service.ts — préférences d'affichage gardées pendant que
   l'app est ouverte : recherches, filtres, position de défilement de chaque écran.
   (Rien n'est enregistré sur le téléphone : tout repart à zéro à la réouverture.) */
import { Injectable } from '@angular/core';
import { EtatAffichage } from '../modeles';

@Injectable({ providedIn: 'root' })
export class AffichageService {
  readonly preferences: EtatAffichage = {
    rechercheCollection: '', genre: 'Tous', rechercheSemis: '', statutPollinisation: 'Tous',
    registre: { recherche: '', genre: 'Tous', possede: 'tous' },
    especes: { recherche: '', espece: 'Toutes' },
    enVente: { recherche: '', site: 'Tous', tri: 'cultivar', stock: 'toutes' },
    defilement: {},
  };
}
