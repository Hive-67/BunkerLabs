# Crédits

DESTINÉ est un jeu de fan gratuit. Il imagine une suite à la série *Stargate Universe*.

Stargate, Stargate Universe, le Destinée et leurs personnages appartiennent à leurs ayants droit (MGM / Amazon). Ce jeu n'est ni officiel, ni approuvé, ni vendu. Les personnages sont des modèles originaux : aucun visage d'acteur n'est utilisé.

## Modèles 3D

| Nom | Auteur | Licence | Lien | Utilisé pour |
| --- | --- | --- | --- | --- |
| Animated Men Pack (« Smooth Male LongSleeve ») | Quaternius | CC0 1.0 | https://quaternius.com/packs/animatedmen.html | Eli (recoloré, 6 animations gardées) |
| Space Station Kit | Kenney | CC0 1.0 | https://kenney.nl/assets/space-station-kit | Lits, sièges, conteneurs, tables, tuyaux (repeints) |
| Survival Kit | Kenney | CC0 1.0 | https://kenney.nl/assets/survival-kit | Caisses, barils, couchages, rochers de la planète (repeints) |
| Blaster Kit | Kenney | CC0 1.0 | https://kenney.nl/assets/blaster-kit | Armes et caisses de l'armurerie (repeintes) |
| Food Kit | Kenney | CC0 1.0 | https://kenney.nl/assets/food-kit | Bols, gobelets, assiettes du réfectoire (repeints) |

Les fichiers ont été pris sur deux copies publiques, elles aussi en CC0 :

- https://huggingface.co/datasets/codepawl/quaternius-glb
- https://huggingface.co/datasets/codepawl/kenney-glb

La liste exacte des modèles utilisés est dans `scripts/modeles.mjs`. La licence CC0 ne demande pas de crédit ; il est donné ici par politesse.

## Fabriqué par le jeu (aucune source externe)

- Le vaisseau : murs, sols, portes, pilastres, baie vitrée, rampe.
- La porte des étoiles, le kino, les caissons de stase, les pupitres, le distributeur, les réservoirs, le module des filtres.
- La galaxie, les étoiles, le Destinée vu de l'extérieur.
- La planète : dunes, ciel, plateforme de pierre.
- Les glyphes (une écriture inventée pour le jeu).
- Les silhouettes des souvenirs.

## Textures

Les quatre matières du jeu (sol, mur, sable, pierre) sont calculées par `scripts/textures.mjs`. Aucune image externe.

## Sons et musique

Tous les bruitages et les ambiances sont synthétisés par le jeu (`src/noyau/audio.js`). Aucun fichier externe.

La musique sera ajoutée plus tard par Hive (voir MUSIQUE.md). Ses crédits seront à noter ici.

## Images de l'intro

À générer par Hive (voir IMAGES.md). Leurs crédits seront à noter ici.

## Outils et bibliothèques

| Nom | Auteur | Licence | Lien |
| --- | --- | --- | --- |
| three.js | mrdoob et contributeurs | MIT | https://threejs.org |
| recast-navigation-js | Isaac Mason (portage de Recast, de Mikko Mononen) | MIT, zlib | https://github.com/isaac-mason/recast-navigation-js |
| Vite | Evan You et contributeurs | MIT | https://vite.dev |
| glTF Transform | Don McCurdy | MIT | https://gltf-transform.dev |
| meshoptimizer | Arseny Kapoulkine | MIT | https://meshoptimizer.org |
| ktx2-encoder (Basis Universal, de Binomial) | Hu Song | MIT, Apache 2.0 | https://github.com/gz65555/ktx2-encoder |
| sharp | Lovell Fuller | Apache 2.0 | https://sharp.pixelplumbing.com |
| Playwright | Microsoft | Apache 2.0 | https://playwright.dev |
| Police Exo 2 | Natanael Gama | SIL Open Font License 1.1 | https://fontsource.org/fonts/exo-2 |

## Réalisation

- Idée et direction : Hive (Quentin), BunkerLabs.
- Conception, code, décors, sons et textes : Claude (Anthropic), sur les instructions de Hive.
