/* Tests de caractérisation de shared/fiches.ts : identifiants, photos et dates
   des fiches, déplacement des graines vers les semis, fusion d'un import. */
import { describe, expect, it } from 'vitest';
import { Plante, Semis, Tourbiere } from '../core/modeles';
import { datesDe, fusionner, integrerGraines, normaliserPhotos, normaliserSemis, normaliserTourbiere, nouvelId, photosDe, plantesDe, remplacerFiche, sansMarque } from './fiches';

describe('photosDe', () => {
  it('renvoie la liste telle quelle quand les photos sont déjà une liste', () => {
    expect(photosDe({ photos: ['ph1', 'ph2'] })).toEqual(['ph1', 'ph2']);
  });
  it('renvoie une liste vide quand la fiche n’a pas de photo', () => {
    expect(photosDe({})).toEqual([]);
  });
});

describe('plantesDe', () => {
  it('renvoie la liste des plantes de la tourbière', () => {
    expect(plantesDe({ plantes: ['P001', 'P002'] })).toEqual(['P001', 'P002']);
  });
  it('renvoie une liste vide pour une tourbière sans plante', () => {
    expect(plantesDe({})).toEqual([]);
  });
});

describe('datesDe', () => {
  it('trie les dates et retire les doublons et les vides', () => {
    expect(datesDe({ dates: ['2026-03-02', '', '2026-01-10', '2026-03-02'] })).toEqual(['2026-01-10', '2026-03-02']);
  });
});

// Les colonnes « liste » arrivent en texte « a|b » d'un CSV importé ou d'une ancienne version
// (JSON.parse les donne telles quelles, sans vérifier leur type : c'est ce que fait lue()).
describe('normaliserPhotos, normaliserSemis, normaliserTourbiere', () => {
  const lue = <T>(fiche: object): T => JSON.parse(JSON.stringify(fiche));
  it('normaliserPhotos d’un texte « a|b » d’un CSV importé le découpe, sans morceaux vides', () => {
    expect(normaliserPhotos(lue<Plante>({ id: 'P001', nom: 'a', photos: 'a.jpg||b.jpg' }))).toEqual({ id: 'P001', nom: 'a', photos: ['a.jpg', 'b.jpg'] });
  });
  it('normaliserPhotos d’une liste ou d’une fiche sans photo la laisse telle quelle', () => {
    expect(normaliserPhotos({ id: 'P001', photos: ['ph1', 'ph2'] })).toEqual({ id: 'P001', photos: ['ph1', 'ph2'] });
    expect(normaliserPhotos({ id: 'P001' })).toEqual({ id: 'P001' });
  });
  it('normaliserSemis d’un texte « d1|d2 » d’un CSV importé le découpe, trié, sans doublon ni espaces', () => {
    expect(normaliserSemis(lue<Semis>({ id: 'S001', nom: 'a', dates: '2026-03-02| 2026-01-10 |2026-03-02' }))).toEqual({ id: 'S001', nom: 'a', dates: ['2026-01-10', '2026-03-02'] });
  });
  it('normaliserTourbiere accepte « | », virgule, point-virgule et espaces entre les plantes', () => {
    expect(normaliserTourbiere(lue<Tourbiere>({ id: 'T001', nom: 'Bac', plantes: 'P001|P002, P003; P004' }))).toEqual({ id: 'T001', nom: 'Bac', plantes: ['P001', 'P002', 'P003', 'P004'] });
  });
  it('normaliserTourbiere met aussi les photos en liste', () => {
    expect(normaliserTourbiere(lue<Tourbiere>({ id: 'T001', nom: 'Bac', photos: 'a|b' }))).toEqual({ id: 'T001', nom: 'Bac', photos: ['a', 'b'] });
  });
});

describe('nouvelId', () => {
  it('commence à 001 pour une liste vide', () => {
    expect(nouvelId([], 'P')).toBe('P001');
  });
  it('prend le numéro qui suit le plus grand, même s’il y a des trous', () => {
    expect(nouvelId([{ id: 'P003' }, { id: 'P010' }, { id: 'P002' }], 'P')).toBe('P011');
  });
  it('ignore les identifiants d’un autre préfixe ou d’une autre forme', () => {
    expect(nouvelId([{ id: 'S050' }, { id: 'P7a' }, { id: 'P004' }], 'P')).toBe('P005');
  });
});

describe('integrerGraines', () => {
  const graines: Plante = { id: 'P005', genre: 'Drosera', nom: 'capensis', forme: 'graines', date_semis: '2026-02-01', fournisseur: 'X', photos: ['a', 'b'] };
  const plant: Plante = { id: 'P001', genre: 'Sarracenia', nom: "'Bella'", forme: 'plant' };

  it('déplace une plante « graines » vers les semis en gardant ses autres champs', () => {
    const resultat = integrerGraines([plant, graines], []);
    expect(resultat.nombreGraines).toBe(1);
    expect(resultat.plantes).toEqual([plant]);
    expect(resultat.semis).toEqual([{ id: 'S001', genre: 'Drosera', nom: 'capensis', fournisseur: 'X', code: '', dates: ['2026-02-01'], id_plante: 'P005', photos: ['a', 'b'] }]);
  });

  it('met à jour le semis déjà créé pour la même plante au lieu d’en créer un deuxième', () => {
    const deja: Semis = { id: 'S001', nom: 'capensis', dates: ['2026-01-15'], id_plante: 'P005', photos: ['z'] };
    const resultat = integrerGraines([graines], [deja]);
    expect(resultat.semis).toHaveLength(1);
    expect(resultat.semis[0].dates).toEqual(['2026-01-15', '2026-02-01']);
    expect(resultat.semis[0].photos).toEqual(['z']);
  });

  it('ne note pas d’identifiant d’origine quand celui de la plante a été inventé à l’import', () => {
    const resultat = integrerGraines([{ ...graines, _idGenere: true }], []);
    expect(resultat.semis[0].id_plante).toBeUndefined();
  });

  it('ne change rien quand il n’y a pas de graines', () => {
    const resultat = integrerGraines([plant], []);
    expect(resultat).toEqual({ plantes: [plant], semis: [], nombreGraines: 0 });
  });
});

describe('fusionner (import « Ajouter à mes données »)', () => {
  it('met à jour une fiche de même identifiant et ajoute les autres', () => {
    const actuelle: Plante[] = [{ id: 'P001', nom: 'ancien' }];
    const resultat = fusionner(actuelle, [{ id: 'P001', nom: 'nouveau' }, { id: 'P002', nom: 'autre' }], 'P');
    expect(resultat.liste.map(plante => [plante.id, plante.nom])).toEqual([['P001', 'nouveau'], ['P002', 'autre']]);
    expect([resultat.ajout, resultat.misesAJour]).toEqual([1, 1]);
  });

  it('garde les photos existantes quand la fiche importée n’en a pas', () => {
    const actuelle: Plante[] = [{ id: 'P001', nom: 'a', photos: ['ph1'], datesPhotos: { ph1: '2026-05-14' } }];
    const resultat = fusionner(actuelle, [{ id: 'P001', nom: 'a' }], 'P');
    expect(resultat.liste[0].photos).toEqual(['ph1']);
    expect(resultat.liste[0].datesPhotos).toEqual({ ph1: '2026-05-14' });
  });

  it('donne un nouvel identifiant à une fiche dont l’identifiant a été inventé à l’import', () => {
    const resultat = fusionner<Plante>([{ id: 'P001', nom: 'a' }], [{ id: 'P001', nom: 'b', _idGenere: true }], 'P');
    expect(resultat.liste.map(plante => plante.id)).toEqual(['P001', 'P002']);
    expect(resultat.ajout).toBe(1);
  });

  it('ne compte pas comme ajout une plante « graines », qui ira dans Semis', () => {
    const resultat = fusionner<Plante>([], [{ id: 'P001', nom: 'a', forme: 'graines' }], 'P');
    expect(resultat.liste).toHaveLength(1);
    expect(resultat.ajout).toBe(0);
  });

  it('ne modifie pas la liste actuelle', () => {
    const actuelle: Plante[] = [{ id: 'P001', nom: 'a' }];
    fusionner(actuelle, [{ id: 'P002', nom: 'b' }], 'P');
    expect(actuelle).toEqual([{ id: 'P001', nom: 'a' }]);
  });

  it('garde les photos de la fiche importée quand elle en a', () => {
    const actuelle: Plante[] = [{ id: 'P001', nom: 'a', photos: ['ph1'], datesPhotos: { ph1: '2026-05-14' } }];
    const resultat = fusionner(actuelle, [{ id: 'P001', nom: 'a', photos: ['ph2'] }], 'P');
    expect(resultat.liste).toEqual([{ id: 'P001', nom: 'a', photos: ['ph2'] }]);
  });

  it('ajoute en plus une plante « graines » de même identifiant, avec les photos de la fiche existante', () => {
    const actuelle: Plante[] = [{ id: 'P001', nom: 'a', photos: ['ph1'], datesPhotos: { ph1: '2026-05-14' } }];
    const resultat = fusionner<Plante>(actuelle, [{ id: 'P001', nom: 'a', forme: 'graines' }], 'P');
    expect(resultat.liste).toEqual([actuelle[0], { id: 'P001', nom: 'a', forme: 'graines', photos: ['ph1'], datesPhotos: { ph1: '2026-05-14' } }]);
    expect([resultat.ajout, resultat.misesAJour]).toEqual([0, 0]);
  });

  it('compte comme mise à jour une deuxième fiche importée de même identifiant que la première', () => {
    const resultat = fusionner<Plante>([], [{ id: 'P001', nom: 'a' }, { id: 'P001', nom: 'b' }], 'P');
    expect(resultat.liste).toEqual([{ id: 'P001', nom: 'b' }]);
    expect([resultat.ajout, resultat.misesAJour]).toEqual([1, 1]);
  });

  it('ne modifie pas les fiches importées', () => {
    const actuelle: Plante[] = [{ id: 'P001', nom: 'a', photos: ['ph1'], datesPhotos: { ph1: '2026-05-14' } }];
    const importees: Plante[] = [{ id: 'P001', nom: 'a' }, { id: 'P001', nom: 'b', _idGenere: true }];
    fusionner(actuelle, importees, 'P');
    expect(importees).toEqual([{ id: 'P001', nom: 'a' }, { id: 'P001', nom: 'b', _idGenere: true }]);
  });

  it('donne le numéro suivant à chaque fiche dont l’identifiant a été inventé', () => {
    const resultat = fusionner<Plante>([{ id: 'P004', nom: 'a' }], [{ id: 'P001', nom: 'b', _idGenere: true }, { id: 'P002', nom: 'c', _idGenere: true }], 'P');
    expect(resultat.liste.map(plante => plante.id)).toEqual(['P004', 'P005', 'P006']);
  });
});

describe('sansMarque', () => {
  it('retire la marque « identifiant inventé »', () => {
    expect(sansMarque<Plante>({ id: 'P001', nom: 'a', _idGenere: true })).toEqual({ id: 'P001', nom: 'a' });
  });
});

describe('remplacerFiche', () => {
  it('remplacerFiche d’une fiche présente renvoie une nouvelle liste avec la fiche à sa place, sans toucher à l’ancienne', () => {
    const liste: Semis[] = [{ id: 'S001', nom: 'a' }, { id: 'S002', nom: 'b' }, { id: 'S003', nom: 'c' }];
    const resultat = remplacerFiche(liste, { id: 'S002', nom: 'b modifié' });
    expect(resultat).toEqual([{ id: 'S001', nom: 'a' }, { id: 'S002', nom: 'b modifié' }, { id: 'S003', nom: 'c' }]);
    expect(resultat).not.toBe(liste);
    expect(liste[1]).toEqual({ id: 'S002', nom: 'b' });
    expect(resultat[0]).toBe(liste[0]);
  });
  it('remplacerFiche d’une fiche absente renvoie une liste identique', () => {
    const liste: Semis[] = [{ id: 'S001', nom: 'a' }];
    expect(remplacerFiche(liste, { id: 'S009', nom: 'z' })).toEqual(liste);
  });
});
