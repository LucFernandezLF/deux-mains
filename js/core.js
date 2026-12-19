/* Deux Mains — socle commun : noms de notes et petits utilitaires. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};

  const SHARP = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
  const FLAT = ['Do', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];

  // Date de la version en ligne, affichée dans les réglages : à changer à chaque mise en ligne.
  DM.VERSION = '19 décembre 2026, V2';

  // Deux notes dont les départs sont plus proches que ça (en temps) « tombent ensemble ».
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

  // L'heure passe par ici pour que les tests puissent la fixer.
  DM.clock = { now: () => Date.now() };

  // Numéro du jour (date locale) : sert aux révisions espacées et à la séance du jour.
  DM.dayNum = function (ms) {
    const d = new Date(ms == null ? DM.clock.now() : ms);
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  };

  DM.dayKey = function (ms) {
    const d = new Date(ms == null ? DM.clock.now() : ms);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  // Hasard reproductible (mulberry32) : même graine, même suite. Utile pour les tests et pour
  // qu'une séance du jour reste la même si on la rouvre.
  DM.rng = function (seed) {
    let a = seed >>> 0;
    const next = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = n => Math.floor(next() * n);
    next.pick = list => list[Math.floor(next() * list.length)];
    next.shuffle = list => {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
      }
      return out;
    };
    return next;
  };
})(typeof window !== 'undefined' ? window : globalThis);
