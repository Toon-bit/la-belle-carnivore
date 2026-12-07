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
   appelle sauver(), sauverSemis(), sauverPollinisations(), sauverTourbieres() ou
   sauverJournal() (ou simplement remplacer(sorte, fiche)). */
import { Injectable, computed, inject, signal } from '@angular/core';
import { ConseilGenre, Fiche, Meta, Observation, Plante, Pollinisation, Semis, SorteFiche, Tourbiere } from '../modeles';
import { CLE_JOURNAL, CLE_META, CLE_PLANTES, CLE_POLLINISATIONS, CLE_SEMIS, CLE_TOURBIERES, GENRES_PRINCIPAUX } from '../outils/constantes';
import { integrerGraines, normaliserPhotos, normaliserSemis, normaliserTourbiere, remplacerFiche } from '../outils/fiches';
import { comparateurFrancais } from '../outils/texte';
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
  // Enregistre les plantes (appelée après chaque changement de la liste).
  sauver(): void { this.ecrire(CLE_PLANTES, this.plantes()); }
  sauverSemis(): void { this.ecrire(CLE_SEMIS, this.semis()); }
  sauverTourbieres(): void { this.ecrire(CLE_TOURBIERES, this.tourbieres()); }
  sauverPollinisations(): void { this.ecrire(CLE_POLLINISATIONS, this.pollinisations()); }
  sauverJournal(): void { this.ecrire(CLE_JOURNAL, this.journal()); }
  // Remplace une fiche (même identifiant) dans la liste de sa sorte, puis enregistre cette liste (utilisé par les photos).
  remplacer(sorte: SorteFiche, fiche: Fiche): void {
    if (sorte === 'semis') { this.semis.set(remplacerFiche(this.semis(), fiche)); this.sauverSemis(); }
    else if (sorte === 'tourbiere') { this.tourbieres.set(remplacerFiche(this.tourbieres(), fiche)); this.sauverTourbieres(); }
    else { this.plantes.set(remplacerFiche(this.plantes(), fiche)); this.sauver(); }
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
    this.semis.set(JSON.parse(localStorage.getItem(CLE_SEMIS) || '[]').map(normaliserSemis));
    this.tourbieres.set(JSON.parse(localStorage.getItem(CLE_TOURBIERES) || '[]').map(normaliserTourbiere));
    this.journal.set(JSON.parse(localStorage.getItem(CLE_JOURNAL) || '[]'));
    this.pollinisations.set(JSON.parse(localStorage.getItem(CLE_POLLINISATIONS) || '[]'));
    // Les plantes « graines » partent dans l'onglet Semis
    const migration = integrerGraines(this.plantes(), this.semis());
    if (migration.nombreGraines) {
      this.plantes.set(migration.plantes); this.semis.set(migration.semis);
      this.sauver(); this.sauverSemis();
      setTimeout(() => this.toast.afficher(`${migration.nombreGraines} lot${migration.nombreGraines > 1 ? 's' : ''} de graines déplacé${migration.nombreGraines > 1 ? 's' : ''} vers Semis`), 600);
    }
    fetch('data/conseils.json').then(reponse => reponse.json()).then((conseils: ConseilGenre[]) => this.conseils.set(conseils)).catch(() => {});
    // Demande au navigateur de ne pas effacer les données de lui-même
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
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
