# Plan de la V1

Le but : un chapitre jouable de bout en bout, du lanceur jusqu'au retour de la première planète.

## L'ordre de travail

1. **Recherche** : références et packs gratuits (RECHERCHE.md).
2. **Moteur et lanceur** : rendu, post-traitement, son, sauvegarde, réglages, lanceur en 3D.
3. **Vaisseau** : huit zones, murs coupés façon Sims, portes, lumières, objets, navigation.
4. **Histoire** : les seize étapes en données, l'interface de jeu, les souvenirs, les deux mini-jeux.
5. **Planète** : dunes, porte, taches blanches, test du calcaire, compte à rebours.
6. **Finitions** : intro, tunnel de vortex, cinématiques, équilibrage des lumières.
7. **Tests** : test automatique des seize étapes, captures, mesures, rapport.

## Comment le code est rangé

```
index.html              la page (avec le bandeau BunkerLabs)
src/main.js             démarrage, changement de scène
src/noyau/              moteur, audio, réglages, sauvegarde, gestes, chargement
src/monde/              ce qu'on voit : matières, murs, objets, porte, personnage, particules, espace
src/scenes/             lanceur, intro, vaisseau, planète, tunnel
src/histoire/partie.js  l'état du joueur et le gestionnaire d'histoire
src/donnees/            l'histoire et les plans, en JSON
src/ui/                 interface : boutons, écrans, journal, glyphes
src/minijeux/           piratage, test du calcaire
scripts/                fabrication des modèles et des textures, captures, mesures
tests/                  le test automatique du chapitre
public/                 modèles, textures, et les dossiers à remplir (images de l'intro, musique)
```

## Les trois idées qui tiennent le tout

- **L'histoire est dans les données.** `src/donnees/chapitre1.json` contient les étapes, les objectifs, les déclencheurs, les textes et les petits scripts. Le code ne contient aucun texte d'histoire. Ajouter un chapitre, c'est ajouter des données.
- **Le monde lit l'état de l'histoire.** La scène du vaisseau regarde les « drapeaux » de la partie (courant revenu, porte active, air réparé) et se met dans le bon état. Une sauvegarde ou un saut d'étape redonne donc toujours le bon décor.
- **Tout ce qui se répète est dessiné en une fois.** Modules de mur, pilastres, appliques, caissons : en instancing. L'éclairage fixe est dessiné une fois dans une carte de lumière.
