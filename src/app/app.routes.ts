/* app.routes.ts — quelle adresse affiche quel écran
   (les adresses sont celles d'avant, après le « # » : #/plante/P012…)

     Collection (liste)        #/                          ListeCollection
     Fiche plante              #/plante/ID                 FichePlante
     Modifier une plante       #/plante/ID/modifier        EditionPlante
     Ajouter une plante        #/nouvelle (ou /N : depuis le cultivar N du registre)
     Semis (liste)             #/semis                     ListeSemis
     Fiche semis               #/semis/ID                  FicheSemis
     Ajouter / modifier semis  #/semis/nouveau, #/semis/ID/modifier   EditionSemis
     Semer une pollinisation   #/semis/nouveau/X003                  EditionSemis
     Pollinisation (liste)     #/semis/pollinisations                ListePollinisations
     Fiche pollinisation       #/semis/pollinisations/ID             FichePollinisation
     Ajouter / modifier        #/semis/pollinisations/nouvelle, …/ID/modifier   EditionPollinisation
     Tourbières (liste)        #/tourbieres                ListeTourbieres
     Fiche tourbière           #/tourbieres/ID             FicheTourbiere
     Ajouter / modifier        #/tourbieres/nouvelle, …/ID/modifier   EditionTourbiere
     Registre ICPS             #/registre                  ListeRegistre
     Espèces de Sarracenia     #/registre/especes          Especes
     Sarracenia en vente       #/registre/en-vente         EnVente
     Fiche cultivar ICPS       #/registre/N                FicheCultivar
     Sauvegarde                #/reglages                  Sauvegarde
   Une adresse inconnue affiche la Collection.

   « data » de chaque route, lu par core/navigation.service.ts :
     onglet      onglet en surbrillance dans la barre du bas (par défaut : collection) ;
     formulaire  vrai pour un écran de saisie : la barre d'onglets est cachée. */
import { Routes } from '@angular/router';
import { EditionPlante } from './collection/edition-plante/edition-plante';
import { FichePlante } from './collection/fiche-plante/fiche-plante';
import { ListeCollection } from './collection/liste-collection/liste-collection';
import { EditionPollinisation } from './semis/edition-pollinisation/edition-pollinisation';
import { FichePollinisation } from './semis/fiche-pollinisation/fiche-pollinisation';
import { ListePollinisations } from './semis/liste-pollinisations/liste-pollinisations';
import { EnVente } from './registre/en-vente/en-vente';
import { Especes } from './registre/especes/especes';
import { FicheCultivar } from './registre/fiche-cultivar/fiche-cultivar';
import { ListeRegistre } from './registre/liste-registre/liste-registre';
import { Sauvegarde } from './sauvegarde/sauvegarde/sauvegarde';
import { EditionSemis } from './semis/edition-semis/edition-semis';
import { FicheSemis } from './semis/fiche-semis/fiche-semis';
import { ListeSemis } from './semis/liste-semis/liste-semis';
import { EditionTourbiere } from './tourbieres/edition-tourbiere/edition-tourbiere';
import { FicheTourbiere } from './tourbieres/fiche-tourbiere/fiche-tourbiere';
import { ListeTourbieres } from './tourbieres/liste-tourbieres/liste-tourbieres';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: ListeCollection },
  { path: 'plante/:id/modifier', component: EditionPlante, data: { formulaire: true } },
  { path: 'plante/:id', component: FichePlante },
  { path: 'nouvelle', component: EditionPlante, data: { formulaire: true } },
  { path: 'nouvelle/:cultivar', component: EditionPlante, data: { formulaire: true } },
  { path: 'semis', component: ListeSemis, data: { onglet: 'semis' } },
  { path: 'semis/pollinisations', component: ListePollinisations, data: { onglet: 'semis' } },
  { path: 'semis/pollinisations/nouvelle', component: EditionPollinisation, data: { onglet: 'semis', formulaire: true } },
  { path: 'semis/pollinisations/:id/modifier', component: EditionPollinisation, data: { onglet: 'semis', formulaire: true } },
  { path: 'semis/pollinisations/:id', component: FichePollinisation, data: { onglet: 'semis' } },
  { path: 'semis/nouveau', component: EditionSemis, data: { onglet: 'semis', formulaire: true } },
  { path: 'semis/nouveau/:pollinisation', component: EditionSemis, data: { onglet: 'semis', formulaire: true } },
  { path: 'semis/:id/modifier', component: EditionSemis, data: { onglet: 'semis', formulaire: true } },
  { path: 'semis/:id', component: FicheSemis, data: { onglet: 'semis' } },
  { path: 'tourbieres', component: ListeTourbieres, data: { onglet: 'tourbieres' } },
  { path: 'tourbieres/nouvelle', component: EditionTourbiere, data: { onglet: 'tourbieres', formulaire: true } },
  { path: 'tourbieres/:id/modifier', component: EditionTourbiere, data: { onglet: 'tourbieres', formulaire: true } },
  { path: 'tourbieres/:id', component: FicheTourbiere, data: { onglet: 'tourbieres' } },
  { path: 'registre', component: ListeRegistre, data: { onglet: 'registre' } },
  { path: 'registre/especes', component: Especes, data: { onglet: 'registre' } },
  { path: 'registre/en-vente', component: EnVente, data: { onglet: 'registre' } },
  { path: 'registre/:position', component: FicheCultivar, data: { onglet: 'registre' } },
  { path: 'reglages', component: Sauvegarde, data: { onglet: 'reglages' } },
  { path: '**', component: ListeCollection },
];
