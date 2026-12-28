# DESTINÉ : règles du projet

Ce fichier est lu au début de chaque session de travail sur la branche `hive-destine`. Il dit comment le projet est fait et ce qu'il ne faut pas casser.

## D'abord

1. Ce projet vit dans le dépôt Hive-67/BunkerLabs, sur la branche **`hive-destine`**. Lis `REGLES.md` sur la branche **`main`** et applique-le : il passe avant ce fichier.
2. Chaque envoi sur `hive-destine` est un **lot**. Avant d'envoyer : ajoute le lot en haut du bloc `bl-lots` de `index.html` (numéro + 1, prénom, date, une phrase simple), garde les dix derniers. Message de l'envoi : `lot N · Prénom · ce qui change`.
3. Le **bandeau BunkerLabs** reste dans `index.html`, mais ne s'affiche qu'au menu de démarrage, en haut. Celui du bas est caché. C'est une décision de Hive pour ce jeu (20 décembre 2026) : ne le remets pas pendant le jeu, ne retire pas son code.
4. Jamais de clé, de mot de passe ni de jeton dans un fichier.
5. Après un envoi : une phrase sur ce qui a été poussé, le numéro de lot, et l'adresse https://hive-destine--atelie-staff.netlify.app.

## Ce qu'est le jeu

Un jeu de fan gratuit, suite imaginée de *Stargate Universe*. Eli Wallace se réveille seul et amnésique dans le Destinée. Navigateur, téléphone d'abord, paysage. Three.js et Vite, site statique, pas de serveur.

- Tout le texte du jeu est en **français**. Phrases courtes.
- Ton : survie, mystère, solitude, avec un peu d'humour.
- Jeu de fan : pas de vente, pas de visage d'acteur, pas de logo ni d'image de la série. Hive veut une porte très proche de celle de la série (décision 49) : c'est permis, mais les dessins des glyphes restent les nôtres et aucun fichier de la série n'entre dans le dépôt.
- Le code, les commentaires et les noms sont en français.

## Les règles du code

### L'histoire est dans les données

- `src/donnees/chapitre1.json` (étapes 1 à 16) et `chapitre2.json` (17 à 28) contiennent les étapes, les objectifs, les déclencheurs, les objets, les textes, les écrans.
- **Aucun texte d'histoire dans le code.** Pour changer une phrase, on change le JSON.
- Les deux chapitres sont fusionnés dans `reunir()` (`src/histoire/partie.js`). Une action du chapitre 2 qui porte le même id passe avant celle du chapitre 1.
- Deux personnages : `perso` dans une étape dit qui on dirige, le drapeau `duo` permet d'en changer (touche C ou bouton). `["dit", "chloe", "..."]` fait parler quelqu'un.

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
- `repere` (facultatif) : l'objet vers lequel pointe la flèche de l'objectif. Un nom, ou une liste `[{ "si": {…}, "vers": "objet" }]` : la première condition vraie gagne.
- `acquis` : ce que le joueur a gagné à la fin de l'étape. **À tenir à jour** : le saut d'étape du mode debug et la reprise après un échec s'en servent.

Les commandes existantes (dans `Partie._commande`) : `pensee`, `pensee_hasard`, `attendre`, `son`, `musique`, `drapeau`, `retirer_drapeau`, `donner`, `cacher`, `competence`, `souvenir`, `equipage`, `ecran`, `cinematique`, `objectif`, `objectif_si`, `tuto`, `notif`, `jauge`, `evenement`, `script`, `minijeu`, `verifier`, `liste`, `compte`.

Les conditions (`si`) : `etape_min`, `etape_max`, `drapeau`, `sans`, `a`, `pas`, `competence`, `sans_competence`, `equipage_min`.

### Le monde lit l'état

- La scène ne garde pas son propre état d'histoire. Elle lit les drapeaux de la partie dans `appliquerEtat()` et se met dans le bon état.
- Si tu ajoutes un changement de décor, branche-le sur un drapeau dans `appliquerEtat()`. Sinon « Continuer » et le mode debug donneront un mauvais décor.

### Le plan du vaisseau est dans les données

- `src/donnees/vaisseau.json` : pièces (rectangles), portes, objets. Unités en mètres, x vers l'est, z vers le sud.
- Ajouter une salle : une pièce, une porte, des objets. Les murs, les lampes et la navigation se font tout seuls.
- Un objet posé sur un meuble a un `y` : le dessus du meuble (table 0,813 m, caisse 0,436 m). `tombe` dit où il finit quand le vaisseau tremble. `npm test` vérifie que chaque objet surélevé touche vraiment son support.
- Un `k:nom` dans le plan pose l'objet `nom` du kit Blender. **Après avoir déplacé une pièce, une lampe ou un meuble, refais la lumière** (voir « Blender »).
- Les grandes formes se demandent dans la pièce : `voute` (couloir), `colonnes` (leurs z), `galerie`, `pylones` (leurs x), `verriere` (son rectangle). `projecteurs` ajoute des lumières calculées, sans objet visible.

### La vue : à la première personne

- On voit par les yeux du personnage dirigé (`src/monde/regard.js`). **Son corps ne se voit jamais**, même en cinématique : `_majCamera()` le cache.
- Une cinématique se filme à hauteur d'yeux, avec `_yeux(x, z, cap)` et `_tourner(vers)` dans `src/scenes/vaisseau.js`. Pas de caméra au-dessus des murs : il y a des plafonds.
- Tout se voit de près. Les murs et les plafonds sont des panneaux modelés (`scripts/blender/relief.py`), posés par `architecture.js`. Sur un mur, le relief reste sous 2 cm entre 1,15 m et 2,55 m : c'est là que se posent lampes et écrans.
- Les reflets viennent d'une photo de la salle, prise en entrant (`src/monde/reflets.js`).

### Performance : le téléphone d'abord

- Objectif : 60 images par seconde sur un téléphone récent, 30 au minimum sur un milieu de gamme.
- Ce qui se répète se dessine en **instancing**.
- L'éclairage fixe est **calculé par Blender** (`CarteLumiere`), pas fait de lumières en temps réel : `lumiere-*.webp` pour le sol vu de dessus, `volume-*.webp` pour tout le reste, une mesure tous les 50 cm avec la direction d'où vient la lumière. Les lignes de lumière du décor y sont aussi (`lueurs` dans `architecture.js`).
- **Une seule lumière avec ombres** par scène.
- Toute nouvelle matière du vaisseau passe par `brancher()` (`src/monde/materiaux.js`), sinon elle ne reçoit pas la lumière du vaisseau et reste noire. Les personnages y passent aussi.
- Modèles : GLB compressé Meshopt, par `scripts/kit.mjs`. Un objet du kit = un seul appel de dessin : métal, rugosité et lueur sont rangés dans les sommets. Textures : KTX2, 2048 pixels au maximum.
- **Tout fichier de `public/` se demande avec son empreinte** (`src/noyau/adresses.js`) : `gestionnaire` pour un chargeur de Three.js, `adresse()` pour le reste. Sinon un téléphone garde l'ancien fichier une journée et le jeu ne démarre plus après une mise à jour.
- Pas de nouvelle dépendance lourde sans raison. Le premier écran doit se charger en moins de 10 secondes en 4G.

### Licences

- Acceptées : **CC0**, et **CC-BY** avec crédit. Tout le reste est refusé.
- Chaque modèle, texture ou son ajouté va dans **CREDITS.md** : nom, auteur, licence, lien.
- Une source qui demande un compte ne se contourne pas : elle va dans **A-TELECHARGER.md**, pour Hive.
- Un seul style visuel : acier sombre et froid, un peu de laiton, lampes chaudes, lumières froides près de la porte des étoiles, écrans sarcelle. Un modèle d'un autre style est repeint ou refusé.

### Interface

- Boutons tactiles de 48 pixels au minimum.
- Le numéro d'un doigt peut être **0** : on teste `=== null`, jamais « faux ». Tout l'écran sert à regarder, même un geste qui part d'un bouton (`traverser()` dans `src/noyau/entrees.js`).
- Les tailles sont en `em` et en unités de conteneur (`cqh`, `cqw`) : le jeu ne remplit pas toute la fenêtre, à cause du bandeau.
- Rien de provisoire visible par le joueur : pas de « TODO », pas de cube gris.

## Vérifier avant d'envoyer

```
npm run build      doit passer sans erreur
npm test           les 28 étapes, sans blocage et sans erreur dans la console
npm run captures   regarde les images de captures/ et corrige ce qui est moche
```

Avec une carte graphique, `GPU=1 npm test` va beaucoup plus vite (quatre tests à la fois).

Le test passe par le mode debug pour les déplacements. Si tu ajoutes une étape, ajoute-la au test.

## Blender

Tout le décor est modelé par des scripts, avec Blender 5.3 : pas de fichier `.blend` à garder. Lancer : `blender -b -P scripts/blender/<script>.py -- <arguments>`. L'usage exact est en tête de chaque script.

| Pour refaire | Script | Puis |
| --- | --- | --- |
| Les objets et le décor (avec `relief.py`, `salles.py`, `porte.py`, `ruines.py`) | `kit.py` | `node scripts/kit.mjs <kit.glb>` |
| Eli, Chloé | `personnages.py` (part du fichier de `npm run modeles`) | `node scripts/kit.mjs <x.glb> eli.glb` |
| Le Destinée vu de l'extérieur | `destinee.py` | `node scripts/kit.mjs <x.glb> destinee.glb` |
| Les matières du sol et des murs | `surfaces.py` | `node scripts/surfaces.mjs <dossier>` |
| Les lumières et les ombres | `node scripts/lumiere.mjs export <dossier>`, puis `lumiere.py` pour chaque mode | `node scripts/lumiere.mjs ranger <dossier>` |
| Le film d'ouverture | `film.py`, un plan à la fois | copier dans `public/videos/intro/` |

## Où sont les choses

| Besoin | Fichier |
| --- | --- |
| Changer un texte, un objectif, un objet | `src/donnees/chapitre1.json`, `chapitre2.json` |
| Changer le plan du vaisseau | `src/donnees/vaisseau.json` |
| Changer la planète | `src/donnees/planete.json`, `src/scenes/planete.js` |
| Changer l'intro | `src/donnees/intro.json` (textes, sons), `scripts/blender/film.py` (images) |
| Ajouter une commande de script | `src/histoire/partie.js` |
| Ajouter une cinématique | `_cine_nom()` dans `src/scenes/vaisseau.js` |
| Ajouter un objet | `scripts/blender/kit.py`, puis `src/monde/accessoires.js` s'il bouge ou s'allume |
| Changer la porte des étoiles | `scripts/blender/porte.py` (forme), `src/monde/porte-etoiles.js` (séquence, verrous), `src/monde/porte-eau.js` (eau et jaillissement) |
| Changer la télécommande du kino | `planete.telecommande` dans `src/donnees/chapitre1.json` (textes, adresses), `src/ui/telecommande.js` (boîtier), `telecommande()` dans `src/scenes/planete.js` (mise en scène) |
| Changer un mini-jeu | `src/minijeux/` |
| Changer un son | `src/noyau/audio.js`, ou un fichier dans `public/audio/effets/` |
| Changer les couleurs de l'interface | `src/style.css` (variables en haut) |

## Pour la suite

Les idées sont dans RAPPORT.md. Les fichiers à récupérer par Hive sont dans A-TELECHARGER.md.
