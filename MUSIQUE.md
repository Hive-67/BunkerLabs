# Musique à générer

Le jeu attend quatre morceaux. Tant qu'un fichier manque, une ambiance sonore discrète le remplace. Dès qu'il est déposé, le jeu le prend tout seul.

## Comment faire

1. Génère chaque morceau dans Suno, en mode **instrumental**, avec la description de son bloc.
2. Enregistre en **MP3**, sous le nom indiqué, dans `public/audio/musique/`.
3. Le morceau tourne en boucle : choisis une version dont la fin peut s'enchaîner avec le début, ou coupe-la sur un passage calme.
4. Vise 2 à 3 minutes et moins de 4 Mo par fichier.
5. Note le morceau dans CREDITS.md.

Le volume de la musique se règle dans le jeu (Réglages, Audio).

## Les quatre morceaux

### menu.mp3 · Le lanceur

Le vaisseau dérive devant une galaxie inconnue. Immense, calme, un peu triste. On doit avoir envie de rester sur l'écran.

```
Instrumental. Slow cinematic ambient for a science fiction game main menu. Vast, lonely, majestic. Deep sustained synth pads, a distant solo cello, soft glassy bell tones far apart, low sub drone. No drums, no percussion. A sense of an ancient ship drifting through an unknown galaxy. A minor, about 60 bpm, very spacious reverb, seamless loop, no vocals.
```

### intro.mp3 · L'intro « Précédemment dans Stargate »

Environ 90 secondes. Le morceau raconte : la découverte, l'aventure, la fuite, la survie, puis le silence. Il monte doucement, puis retombe sur la dernière carte (« Il ne l'a jamais fait. »).

```
Instrumental. Cinematic orchestral recap theme, 90 seconds, for a science fiction story. Starts mysterious with low strings and a slow pulse, builds with horns and urgent strings in the middle, then falls back to a single fragile piano note and a cold drone at the end. Sense of wonder, then danger, then loneliness. D minor, about 80 bpm, no vocals, no choir words.
```

### vaisseau.mp3 · Le vaisseau à l'abandon

La musique la plus entendue du jeu : elle doit se faire oublier. Sombre, creuse, avec de rares notes. Elle laisse la place aux bruits du vaisseau.

```
Instrumental. Dark minimal ambient for exploring an abandoned ancient starship alone. Very sparse. Low evolving drone, occasional soft dissonant piano notes with long reverb, faint metallic resonances, slow breathing pads. Tense but calm, mysterious, never scary. No melody that repeats, no drums, no rhythm. About 50 bpm feeling, seamless loop, no vocals.
```

### planete.mp3 · La planète des dunes

Du sable à perte de vue, un soleil blanc, le compte à rebours qui tourne. Plus lumineux que le vaisseau, avec une légère tension qui pousse à avancer.

```
Instrumental. Ambient desert exploration theme for a science fiction game. Bright, wide, hot and empty. Airy high pads, slow plucked strings like an oud or a prepared guitar, soft hand percussion very far in the background, a gentle steady pulse that suggests time running out. Hopeful but urgent. E dorian, about 90 bpm, seamless loop, no vocals.
```

## Deux moments sans fichier

- Dans la salle de contrôle, quand Eli découvre la galaxie, le jeu joue quelques secondes une nappe plus claire qu'il génère lui-même.
- Les souvenirs étouffent la musique pendant leur durée.

Si tu veux un morceau à toi pour la galaxie, dépose-le sous le nom `merveille.mp3` et demande à Claude de le brancher (une ligne dans `src/noyau/audio.js`).
