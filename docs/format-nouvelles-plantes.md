# Format du CSV « Nouvelles plantes »

Onglet **Sauvegarde → Nouvelles plantes → Choisir un CSV de nouvelles plantes**.
Chaque ligne du fichier devient une **nouvelle** plante de la collection (P0xx
suivants). Rien n'est remplacé ni supprimé, et le bouton « Annuler » du message
qui suit l'import remet la collection comme avant.

## Le fichier

- Texte UTF-8 (avec ou sans BOM), séparateur **virgule** ou **point-virgule**
  (détecté tout seul), guillemets `"` autour des valeurs qui contiennent un
  séparateur ou un retour à la ligne (règles CSV habituelles, comme Excel ou Numbers).
- Première ligne : les noms de colonnes ci-dessous, en minuscules, dans n'importe
  quel ordre. Les colonnes inconnues sont ignorées ; seule `nom` est obligatoire.
- Les colonnes `id` et `photos` sont ignorées : l'identifiant est donné par l'app,
  et les photos s'ajoutent ensuite depuis la fiche.
- Une ligne sans `nom` est laissée de côté (le résumé le signale).
- Une plante **déjà présente** (même genre + nom, et même fournisseur ou même
  lien vendeur) est laissée de côté, pour qu'un fichier importé deux fois ne crée
  pas de doublons. Deux exemplaires du même cultivar chez deux fournisseurs
  différents sont bien ajoutés tous les deux.
- Une ligne avec `forme` = `graines` part dans l'onglet Semis (comme à l'import
  d'une sauvegarde).

## Colonnes (les mêmes que `collection.csv` de l'export)

| Colonne | Contenu | Exemple |
|---|---|---|
| `nom` | **obligatoire** : nom sans le genre ; cultivar entre apostrophes droites | `'Laughing Wizard'`, `leucophylla 'Black Sheer'` |
| `genre` | genre botanique | `Sarracenia` |
| `categorie` | `carnivore` ou `accompagnement` | `carnivore` |
| `groupe` | espèce ou groupe de rattachement (vide pour un hybride) | `leucophylla` |
| `forme` | `plant` ou `graines` | `plant` |
| `fournisseur` | nom du vendeur | `Carnivore de Sologne` |
| `canal` | `internet`, `portes ouvertes`, `don`… | `internet` |
| `date_acquisition` | mois d'achat, `AAAA-MM` | `2026-11` |
| `date_semis` | `AAAA-MM-JJ` (graines) | |
| `prix_eur` | prix payé, conservé dans l'export (pas affiché) | `23.90` |
| `icps_statut` | `enregistré`, `probable`, `à vérifier`, `non vérifié`, `non trouvé`, `non enregistré`, `sans objet` | `enregistré` |
| `icps_nom` | nom au registre ICPS, genre compris (fait le lien avec l'onglet Registre) | `Sarracenia 'Laughing Wizard'` |
| `icps_obtenteur`, `icps_annee`, `icps_remarque` | informations du registre | `M.Hutley`, `2014` |
| `emplacement` | `intérieur`, `extérieur`… | `extérieur` |
| `rusticite_c` | température minimale en °C (nombre) | `-20` |
| `origine_geo` | origine géographique | |
| `temperature` | plage de températures | `-20 à 40 °C` |
| `exposition`, `arrosage`, `substrat` | conseils de culture (texte libre) | |
| `url` | lien vers la page du vendeur | `https://…` |
| `titre_fiche` | titre de la page du vendeur | |
| `notes` | texte libre | |
| `infos_completees` | colonnes reprises de la page du vendeur, sous la forme `depuis la fiche fournisseur (JJ/MM/AAAA) : url, temperature, …` : sur la fiche, ces valeurs portent la mention « ❦ fournisseur » | |
| `a_verifier` | point à vérifier, affiché en haut de la fiche | |

Un exemple minimal est dans [`exemple-nouvelles-plantes.csv`](exemple-nouvelles-plantes.csv).
