/* Deux Mains — de la liste de notes à la partition : mesures, valeurs de notes, silences, liaisons,
   altérations, hampes et ligatures. Logique pure ; le dessin est dans staffview.js.

   Tout est compté en doubles croches (« ticks ») : 4 pour une noire, 16 pour une ronde. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const N = DM.notation = {};

  // Les valeurs qu'on sait écrire : durée en ticks → figure (w ronde, h blanche, q noire, e croche, s double) et point.
  const VALUES = {
    16: ['w', 0], 12: ['h', 1], 8: ['h', 0], 6: ['q', 1], 4: ['q', 0], 3: ['e', 1], 2: ['e', 0], 1: ['s', 0]
  };
  const NOTE_SIZES = [16, 12, 8, 6, 4, 3, 2, 1];
  const REST_SIZES = [8, 4, 2, 1];
  const COMPOUND_NOTE = [12, 6, 4, 3, 2, 1];
  const COMPOUND_REST = [6, 4, 2, 1];
  // Hauteur d'un silence au-dessus et en dessous de la ligne du milieu, en interlignes.
  const REST_EXTENT = { w: [1, -0.5], h: [0.5, 0], q: [1.25, 1.4], e: [0.7, 1], s: [0.7, 1.95] };

  // Écriture des touches noires avec des dièses ou avec des bémols : lettre (do = 0 … si = 6) et altération.
  const SHARP_LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
  const SHARP_ALTER = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  const FLAT_LETTER = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
  const FLAT_ALTER = [0, -1, 0, -1, 0, 0, -1, 0, -1, 0, -1, 0];
  const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];      // fa do sol ré la mi si
  const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];       // si mi la ré sol do fa

  // Position sur la portée : numéro diatonique (do central = 28, ré = 29…). Chaque cran est une ligne ou un interligne.
  N.CLEF = {
    treble: { bottom: 30, mid: 34 },   // ligne du bas : mi ; ligne du milieu : si
    bass: { bottom: 18, mid: 22 }      // ligne du bas : sol ; ligne du milieu : ré
  };

  N.spell = function (midi, flats) {
    const pc = DM.pc(midi);
    const letter = (flats ? FLAT_LETTER : SHARP_LETTER)[pc];
    return {
      letter: letter,
      alter: (flats ? FLAT_ALTER : SHARP_ALTER)[pc],
      dia: (Math.floor(midi / 12) - 1) * 7 + letter
    };
  };

  // Ce que l'armure impose à chaque lettre : +1 dièse, -1 bémol, 0 rien.
  N.keyAlter = function (fifths) {
    const out = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < Math.abs(fifths || 0) && i < 7; i++) {
      if (fifths > 0) out[SHARP_ORDER[i]] = 1; else out[FLAT_ORDER[i]] = -1;
    }
    return out;
  };

  // Où se posent les altérations de l'armure, en crans au-dessus de la ligne du bas.
  N.keySignature = function (fifths, clef) {
    const sharps = [8, 5, 9, 6, 3, 7, 4];
    const flats = [4, 7, 3, 6, 2, 5, 1];
    const list = (fifths > 0 ? sharps : flats).slice(0, Math.min(7, Math.abs(fifths || 0)));
    return list.map(p => (clef === 'bass' ? p - 2 : p));
  };

  /* ---------- Découper une durée en valeurs qu'on sait écrire ----------
     pos : place dans la mesure (ticks) ; d : durée ; m : { barLen, compound } ; rest : c'est un silence.
     Renvoie la liste des valeurs, à lier entre elles s'il s'agit d'une note. */
  N.split = function (pos, d, m, rest) {
    const out = [];
    const bar = m.barLen;
    const fits = v => {
      if (v > d || pos + v > bar) return false;
      if (m.compound) {
        if (v === 12) return pos % 12 === 0;
        if (v === 6) return pos % 6 === 0;
        if (v === 4) return pos % 6 === 0 || (!rest && pos % 6 === 2);
        if (v === 3) return !rest && pos % 6 === 0;
        if (v === 2) return pos % 2 === 0;
        return true;
      }
      // Mesure à quatre temps : on ne franchit pas le milieu de la mesure, sauf en partant du premier temps
      // (ou avec une blanche posée sur le deuxième).
      if (bar === 16 && pos > 0 && pos < 8 && pos + v > 8 && !(!rest && pos === 4 && v === 8)) return false;
      if (rest) {
        if (v === 8) return pos % 8 === 0 && bar % 8 === 0;
        return pos % v === 0;
      }
      if (v === 16) return pos === 0;
      if (v === 12) return pos % 16 === 0 || (bar === 12 && pos === 0);
      if (v === 8) return pos % 8 === 0 || pos % 8 === 4;
      if (v === 6) return pos % 4 === 0;
      if (v === 4) return pos % 2 === 0;               // noire sur le temps, ou en syncope sur le « et »
      if (v === 3) return pos % 4 === 0 || pos % 4 === 1;
      if (v === 2) return pos % 2 === 0 || (pos % 4 === 1 && d === 2);    // croche entre deux doubles : rare, mais ça s'écrit
      return true;
    };
    const sizes = m.compound ? (rest ? COMPOUND_REST : COMPOUND_NOTE) : (rest ? REST_SIZES : NOTE_SIZES);
    let guard = 0;
    while (d > 0 && guard++ < 256) {
      let take = 1;
      for (let i = 0; i < sizes.length; i++) {
        if (fits(sizes[i])) { take = sizes[i]; break; }
      }
      out.push(take);
      pos += take;
      d -= take;
    }
    return out;
  };

  /* ---------- Construire la partition d'un morceau ----------
     Renvoie { tpb (ticks par temps), barLen, bars, sig: [haut, bas], fifths, compound, pulse,
               staves: { R: { clef, hand, voices: [[éléments]] }, L: … }, beams: [[éléments]] }.
     Élément : { kind: 'note' | 'rest', t, d, bar, type, dots, voice, hand, full (silence d'une mesure entière),
                 heads: [{ midi, dia, alter, acc, idx, finger, tied (suite d'une liaison), tie (liée à la suivante), side }],
                 stem: 1 | -1 | 0, flags, beam (numéro de groupe ou -1), stemEnd (cran où finit la hampe),
                 hidden (silence qu'on ne dessine pas), rise (silence décalé, en crans vers le haut) } */
  N.build = function (piece) {
    const unit = 4 / (piece.beatUnit || 4);                     // noires par temps
    const tpb = 4 * unit;
    const sig = piece.sig || [piece.beatsPerBar, piece.beatUnit || 4];
    const barLen = Math.max(1, Math.round(piece.beatsPerBar * tpb));
    const compound = sig[1] === 8 && sig[0] % 3 === 0;
    const pulse = compound ? 6 : 4;
    const bars = Math.max(1, Math.ceil(piece.totalBeats * tpb / barLen - 1e-6));
    const total = bars * barLen;
    const fifths = piece.fifths || 0;
    const flats = fifths < 0 || (!fifths && !!piece.flats);
    const keyAlter = N.keyAlter(fifths);
    const meter = { barLen: barLen, compound: compound };
    const tick = beats => Math.round(beats * tpb);

    const score = {
      tpb: tpb, barLen: barLen, bars: bars, sig: sig, fifths: fifths, compound: compound, pulse: pulse,
      staves: {}, beams: []
    };

    ['R', 'L'].forEach(hand => {
      const clef = hand === 'R' ? 'treble' : 'bass';
      const mid = N.CLEF[clef].mid;

      // 1. Les notes de la main, rangées par voix, regroupées en accords.
      const byVoice = [];
      piece.notes.forEach((n, idx) => {
        if (n.hand !== hand) return;
        const v = n.v || 0;
        (byVoice[v] = byVoice[v] || []).push({ n: n, idx: idx });
      });
      const voices = [];
      for (let v = 0; v < byVoice.length; v++) {
        const events = [];
        (byVoice[v] || []).forEach(x => {
          const t = DM.clamp(tick(x.n.start), 0, total - 1);
          const end = Math.max(t + 1, tick(x.n.start + x.n.dur));
          let ev = events[events.length - 1];
          if (!ev || ev.t !== t) {
            ev = { t: t, end: end, items: [] };
            events.push(ev);
          }
          ev.end = Math.max(ev.end, end);
          if (!ev.items.some(it => it.n.midi === x.n.midi)) ev.items.push(x);
        });
        // Une voix ne joue qu'une chose à la fois : une note qui déborde s'arrête à la suivante.
        events.forEach((ev, i) => {
          const next = i + 1 < events.length ? events[i + 1].t : total;
          ev.end = Math.min(ev.end, next, total);
        });

        // 2. On déroule la voix : silences dans les trous, notes découpées aux barres de mesure.
        const els = [];
        const emit = (from, to, ev) => {
          let t = from;
          let first = true;
          while (t < to) {
            const bar = Math.floor(t / barLen);
            const barStart = bar * barLen;
            const stop = Math.min(to, barStart + barLen);
            if (!ev && t === barStart && stop === barStart + barLen) {
              els.push({ kind: 'rest', t: t, d: barLen, bar: bar, type: 'w', dots: 0, voice: v, hand: hand, full: true, heads: [], stem: 0, flags: 0, beam: -1 });
            } else {
              let pos = t - barStart;
              N.split(pos, stop - t, meter, !ev).forEach(val => {
                const el = {
                  kind: ev ? 'note' : 'rest', t: barStart + pos, d: val, bar: bar,
                  type: VALUES[val][0], dots: VALUES[val][1], voice: v, hand: hand,
                  heads: [], stem: 0, flags: 0, beam: -1
                };
                if (ev) {
                  el.heads = ev.items.map(x => {
                    const sp = N.spell(x.n.midi, flats);
                    return {
                      midi: x.n.midi, dia: sp.dia, letter: sp.letter, alter: sp.alter, acc: '',
                      idx: x.idx, finger: first ? (x.n.finger || 0) : 0, tied: !first, tie: false, side: 0
                    };
                  }).sort((a, b) => a.dia - b.dia || a.midi - b.midi);
                  const prev = first ? null : els[els.length - 1];
                  if (prev) prev.heads.forEach(h => { h.tie = true; });
                  first = false;
                }
                els.push(el);
                pos += val;
              });
            }
            t = stop;
          }
        };
        let cursor = 0;
        events.forEach(ev => {
          if (ev.t > cursor) emit(cursor, ev.t, null);
          emit(ev.t, ev.end, ev);
          cursor = ev.end;
        });
        if (cursor < total) emit(cursor, total, null);
        voices.push(els);
      }
      if (!voices.length) {
        const els = [];
        for (let b = 0; b < bars; b++) {
          els.push({ kind: 'rest', t: b * barLen, d: barLen, bar: b, type: 'w', dots: 0, voice: 0, hand: hand, full: true, heads: [], stem: 0, flags: 0, beam: -1 });
        }
        voices.push(els);
      }

      // 3. Quelles voix jouent dans quelle mesure : sert aux silences à montrer et au sens des hampes.
      const busy = voices.map(els => {
        const set = {};
        els.forEach(el => { if (el.kind === 'note') set[el.bar] = true; });
        return set;
      });
      const pitch = voices.map(els => {
        let sum = 0;
        let n = 0;
        els.forEach(el => el.heads.forEach(h => { sum += h.midi; n++; }));
        return n ? sum / n : 0;
      });
      // La voix la plus aiguë a les hampes en haut quand deux voix partagent une mesure.
      let upper = 0;
      for (let v = 1; v < voices.length; v++) if (pitch[v] > pitch[upper]) upper = v;

      voices.forEach((els, v) => {
        els.forEach(el => {
          const others = voices.some((o, k) => k !== v && busy[k][el.bar]);
          if (el.kind === 'rest') {
            // Un silence ne se montre que si sa voix joue dans la mesure, ou si personne n'y joue (voix principale).
            el.hidden = !(busy[v][el.bar] || (!others && v === 0));
            el.rise = 0;
            if (others && busy[v][el.bar]) {
              // Deux voix dans la mesure : le silence s'écarte, et passe au-dessus (ou en dessous)
              // de la note que l'autre voix joue au même instant.
              const up = v === upper;
              const ext = REST_EXTENT[el.type];
              let rise = up ? 4 : -4;
              voices.forEach((o, k) => {
                if (k === v) return;
                o.forEach(n => {
                  if (n.kind !== 'note' || n.t !== el.t) return;
                  n.heads.forEach(h => {
                    if (up) rise = Math.max(rise, 2 * Math.ceil((h.dia - mid) / 2 + ext[1] + 0.9));
                    else rise = Math.min(rise, -2 * Math.ceil((mid - h.dia) / 2 + ext[0] + 0.9));
                  });
                });
              });
              el.rise = rise;
            }
            return;
          }
          el.split = others;                      // deux voix dans la mesure
          if (others) {
            el.stem = v === upper ? 1 : -1;
          } else {
            let above = 0;
            let below = 0;
            el.heads.forEach(h => {
              above = Math.max(above, h.dia - mid);
              below = Math.max(below, mid - h.dia);
            });
            el.stem = above >= below ? -1 : 1;
          }
          el.flags = el.type === 'e' ? 1 : el.type === 's' ? 2 : 0;
        });

        // 4. Ligatures : les croches et doubles croches d'un même temps se relient.
        let group = [];
        const close = () => {
          if (group.length > 1) {
            const id = score.beams.length;
            let stem = group[0].stem;
            if (!group[0].split) {
              let above = 0;
              let below = 0;
              group.forEach(el => el.heads.forEach(h => {
                above = Math.max(above, h.dia - mid);
                below = Math.max(below, mid - h.dia);
              }));
              stem = above >= below ? -1 : 1;
            }
            group.forEach(el => {
              el.beam = id;
              el.stem = stem;
              el.flags = 0;
            });
            score.beams.push(group);
          }
          group = [];
        };
        els.forEach(el => {
          const short = el.kind === 'note' && (el.type === 'e' || el.type === 's');
          const last = group[group.length - 1];
          if (last && !(short && el.bar === last.bar && el.t === last.t + last.d &&
              Math.floor((el.t % barLen) / pulse) === Math.floor((last.t % barLen) / pulse))) close();
          if (short) group.push(el);
        });
        close();

        // 5. Dans un accord, deux notes voisines ne tiennent pas l'une sur l'autre : on en décale une.
        els.forEach(el => {
          if (el.heads.length < 2) return;
          const list = el.stem < 0 ? el.heads.slice().reverse() : el.heads;
          let prev = null;
          list.forEach(h => {
            if (prev && Math.abs(h.dia - prev.dia) === 1 && !prev.side) h.side = 1;
            prev = h;
          });
        });
      });

      // 6. Altérations : on n'écrit que ce qui change par rapport à l'armure et au début de la mesure.
      const all = [].concat.apply([], voices).filter(el => el.kind === 'note');
      all.sort((a, b) => a.t - b.t || a.voice - b.voice);
      let bar = -1;
      let state = {};
      all.forEach(el => {
        if (el.bar !== bar) {
          bar = el.bar;
          state = {};
        }
        el.heads.forEach(h => {
          const cur = state[h.dia] != null ? state[h.dia] : keyAlter[h.letter];
          if (!h.tied && h.alter !== cur) h.acc = h.alter > 0 ? '#' : h.alter < 0 ? 'b' : 'n';
          state[h.dia] = h.alter;
        });
        // Deux altérations trop proches dans un accord : on les met sur deux colonnes.
        let col = 0;
        let lastDia = null;
        el.heads.slice().reverse().forEach(h => {
          if (!h.acc) return;
          col = lastDia != null && lastDia - h.dia < 6 ? col + 1 : 0;
          h.accCol = col;
          lastDia = h.dia;
        });
      });

      // 7. Longueur des hampes : trois interlignes et demi, jusqu'à la ligne du milieu pour les notes lointaines.
      all.forEach(el => {
        if (el.type === 'w' || el.beam >= 0) return;
        const lo = el.heads[0].dia;
        const hi = el.heads[el.heads.length - 1].dia;
        el.stemEnd = el.stem > 0 ? Math.max(hi + 7, mid) : Math.min(lo - 7, mid);
      });

      score.staves[hand] = { hand: hand, clef: clef, voices: voices };
    });

    // 8. Pente des ligatures : de la première à la dernière note, sans jamais trop pencher.
    score.beams.forEach(group => {
      const stem = group[0].stem;
      const tip = el => (stem > 0 ? el.heads[el.heads.length - 1].dia + 7 : el.heads[0].dia - 7);
      const first = group[0];
      const last = group[group.length - 1];
      const span = last.t - first.t;
      let rise = DM.clamp(tip(last) - tip(first), -2, 2);
      let base = tip(first);
      // Aucune hampe ne doit devenir trop courte : on remonte (ou on descend) toute la barre.
      group.forEach(el => {
        const at = base + rise * (el.t - first.t) / span;
        const need = tip(el) - 1.5 * stem;
        if (stem > 0 && at < need) base += need - at;
        if (stem < 0 && at > need) base -= at - need;
      });
      group.forEach(el => { el.stemEnd = base + rise * (el.t - first.t) / span; });
    });

    return score;
  };

  // Comment on compte une position dans la mesure : « 1 », « et », « 2 »… (pos en ticks).
  N.countLabel = function (pos, score) {
    const beat = score.compound ? 2 : score.tpb >= 4 ? 4 : 2;      // ticks par chiffre compté
    if (pos % beat === 0) return String(pos / beat + 1);
    return pos % (beat / 2) === 0 ? 'et' : '';
  };
})(typeof window !== 'undefined' ? window : globalThis);
