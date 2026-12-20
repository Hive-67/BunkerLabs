# À télécharger par Hive

Ces fichiers n'ont pas pu être récupérés pendant la fabrication de la V1. Rien n'a été contourné : chaque source est notée ici avec son lien et la raison.

Le jeu fonctionne sans eux. Ils servent à l'embellir.

## 1. Modèles 3D : les packs Quaternius récents

**Raison.** Le site quaternius.com n'était pas joignable depuis la session de travail, et ses téléchargements passent par itch.io ou Google Drive, injoignables aussi. D'après les pages vues en extrait, tous ces packs sont en CC0 et la version « Standard » est gratuite (prix libre, 0 accepté).

| Pack | Lien | Ce qu'il apporterait |
| --- | --- | --- |
| Modular Sci-Fi MegaKit | https://quaternius.com/packs/modularscifimegakit.html (ou https://quaternius.itch.io/modular-sci-fi-megakit) | Des murs, sols et portes modulaires, pour remplacer ou enrichir ceux que le jeu fabrique. |
| Sci-Fi Essentials Kit | https://quaternius.com/packs/scifiessentialskit.html | Écrans animés, caisses, accessoires. |
| Universal Base Characters | https://quaternius.com/packs/universalbasecharacters.html | Un Eli plus détaillé (environ 13 000 triangles). |
| Universal Animation Library 1 et 2 | https://quaternius.com/packs/universalanimationlibrary.html et https://quaternius.com/packs/universalanimationlibrary2.html | Plus de 120 animations : s'accroupir, pousser, s'asseoir, tousser... |

**Où les mettre.** Dépose les archives dans un dossier `sources/` à la racine, puis demande à Claude de les intégrer. Les points d'entrée sont `scripts/modeles.mjs`, `src/monde/joueur.js` (Eli) et `src/monde/accessoires.js` (objets).

**À vérifier avant.** Que la page de chaque pack indique bien CC0, et que l'archive gratuite contient des fichiers glTF ou GLB.

## 2. Sons

**Raison.** Kenney : le site refuse les téléchargements automatiques (il faut cliquer dans un navigateur). Freesound : le téléchargement des fichiers d'origine demande un compte.

En attendant, le jeu synthétise tous ses sons.

### Kenney (CC0, pas de compte, clic dans un navigateur)

- Sci-fi Sounds (70 sons) : https://kenney.nl/assets/sci-fi-sounds
- Interface Sounds (100 sons) : https://kenney.nl/assets/interface-sounds
- Impact Sounds (130 sons) : https://kenney.nl/assets/impact-sounds

### Freesound (CC0 vérifié sur chaque page le 20 décembre 2026, compte demandé)

| Pour | Son | Auteur | Lien |
| --- | --- | --- | --- |
| Alarme | Red Alert Klaxon #3 | Kinoton | https://freesound.org/people/Kinoton/sounds/420650/ |
| Porte lourde | G31-45 Very Heavy Metal Sliding Door | craigsmith | https://freesound.org/people/craigsmith/sounds/438483/ |
| Porte | Sci-Fi Doors, Airlock | RyanKingArt | https://freesound.org/people/RyanKingArt/sounds/607265/ |
| Pas sur métal | FOLEY Footsteps Metal 001 | conleec | https://freesound.org/people/conleec/sounds/148462/ |
| Souffle du vaisseau | Derelict Spaceship Engine, Rustbound Reactor 02 (Loop) | TommasoMotteran | https://freesound.org/people/TommasoMotteran/sounds/851916/ |
| Vent du désert | Looping Gentle Wind Ambience on an Open Desert Plain | dhallcomposer | https://freesound.org/people/dhallcomposer/sounds/697217/ |
| Grincement | Metallic Groan | hinchinbrook | https://freesound.org/people/hinchinbrook/sounds/496836/ |
| Vapeur | Steam | sniperous | https://freesound.org/people/sniperous/sounds/365071/ |
| Pétillement | Effervescent Tablet 01 | unfa | https://freesound.org/people/unfa/sounds/177469/ |
| Ventre qui gargouille | stomach growl PiSh 01 | XxBirdoxX | https://freesound.org/people/XxBirdoxX/sounds/52293/ |
| Ouverture de la porte des étoiles | Black Portal, Dark Dimension Rift | LilMati | https://freesound.org/people/LilMati/sounds/657653/ |

Ces sons n'ont pas été écoutés : seuls le titre, la durée et la licence ont été lus.

**Où les mettre.** Convertis-les en `.ogg` ou `.mp3`, dépose-les dans `public/audio/effets/`, et indique-les dans `public/audio/effets/manifeste.json`. Par exemple :

```json
{ "alarme": "alarme.ogg", "porte_lourde": "porte-lourde.ogg", "vent": "vent.ogg" }
```

Les noms à gauche sont ceux des recettes dans `src/noyau/audio.js` (`alarme`, `porte_ouvre`, `porte_ferme`, `porte_lourde`, `pas_metal`, `pas_sable`, `bourdon`, `vent`, `grincement`, `vapeur`, `petillement`, `gargouillis`, `vortex`...). Un son listé remplace le son synthétisé. Pense à ajouter l'auteur dans CREDITS.md.

## 3. Textures et ciels (facultatif)

**Raison.** polyhaven.com et ambientcg.com n'étaient pas joignables. Tout y est en CC0, sans compte.

- Sable : https://polyhaven.com/a/aerial_beach_01 et https://polyhaven.com/a/sand_03
- Métal usé : https://polyhaven.com/a/metal_plate et https://polyhaven.com/a/rusty_metal_sheet
- Ciel de désert : https://polyhaven.com/a/goegap

Ces pages n'ont pas été ouvertes : à regarder avant de choisir. Les textures actuelles sont calculées par `scripts/textures.mjs`.

## 4. Images de l'intro et musique

Ce n'est pas un téléchargement mais une fabrication : voir IMAGES.md (13 images) et MUSIQUE.md (4 morceaux).
