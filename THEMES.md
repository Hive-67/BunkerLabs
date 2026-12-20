# Thèmes de la formation : qamar, Kiddy, Atchoum

Trois participants ont chacun fait une petite appli de news avec Muse, chacun sur sa branche et avec son propre design. Ce document décrit chaque design et explique d'où viennent les news. Chaque design a été transformé en thème réutilisable :

| Fichier | Design d'origine | Branche |
|---|---|---|
| `theme-qamar.css` | RUNNER//FEED | `qamar` (`index.html`) |
| `theme-kiddy.css` | Bungie News et sa variante Gardien News | `Kiddy` (`bungie-news/`, `gardien-news/`) |
| `theme-atchoum.css` | Bunker News | `Atchoum` (`parties/votre-source.html`) |

Les branches d'origine n'ont pas été modifiées.

---

## Utiliser un thème

```html
<link rel="stylesheet" href="theme-qamar.css">   <!-- ou theme-kiddy.css, theme-atchoum.css -->
<body class="th-page">
  <div class="th-conteneur">
    <p class="th-etiquette">À la une</p>
    <h1 class="th-titre-une">Info <em>gaming</em></h1>
    <div class="th-grille">
      <article class="th-carte">
        <div class="th-carte__media" style="background: var(--degrade-cat-1)"></div>
        <div class="th-carte__corps">
          <h3 class="th-carte__titre">Titre</h3>
          <p class="th-carte__texte">Résumé</p>
          <div class="th-carte__meta"><span class="th-pastille th-pastille--accent">Tests</span></div>
        </div>
      </article>
    </div>
    <a class="th-bouton" href="#">Lire</a>
    <button class="th-filtre" aria-pressed="true">Tout</button>
  </div>
</body>
```

**Les trois fichiers utilisent les mêmes noms de variables** (79 en commun) et les mêmes classes `th-…`. On change de fichier CSS, et la même page prend un autre style, sans toucher au HTML.

Variantes :

- qamar : `<html data-theme="light">` donne la version claire (elle existe dans l'original).
- Kiddy : `<html data-doctrine="solaire | cryo | abysse | stase | filobscur">` change la couleur d'accent, comme les onglets de Bungie News. `<html data-variante="gardien">` donne le style Gardien News. On peut combiner les deux sur `<html>`.
- Atchoum : pas de variante (l'original n'en a pas).

Les variables, par famille :

| Famille | Variables |
|---|---|
| Couleurs | `--couleur-fond`, `-fond-2`, `-surface`, `-surface-2`, `-texte`, `-texte-doux`, `-texte-discret`, `-bordure`, `-bordure-forte`, `-accent`, `-accent-2`, `-accent-texte`, `-sur-accent`, `-alerte`, `-sur-alerte`, `-inverse-fond`, `-inverse-texte`, `--couleur-cat-1` à `-5` |
| Dégradés, fonds | `--degrade-cat-1` à `-5`, `--degrade-accent`, `--voile-image`, `--fond-entete`, `--texture-fond`, `--taille-texture` |
| Polices | `--police-titre`, `--police-texte`, `--police-etiquette`, `--graisse-titre`, `--graisse-texte`, `--casse-titre`, `--casse-etiquette`, `--interlettre-titre`, `--interlettre-etiquette`, `--taille-texte`, `--taille-etiquette`, `--taille-titre-une`, `--taille-titre-section`, `--taille-titre-carte`, `--interligne-titre`, `--interligne-texte` |
| Rayons, formes | `--rayon-carte`, `--rayon-media`, `--rayon-bouton`, `--rayon-pastille`, `--rayon-grand`, `--forme-carte`, `--forme-bouton`, `--forme-pastille` (coins coupés de qamar ; `none` ailleurs) |
| Bordures | `--bordure-carte`, `--bordure-carte-gauche`, `--bordure-carte-survol`, `--bordure-section` |
| Ombres, lueurs | `--ombre-carte`, `--ombre-carte-survol`, `--ombre-bouton`, `--ombre-flottante`, `--lueur-accent`, `--lueur-texte`, `--flou-verre` |
| Mouvement | `--duree-rapide`, `--duree`, `--duree-entree`, `--courbe`, `--courbe-entree`, `--survol-carte`, `--zoom-media`, `--appui` |
| Mise en page | `--largeur-max`, `--marge-page`, `--ecart-grille`, `--largeur-carte-min` |

Les thèmes reprennent les valeurs d'origine. Il y a deux exceptions, signalées dans les fichiers : deux gris trop pâles pour être lisibles (`--couleur-texte-discret` chez Kiddy et chez Atchoum) ont été foncés pour atteindre le contraste minimum.

---

## 1. qamar : RUNNER//FEED

**Fichier** : `index.html`, un seul bloc de 66 Ko (HTML, CSS et JavaScript dans le même fichier).

**Couleurs** : fond presque noir et olive (`#0c0e0a`), texte « papier » crème (`#f2efe2`). Accent jaune acide (`#c9f31d`), rouge vif (`#ff2b1d`) pour le direct et le bandeau défilant, cyan (`#12c6ec`), violet (`#7c5cff`), ambre (`#ffb300`). Une couleur par catégorie. Une version claire crème existe (bouton en haut à droite).

**Polices** (Google Fonts) : *Barlow Condensed* 800 en capitales pour les titres, *Barlow* pour le texte, *IBM Plex Mono* en petites capitales espacées pour les étiquettes.

**Disposition** : en-tête collant façon HUD (logo, menu numéroté 01 à 04, horloge en direct, recherche, thème). Ensuite : bandeau rouge qui défile, grande « À la une » avec image et colonne « Le brief », grille de cartes sur 12 colonnes (cartes larges, moyennes, petites), bloc « Dossier » en couleurs inversées et en biais, « Flux en direct » en chronologie, encart newsletter jaune, pied de page. Sur téléphone, une barre de navigation en bas avec 5 boutons (dont Favoris avec compteur).

**Cartes** : pas d'arrondi. Les coins sont coupés en biseau (22 px), avec un trait fin crème. L'image est en 16/9 ou un aplat coloré hachuré avec un gros chiffre. Étiquette de catégorie colorée, bouton favori ☆, pied en pointillés « Lecture 6 min · Ouvrir → ».

**Animations** : quadrillage de fond et lignes de balayage façon écran, bandeau défilant, titre qui « glitche » toutes les 5 s, point vert qui pulse, carte qui se soulève en diagonale au survol avec l'image qui zoome, lecteur d'article qui monte en glissant, notifications (« toasts »). Les animations sont coupées si l'utilisateur a demandé moins de mouvement (`prefers-reduced-motion`).

**Ce qui marche** : tout ce qui est interactif fonctionne, sans erreur JavaScript. Ça comprend les filtres par catégorie avec compteurs, la recherche, les favoris, le lecteur d'article plein écran (article suivant, fermeture avec Échap), « Charger la suite du flux », la vérification de l'e-mail de la newsletter, le mode clair et sombre, l'adaptation téléphone et ordinateur, et un mode « widget » Muse. Le design utilise déjà des variables CSS : c'est le plus facile à transformer en thème.

**Ce qui est cassé ou incomplet** :
- Tout le contenu est en lorem ipsum, les chiffres (« 128 transmissions ») sont inventés, et la newsletter n'envoie rien.
- Les images sont des aplats génériques avec « RUNNER//FEED » écrit dessus. Leurs textes alternatifs décrivent pourtant des illustrations qui n'existent pas (« un Runner en exosquelette… »).
- L'apparition au défilement est codée (classe `reveal`/`in`) mais aucun style ne l'anime : ce code ne sert à rien. La barre du bas ne suit pas la section affichée quand on fait défiler la page.
- En mode clair, le logo reste jaune acide sur fond crème (contraste 1,1:1, presque invisible).
- Les petites étiquettes blanches sur rouge sont peu lisibles (3,7:1).
- Accessibilité : chaque carte est un bouton qui contient un autre bouton (favori), ce que les lecteurs d'écran gèrent mal.

**Source de news** : aucune. Les articles sont écrits en dur dans le JavaScript. La seule adresse externe est Google Fonts.

---

## 2. Kiddy : Bungie News et Gardien News

Deux applis dans deux dossiers, sur le même univers : une « ARIA » de nanites rouges, et cinq « doctrines » (Solaire, Cryo-électrique, Abyssale, Stase, Filobscur), chacune avec sa couleur et son icône animée.

### Bungie News (`bungie-news/index.html`, 2 Mo)

**Couleurs** : fond bleu-noir (`#07080b`), panneaux ardoise (`#12151d`, `#171b25`), texte blanc bleuté. L'accent orange (`#ff7a1a` et `#ffb347`) change selon l'onglet : cyan pour Activités, violet pour Équipement, bleu pour Guides, vert pour Communauté. Le rouge (`#ff2a2a`) sert pour « À la une » et « En direct ». En fond, trois halos colorés flous.

**Polices** (Google Fonts) : *Rajdhani* 700 en capitales pour les titres et les étiquettes, *Barlow* pour le texte.

**Disposition** : une vraie appli de téléphone. Barre du haut floutée (logo hexagonal, recherche, cloche), bandeau défilant, 5 onglets en bas. Accueil : grande image avec titre lumineux, compte à rebours jusqu'au « reset » du mardi, statistiques, grille de news avec filtres et « Charger plus », notes de mise à jour dépliables, sondage. Les autres onglets : activités avec barres de progression, programme de la semaine, équipement avec barres de stats, guide à étapes à cocher, classement des clans, tuiles de fan-arts, second sondage. Sur ordinateur, la grille passe à 2 puis 3 colonnes.

**Cartes** : arrondies (18 px), fond en dégradé ardoise, trait fin qui prend la couleur d'accent au survol. Vignette en dégradé coloré avec éclats triangulaires et grande icône animée. Étiquette en pilule, bouton « enregistrer », auteur avec avatar rond, nombre de « j'aime », temps de lecture. Le texte est coupé à 2 lignes.

**Animations** : icônes animées (le soleil tourne, l'éclair saccade, le vortex tourne à l'envers, le cristal flotte, les fils respirent), point « en direct » qui pulse, bandeau défilant qui s'arrête au survol, fondu entre onglets, feuille de lecture qui monte du bas, effet d'appui sur les boutons, barres qui se remplissent. Les animations sont réduites si l'utilisateur le demande.

### Gardien News (`gardien-news/index.html`, 764 Ko)

Une seule page, plus simple. Grande image plein écran (Gardien face à une structure rouge) sous un voile noir, texte crème, rouge `#dc2626` avec halo. Police système en graisse 900. Cinq gros boutons « doctrine » avec icônes animées (le soleil fond, l'œil cligne, la bouche mâche…) et une petite explosion de points au clic. Trois cartes « verre » semi-transparentes avec un liseré gauche de la couleur de la doctrine.

**Ce qui marche** : tous les onglets, filtres, sondages, le guide à cocher, le compte à rebours, la recherche, les « j'aime » et « enregistrer », sans erreur JavaScript. L'accent qui change selon l'onglet est l'idée la plus originale des trois designs, et le thème la reprend avec `data-doctrine`. Dans Gardien News, le changement de doctrine fonctionne.

**Ce qui est cassé ou incomplet** :
- Le fichier est très lourd : **2 Mo**, parce que la même image (750 Ko) est collée deux fois dans le code, en base64. Gardien News pèse 764 Ko pour la même raison. C'est lent à charger sur téléphone. D'après leurs métadonnées, les deux images ont été générées par une IA.
- La recherche insère tel quel ce qu'on tape dans la page (essai : `<b>test</b>` s'affiche en gras). Ce n'est pas grave tant que les données sont écrites en dur. Mais toutes les cartes sont fabriquées de la même façon, sans protection : si on branche une vraie source, un titre contenant du code serait exécuté dans la page.
- Le compte à rebours se bloque à 0 au moment du reset : il ne repart que si on recharge la page.
- Contraste : texte blanc sur le bouton orange 2,6:1 (illisible pour certains), et encore pire dans l'onglet Activités (dégradé cyan grisâtre). Le gris des métadonnées est trop pâle (3,9:1).
- Accessibilité : une carte est un bouton qui contient un autre bouton, et elle s'ouvre avec Entrée mais pas avec Espace.
- Gardien News : le bouton « ACTIVITÉS » ne va pas sur l'onglet Activités, il redescend juste vers les boutons. Les cartes ne s'ouvrent pas. Il n'y a ni réduction des animations ni police chargée.
- Contenu lorem ipsum et statistiques inventées (« 1,2 M Gardiens connectés »). Les noms *Destiny 2*, *Bungie* et *Marathon* sont des marques déposées : aucun problème pour la formation, mais à éviter si l'appli est publiée.

**Source de news** : aucune dans les deux applis. Tout est écrit en dur dans le JavaScript, et la seule adresse externe est Google Fonts (Bungie News).

---

## 3. Atchoum : Bunker News

**Fichier** : `parties/votre-source.html`, 8 Ko : le plus court et le plus simple.

**Couleurs** : fond crème (`#f6f4ef`), cartes blanches, texte encre violacée (`#17141f`), accent violet (`#6d28d9`). Étiquettes violet pâle (`#f1ebff` et `#5b21b6`). Les « images » sont des dégradés pastel (lilas, rose-violet, cyan-indigo, rose-pourpre, vert-bleu) avec un grand disque blanc translucide.

**Polices** : titres en *Fraunces* (serif) avec un mot en italique violet (« Info *gaming,* »), texte en *Avenir Next* ou *Inter*.

**Disposition** : une seule colonne de téléphone (430 px au maximum, centrée sur ordinateur). Petit surtitre « BUNKER NEWS » et date en pilule, grand titre, sous-titre, filtres en pilules, une carte « à la une » puis 4 lignes avec vignette à gauche, et un bouton noir pleine largeur « Actualiser les news ».

**Cartes** : très arrondies (24 px pour la une, 20 px pour les lignes), blanches, avec un trait beige très fin, sans aucune ombre. Pastilles sur l'image (« À la une » avec un point violet, temps de lecture sur fond sombre transparent), surtitre en capitales espacées, tags en pilules.

**Animations** : aucune, pas même un effet au survol.

**Ce qui marche** : l'affichage est propre et sans erreur. Le bouton « Actualiser » fait tourner les articles. Le code construit la page avec `textContent` : c'est le plus sûr des trois pour brancher une vraie source, car un titre qui contient du code ne peut pas s'exécuter.

**Ce qui est cassé ou incomplet** :
- **Les filtres ne filtrent rien** : un clic ne change que le bouton allumé, et les articles restent les mêmes (vérifié). En plus, le filtre s'appelle « Tests » alors que la catégorie s'appelle « Test ».
- **La police Fraunces n'est jamais chargée** : le titre s'affiche en Georgia ou en Times selon l'appareil, pas dans le style voulu. Même chose pour Inter. Le thème corrige ce point.
- La date « 18 déc. » est écrite en dur. Le contenu est en lorem ipsum. « Actualiser » ne recharge rien, il décale seulement la liste.
- Les surtitres gris (`#8a8496`) sont trop pâles sur le blanc (3,6:1). Les filtres n'indiquent pas aux lecteurs d'écran lequel est actif.
- Ce n'est qu'une maquette d'une page, sans recherche, sans lecture d'article et sans version pour ordinateur.

**Source de news** : aucune. Le code le dit lui-même : « Exemples fictifs en Lorem ipsum : aucune source externe ». Le nom du fichier (`votre-source.html`) montre que la source restait à brancher. La branche `atchoum-projet` ne contient qu'un README.

---

## D'où viennent les news ?

Les trois branches de design n'appellent **aucune source** : tout le contenu est fictif. Les appels réels se trouvent sur les branches `-projet` (lues sans être modifiées) :

| Branche | Fichier | Adresse appelée | Source |
|---|---|---|---|
| `qamar-projet` | `parties/votre-source.html` | `https://formation-news--bunkerwebb.netlify.app/api/news?source=steam` | Actus Destiny 2 publiées sur Steam |
| `kiddy-projet` | `parties/bungie.html` | `https://formation-news--bunkerwebb.netlify.app/api/news?source=bungie` | Actus officielles Bungie |
| `atchoum-projet` | (vide) | aucune | – |

Les deux pages passent par un **relais commun** (une fonction Netlify) qui renvoie une liste `items` avec `title`, `date`, `summary`, `image`, `url` et `author`. Les pages ne contiennent aucune clé : si l'API Bungie en demande une, elle reste côté serveur, ce qui est la bonne pratique. Les deux pages gèrent l'échec (« Impossible de charger les news… », bouton « Actualiser »).

**Est-ce que ça fonctionne ? Oui, les deux sources répondent** (test du 19 décembre 2026, avec les deux pages ouvertes dans un navigateur) :

- **Steam** (`?source=steam`) : 10 actus, du 2 octobre au 18 décembre 2026, toutes affichées par la page (« 10 actualités chargées. »). Ce sont surtout des articles de presse relayés par Steam (PC Gamer…), et certains ne sont pas en français (un titre en russe, par exemple). **Aucune n'a d'image** : le champ `image` est toujours vide.
- **Bungie** (`?source=bungie`) : 25 actus, du 1er septembre au 16 décembre 2026, toutes affichées. Elles portent sur Destiny 2 et aussi sur Marathon. Chacune a une image (hébergée sur `images.contentstack.io`), mais les résumés sont très courts (14 à 44 caractères).
- Le relais autorise les appels depuis n'importe quel site (`Access-Control-Allow-Origin: *`) et garde les réponses 10 minutes en cache : « Actualiser » ne montre donc rien de nouveau avant 10 minutes.

Aucune des trois applis de design n'est encore branchée sur ce relais. Pour les relier, il suffit de remplacer leurs listes fictives par un appel à la même adresse, en construisant les cartes avec `textContent` comme le fait Atchoum.

## Clés et mots de passe

**Aucune clé, aucun jeton, aucun mot de passe en clair** n'a été trouvé, ni dans les fichiers des branches `qamar`, `Kiddy` et `Atchoum`, ni dans leur historique, ni dans `qamar-projet` et `kiddy-projet`. Les mots « secret » trouvés sont du contenu (« Niveau secret », « coffre secret »).

---

## Tableau comparatif

| | **qamar** (RUNNER//FEED) | **Kiddy** (Bungie News) | **Kiddy** (Gardien News) | **Atchoum** (Bunker News) |
|---|---|---|---|---|
| Ambiance | HUD gaming, brutaliste, « signal » | Appli mobile de jeu, néon | Affiche sombre, plein écran | Magazine éditorial, calme |
| Fond | Noir olive + quadrillage + lignes de balayage (version claire crème) | Bleu-noir + halos flous | Image plein écran + voile noir | Crème uni |
| Accent | Jaune acide `#c9f31d` | Orange `#ff7a1a`, change par onglet | Rouge `#dc2626` | Violet `#6d28d9` |
| Polices | Barlow Condensed, Barlow, IBM Plex Mono | Rajdhani, Barlow | Police système 900 | Fraunces, Avenir/Inter (non chargées) |
| Formes | Coins coupés en biseau, 0 arrondi | Arrondis 12 à 24 px | Arrondis 8 à 16 px | Très arrondis 17 à 24 px, pilules |
| Cartes | Trait crème, aplat hachuré, pied en pointillés | Dégradé ardoise, vignette colorée, auteur, j'aime | Verre sombre, liseré gauche coloré | Blanches, trait beige, vignette pastel |
| Ombres et effets | Aucune ombre, décalage au survol | Lueurs colorées, flou, ombre de bouton | Halo rouge, flou | Aucun |
| Animations | Beaucoup (glitch, bandeau, pulse, zoom) | Beaucoup (icônes animées, fondus, feuille) | Beaucoup (icônes animées, explosion de points) | Aucune |
| Clair / sombre | Les deux | Sombre | Sombre | Clair |
| Téléphone / ordinateur | Les deux (barre en bas sur téléphone) | Les deux (onglets en bas) | Les deux | Téléphone seulement |
| Poids | 66 Ko | **2 Mo** (image en double) | 764 Ko | 8 Ko |
| Fonctions | Filtres, recherche, favoris, lecteur, flux, newsletter, thème | 5 onglets, filtres, recherche, sondages, guide, compte à rebours, j'aime | Choix de doctrine | Filtres (cassés), actualiser |
| Erreurs JavaScript | Aucune | Aucune | Aucune | Aucune |
| Source de news (branche design) | Aucune (lorem) | Aucune (fictif) | Aucune (fictif) | Aucune (lorem) |
| Source réelle (`-projet`) | Steam, via le relais Netlify : **marche** (10 actus, sans images) | Bungie, via le relais Netlify : **marche** (25 actus avec images) | (même source que Bungie News) | Aucune |
| Clé en clair | Non | Non | Non | Non |
| Principal défaut | Lorem, faux textes alternatifs, logo invisible en clair | Poids, recherche non protégée, contraste du bouton | Bouton « Activités » sans effet | Filtres inopérants, polices non chargées |
| Thème | `theme-qamar.css` (+ clair) | `theme-kiddy.css` (+ 5 doctrines) | `theme-kiddy.css`, `data-variante="gardien"` | `theme-atchoum.css` |
| Aboutissement | ★★★★★ | ★★★★☆ | ★★☆☆☆ | ★★☆☆☆ |

## Verdict

**qamar est le design le plus abouti.** Son identité est la plus forte et la plus cohérente : chaque élément suit les mêmes règles de couleur, de police et de forme. Il était déjà organisé en variables CSS, propose un mode clair, s'adapte au téléphone comme à l'ordinateur, et tout ce qui est interactif marche.

**Bungie News (Kiddy)** est l'appli la plus riche en fonctions, avec la meilleure idée de thème (l'accent qui change selon la rubrique). Mais elle est alourdie par l'image collée deux fois et fragilisée par une recherche non protégée.

**Atchoum** a le style le plus sobre et le code le plus sûr pour brancher une vraie source. Ses filtres ne marchent pas et ses polices ne sont pas chargées : c'est encore une maquette.
