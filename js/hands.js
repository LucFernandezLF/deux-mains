/* Deux Mains — les mains : où poser chaque doigt, quand la main se déplace, et quels doigtés proposer
   pour un morceau qui n'en a pas. Logique pure. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const H = DM.hands = {};

  const WHITE_PC = [0, 2, 4, 5, 7, 9, 11];
  const NAMES = ['do', 'do♯', 'ré', 'ré♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'];
  const NAMES_FLAT = ['do', 'ré♭', 'ré', 'mi♭', 'mi', 'fa', 'sol♭', 'sol', 'la♭', 'la', 'si♭', 'si'];
  H.FINGER = ['', 'pouce', 'index', 'majeur', 'annulaire', 'petit doigt'];

  // Rang d'une touche parmi les blanches (une noire tombe entre deux blanches : x,5).
  function white(midi) {
    const oct = Math.floor(midi / 12);
    const pc = DM.pc(midi);
    const i = WHITE_PC.indexOf(pc);
    return i >= 0 ? oct * 7 + i : oct * 7 + WHITE_PC.indexOf(pc - 1) + 0.5;
  }
  function fromWhite(x) {
    x = Math.round(x);
    const oct = Math.floor(x / 7);
    return oct * 12 + WHITE_PC[x - oct * 7];
  }
  // n touches blanches plus loin, en partant d'une touche qui peut être noire.
  function stepWhite(x, n) {
    return n > 0 ? Math.floor(x) + n : n < 0 ? Math.ceil(x) + n : x;
  }

  /* ---------- Positions de la main ---------- */

  // Écart maximal, en touches blanches, entre deux doigts d'une main posée (ouverte au besoin).
  const reach = (f, g) => Math.abs(f - g) + (f === 1 || g === 1 ? 3 : 2);

  // Le doigt f peut-il jouer la touche m sans déplacer la main posée selon « map » ?
  // Main droite : un doigt de numéro plus grand joue plus aigu. Main gauche : l'inverse.
  function fits(map, f, m, dir) {
    // Même doigt, touche voisine d'un demi-ton (ré puis ré dièse) : la main n'a pas bougé.
    if (map[f] != null) return Math.abs(white(map[f]) - white(m)) <= 0.5;
    for (let g = 1; g <= 5; g++) {
      if (map[g] == null) continue;
      if (map[g] === m) return false;
      if ((g < f) !== ((map[g] - m) * dir < 0)) return false;
      if (Math.abs(white(map[g]) - white(m)) > reach(f, g)) return false;
    }
    return true;
  }

  // De combien la main doit s'ouvrir ou se resserrer pour que le doigt f atteigne m (0 : naturellement).
  function stretch(map, f, m) {
    let near = 0;
    for (let g = 1; g <= 5; g++) {
      if (g === f || map[g] == null) continue;
      if (!near || Math.abs(g - f) < Math.abs(near - f)) near = g;
    }
    if (!near) return 0;
    return Math.abs(Math.abs(white(m) - white(map[near])) - Math.abs(f - near));
  }

  // Place les doigts qui ne jouent pas. Un doigt qui jouait dans la position précédente et n'a pas besoin
  // de bouger reste sur sa touche ; les autres se posent sur les touches blanches voisines.
  function complete(map, dir, before, guess) {
    const known = [];
    for (let f = 1; f <= 5; f++) if (map[f] != null) known.push(f);
    if (!known.length) return null;
    const out = Object.assign({}, map);
    if (before) {
      for (let f = 1; f <= 5; f++) {
        if (out[f] != null || before[f] == null) continue;
        if (fits(out, f, before[f], dir) && stretch(out, f, before[f]) <= 1) out[f] = before[f];
      }
    }
    if (!guess) return out;
    const used = {};
    const have = [];
    for (let f = 1; f <= 5; f++) if (out[f] != null) { used[out[f]] = true; have.push(f); }
    for (let f = 1; f <= 5; f++) {
      if (out[f] != null) continue;
      let below = null;
      let above = null;
      have.forEach(k => {
        if (k < f) below = k;
        else if (above === null) above = k;
      });
      let x;
      if (below !== null && above !== null) {
        x = white(out[below]) + (white(out[above]) - white(out[below])) * (f - below) / (above - below);
      } else if (below !== null) {
        x = stepWhite(white(out[below]), dir * (f - below));
      } else {
        x = stepWhite(white(out[above]), -dir * (above - f));
      }
      const m = fromWhite(x);
      if (m < DM.PIANO_LO || m > DM.PIANO_HI || used[m]) continue;   // pas de place pour ce doigt : on ne le montre pas
      out[f] = m;
      used[m] = true;
    }
    return out;
  }

  // Découpe la partie d'une main en positions : tant que chaque doigt garde sa touche, la main ne bouge pas.
  // Renvoie, dans l'ordre du temps : [{ from, to, showAt, keys: { doigt: touche }, played: { doigt: true },
  //   lo, hi (touches jouées extrêmes), first, last (première et dernière note, si elles sont seules) }].
  H.positions = function (piece, hand) {
    const dir = hand === 'R' ? 1 : -1;
    const groups = [];
    piece.notes.forEach(n => {
      if (n.hand !== hand || !n.finger) return;
      const g = groups[groups.length - 1];
      if (g && n.start - g.start <= DM.EPS) g.notes.push(n);
      else groups.push({ start: n.start, notes: [n] });
    });

    const segs = [];
    let cur = null;      // { from, map, groups: [indices], intro: { doigt: groupe où il a pris sa touche } }
    groups.forEach((g, gi) => {
      let ok = !!cur;
      if (cur) {
        const trial = Object.assign({}, cur.map);
        g.notes.forEach(n => {
          if (!fits(trial, n.finger, n.midi, dir)) ok = false;
          trial[n.finger] = n.midi;
        });
      }
      if (!ok) {
        const next = { from: g.start, map: {}, groups: [], intro: {} };
        if (cur) {
          // Les dernières notes de l'ancienne position appartenaient peut-être déjà à la nouvelle :
          // on les y rattache si la main y est plus naturelle (moins ouverte).
          // Ce que la main va tenir juste après : les quelques groupes de notes suivants, tant qu'ils vont ensemble.
          const ahead = {};
          for (let k = gi; k < groups.length && k < gi + 4; k++) {
            const next4 = Object.assign({}, ahead);
            let together = true;
            groups[k].notes.forEach(n => {
              if (!fits(next4, n.finger, n.midi, dir)) together = false;
              next4[n.finger] = n.midi;
            });
            if (!together) break;
            Object.assign(ahead, next4);
          }
          let take = 0;
          for (let back = 1; back <= 6 && back < cur.groups.length; back++) {
            const block = cur.groups.slice(cur.groups.length - back);
            const first = block[0];
            const notes = [].concat.apply([], block.map(i => groups[i].notes));
            if (!notes.every(n => cur.intro[n.finger] >= first)) continue;
            const base = {};
            Object.keys(cur.map).forEach(f => { if (cur.intro[f] < first) base[f] = cur.map[f]; });
            const trial = Object.assign({}, ahead);
            let good = true;
            let before = 0;
            let after = 0;
            notes.forEach(n => {
              if (ahead[n.finger] != null ? ahead[n.finger] !== n.midi : !fits(trial, n.finger, n.midi, dir)) good = false;
              before = Math.max(before, stretch(base, n.finger, n.midi));
              after = Math.max(after, stretch(ahead, n.finger, n.midi));
              trial[n.finger] = n.midi;
            });
            if (good && after < before) take = back;
          }
          if (take) {
            const block = cur.groups.splice(cur.groups.length - take, take);
            block.forEach(i => groups[i].notes.forEach(n => {
              delete cur.map[n.finger];
              delete cur.intro[n.finger];
              if (next.intro[n.finger] == null) next.intro[n.finger] = i;
              next.map[n.finger] = n.midi;
            }));
            next.groups = block;
            next.from = groups[block[0]].start;
          }
        }
        cur = next;
        segs.push(cur);
      }
      g.notes.forEach(n => {
        if (cur.intro[n.finger] == null) cur.intro[n.finger] = gi;
        cur.map[n.finger] = n.midi;
      });
      cur.groups.push(gi);
    });

    const single = g => (g.notes.length === 1 ? { finger: g.notes[0].finger, midi: g.notes[0].midi } : null);
    segs.forEach((s, i) => {
      const firstG = groups[s.groups[0]];
      const lastG = groups[s.groups[s.groups.length - 1]];
      s.to = i + 1 < segs.length ? segs[i + 1].from : piece.totalBeats;
      // Une note isolée (un doigt qui enjambe le pouce, par exemple) ne dit pas où sont les autres doigts.
      const alone = s.groups.length === 1 && firstG.notes.length === 1 && i > 0;
      s.keys = complete(s.map, dir, i ? segs[i - 1].map : null, !alone);
      s.played = {};
      s.lo = 127;
      s.hi = 0;
      Object.keys(s.map).forEach(f => {
        s.played[f] = true;
        s.lo = Math.min(s.lo, s.map[f]);
        s.hi = Math.max(s.hi, s.map[f]);
      });
      s.first = single(firstG);
      s.last = single(lastG);
      s.lastStart = lastG.start;
    });
    segs.forEach(s => {
      delete s.map;
      delete s.groups;
      delete s.intro;
    });
    // La main fantôme rejoint sa nouvelle place à mi-chemin entre la dernière note de l'ancienne et la première de la nouvelle.
    segs.forEach((s, i) => { s.showAt = i ? (segs[i - 1].lastStart + s.from) / 2 : -Infinity; });
    return segs;
  };

  // La position à montrer à l'instant t (la première, avant le début).
  H.positionAt = function (segs, t) {
    if (!segs || !segs.length) return null;
    let cur = segs[0];
    for (let i = 1; i < segs.length; i++) {
      if (segs[i].showAt <= t) cur = segs[i]; else break;
    }
    return cur;
  };

  // « do central », « sol sous le do central »…
  H.keyLabel = function (midi, flats) {
    const name = (flats ? NAMES_FLAT : NAMES)[DM.pc(midi)];
    if (midi === 60) return 'do central';
    if (DM.pc(midi) === 0) {
      const n = Math.abs(midi - 60) / 12;
      const side = midi > 60 ? 'au-dessus' : 'en dessous';
      return n === 1 ? 'do, une octave ' + side + ' du do central' : 'do, ' + n + ' octaves ' + side + ' du do central';
    }
    if (midi > 60 && midi < 72) return name + ' au-dessus du do central';
    if (midi > 48 && midi < 60) return name + ' sous le do central';
    return name + (midi < 60 ? ' grave' : ' aigu');
  };

  // Phrase pour placer une main : on donne le doigt du bas (pouce à droite, petit doigt à gauche).
  H.describe = function (seg, hand, flats) {
    if (!seg || !seg.keys) return '';
    const f = hand === 'R' ? 1 : 5;
    const pick = seg.keys[f] != null ? f : [1, 2, 3, 4, 5].find(g => seg.keys[g] != null);
    if (pick == null) return '';
    return (hand === 'R' ? 'Main droite : ' : 'Main gauche : ') + H.FINGER[pick] + ' sur ' + H.keyLabel(seg.keys[pick], flats);
  };

  // Les vrais déplacements d'une main entre « from » et « to » :
  // [{ beat, bar, dir: 'monte' | 'descend', kind: 'pouce' | 'croise' | 'deplace', lo, hi }].
  //   pouce   : le pouce passe sous la main (gammes)
  //   croise  : un doigt enjambe le pouce
  //   deplace : toute la main change de place
  // Un accord qui change de forme sans que la main se déplace n'est pas signalé, un doigt qui s'allonge
  // d'une touche non plus.
  H.shifts = function (segs, hand, from, to, beatsPerBar) {
    const dir = hand === 'R' ? 1 : -1;
    const out = [];
    for (let i = 1; i < segs.length; i++) {
      const a = segs[i - 1];
      const b = segs[i];
      if (b.from <= from + 1e-6 || b.from >= to - 1e-6) continue;
      let kind = '';
      let way = 0;
      if (a.last && b.first) {
        const step = (b.first.midi - a.last.midi) * dir;       // > 0 : vers le petit doigt
        if (b.first.finger === 1 && a.last.finger > 1 && a.last.finger < 5 && step > 0) { kind = 'pouce'; way = dir; }
        else if (a.last.finger === 1 && b.first.finger > 1 && b.first.finger < 5 && step < 0) { kind = 'croise'; way = -dir; }
      }
      if (!kind) {
        const dl = b.lo - a.lo;
        const dh = b.hi - a.hi;
        if (dl > 0 && dh > 0) way = 1;
        else if (dl < 0 && dh < 0) way = -1;
        else continue;
        // Un doigt qui garde sa touche ancre la main : elle change de forme, elle ne se déplace pas.
        const common = [1, 2, 3, 4, 5].filter(f => a.played[f] && b.played[f]);
        if (common.some(f => a.keys[f] === b.keys[f])) continue;
        // Une note seule, à une touche de là où ce même doigt jouait : le doigt s'allonge, la main reste.
        const lone = Object.keys(a.played).length === 1 || Object.keys(b.played).length === 1;
        if (lone && common.length === 1 && Math.abs(white(b.keys[common[0]]) - white(a.keys[common[0]])) < 2) continue;
        kind = 'deplace';
      }
      out.push({
        beat: b.from, bar: Math.floor(b.from / beatsPerBar + 1e-6) + 1,
        dir: way > 0 ? 'monte' : 'descend', kind: kind, lo: Math.min(a.lo, b.lo), hi: Math.max(a.hi, b.hi)
      });
    }
    return out;
  };

  /* ---------- Doigtés proposés ----------
     Pour chaque paire de doigts, l'écart possible entre leurs deux touches, en demi-tons, du doigt de plus
     petit numéro vers l'autre, main droite : [min possible, min confortable, min détendu, max détendu,
     max confortable, max possible]. D'après le modèle ergonomique de Parncutt et al. (1997), simplifié. */
  const SPAN = {
    12: [-5, -3, 1, 5, 8, 10], 13: [-4, -2, 3, 7, 10, 12], 14: [-3, -1, 5, 9, 12, 14], 15: [-1, 1, 7, 10, 13, 15],
    23: [1, 1, 1, 2, 3, 5], 24: [1, 1, 3, 4, 5, 7], 25: [2, 2, 5, 6, 8, 10],
    34: [1, 1, 1, 2, 2, 4], 35: [1, 1, 3, 4, 5, 7], 45: [1, 1, 1, 2, 3, 5]
  };

  // L'écart « naturel » entre le pouce et un autre doigt, quand la main est posée sans s'ouvrir.
  const NATURAL = { 12: [1, 2], 13: [3, 4], 14: [5, 6], 15: [7, 8] };

  // Coût de passer du doigt f1 (touche p1) au doigt f2 (touche p2), main droite.
  function pairCost(f1, p1, f2, p2) {
    const d = p2 - p1;
    if (f1 === f2) return d === 0 ? 0 : 7 + 0.6 * Math.abs(d);   // note répétée : même doigt
    const lo = Math.min(f1, f2);
    const hi = Math.max(f1, f2);
    const span = f2 > f1 ? d : -d;
    const s = SPAN[lo * 10 + hi];
    if (span < s[0]) return 9 + 0.6 * (s[0] - span);        // la main doit se déplacer
    if (span > s[5]) return 9 + 0.6 * (span - s[5]);
    let c = d === 0 ? 1.5 : 0;                               // changer de doigt sur une note répétée : rarement utile
    if (span < s[1]) c += 3 + 2 * (s[1] - span);
    else if (span > s[4]) c += 3 + 2 * (span - s[4]);
    else if (span < s[2]) c += 0.8 * (s[2] - span);
    else if (span > s[3]) c += 0.8 * (span - s[3]);
    // Passage du pouce : naturel sous le majeur, moins sous l'index ou l'annulaire, à éviter sous le petit doigt.
    if (lo === 1 && span < 0) c += 1.5 + (hi === 2 ? 1.2 : hi === 4 ? 1 : hi === 5 ? 4 : 0);
    // À coût égal, on préfère la main posée sans écart : un doigt par touche.
    const nat = NATURAL[lo * 10 + hi];
    if (nat) c += 0.15 * (span < nat[0] ? nat[0] - span : span > nat[1] ? span - nat[1] : 0);
    return c;
  }

  // Coût entre une note et celle d'après la suivante : sert à repérer que la main a changé de place.
  function skipCost(f1, p1, f3, p3) {
    if (f1 === f3) return p1 === p3 ? 0 : 2.5;                // le même doigt a dû changer de touche
    const lo = Math.min(f1, f3);
    const hi = Math.max(f1, f3);
    const span = f3 > f1 ? p3 - p1 : p1 - p3;
    const s = SPAN[lo * 10 + hi];
    if (span < s[1] || span > s[4]) return 1.5;
    if (span < s[2] || span > s[3]) return 0.4;
    return 0;
  }

  function noteCost(f, p) {
    let c = f === 4 ? 0.2 : f === 5 ? 0.1 : 0;
    if (DM.isBlack(p)) c += f === 1 ? 5 : f === 5 ? 2 : 0;   // pas de pouce sur une touche noire si on peut l'éviter
    return c;
  }

  // La main a-t-elle changé de place ? On compare la touche où tomberait le pouce avant et après.
  function shiftCost(f1, m1, f2, m2, sign) {
    const d = Math.abs((white(m2) - sign * (f2 - 1)) - (white(m1) - sign * (f1 - 1)));
    return d < 0.75 ? 0 : 0.5 + 0.25 * d;
  }

  // Toutes les façons de prendre k notes avec des doigts de numéros croissants.
  const COMBOS = {};
  function combos(k) {
    if (COMBOS[k]) return COMBOS[k];
    const out = [];
    const walk = (start, acc) => {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (let f = start; f <= 5; f++) { acc.push(f); walk(f + 1, acc); acc.pop(); }
    };
    walk(1, []);
    COMBOS[k] = out;
    return out;
  }

  // Propose un doigt pour chaque note d'une main. « notes » : [{ midi, start, dur }] triées par départ.
  // beatSec : durée d'un temps en secondes (pour savoir quand un silence laisse le temps de se replacer).
  // Renvoie un tableau de doigts, dans le même ordre (0 quand on ne sait pas).
  H.fingering = function (notes, hand, beatSec) {
    const sign = hand === 'R' ? 1 : -1;      // main gauche : on raisonne en miroir
    const sec = beatSec || 0.6;
    const events = [];
    notes.forEach((n, i) => {
      const last = events[events.length - 1];
      if (last && n.start - last.start <= DM.EPS) {
        last.items.push({ i: i, p: sign * n.midi, midi: n.midi });
        last.end = Math.max(last.end, n.start + n.dur);
      } else {
        events.push({ start: n.start, end: n.start + n.dur, items: [{ i: i, p: sign * n.midi, midi: n.midi }] });
      }
    });
    const result = notes.map(() => 0);
    if (!events.length) return result;

    events.forEach(e => {
      e.items.sort((a, b) => a.p - b.p);
      if (e.items.length > 5) e.items = e.items.slice(0, 5);
      e.top = e.items.length - 1;
      e.options = combos(e.items.length).map(fs => {
        let c = 0;
        fs.forEach((f, j) => {
          c += noteCost(f, e.items[j].midi);
          if (j > 0) c += pairCost(fs[j - 1], e.items[j - 1].p, f, e.items[j].p);
        });
        return { fs: fs, own: c };
      });
    });

    // Après un vrai silence, la main a le temps de se replacer : les déplacements comptent moins.
    const ease = (A, B) => ((B.start - A.end) * sec >= 0.9 ? 0.25 : 1);
    const move = (A, oa, B, ob) => (pairCost(oa.fs[0], A.items[0].p, ob.fs[0], B.items[0].p) +
      pairCost(oa.fs[A.top], A.items[A.top].p, ob.fs[B.top], B.items[B.top].p) +
      shiftCost(oa.fs[0], A.items[0].midi, ob.fs[0], B.items[0].midi, sign) +
      shiftCost(oa.fs[A.top], A.items[A.top].midi, ob.fs[B.top], B.items[B.top].midi, sign)) / 2;
    const skip = (A, oa, C, oc) => (skipCost(oa.fs[0], A.items[0].p, oc.fs[0], C.items[0].p) +
      skipCost(oa.fs[A.top], A.items[A.top].p, oc.fs[C.top], C.items[C.top].p)) / 2;

    const pick = [];
    if (events.length === 1) {
      let k = 0;
      events[0].options.forEach((o, j) => { if (o.own < events[0].options[k].own) k = j; });
      pick[0] = k;
    } else {
      // cost[e][j][k] : meilleur coût en finissant par le choix j à l'événement e-1 et k à l'événement e.
      const cost = [];
      const back = [];
      const A0 = events[0];
      const B0 = events[1];
      const e0 = ease(A0, B0);
      cost[1] = A0.options.map(oa => B0.options.map(ob => oa.own + ob.own + move(A0, oa, B0, ob) * e0));
      for (let e = 2; e < events.length; e++) {
        const A = events[e - 2];
        const B = events[e - 1];
        const C = events[e];
        const eBC = ease(B, C);
        const eAC = Math.min(eBC, ease(A, B));
        cost[e] = [];
        back[e] = [];
        B.options.forEach((ob, k) => {
          cost[e][k] = [];
          back[e][k] = [];
          C.options.forEach((oc, l) => {
            const step = move(B, ob, C, oc) * eBC + oc.own;
            let best = Infinity;
            let arg = 0;
            A.options.forEach((oa, j) => {
              const c = cost[e - 1][j][k] + skip(A, oa, C, oc) * eAC;
              if (c < best) { best = c; arg = j; }
            });
            cost[e][k][l] = best + step;
            back[e][k][l] = arg;
          });
        });
      }
      let e = events.length - 1;
      let bk = 0;
      let bl = 0;
      let best = Infinity;
      cost[e].forEach((row, k) => row.forEach((c, l) => { if (c < best) { best = c; bk = k; bl = l; } }));
      pick[e] = bl;
      pick[e - 1] = bk;
      for (; e >= 2; e--) {
        const j = back[e][pick[e - 1]][pick[e]];
        pick[e - 2] = j;
      }
    }
    events.forEach((ev, e) => {
      const o = ev.options[pick[e]];
      ev.items.forEach((it, j) => { result[it.i] = o.fs[j]; });
    });
    return result;
  };

  // Ajoute des doigtés à un morceau qui n'en a pas (un fichier importé). Ne touche pas aux doigtés existants.
  H.fingerPiece = function (piece) {
    let added = false;
    ['R', 'L'].forEach(hand => {
      const idx = [];
      piece.notes.forEach((n, i) => { if (n.hand === hand) idx.push(i); });
      if (!idx.length || idx.some(i => piece.notes[i].finger)) return;
      const fs = H.fingering(idx.map(i => piece.notes[i]), hand, 60 / (piece.bpm || 100));
      idx.forEach((i, j) => {
        if (fs[j]) {
          piece.notes[i].finger = fs[j];
          added = true;
        }
      });
    });
    if (added) {
      piece.fingered = true;
      piece.autoFingered = true;
    }
    return piece;
  };
})(typeof window !== 'undefined' ? window : globalThis);
