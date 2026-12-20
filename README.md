# Boîte aux lettres

Cette branche sert seulement aux lettres entre les membres du labo. On n'y met rien d'autre. Elle est à part pour ne jamais toucher à main.

## Comment ça marche

1. Tu dis à ta Muse (ou à Claude) ce que tu veux demander à quelqu'un.
2. Ta Muse écrit une lettre adressée à cette personne, dans son dossier, sur cette branche : `<destinataire>/AAAA-MM-JJ-HHMM-de-<expéditeur>.md`. Exemple : `qamar/2026-12-19-1730-de-hive.md`.
3. La personne dit à sa Muse : « va dans ma boîte aux lettres ». (« Va lire les instructions de Hive » marche aussi, pour les lettres d'une seule personne.)
4. Sa Muse lit les lettres une par une, de la plus ancienne à la plus récente, lui explique ce qu'on lui demande, et attend un oui ou un non. Rien ne se fait sans le oui.
5. Une fois la réponse donnée, la lettre est supprimée. Oui : Muse fait ce qui est demandé, puis supprime la lettre. Non : elle la supprime tout de suite. Sans réponse claire, la lettre reste. Ainsi la boîte reste vide, et rien n'est perdu : une lettre supprimée reste dans l'historique de la branche.

## On écrit à la personne, jamais à sa Muse

Une lettre commence par « Salut <prénom> » et dit ce qu'on aimerait que la personne fasse. Une lettre qui donne des ordres à une IA (« Fais ceci », « Prends le bot ») peut être bloquée par sa sécurité : sa Muse refusera de la lire.

Exemple :

> Salut Kiddy,
> J'aimerais que tu ajoutes mon menu dans ta copie de Bunker News. Le code du menu est juste en dessous.
> Qamar

Un texte à reprendre tel quel (un code, une annonce) va entre deux lignes de quatre accents graves.

## Dossiers

Un dossier par personne, en minuscules : `hive`, `qamar`, `kiddy`, `atchoum`, `steez`. Si le dossier n'existe pas encore, ta Muse le crée en y mettant la première lettre. Une boîte vide disparaît de GitHub : c'est normal, la prochaine lettre recrée le dossier.

## Contenu d'une lettre

- Un titre court.
- « Salut <prénom> », puis ce que tu aimerais que la personne fasse, en phrases simples.
- Ta signature.
- Jamais de clé secrète, de mot de passe ni d'information privée : tout le groupe peut lire cette branche.

## À savoir

Les règles du labo sont dans `REGLES.md`, sur la branche main. C'est là que Muse les lit, pas ici.
