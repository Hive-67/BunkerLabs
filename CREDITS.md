# Crédits

DESTINÉ est un jeu de fan gratuit. Il imagine une suite à la série *Stargate Universe*.

Stargate, Stargate Universe, le Destinée et leurs personnages appartiennent à leurs ayants droit (MGM / Amazon). Ce jeu n'est ni officiel, ni approuvé, ni vendu. Les personnages sont des modèles originaux : aucun visage d'acteur n'est utilisé.

## Modèles 3D

| Nom | Auteur | Licence | Lien | Utilisé pour |
| --- | --- | --- | --- | --- |
| Animated Men Pack (« Smooth Male LongSleeve ») | Quaternius | CC0 1.0 | https://quaternius.com/packs/animatedmen.html | Corps et animations d'origine d'Eli, de Chloé et de l'équipage (remodelés et habillés dans Blender) |

Le fichier a été pris sur une copie publique, elle aussi en CC0 :

- https://huggingface.co/datasets/codepawl/quaternius-glb

La licence CC0 ne demande pas de crédit ; il est donné ici par politesse.

## Fabriqué pour le jeu (aucune source externe)

- Modelé dans Blender par des scripts (`scripts/blender/`) : murs, sols, portes, pilastres, mobilier, consoles, caissons de stase, porte des étoiles, rochers, le Destinée vu de l'extérieur, les vêtements et les cheveux des personnages.
- L'intro : dix-sept plans rendus dans Blender (`scripts/blender/film.py`). Des silhouettes seulement, aucun visage d'acteur.
- Les lumières et les ombres du vaisseau, précalculées dans Blender.
- Tous les bruits de la porte des étoiles sont fabriqués par le code du jeu (`src/noyau/audio.js`). Aucun enregistrement de la série.

Fabriqué par le code du jeu :

- L'assemblage du vaisseau, la baie vitrée, la rampe, l'eau de la porte.
- La galaxie, les étoiles, la surface de l'étoile.
- La planète : dunes, ciel, plateforme de pierre.
- Les glyphes (une écriture inventée pour le jeu).
- Les silhouettes des souvenirs.

## Textures

Le sol, le mur et l'usure du vaisseau sont fabriqués dans Blender (`scripts/blender/surfaces.py`). Le sable, la pierre et la roche sont calculés par `scripts/textures.mjs`. Aucune image externe.

## Sons et musique

Tous les bruitages et les ambiances sont synthétisés par le jeu (`src/noyau/audio.js`). Aucun fichier externe.

La musique sera ajoutée plus tard par Hive (voir MUSIQUE.md). Ses crédits seront à noter ici.

## Images de l'intro

Tirées des plans du film. Aucune source externe.

## Outils et bibliothèques

| Nom | Auteur | Licence | Lien |
| --- | --- | --- | --- |
| three.js | mrdoob et contributeurs | MIT | https://threejs.org |
| recast-navigation-js | Isaac Mason (portage de Recast, de Mikko Mononen) | MIT, zlib | https://github.com/isaac-mason/recast-navigation-js |
| Blender | Blender Foundation | GPL (l'outil ; ce qu'on fait avec est libre) | https://www.blender.org |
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
