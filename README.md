# Deux Mains

Un répétiteur de piano pour apprendre à jouer des deux mains, avec les bons gestes et le solfège au fur et à mesure.

- **Séance du jour** : 10, 20 ou 30 minutes, composée chaque jour d'un bon geste, d'un échauffement, d'un peu de solfège et du morceau en cours.
- **Parcours** : sept chapitres qui mêlent leçons de geste, leçons de solfège, exercices de coordination et morceaux.
- **Lecteur** : chaque passage se travaille main droite seule, main gauche seule, en duo avec l'app (elle joue l'autre main), puis ensemble de plus en plus vite. Doigtés sur chaque note, position des mains sur le clavier, affichage en notes qui descendent ou en partition.
- **Sans piano branché**, on joue sur son propre piano en suivant l'écran, puis on s'évalue soi-même. **Piano branché en USB** (MIDI), l'app écoute et corrige.
- **Solfège** : séries de questions courtes, avec répétition espacée (ce qui est su revient de moins en moins souvent).
- **Bibliothèque** : vingt morceaux du domaine public, du débutant à l'intermédiaire, dix exercices de coordination et sept fiches de technique. Chaque carte a un bouton pour écouter le morceau avant de l'ouvrir.
- **Import** d'un fichier MIDI pour travailler le morceau de son choix : l'app propose les doigtés.

C'est une app web sans étape de construction : du HTML, du CSS et du JavaScript servis tels quels. La progression est enregistrée dans le navigateur de l'appareil.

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

Le site est servi par GitHub Pages depuis la branche `main`. Avant de pousser :

1. mettre à jour `DM.VERSION` dans `js/core.js` : c'est la version affichée dans les réglages de l'app ;
2. changer le `?v=` des fichiers dans `index.html`, pour qu'aucun appareil ne mélange anciens et nouveaux fichiers.

## Organisation

Logique pure, testée avec Node (`tests/run.js`) :

- `js/core.js` : noms de notes et utilitaires
- `js/library.js` : exercices et morceaux, écrits dans une petite notation maison
- `js/midifile.js` : import de fichiers MIDI
- `js/engine.js` : sections d'un morceau, déroulé d'une étape (attendre, en rythme, suivre, écouter) et évaluation
- `js/hands.js` : positions des mains, déplacements, doigtés proposés
- `js/store.js` : progression enregistrée sur l'appareil
- `js/progress.js` : étapes d'une section et suite du travail
- `js/notation.js` : mise en mesures, ligatures, liaisons, clés et armures
- `js/figures.js` : schémas des leçons (clavier, mains, posture)
- `js/solfege.js` : cartes de solfège et répétition espacée
- `js/lessons.js` : leçons de geste et de solfège
- `js/course.js` : parcours en chapitres et séance du jour

Interface :

- `js/input.js` : piano en MIDI, touches à l'écran, clavier de l'ordinateur
- `js/audio.js` : métronome et son
- `js/render.js` : dessin des notes qui descendent et du clavier
- `js/staffview.js` : dessin de la partition
- `js/ui.js` : dialogues, réglages, éléments communs
- `js/player.js` : lecteur d'un morceau
- `js/preview.js` : écoute d'un morceau depuis sa carte
- `js/home.js` : accueil, onglets, import
- `js/learn.js` : séance du jour, parcours, leçons, questions
- `js/app.js` : démarrage
