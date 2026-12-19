/* Deux Mains — où on en est : liste des morceaux, étapes disponibles, progression, prochaine étape à travailler.
   Logique pure (lit seulement la mémoire locale). */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  let all = null;
  const availCache = {};

  DM.pieces = {
    // Le contenu fourni, plus les morceaux importés (avec des doigtés proposés s'ils n'en ont pas).
    all() {
      if (!all) {
        const imported = DM.store.data().imported.map(p => {
          const copy = Object.assign({}, p, { notes: p.notes.map(n => Object.assign({}, n)) });
          DM.finalizePiece(copy);
          return DM.hands ? DM.hands.fingerPiece(copy) : copy;
        });
        all = DM.LIBRARY.concat(imported);
      }
      return all;
    },
    get(id) {
      return DM.pieces.all().find(p => p.id === id) || null;
    },
    reload() {
      all = null;
    }
  };

  const P = DM.progress = {
    // L'app entend-elle ce qui est joué ? Oui avec un piano branché, ou si on a choisi de jouer sur l'écran.
    heard() {
      return !!(DM.input && DM.input.connected()) || DM.store.setting('noMidi', 'free') === 'screen';
    },

    path() {
      return DM.pathFor(P.heard());
    },

    // Quelles étapes du parcours ont un sens pour cette section (une main peut ne rien y jouer).
    avail(piece, sec, path) {
      const key = piece.id + '|' + sec.key + '|' + path.length + '|' + piece.notes.length;
      if (!availCache[key]) {
        let r = false;
        let l = false;
        piece.notes.forEach(n => {
          if (n.start < sec.from - 1e-6 || n.start >= sec.to - 1e-6) return;
          if (n.hand === 'R') r = true; else l = true;
        });
        availCache[key] = path.map(st => (
          st.duo ? (r && l) : st.hands === 'R' ? r : st.hands === 'L' ? l : st.mode === 'wait' ? (r && l) : (r || l)
        ));
      }
      return availCache[key];
    },

    // Une étape compte-t-elle dans la progression ? Pour « morceau entier », seules les étapes à deux mains
    // comptent : les mains séparées ont déjà été travaillées section par section.
    counts(piece, sections, sec, st) {
      return !(sections.length > 1 && sec.key === 'all' && (st.hands !== 'B' || st.mode === 'wait'));
    },

    section(piece, sections, sec, path) {
      const a = P.avail(piece, sec, path);
      let done = 0;
      let total = 0;
      path.forEach((st, i) => {
        if (!a[i] || !P.counts(piece, sections, sec, st)) return;
        total++;
        const e = DM.store.step(piece.id, sec.key, st.key);
        if (e && e.ok) done++;
      });
      return { done: done, total: total };
    },

    // Part des étapes validées, entre 0 et 1.
    piece(piece, path) {
      path = path || P.path();
      const sections = DM.sectionsFor(piece);
      let done = 0;
      let total = 0;
      sections.forEach(sec => {
        const p = P.section(piece, sections, sec, path);
        done += p.done;
        total += p.total;
      });
      return total ? done / total : 0;
    },

    // La prochaine étape à valider : { section, stepIdx, step }, ou null quand tout est fait.
    next(piece, path) {
      path = path || P.path();
      const sections = DM.sectionsFor(piece);
      for (const sec of sections) {
        const a = P.avail(piece, sec, path);
        for (let i = 0; i < path.length; i++) {
          if (!a[i] || !P.counts(piece, sections, sec, path[i])) continue;
          const e = DM.store.step(piece.id, sec.key, path[i].key);
          if (!(e && e.ok)) return { section: sec, stepIdx: i, step: path[i] };
        }
      }
      return null;
    },

    // Une ligne pour dire où on en est : « Mesures 1 à 4 · main droite ».
    describe(target) {
      if (!target) return 'Tout est validé';
      const st = target.step;
      const what = st.duo ? st.label.toLowerCase() : st.hands === 'B' ? 'les deux mains ' + st.sub : st.label.toLowerCase();
      return (target.section.key === 'all' ? '' : target.section.label + ' · ') + what;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
