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
| `src/app/core/` | Services uniques de l'app : fiches (`donnees`), photos, registre ICPS, navigation, messages. Aussi la forme des données (`modeles/` : `Plante`, `Semis`, `Tourbiere`, `Cultivar`, réglages… ; la compilation refuse tout code, y compris dans les `.html`, qui ne les respecte pas) et les réglages fixes (`constantes.ts` : champs, colonnes CSV). |
| `src/app/shared/` | Morceaux réutilisés par plusieurs onglets : barre du haut, bandeau de photos, visionneuse, miniatures, icônes… et petites fonctions (textes, dates, fiches, règle « je l'ai »). |
| `src/app/collection/`, `semis/`, `tourbieres/`, `registre/`, `sauvegarde/` | Un dossier par onglet (les pollinisations sont dans `semis/`), avec un dossier par composant (écran ou morceau d'écran, comme `collection/journal-plante/`) : un fichier `.ts` (ce que fait l'écran) et un fichier `.html` (ce qu'il affiche). Le `shared/` de chaque onglet contient ce que ses écrans partagent (ex. `sauvegarde/shared/` : export / import, CSV, zip). Organisation suivant le guide de style Angular (voir `CLAUDE.md`). |
| `src/styles/` | Styles en SCSS : `style.scss` pour le commun, puis un fichier par onglet ; polices dans `fonts/`. |
| `public/` | Fichiers copiés tels quels : `sw.js` (hors connexion), `manifest.webmanifest`, `data/`, `icons/`. |
| `scripts/apres-compilation.mjs` | Après la compilation Angular : version, date du relevé des offres et liste des fichiers hors connexion dans `dist/sw.js`. |
| `scripts/releve-en-vente.mjs` | Relevé mensuel des offres « En vente » (voir plus bas) ; `scripts/releve/sites.mjs` lit chaque site, `scripts/releve/rapprochement.mjs` applique les règles de rapprochement avec l'ICPS. |
| `public/data/especes.json` | Espèces, sous-espèces, variétés et formes de Sarracenia (Registre → Espèces), d'après http://www.sarracenia.fr/. |
| `public/data/en-vente.json` | Cultivars de Sarracenia en vente sur les sites des pépinières (Registre → En vente) : nom ICPS, nom sur le site, site, taille, prix, disponibilité, lien. Relevé automatique chaque mois (voir plus bas). |
| Journal des plantes | Observations datées de chaque plante (fleurs, urnes ou pièges, notes), sur sa fiche. Rangées à part (localStorage `lbc.journal.v1`) et exportées dans `journal.csv` du zip ; chaque ligne porte l'identifiant de sa plante (`plante` = P012…). Champs selon le genre : `src/app/collection/shared/journal.ts`. |
| `docs/format-nouvelles-plantes.md` | Format du CSV « Nouvelles plantes » (onglet Sauvegarde). |
| `.github/workflows/publier.yml` | Compilation et mise en ligne automatiques à chaque envoi. |
| `.github/workflows/releve-en-vente.yml` | Relevé des offres en vente le 1er de chaque mois, puis publication. |

Les données du téléphone (localStorage `lbc.*` et base de photos IndexedDB
`lbc-photos`) sont les mêmes qu'avant le passage à Angular : rien à refaire
après la mise à jour.

## Publier une nouvelle version

1. Modifier les fichiers de `src/` ou `public/`.
2. Changer le numéro `version` dans `package.json` (par exemple 3.0.0 → 3.0.1).
   C'est lui qui fait télécharger la mise à jour aux téléphones.
3. Envoyer les modifications sur la branche `main` : GitHub compile et met en ligne
   tout seul (onglet **Actions** du dépôt pour suivre).

## Relevé mensuel des offres en vente

Le 1er de chaque mois, GitHub lance `node scripts/releve-en-vente.mjs` (bouton
**Run workflow** de « Relevé des offres en vente », onglet **Actions**, pour le lancer
à la main). C'est un programme ordinaire, sans IA, qui suit toujours les mêmes règles :

1. il lit les Sarracenia de chaque pépinière : Carnivore de Sologne et Carniflore
   (boutiques Shopify, `products.json`), Les Dents de la Terre (WooCommerce, API publique),
   Plantecarnivore33 (Wix, plan du site puis fiche de chaque produit) et Cédric Carnivores
   (PrestaShop, liste de la catégorie puis chaque taille des cultivars retenus) ;
2. il garde un produit seulement si son nom correspond à un cultivar enregistré à l'ICPS
   (`public/data/registre.json`) : ni croisement, ni semis ou graines, ni OP, ni description
   de forme (« 'Giant' »), ni homonyme d'une autre espèce (« leucophylla 'Burgundy' »),
   ni nom absent du registre ;
3. il réécrit `public/data/en-vente.json` (avec, dans `sites`, la date du dernier relevé
   réussi de chaque site), l'enregistre sur `main` s'il a changé et lance la publication.

Si un site est en panne ou a changé de présentation (aucune offre trouvée alors qu'il
en avait), ses offres du relevé précédent sont gardées et le journal de la tâche le signale.
Le nom du cache hors connexion contient la date du relevé : les téléphones reçoivent les
nouvelles offres sans changer la version.

## Compiler sur un ordinateur (facultatif)

Avec Node.js 22 installé : `npm ci` puis `npm start` (app de test sur
http://localhost:4200), ou `npm run build` pour produire `dist/`.
`npm run verifier` vérifie seulement les types.

`public/data/collection.json` est vide dans ce dépôt public : la collection
s'importe depuis l'onglet Sauvegarde.
