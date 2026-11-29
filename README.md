# La Belle Carnivore

Web app (installable sur l'iPhone) pour gérer une collection de plantes carnivores :
collection, semis, tourbières, registre des cultivars ICPS et sauvegarde CSV / zip.
Les données restent sur le téléphone ; rien n'est envoyé sur internet.

Adresse : https://toon-bit.github.io/la-belle-carnivore/

## Organisation

| Dossier / fichier | Contenu |
|---|---|
| `src/ts/` | Scripts en TypeScript, un fichier par onglet (`collection.ts`, `semis.ts`, `tourbieres.ts`, `registre.ts`, `sauvegarde.ts`) plus le commun (`commun.ts`, `navigation.ts`, `photos.ts`, `demarrage.ts`). `modeles/` décrit la forme des données (`Plante`, `Semis`, `Tourbiere`, `Cultivar`, réglages…) : le typage est strict, la compilation échoue si le code ne respecte pas ces modèles. Le plan détaillé est en tête de `commun.ts`. |
| `src/scss/` | Styles en SCSS : `style.scss` pour le commun, puis un fichier par onglet. |
| `public/` | Fichiers copiés tels quels : `index.html`, `sw.js` (hors connexion), `manifest.webmanifest`, `data/`, `fonts/`, `icons/`. |
| `scripts/build.mjs` | Compilation : produit le dossier `dist/` mis en ligne. |
| `.github/workflows/publier.yml` | Compilation et mise en ligne automatiques à chaque envoi. |

## Publier une nouvelle version

1. Modifier les fichiers de `src/` ou `public/`.
2. Changer le numéro `version` dans `package.json` (par exemple 2.0.0 → 2.0.1).
   C'est lui qui fait télécharger la mise à jour aux téléphones.
3. Envoyer les modifications sur la branche `main` : GitHub compile et met en ligne
   tout seul (onglet **Actions** du dépôt pour suivre).

La version, le nom du cache hors connexion et la liste des fichiers à garder
hors connexion sont écrits automatiquement à la compilation.

## Compiler sur un ordinateur (facultatif)

Avec Node.js installé : `npm ci` puis `npm run build`, et ouvrir `dist/` avec un
petit serveur (`python3 -m http.server` dans `dist/`). `npm run verifier` vérifie
seulement les types TypeScript.

`public/data/collection.json` est vide dans ce dépôt public : la collection
s'importe depuis l'onglet Sauvegarde.
