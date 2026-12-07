/* =====================================================================
   services/donnees.service.ts — les données de l'app et leur enregistrement
   =====================================================================
   Les données restent sur le téléphone :
     - localStorage → plantes, semis, pollinisations, tourbières, journal des plantes, informations de suivi (texte JSON) ;
     - IndexedDB    → les photos (voir photos.service.ts).
   Les noms des tiroirs (outils/constantes.ts) sont ceux d'avant le passage à
   Angular : les données déjà présentes sur l'iPhone sont reprises telles quelles.

   Les listes sont des « signaux » Angular : chaque écran qui les lit se
   redessine tout seul quand elles changent. Une fiche n'est jamais modifiée sur
   place : on met dans la liste une nouvelle fiche (voir remplacerFiche), puis on
   appelle sauver(sorte) (ou simplement remplacer(sorte, fiche)). */
import { Injectable, WritableSignal, computed, inject, signal } from '@angular/core';
import { ConseilGenre, Fiche, FichesParSorte, Meta, Observation, Plante, Pollinisation, Semis, Sorte, SorteFiche, Tourbiere } from '../modeles';
import { CLE_META, CLE_PLANTES, GENRES_PRINCIPAUX, SORTES, TIROIRS } from '../outils/constantes';
import { integrerGraines, normaliser, normaliserPhotos, remplacerFiche } from '../outils/fiches';
import { comparateurFrancais, pluriel } from '../outils/texte';
import { dateDuJour } from '../outils/dates';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class DonneesService {
  private readonly toast = inject(ToastService);

  /* ---------- Données en mémoire pendant que l'app est ouverte ---------- */
  readonly plantes = signal<Plante[]>([]);
  readonly semis = signal<Semis[]>([]);
  readonly tourbieres = signal<Tourbiere[]>([]);
  /** Pollinisations (croisements) de l'onglet Semis */
  readonly pollinisations = signal<Pollinisation[]>([]);
  /** Journal d'observation des plantes (toutes les plantes, chaque observation porte l'id de sa plante) */
  readonly journal = signal<Observation[]>([]);
  // La liste d'une sorte de données (voir SORTES).
  private readonly listes: { [S in Sorte]: WritableSignal<FichesParSorte[S][]> } = {
    plantes: this.plantes, semis: this.semis, tourbieres: this.tourbieres, journal: this.journal, pollinisations: this.pollinisations,
  };
  liste<S extends Sorte>(sorte: S): WritableSignal<FichesParSorte[S][]> { return this.listes[sorte]; }
  readonly meta = signal<Meta>({});
  /** Conseils de culture par genre (data/conseils.json) */
  readonly conseils = signal<ConseilGenre[]>([]);
  /** Message affiché à la place de l'app si les données n'ont pas pu être chargées */
  readonly erreurDemarrage = signal<string | null>(null);

  /** Texte du rappel si aucune sauvegarde récente (bandeau de la Collection et pastille de l'onglet), sinon '' */
  readonly rappelSauvegarde = computed((): string => {
    const meta = this.meta();
    if (!meta.modifie) return '';
    const depuis = meta.export ? Date.now() - meta.export : Infinity;
    if (meta.export && meta.export >= meta.modifie) return '';
    if (depuis < 14 * 864e5) return '';
    return meta.export ? 'Des modifications n’ont pas été sauvegardées depuis plus de deux semaines.' : 'Vous avez modifié la collection : pensez à exporter une sauvegarde.';
  });

  /* ---------- Enregistrement sur le téléphone ---------- */
  // Écrit une liste dans son tiroir et note l'heure de la modification.
  private ecrire(cle: string, valeur: unknown): void {
    try {
      localStorage.setItem(cle, JSON.stringify(valeur));
      this.meta.update(ancienne => ({ ...ancienne, modifie: Date.now() }));
      localStorage.setItem(CLE_META, JSON.stringify(this.meta()));
    } catch (erreur) {
      this.toast.afficher('Enregistrement impossible : stockage du téléphone plein ou bloqué');
    }
  }
  // Enregistre la liste d'une sorte de données (appelée après chaque changement de la liste).
  sauver(sorte: Sorte): void { this.ecrire(TIROIRS[sorte].courant, this.liste(sorte)()); }
  // Remplace une fiche (même identifiant) dans la liste de sa sorte, puis enregistre cette liste (utilisé par les photos).
  remplacer(sorte: SorteFiche, fiche: Fiche): void {
    if (sorte === 'semis') this.semis.set(remplacerFiche(this.semis(), fiche));
    else if (sorte === 'tourbieres') this.tourbieres.set(remplacerFiche(this.tourbieres(), fiche));
    else this.plantes.set(remplacerFiche(this.plantes(), fiche));
    this.sauver(sorte);
  }
  /** Retire une fiche de sa liste et enregistre ; la fonction rendue la remet à sa place et enregistre (« Annuler »). */
  retirer<S extends Sorte>(sorte: S, fiche: FichesParSorte[S]): () => void {
    const liste = this.liste(sorte);
    const position = liste().indexOf(fiche);
    liste.set(liste().filter(autre => autre !== fiche));
    this.sauver(sorte);
    return () => {
      const remise = liste().slice(); remise.splice(position, 0, fiche);
      liste.set(remise);
      this.sauver(sorte);
    };
  }
  // Enregistre seulement les informations de suivi (ex. date du dernier export).
  mettreAJourMeta(changement: Partial<Meta>): void {
    this.meta.update(ancienne => ({ ...ancienne, ...changement }));
    localStorage.setItem(CLE_META, JSON.stringify(this.meta()));
  }

  /* ---------- Au lancement ---------- */
  // Reprend les données du téléphone, ou à défaut celles de data/collection.json.
  // Charge aussi les conseils de culture, les semis et les tourbières.
  async charger(): Promise<void> {
    let meta: Meta = JSON.parse(localStorage.getItem(CLE_META) || '{}');
    let plantes: Plante[];
    const brut = localStorage.getItem(CLE_PLANTES);
    if (brut) {
      plantes = JSON.parse(brut).map(normaliserPhotos);
    } else {
      // Premier lancement : import de la collection préparée (collection.csv nettoyé)
      const reponse = await fetch('data/collection.json');
      plantes = (await reponse.json()).map(normaliserPhotos);
      meta = { importe: dateDuJour() };
      localStorage.setItem(CLE_PLANTES, JSON.stringify(plantes));
      localStorage.setItem(CLE_META, JSON.stringify(meta));
    }
    this.meta.set(meta);
    this.plantes.set(plantes);
    for (const sorte of SORTES) if (sorte !== 'plantes') this.lireTiroir(sorte);
    // Les plantes « graines » partent dans l'onglet Semis
    const migration = integrerGraines(this.plantes(), this.semis());
    if (migration.nombreGraines) {
      this.plantes.set(migration.plantes); this.semis.set(migration.semis);
      this.sauver('plantes'); this.sauver('semis');
      setTimeout(() => this.toast.afficher(`${pluriel(migration.nombreGraines, 'lot de graines déplacé', 'lots de graines déplacés')} vers Semis`), 600);
    }
    fetch('data/conseils.json').then(reponse => reponse.json()).then((conseils: ConseilGenre[]) => this.conseils.set(conseils)).catch(() => {});
    // Demande au navigateur de ne pas effacer les données de lui-même
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  // Reprend la liste d'une sorte de données enregistrée sur le téléphone.
  private lireTiroir<S extends Sorte>(sorte: S): void {
    const liste: FichesParSorte[S][] = JSON.parse(localStorage.getItem(TIROIRS[sorte].courant) || '[]');
    this.liste(sorte).set(liste.map(fiche => normaliser(sorte, fiche)));
  }

  /* ---------- Suggestions des formulaires ---------- */
  // Valeurs déjà saisies pour un champ, proposées en suggestion pendant la saisie.
  valeursConnues(colonne: string): string[] {
    const base: Record<string, string[]> = { emplacement: ['intérieur', 'extérieur'], canal: ['internet', 'portes ouvertes', 'don'], genre: GENRES_PRINCIPAUX };
    const valeurs = new Set<string>(base[colonne] || []);
    [...this.plantes(), ...this.semis()].forEach(fiche => { const valeur = fiche[colonne]; if (valeur) valeurs.add(String(valeur)); });
    return [...valeurs].sort(comparateurFrancais.compare);
  }
}
