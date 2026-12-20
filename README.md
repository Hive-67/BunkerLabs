# DESTINÉ

Un jeu de fan en 3D, dans le navigateur, téléphone d'abord. Il imagine une suite à *Stargate Universe* : Eli Wallace se réveille seul, amnésique, dans un vaisseau à l'abandon.

La V1 contient le chapitre 1 : du lanceur jusqu'au retour de la première planète.

- En ligne : https://hive-destiny--atelie-staff.netlify.app
- Dépôt : Hive-67/BunkerLabs, branche `hive-destiny`
- Les règles du labo sont dans `REGLES.md`, sur la branche `main`.

Jeu de fan gratuit, sans lien officiel. Voir CREDITS.md.

## Jouer

Le jeu se joue en paysage.

| | Au doigt | Clavier et souris |
| --- | --- | --- |
| Marcher | Toucher le sol | Clic |
| Courir | Double toucher | Double clic |
| Agir sur un objet | Toucher l'objet, puis choisir dans le cercle | Clic sur l'objet |
| Zoomer | Pincer | Molette |
| Tourner la vue | Tourner à deux doigts | Clic droit glissé |
| Déplacer la vue | Glisser un doigt | ZQSD ou flèches |
| Recentrer | Bouton en bas à droite | Espace |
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

**Dans BunkerLabs**, il n'y a rien à faire. Chaque envoi sur la branche `hive-destiny` est construit et mis en ligne par Netlify, grâce au fichier `netlify.toml` (commande `npm run build`, dossier `dist`). La page est à jour une à deux minutes après l'envoi.

**Ailleurs**, lance `npm run build` et publie le contenu du dossier `dist` sur n'importe quel hébergeur de fichiers.

## Ajouter les images et la musique

Le jeu marche sans. Il les prend tout seul dès qu'elles sont là.

- **Images de l'intro** : 13 fichiers WebP dans `public/images/intro/`. Les prompts sont dans IMAGES.md.
- **Musique** : 4 fichiers MP3 dans `public/audio/musique/`. Les descriptions sont dans MUSIQUE.md.
- La liste des fichiers présents est faite quand le site est construit : après un dépôt, il suffit d'envoyer (ou de relancer `npm run dev` en local).
- **Sons et modèles en plus** : voir A-TELECHARGER.md.

## Les commandes

| Commande | Ce qu'elle fait |
| --- | --- |
| `npm run dev` | Lance le jeu en local, avec rechargement à chaud. |
| `npm run build` | Construit le site dans `dist`. |
| `npm run preview` | Sert `dist` sur http://localhost:4173. |
| `npm test` | Joue les 16 étapes automatiquement (Playwright). Dix minutes environ sans carte graphique. |
| `npm run captures` | Refait les captures d'écran de `captures/`. |
| `npm run mesures` | Mesure les images par seconde et le chargement. |
| `npm run modeles` | Refabrique `public/modeles/` à partir des packs CC0. |
| `npm run textures` | Refabrique `public/textures/`. |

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
| IMAGES.md, MUSIQUE.md | Les images et les morceaux à générer. |
