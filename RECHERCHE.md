# Recherche avant de coder

20 décembre 2026. Ce fichier note ce qui a été étudié avant d'écrire le jeu : les jeux de référence, puis les modèles, textures et sons gratuits.

Une précision d'abord. Cette session de travail ne pouvait joindre que certains sites. Chaque information ci-dessous porte donc une marque :

- **[lu]** : lu sur la page elle-même, ou vérifié dans le fichier téléchargé.
- **[extrait]** : vu seulement dans un extrait de moteur de recherche. La page n'a pas pu être ouverte.

## 1. Les jeux de référence

Pour chaque jeu : ce que DESTINÉ reprend, et comment c'est fait avec Three.js.

### Les Sims 4 : la jouabilité

- **Ce qu'on reprend.** La vue de dessus en biais, la caméra libre, les murs qui se baissent devant le personnage, le déplacement au toucher, le menu d'actions en cercle autour d'un objet.
- **Ce que disent les sources.** Les Sims ont trois modes de murs : relevés, coupés (seuls les murs entre la caméra et le personnage se baissent), baissés [extrait]. Le menu en cercle est l'exemple le plus connu de « pie menu » : les choix sont gros, proches du doigt, et placés toujours au même endroit, ce qui permet de choisir de mémoire. Entre 3 et 12 choix au plus [lu, Wikipédia « Pie menu »].
- **Comment c'est fait ici.**
  - Les murs ne sont pas des objets qu'on cache un par un. Leur matière jette les pixels situés au-dessus d'une hauteur de coupe, et seulement du côté de la caméra par rapport à Eli. La coupe suit donc le personnage en continu, avec une pente douce, sans aucun calcul par mur. Le dos des faces est peint en noir pour que le mur tranché paraisse plein (`src/monde/materiaux.js`).
  - Les plafonds n'existent pas.
  - Le menu en cercle est en HTML, posé à l'endroit de l'objet à l'écran, avec des boutons de 64 pixels (`src/ui/hud.js`).
  - La caméra tourne autour d'Eli : pincer pour zoomer, tourner à deux doigts, glisser pour décaler la vue, un bouton pour recentrer (`src/scenes/exploration.js`).

### Dead Space : l'interface et l'angoisse par le son

- **Ce qu'on reprend.** L'idée que l'information fait partie du monde : le compte à rebours est aussi sur un compteur accroché au mur de la salle d'embarquement, les consoles affichent leurs glyphes, les voyants des portes disent leur état (sarcelle : ouverte ; éteint : sans courant ; rouge : condamnée).
- **Ce que disent les sources.** Dans Dead Space, tout l'affichage est dans le monde, en hologrammes ; la vie est sur le dos de la combinaison ; les menus ne mettent pas le jeu en pause. Le son monte selon la distance au danger [lu, Wikipédia « Dead Space (2008) »].
- **Comment c'est fait ici.** Les écrans et le compteur sont des textures dessinées par le jeu (canvas), rendues lumineuses par le bloom. Le compte à rebours continue pendant le mini-jeu du calcaire. Le volume de l'alarme dépend de la distance à la salle des stases.

### Alien: Isolation : l'ambiance

- **Ce qu'on reprend.** Un vaisseau « usé », bas en technologie, où l'on doute de chaque bruit. Les lumières qui grésillent. Les sons lointains qu'on ne voit pas.
- **Ce que disent les sources.** La règle d'art du jeu : ne rien construire qu'une équipe de film n'aurait pu fabriquer en 1979. Les écrans ont été enregistrés sur de vieilles cassettes pour être abîmés pour de vrai. L'ambiance sonore est volontairement ambiguë [lu, Wikipédia « Alien: Isolation »].
- **Comment c'est fait ici.**
  - L'ambiance joue au hasard des grincements, des chocs lointains et une ventilation qui tousse, à gauche ou à droite, à des hauteurs différentes (`src/noyau/audio.js`).
  - Une lampe sur cinq est morte, une sur cinq grésille. Avant le retour du courant, seules les lampes de secours sont allumées.
  - Les écrans des pupitres tremblent et sautent par instants.
  - Poussière en suspension, jets de vapeur, câbles au sol, panneaux tombés.

### Outer Wilds : l'exploration

- **Ce qu'on reprend.** La découverte comme seule récompense. Pas de combat. Ce qu'on apprend ouvre la suite.
- **Ce que disent les sources.** Dans Outer Wilds, apprendre est le seul retour que le joueur reçoit : pas d'amélioration, pas de clé. Le journal de bord range les découvertes et montre où il reste des indices [lu, Wikipédia « Outer Wilds »].
- **Comment c'est fait ici.** Chaque souvenir retrouvé débloque une compétence (le piratage, l'instinct de porte). Le Journal garde les souvenirs, qu'on peut revoir, et les objets de l'équipage, avec un compteur sur cinq. Sur la planète, rien ne dit où est le calcaire : il faut tester, se tromper, planter un fanion. Le vieux kino ensablé pose une question sans y répondre.

## 2. Les modèles 3D

### Ce qui a été comparé

| Pack | Auteur | Licence | État | Pourquoi |
| --- | --- | --- | --- | --- |
| Modular Sci-Fi MegaKit | Quaternius | CC0 [lu] | **Non récupéré** | Le téléchargement passe par une fenêtre d'achat itch.io, à faire à la main. Voir A-TELECHARGER.md. |
| Sci-Fi Essentials Kit | Quaternius | CC0 [lu] | **Non récupéré** | Idem. |
| Universal Base Characters | Quaternius | CC0 [lu] | **Non récupéré** | Idem. |
| Universal Animation Library 1 et 2 | Quaternius | CC0 [lu] | **Non récupéré** | Idem. |
| Animated Men Pack | Quaternius | CC0 [lu] | **Retenu** pour Eli | Homme adulte, 8 400 triangles, douze animations dont marcher, courir, tomber à genoux. |
| Cyberpunk Game Kit | Quaternius | CC0 [lu] | Écarté | Le personnage est un robot à veste jaune. Les accessoires sont des néons de rue. |
| Space Station Kit (90 modèles) | Kenney | CC0 [lu] | **Retenu** | Lits, sièges, consoles, conteneurs, tables : tout l'ameublement d'un vaisseau. |
| Survival Kit (80) | Kenney | CC0 [lu] | **Retenu** | Caisses, barils, rochers pour la planète. |
| Blaster Kit (40) | Kenney | CC0 [lu] | **Retenu** | Armes et caisses de l'armurerie. |
| Food Kit | Kenney | CC0 [lu] | **Retenu** (7 modèles) | Bols et gobelets du réfectoire. |
| Modular Space Kit (40) | Kenney | CC0 [lu] | Écarté | Des couloirs tout faits, mais blancs et arrondis : le style d'une station neuve, pas d'un vaisseau à l'abandon. |
| Space Kit (150) | Kenney | CC0 [lu] | Écarté | Fusées et bases lunaires en style jouet. |
| Mini Characters, Blocky Characters | Kenney | CC0 [lu] | Écartés | Personnages à grosse tête, trop enfantins pour le ton du jeu. |

Les packs Kenney et les anciens packs Quaternius ont été récupérés sur deux copies publiques hébergées par Hugging Face (`codepawl/kenney-glb` et `codepawl/quaternius-glb`), toutes deux marquées CC0 et renvoyant aux pages d'origine. Le site kenney.nl lui-même refuse les téléchargements automatiques.

La comparaison a été faite sur des planches d'images (les vignettes des packs, puis un rendu des modèles retenus). Elles ne sont pas gardées dans le dépôt.

### Le choix, et pourquoi

Les meilleurs packs de la liste de départ (le MegaKit et les personnages « Universal » de Quaternius) n'ont pas pu être téléchargés : le site était injoignable pendant la fabrication, puis, une fois autorisé, il s'est avéré que le téléchargement passe par une fenêtre d'achat itch.io à valider à la main. Plutôt que d'attendre, le jeu est construit ainsi :

1. **Les murs, les sols, les portes, la porte des étoiles, les caissons, les pupitres, le kino, la planète et la galaxie sont fabriqués par le jeu.** Aucun modèle externe. Cela donne un seul style, et la coupe des murs façon Sims est simple à faire sur une géométrie qu'on maîtrise.
2. **L'ameublement vient de Kenney, repeint.** Les modèles Kenney utilisent une palette de couleurs claires (blanc, jaune vif). Le script `scripts/modeles.mjs` remplace cette palette par celle du vaisseau : bronze sombre, laiton, rouille, sarcelle. Les formes restent, le style jouet disparaît.
3. **Eli vient de Quaternius, recoloré** : combinaison gris-vert usée, cheveux bruns sans gris.

**Un seul style visuel** : métal bronze sombre, lumières ambre et sarcelle, le tout éclairé de façon sombre et contrastée. Les modèles des kits et les objets fabriqués partagent les mêmes matières et le même éclairage.

Quand les packs de A-TELECHARGER.md seront disponibles, les murs et le personnage pourront être remplacés sans toucher à l'histoire : tout passe par `src/monde/architecture.js`, `src/monde/accessoires.js` et `src/monde/joueur.js`.

## 3. Les textures

Poly Haven et ambientCG étaient injoignables. Candidats repérés pour plus tard [extrait] : `aerial_beach_01` et `sand_03` pour le sable, `metal_plate` et `rusty_metal_sheet` pour le métal, `goegap` pour un ciel de désert.

En attendant, **les quatre matières du jeu sont calculées par un script** (`scripts/textures.mjs`) : sol et murs du vaisseau, sable ridé par le vent, pierre taillée. Chaque matière a sa couleur, son relief et sa rugosité, se répète sans couture, et est compressée en KTX2. Aucune licence à gérer.

## 4. Les sons

Kenney (packs « Sci-fi Sounds », « Interface Sounds », « Impact Sounds ») : le site refuse les téléchargements automatiques. Freesound : une liste de sons CC0 a été vérifiée page par page [lu], mais le téléchargement des fichiers d'origine demande un compte. La liste est dans A-TELECHARGER.md.

En attendant, **tous les bruitages sont synthétisés par le jeu** (`src/noyau/audio.js`) : alarme, portes, porte des étoiles, pas, souffle du vaisseau, vent du désert, pétillement. Un fichier déposé plus tard dans `public/audio/effets/` remplace le son synthétisé du même nom, sans toucher au code.

## 5. Les outils

| Outil | Version | Rôle |
| --- | --- | --- |
| three.js | 0.187 | Rendu 3D. Le ton AgX, le chargeur KTX2 et le décodeur Meshopt sont fournis avec [lu]. |
| Vite | 8.4 | Construction du site. |
| recast-navigation | 0.44 | Maillage de navigation et recherche de chemin. |
| glTF Transform | 4.5 | Compression Meshopt des modèles (script). |
| ktx2-encoder | 0.6 | Compression KTX2 des textures (script). |

WebGL plutôt que WebGPU : c'est ce qui marche aujourd'hui sur tous les téléphones.
