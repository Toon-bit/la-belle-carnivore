# La Belle Carnivore

Web app (installable sur l'iPhone) pour gérer une collection de plantes carnivores :
collection, semis et pollinisations, tourbières, registre des cultivars ICPS et sauvegarde CSV / zip.
Les données restent sur le téléphone ; rien n'est envoyé sur internet.

Adresse : https://toon-bit.github.io/la-belle-carnivore/

L'app est écrite avec **Angular** (version 22), en TypeScript strict.

## Organisation

| Dossier / fichier | Contenu |
|---|---|
| `src/app/app.ts`, `app.html` | Le cadre de l'app (écran en cours, barre d'onglets, messages, visionneuse). Le plan détaillé est en tête de `app.ts`. |
| `src/app/app.routes.ts` | Quelle adresse (`#/plante/P012`…) affiche quel écran. |
| `src/app/ecrans/` | Un dossier par onglet (`collection`, `semis`, `tourbieres`, `registre`, `sauvegarde`, plus `pollinisations` pour le sous-menu Semis → Pollinisation), un composant par écran : un fichier `.ts` (ce que fait l'écran) et un fichier `.html` (ce qu'il affiche). |
| `src/app/partage/` | Morceaux réutilisés : barre du haut, bandeau de photos, visionneuse, miniatures, icônes… |
| `src/app/services/` | Données partagées par tous les écrans : fiches (`donnees`), photos, registre ICPS, navigation, messages, export / import (`sauvegarde`). |
| `src/app/modeles/` | Forme des données (`Plante`, `Semis`, `Tourbiere`, `Cultivar`, réglages…) : la compilation refuse tout code, y compris dans les `.html`, qui ne les respecte pas. |
| `src/app/outils/` | Réglages fixes (champs, colonnes CSV) et petites fonctions (textes, dates, CSV, zip). |
| `src/styles/` | Styles en SCSS : `style.scss` pour le commun, puis un fichier par onglet ; polices dans `fonts/`. |
| `public/` | Fichiers copiés tels quels : `sw.js` (hors connexion), `manifest.webmanifest`, `data/`, `icons/`. |
| `scripts/apres-compilation.mjs` | Après la compilation Angular : version et liste des fichiers hors connexion dans `dist/sw.js`. |
| `public/data/especes.json` | Espèces, sous-espèces, variétés et formes de Sarracenia (Registre → Espèces), d'après http://www.sarracenia.fr/. |
| `public/data/en-vente.json` | Cultivars de Sarracenia en vente sur les sites des pépinières (Registre → En vente) : nom ICPS, nom sur le site, site, taille, prix, disponibilité, lien. Relevé du 2 décembre 2026. |
| Journal des plantes | Observations datées de chaque plante (fleurs, urnes ou pièges, notes), sur sa fiche. Rangées à part (localStorage `lbc.journal.v1`) et exportées dans `journal.csv` du zip ; chaque ligne porte l'identifiant de sa plante (`plante` = P012…). Champs selon le genre : `src/app/outils/journal.ts`. |
| `docs/format-nouvelles-plantes.md` | Format du CSV « Nouvelles plantes » (onglet Sauvegarde). |
| `.github/workflows/publier.yml` | Compilation et mise en ligne automatiques à chaque envoi. |

Les données du téléphone (localStorage `lbc.*` et base de photos IndexedDB
`lbc-photos`) sont les mêmes qu'avant le passage à Angular : rien à refaire
après la mise à jour.

## Publier une nouvelle version

1. Modifier les fichiers de `src/` ou `public/`.
2. Changer le numéro `version` dans `package.json` (par exemple 3.0.0 → 3.0.1).
   C'est lui qui fait télécharger la mise à jour aux téléphones.
3. Envoyer les modifications sur la branche `main` : GitHub compile et met en ligne
   tout seul (onglet **Actions** du dépôt pour suivre).

## Compiler sur un ordinateur (facultatif)

Avec Node.js 22 installé : `npm ci` puis `npm start` (app de test sur
http://localhost:4200), ou `npm run build` pour produire `dist/`.
`npm run verifier` vérifie seulement les types.

`public/data/collection.json` est vide dans ce dépôt public : la collection
s'importe depuis l'onglet Sauvegarde.
