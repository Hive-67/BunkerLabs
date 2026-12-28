# Rapport

## Un vaisseau magnifique (lot 12, 28 décembre 2026)

- **Porte des étoiles** refaite : anneau d'acier, glyphes gravés, verrous en V, estrade éclairée. Elle s'ouvre en six verrous, puis l'eau jaillit. L'eau éclaire la salle de reflets qui bougent.
- **Aller et retour** : la porte s'éteint dès qu'on l'a passée. Sur la planète, on la rouvre avec la télécommande du kino, dont les six cases s'allument avec les six chevrons.
- **Bruits de la porte** fabriqués par le jeu : réveil, rotation, verrous, jaillissement, eau, fermeture, traversée.
- **Salle d'embarquement** : colonnes courbes, galerie, verrière sur la galaxie, piliers de lumière qui suivent les verrous. **Couloirs** voûtés, avec deux lignes de lumière.
- **Lumière** calculée dans l'espace par Blender, une mesure tous les 50 cm : coins sombres, halos, éclat sur le métal. Les personnages la reçoivent aussi.
- **Animations** : les portes se déverrouillent, soufflent de la vapeur et glissent ; les écrans s'écrivent ; Chloé et l'équipage suivent le joueur des yeux.

- **Plus léger** : l'ancienne coupe des murs, qui datait de la vue de dessus, tournait encore pour rien. Elle est retirée, et les murs ne sont plus dessinés des deux côtés.

Mesuré sur un ordinateur sans carte graphique, à taille égale, contre le lot 11 : 324 millisecondes par image au lieu de 347 dans le couloir, 324 au lieu de 357 dans la salle de la porte. D'une mesure à l'autre, ça bouge d'environ 7 % : c'est donc pareil, ou un peu mieux.

Pas vérifié : un vrai téléphone, Safari, Firefox. Les bruits ont été mesurés (niveau, graves et aigus), pas écoutés par une personne.

## Par les yeux (lot 9, 27 décembre 2026)

- **Vue à la première personne**, commandes de jeu de tir : souris ou pouce droit pour regarder, clavier ou pouce gauche pour marcher, courir, sauter, viser. On ne voit jamais son propre corps.
- **Salles** : murs et plafonds modelés en relief, vrais plafonds, salles hautes, reflets, faisceaux de lumière.
- **Porte des étoiles** remodelée : anneau, glyphes en relief, chevrons, horizon d'eau. On la traverse en marchant dedans.
- **Le Destinée**, la **planète** (ruines, géante à anneaux, rochers) et le **menu de démarrage** sont refaits.
- Toutes les cinématiques du vaisseau sont refilmées à hauteur d'yeux.
- Corrigé : les cheveux et les habits de Chloé n'étaient pas accrochés aux bons os.

Pas vérifié : un vrai téléphone, Safari, Firefox. La taille et les gestes d'un téléphone sont simulés sur un ordinateur.

## La saison 3 (lot 8, 27 décembre 2026)

L'histoire a maintenant un début, une suite et une fin : vingt-huit étapes, deux personnages.

- **Intro** : un film de dix-sept plans rendus dans Blender, des origines de la porte jusqu'à la mise en stase, avec les saisons 1 et 2.
- **Décor** : tout est remodelé dans Blender (murs, sols, mobilier, caissons, porte des étoiles, vaisseau), avec lumières et ombres calculées à l'avance.
- **Chapitre 2, « Celle qui entend »** : le caisson 04 s'ouvre, Chloé sort. Elle lit les signes, a des spasmes, sent la balise. Infirmerie, observatoire, serres, plongée dans l'étoile, réveil de l'équipage.
- **Jouabilité** : joystick au pouce, ZQSD et E au clavier, C pour changer de personnage, vue à la première personne (lot 9).

### Vérifié

- Les sept tests automatiques passent : ils jouent les vingt-huit étapes et surveillent la console.
- L'intro a été regardée en entier dans le jeu : dix-sept plans, 110 secondes.
- Rien ne se chevauche à l'écran en 667 × 375, 844 × 390 et 1920 × 1080.
- Le joystick a été essayé avec de vrais événements tactiles, en taille de téléphone.
- Le pilotage dans l'étoile a été gagné par un robot qui n'utilise que les flèches du clavier (24 secondes).

### Pas vérifié

- **Aucun vrai téléphone.** Les mesures sont faites sur un ordinateur avec carte graphique. La salle des stases est la plus lourde (environ 320 000 triangles, ombres comprises). À regarder en premier, et passer en qualité Basse si besoin.
- Safari et Firefox.
- La musique manque toujours (MUSIQUE.md) : des nappes générées la remplacent.

---

# Rapport de la V1

20 décembre 2026. Gardé pour mémoire : le décor, l'intro et la suite de l'histoire ont été refaits depuis.

## En bref

Le chapitre 1 se joue en entier : lanceur, intro, réveil, vaisseau en huit zones, les deux mini-jeux, la planète, le retour, la réparation de l'air, l'écran de fin.

Trois choses à savoir tout de suite :

1. **Les images par seconde n'ont pas pu être mesurées sur un vrai téléphone.** La machine de fabrication n'a pas de carte graphique. Les chiffres ci-dessous sont des indices, pas une preuve. À vérifier sur un téléphone.
2. **Les modèles 3D prévus au départ (les packs récents de Quaternius) n'ont pas pu être téléchargés.** Le décor est fabriqué par le jeu, l'ameublement vient de Kenney, Eli d'un pack Quaternius plus ancien. Voir RECHERCHE.md.
3. **Les sons sont synthétisés par le jeu**, pas pris chez Kenney ou Freesound comme demandé. Même raison. Voir A-TELECHARGER.md.

## Ce qui marche

- **Lanceur** : le Destinée dérive devant une galaxie en 3D, le titre s'allume lettre par lettre, Nouvelle partie, Continuer, Réglages, Crédits, confirmation avant d'écraser une sauvegarde.
- **Réglages** : graphismes, audio, jeu, contrôles. Sauvegardés, appliqués sans redémarrer.
- **Intro** : treize cartes, texte lettre par lettre, toucher pour accélérer, bouton Passer à partir de la deuxième partie. Chaque image manquante est remplacée par un fond animé.
- **Vaisseau** : huit zones, chacune avec sa lumière. Murs coupés devant Eli, plafonds absents. Trois portes vers la V2, verrouillées.
- **Contrôles** : toucher, double toucher, pincer, tourner à deux doigts, glisser ; clic, molette, clic droit, ZQSD.
- **Interface** : objectif, jauges Faim et Air, compte à rebours, pensées d'Eli, menu d'actions en cercle, Journal (objectifs, souvenirs à revoir, équipage, compétences, sac, plan).
- **Histoire** : les seize étapes, lues dans un fichier de données.
- **Mini-jeux** : piratage (grille toujours faisable, indice après 60 secondes) et test du calcaire (prélever, trois gouttes, secouer, observer, remplir).
- **Planète** : dunes, soleil, brume de chaleur, sable porté par le vent, sept taches blanches dont trois pièges, le vieux kino ensablé.
- **Sauvegarde** automatique, reprise par « Continuer ».
- **Mode debug** caché.

## Les vérifications

### Test automatique

`npm test` joue les seize étapes sur la version construite du jeu : lanceur, intro, puis chaque étape jusqu'à l'écran de fin.

- Résultat : **réussi** le 20 décembre 2026, en 11 minutes 36 (le rendu se fait sans carte graphique sur la machine de test).
- Ce qu'il fait pour de vrai : les clics du lanceur, l'intro, un déplacement au clic, un menu en cercle, les écrans des consoles, les deux mini-jeux, les cinématiques, les deux changements de scène par la porte.
- Ce qu'il raccourcit : les longs trajets (téléportation par le mode debug) et les gestes des mini-jeux (un seul toucher réel, puis résolution automatique).
- Il vérifie aussi qu'**aucune erreur** n'apparaît dans la console pendant toute la partie.
- La page en ligne a été ouverte après l'envoi : lanceur, intro, réveil d'Eli, sans erreur dans la console.

Le générateur de grilles du piratage a été testé à part sur 500 tirages : 500 faisables, aucune déjà résolue au départ.

### Captures

Dans `captures/telephone/` (844 × 390) et `captures/pc/` (1920 × 1080) : lanceur, réglages, intro, les huit zones, le journal, le mini-jeu de piratage, trois vues de la planète.

Corrigé après les avoir regardées :

- le vaisseau était beaucoup trop sombre, puis trop clair dans les petites salles : l'éclairage a été refait avec un nombre de lampes proportionnel à la surface ;
- la porte des étoiles était de profil pour la caméra : elle est maintenant contre le mur du fond, face au joueur ;
- les objets situés derrière Eli étaient coupés à la hauteur des murs (la porte perdait sa moitié haute) ;
- le contour lumineux des objets ignorait la coupe et faisait de grandes taches claires ;
- l'espace se voyait à travers tous les murs : il ne se voit plus que par la baie vitrée ;
- les étiquettes au sol étaient à l'envers ;
- les coques des caissons étaient ouvertes sur le côté ;
- la lampe frontale faisait un rond blanc sur les murs ;
- les taches blanches de la planète ne se voyaient pas, et les dunes paraissaient plates ;
- sur téléphone, l'écran des réglages ne montrait que deux lignes ;
- des boutons censés être cachés restaient visibles (le bouton Passer de l'intro, entre autres).

### Mesures

Faites avec `npm run mesures`, dans un navigateur sans carte graphique.

| Mesure | Valeur | Commentaire |
| --- | --- | --- |
| Chargement du lanceur en 4G (9 Mbit/s, 150 ms) | **4,8 s**, 230 ko | Objectif : moins de 10 s. Tenu. |
| Poids du vaisseau à charger ensuite | environ 2 Mo compressés | Soit 2 à 3 secondes de plus en 4G, avec une barre de progression. |
| Poids total du site | 5,1 Mo | Dont 0,75 Mo de modèles et 1,2 Mo de textures. |
| Salle de contrôle, profil mobile | 130 appels de dessin, 13 000 triangles | Très léger pour un téléphone. |
| Planète, profil mobile | 130 appels de dessin, 100 000 triangles environ | Correct pour un téléphone récent. |
| Images par seconde, salle de contrôle | 3 | **Sans valeur** : rendu logiciel, processeur ralenti 4 fois. |
| Images par seconde, planète | 4 | **Sans valeur** : idem. |

Profil mobile : fenêtre de 844 × 390, densité de pixels 2 (ramenée à 1,5 par la qualité moyenne), processeur ralenti 4 fois.

**Ce que ces chiffres permettent de dire.** Le nombre d'appels de dessin et de triangles est bas, les textures sont compressées, il n'y a qu'une lumière avec ombres. Tout indique que l'objectif (60 images par seconde sur un téléphone récent, 30 sur un milieu de gamme) est à portée. Mais ce n'est pas mesuré.

**À faire par Hive** : ouvrir le jeu sur un téléphone, activer « Images par seconde » dans Réglages, Graphismes, et noter la valeur dans la salle de contrôle et sur la planète. Si c'est trop bas, passer la qualité de Auto à Basse et me donner les deux chiffres.

## Les limites connues

### Par rapport au prompt

- **Le vaisseau se charge d'un bloc, pas zone par zone.** Il pèse 2 Mo : le découper n'aurait rien fait gagner. L'affichage, lui, est bien limité à la zone d'Eli et à ses voisines.
- **L'éclairage n'est pas précalculé dans un logiciel 3D.** Il est dessiné dans une carte de lumière au chargement. Le résultat est proche, mais sans ombres portées fixes.
- **Les ombres en temps réel ne viennent que de la lampe frontale d'Eli** (et du soleil sur la planète).
- **L'écran du kino montre un film dessiné**, pas la planète en 3D.
- **Eli n'a que six animations** : repos, marche, course, tomber à genoux, assis, un geste. Pas d'animation pour manger, s'accroupir ou tousser : le jeu réutilise celles-là.
- **Les souvenirs et les fonds de l'intro sont des dessins simples**, en attendant les images.

### Défauts repérés

- Les modèles Kenney restent anguleux à côté des murs texturés. Le repeint aide, mais on voit deux origines.
- Le contour lumineux des objets utiles est discret, surtout sur les petits objets posés sur les tables.
- Sur un écran très bas (moins de 330 pixels de haut pour le jeu), le journal et les réglages demandent de faire défiler.
- Les sons synthétisés sont corrects pour les portes, l'alarme et le vent. La toux et le ventre qui gargouille sont les moins convaincants.
- Sur iPhone, secouer le téléphone demande une autorisation : un bouton apparaît au bon moment, et le glissement gauche-droite marche sans elle.
- Le jeu n'a été essayé que dans Chromium. Safari et Firefox restent à essayer.
- Sur iPhone, le navigateur ne permet pas le plein écran : il faut ajouter le jeu à l'écran d'accueil.

## Idées pour la V2

### Tout de suite, sans code

1. Générer les 13 images de l'intro (IMAGES.md) et les 4 musiques (MUSIQUE.md).
2. Récupérer les packs de A-TELECHARGER.md.

### Le jeu

- **Ouvrir les trois portes** : infirmerie, observatoire, serres. Elles existent déjà, verrouillées.
- **Les deux chambres verrouillées** des quartiers.
- **Le vieux kino** : qu'a-t-il filmé ? Un souvenir de plus, sur une planète où Eli est déjà venu.
- **Réveiller quelqu'un.** Le Journal connaît déjà cinq membres de l'équipage.
- **Une deuxième planète**, avec un autre besoin (eau, énergie) et un autre test de terrain.
- **L'énergie** : le vaisseau est à 3 %. Une étoile à traverser ?
- **Les 127 cycles de réveil** : qu'a fait Eli pendant cent ans ? Des messages laissés à lui-même, comme celui du kino.

### La technique

- Remplacer Eli par un personnage « Universal » de Quaternius, avec ses 120 animations.
- De vrais sons enregistrés pour les portes, les pas et l'alarme.
- Un vrai rendu de la planète dans l'écran du kino.
- Des ombres fixes précalculées pour les salles.
- Un réglage « gaucher » pour les boutons.
- Un test automatique plus court pour chaque envoi, et le test complet avant une mise en ligne importante.
