# Deux Mains

Un répétiteur de piano pour apprendre à jouer des deux mains : chaque passage se travaille main droite seule, main gauche seule, puis ensemble, d'abord sans tempo, ensuite en rythme.

C'est une app web sans étape de construction : du HTML, du CSS et du JavaScript servis tels quels.

## Lancer l'app sur le Mac

```bash
node serveur.js
```

Puis ouvrir `http://localhost:4173` dans Chrome (Safari ne sait pas écouter un piano branché en USB). Le fichier `lancer.command` fait les deux d'un double-clic.

## Tests

```bash
node tests/run.js
```

## Mise en ligne

Le site est servi par GitHub Pages depuis la branche `main`. Avant de pousser, mettre à jour `DM.VERSION` dans `js/core.js` : c'est la date affichée dans les réglages de l'app.

## Organisation

- `js/core.js` : noms de notes et utilitaires
- `js/library.js` : exercices et morceaux
- `js/midifile.js` : import de fichiers MIDI
- `js/engine.js` : déroulé d'une étape et évaluation
- `js/store.js` : progression enregistrée sur l'appareil
- `js/input.js` : piano en MIDI, touches à l'écran, clavier de l'ordinateur
- `js/audio.js` : métronome et son
- `js/render.js` : dessin des notes et du clavier
- `js/app.js` : écrans et dialogues
