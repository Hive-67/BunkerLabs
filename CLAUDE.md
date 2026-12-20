# DESTINÉ : règles du projet

Ce fichier est lu au début de chaque session de travail sur la branche `hive-destiny`. Il dit comment le projet est fait et ce qu'il ne faut pas casser.

## D'abord

1. Ce projet vit dans le dépôt Hive-67/BunkerLabs, sur la branche **`hive-destiny`**. Lis `REGLES.md` sur la branche **`main`** et applique-le : il passe avant ce fichier.
2. Chaque envoi sur `hive-destiny` est un **lot**. Avant d'envoyer : ajoute le lot en haut du bloc `bl-lots` de `index.html` (numéro + 1, prénom, date, une phrase simple), garde les dix derniers. Message de l'envoi : `lot N · Prénom · ce qui change`.
3. Le **bandeau BunkerLabs** reste dans `index.html`, mais ne s'affiche qu'au menu de démarrage, en haut. Celui du bas est caché. C'est une décision de Hive pour ce jeu (20 décembre 2026) : ne le remets pas pendant le jeu, ne retire pas son code.
4. Jamais de clé, de mot de passe ni de jeton dans un fichier.
5. Après un envoi : une phrase sur ce qui a été poussé, le numéro de lot, et l'adresse https://hive-destiny--atelie-staff.netlify.app.

## Ce qu'est le jeu

Un jeu de fan gratuit, suite imaginée de *Stargate Universe*. Eli Wallace se réveille seul et amnésique dans le Destinée. Navigateur, téléphone d'abord, paysage. Three.js et Vite, site statique, pas de serveur.

- Tout le texte du jeu est en **français**. Phrases courtes.
- Ton : survie, mystère, solitude, avec un peu d'humour.
- Jeu de fan : pas de vente, pas de visage d'acteur, pas de logo ni d'image de la série. Les designs (porte, glyphes, vaisseau, interface) sont originaux et doivent le rester.
- Le code, les commentaires et les noms sont en français.

## Les règles du code

### L'histoire est dans les données

- `src/donnees/chapitre1.json` contient les étapes, les objectifs, les déclencheurs, les objets, les textes, les écrans.
- **Aucun texte d'histoire dans le code.** Pour changer une phrase, on change le JSON.
- Pour la V2 : ajoute `chapitre2.json` et charge-le dans `src/histoire/partie.js`. Ne réécris pas le gestionnaire.

Une étape :

```json
{ "id": "kino", "titre": "Le kino", "scene": "vaisseau", "depart": [x, z, cap],
  "debut": [["pensee", "..."]], "objectif": "...",
  "fin_si": ["interaction:kino:prendre"], "fin_cond": { "drapeau": "plan" },
  "fin": [], "acquis": { "drapeaux": [], "inventaire": [] } }
```

- `debut` et `fin` sont des scripts : des listes de commandes `["nom", argument, argument]`.
- `fin_si` : les événements qui terminent l'étape. Trois formes : `interaction:objet:action`, `zone:nom`, `evt:nom`.
- `deja` (facultatif) : une condition. Si elle est déjà vraie, l'étape se valide seule. À mettre quand le joueur peut faire en avance ce que l'étape demande.
- **Le joueur ne suit pas l'ordre.** Pour chaque action qui termine une étape, demande-toi : et s'il l'a faite trois étapes plus tôt ? Une action faite en avance doit quand même compter, ou être refusée avec une pensée d'Eli. Jamais de bouton qui ne fait rien.
- `acquis` : ce que le joueur a gagné à la fin de l'étape. **À tenir à jour** : le saut d'étape du mode debug et la reprise après un échec s'en servent.

Les commandes existantes (dans `Partie._commande`) : `pensee`, `pensee_hasard`, `attendre`, `son`, `musique`, `drapeau`, `retirer_drapeau`, `donner`, `cacher`, `competence`, `souvenir`, `equipage`, `ecran`, `cinematique`, `objectif`, `objectif_si`, `tuto`, `notif`, `jauge`, `evenement`, `script`, `minijeu`, `verifier`, `liste`, `compte`.

Les conditions (`si`) : `etape_min`, `etape_max`, `drapeau`, `sans`, `a`, `pas`, `competence`, `sans_competence`, `equipage_min`.

### Le monde lit l'état

- La scène ne garde pas son propre état d'histoire. Elle lit les drapeaux de la partie dans `appliquerEtat()` et se met dans le bon état.
- Si tu ajoutes un changement de décor, branche-le sur un drapeau dans `appliquerEtat()`. Sinon « Continuer » et le mode debug donneront un mauvais décor.

### Le plan du vaisseau est dans les données

- `src/donnees/vaisseau.json` : pièces (rectangles), portes, objets. Unités en mètres, x vers l'est, z vers le sud.
- Ajouter une salle : une pièce, une porte, des objets. Les murs, les lampes et la navigation se font tout seuls.
- Les portes de la V2 (infirmerie, observatoire, serres) existent déjà, verrouillées : il suffit de changer leur état et d'ajouter la pièce derrière.

### Performance : le téléphone d'abord

- Objectif : 60 images par seconde sur un téléphone récent, 30 au minimum sur un milieu de gamme.
- Ce qui se répète se dessine en **instancing**.
- L'éclairage fixe va dans la **carte de lumière** (`CarteLumiere`), pas dans des lumières en temps réel.
- **Une seule lumière avec ombres** par scène.
- Toute nouvelle matière du vaisseau passe par `brancher()` (`src/monde/materiaux.js`), sinon elle ne reçoit ni la carte de lumière ni la coupe des murs.
- Modèles : GLB compressé Meshopt, par `npm run modeles`. Textures : KTX2, 1024 pixels au plus dans la V1, 2048 au maximum, par `npm run textures`.
- Pas de nouvelle dépendance lourde sans raison. Le premier écran doit se charger en moins de 10 secondes en 4G.

### Licences

- Acceptées : **CC0**, et **CC-BY** avec crédit. Tout le reste est refusé.
- Chaque modèle, texture ou son ajouté va dans **CREDITS.md** : nom, auteur, licence, lien.
- Une source qui demande un compte ne se contourne pas : elle va dans **A-TELECHARGER.md**, pour Hive.
- Un seul style visuel : bronze sombre, laiton, lumières ambre et sarcelle. Un modèle d'un autre style est repeint ou refusé.

### Interface

- Boutons tactiles de 48 pixels au minimum.
- Les tailles sont en `em` et en unités de conteneur (`cqh`, `cqw`) : le jeu ne remplit pas toute la fenêtre, à cause du bandeau.
- Rien de provisoire visible par le joueur : pas de « TODO », pas de cube gris.

## Vérifier avant d'envoyer

```
npm run build      doit passer sans erreur
npm test           les 16 étapes, sans blocage et sans erreur dans la console
npm run captures   regarde les images de captures/ et corrige ce qui est moche
```

Le test passe par le mode debug pour les déplacements. Si tu ajoutes une étape, ajoute-la au test.

## Où sont les choses

| Besoin | Fichier |
| --- | --- |
| Changer un texte, un objectif, un objet | `src/donnees/chapitre1.json` |
| Changer le plan du vaisseau | `src/donnees/vaisseau.json` |
| Changer la planète | `src/donnees/planete.json`, `src/scenes/planete.js` |
| Changer l'intro | `src/donnees/intro.json` |
| Ajouter une commande de script | `src/histoire/partie.js` |
| Ajouter une cinématique | `_cine_nom()` dans `src/scenes/vaisseau.js` |
| Ajouter un objet fabriqué | `src/monde/accessoires.js` |
| Changer un son | `src/noyau/audio.js`, ou un fichier dans `public/audio/effets/` |
| Changer les couleurs de l'interface | `src/style.css` (variables en haut) |

## Pour la suite (V2)

Les idées sont dans RAPPORT.md. Les fichiers à récupérer par Hive sont dans A-TELECHARGER.md.
