# Décisions

Le prompt demandait de ne poser aucune question et de noter ici chaque choix. Les voici, avec la raison.

## Le projet

1. **Le jeu vit sur la branche `hive-destine` de BunkerLabs** (la V1, lots 1 à 7, reste sur `hive-destiny`), pas dans un nouveau dépôt. C'est ce que Hive a demandé. L'ancien prototype a été retiré ; il reste dans l'historique (lot 1).
2. **Le bandeau BunkerLabs ne s'affiche qu'au menu de démarrage, en haut.** Au départ il était gardé en haut et en bas, comme le veulent les règles du labo. Hive a demandé le 20 décembre 2026 de retirer celui du bas et de cacher celui du haut pendant le jeu : sur un téléphone, il prenait 50 pixels de haut. Son code reste dans la page.
3. **Les copies de `REGLES.md`, `bandeau.html` et `boite-aux-lettres/` ont été retirées de cette branche.** Elles venaient de `main` et pouvaient vieillir. Les règles se lisent sur `main`.
4. **Netlify construit le site** grâce à `netlify.toml` (`npm run build`, dossier `dist`). Le fichier `index.html` est bien à la racine, comme le veulent les règles.

## Les modèles et les sons

5. **Les murs, les sols et les objets principaux sont fabriqués par le jeu.** Les packs Quaternius visés (MegaKit, personnages « Universal ») n'ont pas pu être téléchargés : leur téléchargement passe par une fenêtre d'achat itch.io, à valider à la main. Voir RECHERCHE.md et A-TELECHARGER.md.
6. **L'ameublement Kenney est repeint.** La palette d'origine (blanc, jaune vif) ne va pas avec un vaisseau à l'abandon. Le script la remplace par du bronze sombre, du laiton et de la rouille.
7. **Les palettes de couleur des modèles restent en PNG, pas en KTX2.** Ce sont des images de 256 pixels faites de cases de couleur unie. La compression KTX2 ferait baver les cases. Les quatre grandes textures (sol, mur, sable, pierre) sont bien en KTX2.
8. **Tous les sons sont synthétisés par le jeu.** Le prompt demandait des sons Kenney ou Freesound. Aucun des deux n'a pu être téléchargé d'ici (refus des téléchargements automatiques, compte demandé). Un fichier déposé dans `public/audio/effets/` remplace le son du même nom : voir A-TELECHARGER.md.
9. **La musique manquante est remplacée par des nappes générées**, discrètes, différentes pour le menu, l'intro, le vaisseau et la planète.
10. **Le design de la porte, des glyphes et du vaisseau est original.** Neuf chevrons comme dans le prompt, mais des formes dessinées pour ce jeu. Les glyphes sont une écriture inventée, tirée au sort une fois pour toutes.

## Le rendu

11. **WebGL, pas WebGPU.** WebGL marche sur tous les téléphones d'aujourd'hui.
12. **L'éclairage fixe est dessiné dans une « carte de lumière »** : une image vue de dessus où chaque lampe laisse une tache de couleur. Elle est calculée au chargement et redessinée quand le courant revient. Cela remplace un précalcul dans un logiciel 3D, impossible ici, et coûte presque rien au téléphone.
13. **Lumières en temps réel : entre deux et six**, selon la qualité, déplacées vers les lampes les plus proches d'Eli. Une seule projette des ombres : sa lampe frontale (ou le soleil, sur la planète).
14. **La coupe des murs est faite dans la matière**, pas mur par mur. Elle est en pente, pas en marche d'escalier.
15. **Les murs ne sont pas dessinés en entier partout** : seule la zone d'Eli et ses voisines sont affichées.
16. **Qualité « Auto »** : moyenne sur téléphone, haute sur ordinateur, et la résolution baisse toute seule si le jeu passe sous 42 images par seconde.

## Le jeu

17. **Seize étapes, exactement celles du prompt.** L'objectif affiché peut changer au milieu d'une étape (par exemple après avoir lu les consoles).
18. **Si le joueur trouve la tablette d'Eli avant d'avoir vu la porte morte**, l'étape de la porte morte est sautée sans bloquer.
19. **Faim** : elle baisse lentement, puis tombe d'un coup quand le ventre d'Eli gargouille. Sous 15 %, la vue se trouble et Eli ralentit. On ne meurt pas.
20. **Air** : il baisse d'étape en étape, jamais sous 22 %. L'alarme s'entend sous 40 %, ce qui arrive vers l'ouverture de la porte.
21. **Compte à rebours** : il tourne pendant la préparation, la planète et le mini-jeu du calcaire. Il s'arrête dans le menu de pause et le journal. S'il tombe à zéro, la partie reprend juste avant le tremblement, en gardant les objets d'équipage trouvés.
22. **Sur la planète, chaque tache de calcaire remplit un conteneur.** Il faut donc trouver les quatre. Un fanion marque les taches testées : sarcelle pour le calcaire, rouge pour un piège.
23. **Un bouton « Prélever ici »** permet de tester le sable n'importe où : le sable doré ne réagit jamais.
24. **Le déplacement sur la planète se fait en ligne droite**, sans maillage de navigation : c'est un désert ouvert. Le vaisseau, lui, utilise recast-navigation.
25. **L'écran du kino montre un petit film dessiné**, pas la vraie planète en 3D. Charger la planète deux fois aurait alourdi le vaisseau.
26. **Les souvenirs sont des silhouettes dessinées**, désaturées, sans visage. Aucun acteur n'est représenté.
27. **L'intro dure environ 90 secondes.** Le bouton « Passer » apparaît à partir de la deuxième partie. Toucher l'écran accélère le texte.
28. **Sauvegarde** : au début de chaque étape, et après chaque objet pris. « Continuer » replace Eli au point de départ de l'étape.
30. **Plein écran** : un bouton au lanceur, un dans le jeu, un dans le menu de pause. L'iPhone ne permet pas le plein écran dans le navigateur : le jeu explique alors comment l'ajouter à l'écran d'accueil, où il s'ouvre sans barres.
29. **Mode debug** : `?debug` dans l'adresse, ou taper « kino » au clavier, ou cinq touchers rapides dans le coin en haut à gauche.

## La saison 3 (27 décembre 2026)

31. **Tout le décor est modelé par des scripts Blender**, à la place des kits Kenney : un seul style, et tout peut être refait ou corrigé sans fichier `.blend`.
32. **La lumière fixe est calculée par Blender** (vraies ombres des meubles, rebonds), une image par ambiance. La décision 12 (carte dessinée au chargement) est remplacée.
33. **L'intro est un film de dix-sept plans rendus dans Blender**, avec les textes par-dessus. Des silhouettes seulement. Elle dure environ deux minutes ; « Passer » apparaît dès le deuxième plan.
34. **Deux personnages jouables.** Eli répare, Chloé lit les signes et ouvre les serrures. Un bouton (ou C) passe de l'un à l'autre, l'autre suit.
35. **Joystick au pouce, ZQSD au clavier, touche E pour agir.** Toucher le sol marche toujours.
36. **L'histoire a une fin** : la balise, l'étoile, le réveil de l'équipage.

## La vue à la première personne (27 décembre 2026)

37. **On voit par les yeux du personnage, et jamais son corps.** Demande de Hive : diriger comme dans PUBG. La souris (ou le pouce droit) regarde, le clavier (ou le pouce gauche) marche. La vue de dessus et la coupe des murs ne servent plus.
38. **La décision 35 change** : toucher le sol ne fait plus marcher. C'était une commande de vue de dessus.
39. **Marcher dans la porte ouverte la traverse**, sans bouton.
40. **Une boussole en haut de l'écran**, avec la porte marquée sur la planète : à hauteur d'yeux, on se perd plus vite dans les dunes.
41. **Le balancement des pas peut se couper** dans les réglages, pour ceux à qui il donne mal au cœur.
42. **Le menu est la porte elle-même.** Chaque choix fait tourner l'anneau ; commencer une partie ouvre la porte et on la traverse.
43. **L'adresse de chaque modèle, texture, image, vidéo et son porte l'empreinte de son contenu** (`?v=…`). Le navigateur les garde une journée : au lot 9, un téléphone qui avait ouvert le lot 8 mélangeait le nouveau code et les anciens modèles, et le jeu ne démarrait plus.

## Jouer au pouce (28 décembre 2026)

44. **Marcher et tourner en même temps.** Le pouce gauche marche, et tourne quand on le pousse sur le côté ; le pouce droit regarde, d'où qu'il parte, même d'un bouton. On court en poussant hors du rond. « Tourner avec le pouce gauche » se coupe dans les réglages.
45. **Une flèche et une distance à côté de l'objectif** montrent le chemin. Elles se coupent dans les réglages. Quand le joueur doit chercher par lui-même, il n'y a pas de flèche.
46. **L'ambiance du vaisseau est réglée pour un haut-parleur de téléphone**, qui ne joue presque rien sous 350 Hz : souffle, machines et appareils, différents dans chaque salle, et des bruits lointains de temps en temps. L'ancien bourdonnement était trop grave pour s'entendre.
47. **Une matière ne peut plus rendre un point invalide** (`src/monde/materiaux.js`) : un seul noircissait toute l'image, dans le réfectoire.
48. **Eli dit ce qui manque** quand on examine la porte trop tôt.

## Un vaisseau magnifique (28 décembre 2026)

49. **La porte ressemble franchement à celle de la série.** Demande de Hive : un anneau d'acier qui tourne en entier, des verrous en V, une lumière blanche. Les dessins des glyphes restent les nôtres, et aucun fichier de la série n'est repris.
50. **Six verrous pour ouvrir** : trois à droite, trois à gauche, puis l'eau jaillit. Demande de Hive. La liste est dans `VERROUS` (`src/monde/porte-etoiles.js`).
51. **Les bruits de la porte sont fabriqués par le jeu**, dans l'esprit de la série. Les enregistrements d'origine sont protégés, et l'adresse du jeu comme le dépôt sont ouverts à tous.
52. **La lumière est calculée dans l'espace**, une mesure tous les 50 cm avec sa direction. Avant, une image vue de dessus éclairait un mur pareil du sol au plafond. Le sol garde son image, pour l'ombre nette des meubles.
53. **De grandes formes avant les détails.** Colonnes courbes, galerie et verrière dans la salle de la porte, voûte dans les couloirs, grandes plaques calmes sur les murs. Le décor passe du tout marron à un acier froid, réchauffé par les lampes.
54. **La coupe des murs est retirée du code** (elle remplace la décision 14). Elle servait à la vue de dessus. En première personne elle était éteinte, mais chaque point de l'image la calculait encore, et les murs étaient dessinés des deux côtés.
55. **La porte s'éteint dès qu'on l'a passée, des deux côtés.** Demande de Hive. Sur la planète, Eli la rouvre avec la télécommande du kino, trouvée avec la sphère. Le compte à rebours s'arrête pendant que la porte tourne : le joueur ne peut rien faire à ce moment-là.
56. **Six chevrons s'allument, jamais plus.** Demande de Hive. L'anneau garde ses neuf blocs, comme dans la série : trois restent éteints.
