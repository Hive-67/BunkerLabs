# Ce que Hive veut dans Bunker News

Noté le 30/12/2026, à partir de ce que Hive a demandé. **Rien n'est à lancer tout seul** : ce mot sert à en parler avec lui, puis il décide.

## L'idée

L'IA est entrée dans nos vies et plus personne ne peut l'ignorer. Presque tout devient possible, pour n'importe qui : certains s'en servent pour créer, d'autres pour piéger. Bunker News doit aider les gens à suivre et à se protéger, tous les jours, sans jargon et sans gros pavés.

Chaque info est résumée, avec ses liens et ses sources.

## Les quatre parties voulues

1. **Jeux vidéo** : Destiny d'abord, tous les autres jeux ensuite.
2. **Intelligence artificielle** : une section à part. En moins d'une demi-heure, on est à jour et on ne se laisse pas distancer.
3. **Se protéger** : une partie prévention à part. Ce qui est arrivé de grave (arnaques, piratages, faux contenus faits par IA) et comment l'éviter.
4. **Le reste du monde** : les gros titres, en vitesse.

Et **une appli Android** (APK).

## Où on en est

| Demande | État |
|---|---|
| Jeux vidéo | Existe : onglets Jeux et Bunker |
| Section IA | L'onglet est là depuis le lot 16, **vide**. Rien n'y écrit |
| Se protéger | N'existe pas |
| Le reste du monde | Existe : Monde, France, Tech, Sciences, Culture, Sport |
| Appli Android | N'existe pas |

## Pour la section IA

- L'onglet est une ligne de `CATEGORIES`, dans `index.html`. Son champ `attente` porte le mot affiché tant qu'il est vide.
- Un article de `monde.json` avec la `categorie` « IA » s'y range tout seul, et le mot d'attente disparaît.
- Aujourd'hui, les articles sur l'IA sont dans Tech, avec la rubrique « IA ». Ils n'ont pas été déplacés.

## À décider avec Hive

1. Qui écrit les news IA, à quelle heure, et combien par jour ?
2. Les articles IA quittent-ils Tech, ou restent-ils aux deux endroits ?
3. « Se protéger » : un onglet à part ? Une alerte par jour, ou seulement quand il se passe quelque chose ?
4. Pour chaque alerte : ce qui s'est passé, qui est visé, et quoi faire, en trois points ?
5. L'appli Android : la page installée sur l'écran d'accueil suffit-elle, ou faut-il un vrai fichier APK ?
6. Quand est-ce que ça passe de cette branche à `bunker-news` ? Il faut l'accord du groupe.
