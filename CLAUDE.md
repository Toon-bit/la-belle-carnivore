# CLAUDE.md

Instructions permanentes pour travailler sur ce projet. À lire avant toute modification.

## Projet

- Description : La Belle Carnivore est une web app (PWA installable sur iPhone) qui permet à un collectionneur de gérer sa collection de plantes carnivores : fiches et journal d'observation des plantes, semis et pollinisations, tourbières suivies en photo, registre des cultivars ICPS et offres « En vente » des pépinières. Les données restent sur le téléphone (localStorage pour les fiches, IndexedDB pour les photos) et se sauvegardent par export et import CSV ou zip. Elle est publiée sur GitHub Pages à chaque envoi sur `main`.
- Stack : TypeScript (strict, `strictTemplates`), HTML, SCSS, Angular 22 (composants autonomes, signaux, routeur en mode `#`), compilé par Angular CLI (`@angular/build`, esbuild). Service worker écrit à la main (`public/sw.js`, complété par `scripts/apres-compilation.mjs`). Scripts Node sans dépendance pour le relevé mensuel des offres (`scripts/releve-en-vente.mjs`).

## Commandes

- Installer : `npm ci`
- Lancer en dev : `npm start` (`ng serve`, app sur http://localhost:4200)
- Compiler pour la mise en ligne : `npm run build` (`ng build`, puis `scripts/apres-compilation.mjs` qui complète `dist/sw.js`)
- Vérification des types : `npm run verifier` (`ngc -p tsconfig.app.json --noEmit` : vérifie aussi les gabarits HTML ; `npx tsc --noEmit` seul ne les vérifie pas)
- Relevé mensuel des offres en vente : `node scripts/releve-en-vente.mjs`
- Tests : `npm test` (tout) ; `npm run test:app` (Vitest, fichiers `src/**/*.spec.ts`) ; `npm run test:releve` (`node --test`, fichiers `scripts/**/*.test.mjs`).
- Lint : **aucun pour l'instant** (pas d'ESLint ni de script `lint`).

Après chaque modification, lance les tests et la vérification des types. Ne considère jamais une tâche comme terminée si l'un des deux échoue.

## Principes de conception

L'ordre de priorité en cas de conflit est : **comportement correct > lisibilité > simplicité > élégance**.

### KISS : la solution la plus simple qui répond au besoin
- Préfère le code lisible au code concis ou « malin ».
- Utilise les API standard du navigateur et de TypeScript avant d'ajouter une dépendance.
- Pas de nouvelle bibliothèque sans me demander d'abord.

### YAGNI : uniquement ce qui est demandé
- N'ajoute ni option, ni paramètre, ni configuration, ni cas « au cas où ».
- Pas d'interface ou de classe abstraite qui n'a qu'une seule implémentation, sauf pour isoler une dépendance externe (voir plus bas).
- Supprime le code mort plutôt que de le commenter.

### DRY : une seule source de vérité par règle métier
- Une règle métier (calcul, seuil, format, validation) est définie à un seul endroit.
- Deux codes qui se ressemblent mais représentent des règles différentes **restent séparés**.
- Factorise à la troisième répétition, pas avant (Rule of Three).

### SOLID, appliqué avec pragmatisme
- **Responsabilité unique** : un module ou une fonction a une seule raison de changer. Si sa description contient « et », découpe.
- **Ouvert/fermé** : remplace un `switch`/`if` sur un type par du polymorphisme ou une table de correspondance seulement quand il se répète à plusieurs endroits.
- **Liskov** : une implémentation respecte entièrement le contrat de son interface (pas de méthode qui lève « non implémenté »).
- **Interfaces ciblées** : petites interfaces centrées sur l'usage, pas d'interface fourre-tout.
- **Inversion des dépendances** : le code métier ne dépend jamais directement du DOM, de `fetch`, de `localStorage` ou de `Date.now()`. Il reçoit ces dépendances en paramètre.

## Architecture

Arborescence du guide de style Angular : un dossier par fonctionnalité, pas de dossier par type de fichier (`components/`, `services/`, `modeles/`). Repères : l'arborescence du [guide v17](https://v17.angular.io/guide/styleguide#file-tree) pour les dossiers `core/` et `shared/`, et le [guide actuel](https://angular.dev/style-guide) pour les noms de fichiers (Angular 22 : composants autonomes, aucun `NgModule`).

```
src/
  main.ts                 Point d'entrée : démarre l'app (app.config.ts).
  index.html
  styles/                 Styles globaux, une feuille par onglet.
  app/
    app.ts|html|spec.ts   Composant racine.
    app.config.ts         Fournisseurs de l'app.
    app.routes.ts         Routes.
    core/                 Services uniques de l'app, utilisés par plusieurs
                          fonctionnalités (données, navigation, toast…), et
                          types des fiches.
    shared/               Composants (un dossier chacun), filtres et fonctions
                          pures utilisés par plusieurs fonctionnalités.
    <fonctionnalite>/     Un dossier par onglet : collection, semis (avec les
                          pollinisations), tourbieres, registre, sauvegarde.
      <composant>/        Un dossier par composant (écran ou morceau d'écran) :
                          <composant>.ts|html|spec.ts.
      shared/             Composants (un dossier chacun), services, types et
                          fonctions pures propres à cette fonctionnalité,
                          utilisés par plusieurs de ses écrans.
```

- Fichiers : mots séparés par des tirets, sans suffixe de type (`fiche-plante.ts`, pas `fiche-plante.component.ts`). Le `.ts`, le `.html` et le `.spec.ts` d'un composant sont côte à côte et portent le même nom.
- Chaque composant a son propre dossier, à son nom, même s'il n'est utilisé que par un autre composant (ex. `collection/journal-plante/`, section de la fiche plante) : jamais deux composants dans le même dossier. Les filtres (`pluriel.ts`) et les fichiers de fonctions pures restent directement dans leur dossier `shared/`.
- Un fichier, un concept (un composant, un service ou un ensemble de fonctions sur un même sujet). Pas de nom fourre-tout (`utils.ts`, `helpers.ts`).
- Un fichier va dans le dossier le plus proche de ceux qui l'utilisent : l'écran, puis le `shared/` de la fonctionnalité, puis `shared/` ou `core/`. On le remonte quand une deuxième fonctionnalité en a besoin.
- Un écran n'importe jamais un fichier d'un autre écran ni d'une autre fonctionnalité : ce qui est partagé passe par un `shared/` ou par `core/`.
- Logique métier en fonctions pures, dans des fichiers sans Angular (ex. `shared/possession.ts`) : aucun accès au DOM, au réseau, au stockage ni à l'horloge ; 100 % testables unitairement.
- Les services Angular (`<nom>.service.ts`, comme `donnees.service.ts`) font les accès externes (fetch, localStorage, IndexedDB) et appellent ces fonctions pures.
- Un composant ne contient aucune règle métier : un gestionnaire d'événement fait au plus lire l'entrée, appeler une fonction pure ou un service, afficher le résultat.
- Pas d'état global mutable hors des services de `core/`.

## TypeScript

- Mode `strict` activé. Pas de `any` : utilise `unknown` puis affine le type.
- Pas d'assertion non nulle (`!`) ni de `as` pour faire taire le compilateur ; gère le cas `null`/`undefined` explicitement.
- Valide les données venant de l'extérieur (API, formulaire, stockage) à la frontière, puis travaille avec des types sûrs.
- Préfère les fonctions pures et `const`. Utilise les classes seulement quand un état encapsulé le justifie.
- Typage explicite des paramètres et des retours des fonctions exportées.
- Nommage : des noms métier explicites, pas d'abréviations (`calculerTotalTTC`, pas `calc`). Fonctions = verbe, booléens = `est`/`a`/`peut` ou `is`/`has`/`can`.
- Chaque variable, constante, paramètre (y compris ceux des fonctions fléchées courtes) et propriété porte un nom qui dit ce qu'il contient : `plante`, `observation`, `cultivarA`, pas `p`, `o`, `a`. Pas de nom d'une ou deux lettres ni d'abréviation (`res`, `nb`, `idx`, `po`). Seule exception : `i` et `j` comme compteurs de boucle `for`.
- Fonctions courtes : au-delà d'une trentaine de lignes, envisage un découpage.
- Gestion d'erreurs : jamais de `catch` vide. Soit on traite l'erreur, soit on la propage.

## HTML et CSS

- HTML sémantique : `button` pour une action, `a` pour une navigation, `label` associé à chaque champ, `main`, `nav`, `section`, etc.
- Accessibilité : attribut `alt` sur les images, navigation clavier fonctionnelle, contrastes suffisants.
- Pas de JavaScript ni de style en ligne dans le HTML (`onclick`, `style="..."`).
- Sélectionne les éléments par des attributs dédiés (`data-*` ou `id`), pas par des classes de style.
- N'insère jamais de données utilisateur avec `innerHTML` : utilise `textContent` ou la création d'éléments.

## Tests

- Framework : Vitest, lancé par le builder `@angular/build:unit-test` (cible `test` de `angular.json`, environnement jsdom) pour l'app ; `node --test`, sans dépendance, pour les scripts Node de `scripts/`. Les tests de l'app sont rangés à côté du fichier testé (`csv.ts` → `csv.spec.ts`) et importent `describe`, `it`, `expect` depuis `vitest`.
- Toute nouvelle fonction pure de logique métier arrive avec ses tests.
- Toute correction de bug commence par un test qui reproduit le bug.
- Les tests décrivent un comportement, pas une implémentation : un refactoring ne doit pas les casser.
- Nom des tests : `<ce qui est testé> <dans quelle situation> <résultat attendu>`.

## Méthode de travail

1. **Comprendre avant de modifier** : lis le code concerné et ses tests. En cas d'ambiguïté sur le besoin, pose la question au lieu de supposer.
2. **Petits pas** : une modification ciblée à la fois. Ne touche pas aux fichiers sans rapport avec la demande.
3. **Refactoring sous protection** : avant de restructurer du code sans tests, écris des tests de caractérisation qui figent le comportement actuel.
4. **Séparer les intentions** : ne mélange pas refactoring et nouvelle fonctionnalité dans la même étape.
5. **Règle du boy-scout** : tu peux améliorer légèrement le code que tu touches (nom, petite extraction), mais signale tout refactoring plus large au lieu de le faire.
6. **Résumé final** : indique ce qui a changé, pourquoi, et ce qui reste à faire ou te paraît risqué.
7. **Numéro de version** : chaque PR monte le champ `version` de `package.json` (avec `npm version <numéro> --no-git-tag-version`, qui met aussi `package-lock.json` à jour). Le deuxième chiffre pour une nouvelle fonction (3.6.1 → 3.7.0), le dernier pour une correction ou un nettoyage (3.6.0 → 3.6.1). C'est la seule source du numéro : l'onglet Sauvegarde et le cache hors connexion le reprennent.

## Definition of Done

Une tâche est terminée quand :
- [ ] le comportement demandé fonctionne ;
- [ ] les tests passent, et les nouveaux comportements métier sont testés ;
- [ ] `tsc --noEmit` et le lint passent sans erreur ni avertissement nouveau ;
- [ ] aucun code mort, `console.log` de debug ou `TODO` non signalé n'a été ajouté ;
- [ ] aucune règle métier n'est dupliquée.
- [ ] le numéro de version de `package.json` a été monté.

## À ne pas faire

- Réécrire de gros pans de code en une seule fois.
- Ajouter une abstraction, un design pattern ou une dépendance « pour plus tard ».
- Modifier ou supprimer un test pour le faire passer, sauf si le comportement attendu a changé à ma demande.
- Désactiver une règle du lint ou du compilateur pour contourner une erreur.
