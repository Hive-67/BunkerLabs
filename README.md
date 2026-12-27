# Bunker News

L'appli de news de la formation. Elle réunit les trois sources du relais et les trois designs des participants, transformés en thèmes.

## Ce qu'elle fait

- **Trois sources en direct** : Bungie (news officielles), Steam (actus Destiny 2) et Jeuxvideo.com (flux RSS). Elles sont chargées en même temps, puis mélangées et triées de la plus récente à la plus ancienne.
- **Trois thèmes**, un par participant, au choix en haut de la page :
  - **qamar** (RUNNER//FEED) : sombre, jaune acide, coins coupés. Il a aussi un bouton *Mode clair*.
  - **Kiddy** (Bungie News) : sombre, halos colorés. La couleur change avec la source affichée : orange pour Bungie, cyan pour Steam, violet pour Jeuxvideo.com, bleu pour Aujourd'hui.
  - **Atchoum** (Bunker News) : clair, éditorial, serif, sur une colonne de téléphone.

  L'appli retient le thème choisi pour la prochaine visite.
- **Aujourd'hui** : la date et l'heure en direct dans l'en-tête, et un filtre qui ne garde que les news du jour.
- **L'heure de chaque news** : « Aujourd'hui · 21:20 », « Hier · 12:39 » ou « 16 déc. · 18:00 ».
- **Actualiser** : recharge les trois sources. L'appli le fait aussi toute seule toutes les 10 minutes, et quand on revient sur la page.
- **Filtres** : Tout, Aujourd'hui, Bungie, Steam, Jeuxvideo.com, avec le nombre de news pour chacun.
- **À la une** : la news la plus récente du filtre choisi. Un clic sur une carte ouvre l'article d'origine.
- **Si une source ne répond pas**, l'appli le dit et affiche quand même les deux autres.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | L'appli (une seule page, sans installation) |
| `theme-qamar.css`, `theme-kiddy.css`, `theme-atchoum.css` | Les trois thèmes. Ils utilisent les mêmes variables, et l'appli passe de l'un à l'autre en changeant de fichier. |
| `THEMES.md` | L'analyse des trois designs et le tableau comparatif |
| `NOTES.md` | Ce qui est fait, ce qui reste |

## Les sources

Toutes passent par le relais de la formation :

- `https://formation-news--bunkerwebb.netlify.app/api/news?source=bungie`
- `https://formation-news--bunkerwebb.netlify.app/api/news?source=steam`
- `https://formation-news--bunkerwebb.netlify.app/api/news?source=rss&url=https://www.jeuxvideo.com/rss/rss-news.xml`

Le relais n'accepte que certains flux RSS : Jeuxvideo.com et Gamekult marchent, les flux anglais testés sont refusés. Pour changer de flux, on modifie la ligne `rss` du tableau `SOURCES` dans `index.html`.

**Aucune clé dans le code** : la clé Bungie reste sur le serveur du relais.

## Voir l'appli

En ligne : **https://bunker-news--atelie-staff.netlify.app** (nom de la branche, deux tirets, `atelie-staff` sans r, `.netlify.app`). L'adresse se met à jour toute seule environ une minute après chaque envoi. On peut aussi ouvrir `index.html` directement dans un navigateur.

## Les catégories (lot 15)

En haut de la page, neuf onglets : Jeux, Bunker, Monde, France, Tech, Sciences, Culture, Sport, Détente. On touche, ou on glisse le doigt à gauche ou à droite. Adresse directe : `#` et le nom en minuscules au bout du lien (`#sport`, `#monde`…).

- **Jeux** : Bungie, Steam et Jeuxvideo.com, par le relais.
- **Bunker** : les articles de la branche `bunker-news` (`actus.json`), lus tout seuls par la ligne de `_redirects`, plus l'article de la Presse Bunker.
- **Monde, France, Tech, Sciences, Culture, Sport** : le fichier `monde.json`. Le champ `categorie` de l'article choisit l'onglet. Un onglet sans article ne s'affiche pas.
- **Détente** : les phrases du jour et l'horoscope.

Ajouter un onglet : une ligne dans `CATEGORIES` (`index.html`), puis des articles avec cette `categorie`.

## Les News de Rasputine (monde.json)

Ces onglets lisent le fichier `monde.json`, à la racine de la branche : des synthèses courtes, un avis de Rasputine et le lien de chaque source. Le format et les règles de ton sont écrits dans `_mode_emploi`, en haut du fichier. Sur un drame, `ton` vaut `grave` et il n'y a aucune moquerie.

## Thème Hive

`theme-hive.css` (lot 9) : rouge et noir, repris des News de Face, avec le spectre (`spectre-hive.webp`) et le logo du Bunker (`logo-bunker.webp`). Si une image manque, un losange braise la remplace. Il a un mode jour et un mode nuit.

## Les phrases du jour (phrases.json)

Depuis le lot 12 (25/12/2026), l'onglet Détente (avant, la section Monde) affiche une citation, une phrase philosophique et une phrase de motivation. La page les choisit selon la date : elles changent toutes seules, sans tâche à lancer. Il y en a 31 de chaque, puis ça recommence.

## L'horoscope de Rasputine (horoscope.json)

Un horoscope pour rire, dans l'onglet Détente (lot 12). On touche son signe, la page le retient. Le texte assemble une humeur, un conseil et un porte-bonheur selon la date et le signe : il change tout seul chaque jour.

## L'en-tête (lot 14)

Il est le même pour tous les thèmes et prend leurs couleurs, leurs polices et leurs formes. En descendant, le haut se range : il reste la ligne des catégories et la progression, avec le petit spectre qui avance. Spectre rouge pour Hive et Kiddy, spectre glace (`spectre-givre.webp`) pour Qamar et Atchoum. Les blocs suivis par les repères sont dans `LISTES`, dans `index.html`.

## Source Le Bunker (actus.json)

Depuis le lot 2 (23/12/2026), une quatrième source, **Le Bunker**, lit le fichier `actus.json` à la racine de la branche. Ses articles s'ouvrent en entier dans l'appli, avec un bouton retour ; les autres sources ouvrent toujours l'article d'origine. Filtre, compteurs, À la une et Actualiser couvrent aussi Le Bunker. Les trois thèmes sont inchangés.

Format d'`actus.json` : un objet avec `_mode_emploi` et `articles` (du plus récent au plus ancien). Chaque article : `id` unique en minuscules et tirets, `date` ISO avec fuseau, `titre`, `resume` pour la carte, `corps` en texte simple avec paragraphes séparés par une ligne vide, `sources` en liste de `{nom, url}`, `image` (visuel officiel d'éditeur uniquement, sinon `null`), `tags`. On garde les 30 derniers jours. Articles originaux en français, jamais de copie ni de traduction mot à mot, rumeur marquée « Rumeur », info à source unique signalée.
