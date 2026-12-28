# DESTINÉ

Un jeu de fan en 3D, dans le navigateur, téléphone d'abord. Il imagine une suite à *Stargate Universe* : Eli Wallace se réveille seul, amnésique, dans un vaisseau à l'abandon.

Le jeu raconte une histoire complète, en deux chapitres et vingt-huit étapes : Eli se réveille seul, répare l'air, puis le caisson de Chloé s'ouvre.

- En ligne : https://hive-destine--atelie-staff.netlify.app
- Dépôt : Hive-67/BunkerLabs, branche `hive-destine`
- Les règles du labo sont dans `REGLES.md`, sur la branche `main`.

Jeu de fan gratuit, sans lien officiel. Voir CREDITS.md.

## Jouer

Le jeu se joue en paysage, à la première personne : on voit par les yeux d'Eli ou de Chloé.

| | Au doigt | Clavier et souris |
| --- | --- | --- |
| Regarder | Glisser l'autre doigt, n'importe où | Souris (clique dans le jeu pour la prendre), ou flèches gauche et droite |
| Marcher | Pouce à gauche (joystick) ; de côté, la vue tourne aussi | ZQSD, ou flèches haut et bas |
| Courir | Pousser le pouce hors du rond | Maj |
| Sauter | Bouton flèche | Espace |
| Agir | Toucher l'invite ou l'objet | E, ou clic |
| Voir de près | | Clic droit |
| Traverser la porte | Marcher dedans | Marcher dedans |
| Changer de personnage | Bouton à droite | C |
| Journal, pause | Boutons en bas à droite | J, Échap |
| Plein écran | Bouton en haut à droite du menu, puis en bas à droite en jeu | Idem |

## Lancer en local

Il faut Node.js 20 ou plus.

```
npm install
npm run dev
```

Puis ouvre l'adresse affichée (http://localhost:5173).

Pour voir la version telle qu'elle sera en ligne :

```
npm run build
npm run preview
```

## Déployer

Le site est statique : aucun serveur.

**Dans BunkerLabs**, il n'y a rien à faire. Chaque envoi sur la branche `hive-destine` est construit et mis en ligne par Netlify, grâce au fichier `netlify.toml` (commande `npm run build`, dossier `dist`). La page est à jour une à deux minutes après l'envoi.

**Ailleurs**, lance `npm run build` et publie le contenu du dossier `dist` sur n'importe quel hébergeur de fichiers.

## Ajouter la musique

La musique manque encore. Le jeu marche sans, et la prend tout seul dès qu'elle est là.

- **Film d'ouverture** : déjà là (`public/videos/intro/`, et une image fixe par plan dans `public/images/intro/`).
- **Musique** : 4 fichiers MP3 dans `public/audio/musique/`. Les descriptions sont dans MUSIQUE.md.
- La liste des fichiers présents est faite quand le site est construit : après un dépôt, il suffit d'envoyer (ou de relancer `npm run dev` en local).
- **Sons et modèles en plus** : voir A-TELECHARGER.md.

## Les commandes

| Commande | Ce qu'elle fait |
| --- | --- |
| `npm run dev` | Lance le jeu en local, avec rechargement à chaud. |
| `npm run build` | Construit le site dans `dist`. |
| `npm run preview` | Sert `dist` sur http://localhost:4173. |
| `npm test` | Joue les 28 étapes automatiquement (Playwright). Avec une carte graphique : `GPU=1 npm test`, bien plus rapide. |
| `npm run captures` | Refait les captures d'écran de `captures/`. |
| `npm run mesures` | Mesure les images par seconde et le chargement. |
| `npm run modeles` | Prépare le corps d'origine des personnages, pour Blender (voir CLAUDE.md). |
| `npm run textures` | Refabrique le sable, la pierre et la roche. Le sol et les murs viennent de Blender. |

## Le mode debug

Ajoute `?debug` à l'adresse. Ou tape « kino » au clavier. Ou touche cinq fois vite le coin en haut à gauche.

Un petit panneau apparaît : aller à une étape, remplir les jauges. Le compteur d'images par seconde s'affiche.

`?debug&etape=7` ouvre directement le jeu au début de l'étape 7.

## Les documents

| Fichier | Contenu |
| --- | --- |
| CLAUDE.md | Les règles du projet, pour les prochaines sessions de travail. |
| RECHERCHE.md | Les jeux de référence et les packs étudiés. |
| PLAN.md | L'ordre de travail et le rangement du code. |
| DECISIONS.md | Chaque choix fait, avec sa raison. |
| RAPPORT.md | Ce qui marche, les mesures, les limites, des idées pour la V2. |
| CREDITS.md | Auteurs et licences. |
| A-TELECHARGER.md | Ce que Hive doit récupérer lui-même. |
| IMAGES.md, MUSIQUE.md | Les idées d'images d'origine (remplacées par le film) et les morceaux à générer. |
