/* Deux Mains — socle commun : noms de notes et petits utilitaires. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};

  const SHARP = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
  const FLAT = ['Do', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];

  // Deux notes dont les départs sont plus proches que ça (en temps) « tombent ensemble ».
  // Date de la version en ligne, affichée dans les réglages : à changer à chaque mise en ligne.
  DM.VERSION = '19 décembre 2026';

  DM.EPS = 0.04;
  // Les 88 touches : du la le plus grave au do le plus aigu.
  DM.PIANO_LO = 21;
  DM.PIANO_HI = 108;

  DM.pc = midi => ((midi % 12) + 12) % 12;
  DM.isBlack = midi => BLACK[DM.pc(midi)] === 1;
  DM.noteName = (midi, flats) => (flats ? FLAT : SHARP)[DM.pc(midi)];

  // « C4 » (do central) → 60 ; accepte « F#3 » et « Bb2 ».
  DM.parseNote = function (s) {
    const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(s);
    if (!m) throw new Error('Note invalide : ' + s);
    const alter = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
    return LETTER[m[1].toUpperCase()] + alter + (parseInt(m[3], 10) + 1) * 12;
  };

  DM.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  DM.escape = s => String(s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
})(typeof window !== 'undefined' ? window : globalThis);
