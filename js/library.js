/* Deux Mains — contenu fourni : exercices de coordination et morceaux du domaine public.

   Notation compacte, une chaîne par main (ou un tableau de chaînes quand une main tient
   une note pendant qu'elle en joue d'autres) :
     C4:1       note (C4 = do central) qui dure 1 temps ; sans « :durée », on garde la précédente
     [C3 E3]:2  accord
     r:1        silence
     @3         doigté (pour un accord, un chiffre par note : @531)
     |          barre de mesure, ignorée */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};

  function compileHand(src, hand) {
    const out = [];
    const tokens = src.match(/\[[^\]]+\][^\s|]*|[^\s|]+/g) || [];
    let t = 0;
    let last = 1;
    for (const tok of tokens) {
      let body = tok;
      let fingers = '';
      let dur = last;
      const at = body.lastIndexOf('@');
      if (at >= 0) {
        fingers = body.slice(at + 1);
        body = body.slice(0, at);
      }
      const colon = body.lastIndexOf(':');
      if (colon >= 0) {
        dur = parseFloat(body.slice(colon + 1));
        body = body.slice(0, colon);
      }
      if (!(dur > 0)) throw new Error('Durée invalide : ' + tok);
      last = dur;
      if (body !== 'r') {
        const names = body[0] === '[' ? body.slice(1, -1).trim().split(/\s+/) : [body];
        names.forEach((name, i) => {
          const note = { midi: DM.parseNote(name), start: t, dur: dur, hand: hand };
          const f = parseInt(fingers[i], 10);
          if (f >= 1 && f <= 5) note.finger = f;
          out.push(note);
        });
      }
      t += dur;
    }
    return { notes: out, length: t };
  }

  // Trie les notes et calcule ce dont l'affichage a besoin : étendue et plus petit écart entre deux départs.
  DM.finalizePiece = function (p) {
    p.notes.sort((a, b) => a.start - b.start || a.midi - b.midi);
    let lo = 127;
    let hi = 0;
    let grain = 4;
    let prev = null;
    p.notes.forEach(n => {
      if (n.midi < lo) lo = n.midi;
      if (n.midi > hi) hi = n.midi;
      if (prev !== null && n.start - prev > DM.EPS && n.start - prev < grain) grain = n.start - prev;
      prev = n.start;
    });
    p.lo = lo;
    p.hi = hi;
    p.grain = grain;
    p.fingered = p.notes.some(n => n.finger);   // un morceau importé n'a pas de doigtés
    return p;
  };

  DM.makePiece = function (def) {
    let notes = [];
    const lens = [];
    [['R', def.right], ['L', def.left]].forEach(pair => {
      [].concat(pair[1] || []).forEach(src => {
        const c = compileHand(src, pair[0]);
        notes = notes.concat(c.notes);
        lens.push(c.length);
      });
    });
    const bpb = def.beatsPerBar || 4;
    const len = Math.max.apply(null, lens);
    return DM.finalizePiece({
      id: def.id,
      title: def.title,
      composer: def.composer || '',
      kind: def.kind || 'piece',
      level: def.level || 1,
      short: def.short || '',
      tip: def.tip || '',
      bpm: def.bpm || 80,
      beatsPerBar: bpb,
      flats: !!def.flats,
      notes: notes,
      totalBeats: Math.ceil(len / bpb - 1e-9) * bpb,
      voiceLengths: lens
    });
  };

  /* ---------- Exercices de coordination ----------
     Position de do : main droite pouce sur do central (C4), main gauche petit doigt sur C3. */
  const EXERCISES = [
    {
      id: 'ex-miroir', title: 'Le miroir', bpm: 76,
      short: 'Mêmes doigts, sens contraire.',
      tip: "Les deux mains utilisent les mêmes doigts au même moment, en partant des pouces. C'est le geste à deux mains le plus naturel.",
      right: 'C4:1@1 D4@2 E4@3 F4@4 | G4@5 F4@4 E4@3 D4@2 | C4@1 D4@2 E4@3 F4@4 | G4@5 F4@4 E4@3 D4@2 | C4:4@1',
      left: 'G3:1@1 F3@2 E3@3 D3@4 | C3@5 D3@4 E3@3 F3@2 | G3@1 F3@2 E3@3 D3@4 | C3@5 D3@4 E3@3 F3@2 | G3:4@1'
    },
    {
      id: 'ex-parallele', title: 'En parallèle', bpm: 76,
      short: 'Mêmes notes, une octave plus bas.',
      tip: "Les deux mains jouent les mêmes notes, mais plus avec les mêmes doigts : c'est là que la tête travaille.",
      right: 'C4:1@1 D4@2 E4@3 F4@4 | G4@5 F4@4 E4@3 D4@2 | C4@1 E4@3 D4@2 F4@4 | E4@3 G4@5 F4@4 D4@2 | C4:4@1',
      left: 'C3:1@5 D3@4 E3@3 F3@2 | G3@1 F3@2 E3@3 D3@4 | C3@5 E3@3 D3@4 F3@2 | E3@3 G3@1 F3@2 D3@4 | C3:4@5'
    },
    {
      id: 'ex-gauche-tient', title: 'La gauche tient', bpm: 76,
      short: 'Une note longue à gauche.',
      tip: 'La main gauche pose une note et la garde enfoncée pendant que la droite avance.',
      right: 'C4:1@1 D4@2 E4@3 F4@4 | G4@5 F4@4 E4@3 D4@2 | E4@3 F4@4 G4@5 E4@3 | D4@2 E4@3 F4@4 D4@2 | C4:4@1',
      left: 'C3:4@5 | G3@1 | C3@5 | G3@1 | C3@5'
    },
    {
      id: 'ex-deux-pour-une', title: 'Deux pour une', bpm: 76,
      short: 'Blanches à gauche, noires à droite.',
      tip: 'La gauche joue une note pour deux à droite. Repère les notes qui tombent ensemble : une sur deux.',
      right: 'C4:1@1 D4@2 E4@3 C4@1 | D4@2 E4@3 F4@4 D4@2 | E4@3 F4@4 G4@5 E4@3 | F4@4 D4@2 E4@3 D4@2 | C4:4@1',
      left: 'C3:2@5 G3@1 | D3@4 G3@1 | C3@5 E3@3 | F3@2 G3@1 | C3:4@5'
    },
    {
      id: 'ex-chacun-son-tour', title: 'Chacun son tour', bpm: 76,
      short: 'Les mains alternent.',
      tip: 'Les mains ne jouent jamais ensemble : la gauche sur les temps 1 et 3, la droite sur 2 et 4.',
      right: 'r:1 E4@3 r E4@3 | r F4@4 r F4@4 | r G4@5 r G4@5 | r F4@4 r D4@2 | C4:4@1',
      left: 'C3:1@5 r G3@1 r | D3@4 r G3@1 r | C3@5 r G3@1 r | D3@4 r G3@1 r | C3:4@5'
    },
    {
      id: 'ex-gauche-marche', title: 'La gauche marche', bpm: 76,
      short: 'On inverse les rôles.',
      tip: "Cette fois la droite tient ses notes et c'est la gauche qui bouge.",
      right: 'E4:4@3 | F4@4 | G4@5 | F4:2@4 D4:2@2 | C4:4@1',
      left: 'C3:1@5 E3@3 G3@1 E3@3 | D3@4 F3@2 G3@1 F3@2 | C3@5 E3@3 G3@1 E3@3 | D3@4 F3@2 G3@1 F3@2 | C3:4@5'
    },
    {
      id: 'ex-accords', title: 'Accords à gauche', bpm: 76,
      short: 'Do, fa et sol7 sous une mélodie.',
      tip: 'Trois accords plaqués à la main gauche : la base pour accompagner des chansons.',
      right: 'E4:1@3 E4@3 G4@5 E4@3 | F4@4 F4@4 C4@1 F4@4 | D4@2 F4@4 G4@5 F4@4 | E4@3 D4@2 C4:2@1 | ' +
        'G4:1@5 E4@3 C4@1 E4@3 | F4@4 C4@1 F4@4 F4@4 | G4@5 F4@4 D4@2 F4@4 | E4:2@3 C4:2@1',
      left: '[C3 E3 G3]:4@531 | [C3 F3 A3]@521 | [B2 F3 G3]@521 | [C3 E3 G3]@531 | ' +
        '[C3 E3 G3]@531 | [C3 F3 A3]@521 | [B2 F3 G3]@521 | [C3 E3 G3]@531'
    },
    {
      id: 'ex-alberti', title: "Basse d'Alberti", bpm: 66,
      short: "L'accord déroulé en croches.",
      tip: "La gauche déroule l'accord note par note, deux fois plus vite que la droite.",
      right: 'E4:2@3 G4@5 | F4@4 D4@2 | E4:1@3 F4@4 G4@5 E4@3 | D4@2 F4@4 E4@3 D4@2 | C4:4@1',
      left: 'C3:0.5@5 G3@1 E3@3 G3@1 C3@5 G3@1 E3@3 G3@1 | D3@4 G3@1 F3@2 G3@1 D3@4 G3@1 F3@2 G3@1 | ' +
        'C3@5 G3@1 E3@3 G3@1 C3@5 G3@1 E3@3 G3@1 | D3@4 G3@1 F3@2 G3@1 D3@4 G3@1 F3@2 G3@1 | C3:4@5'
    },
    {
      id: 'ex-contretemps', title: 'Contretemps', bpm: 66,
      short: 'La droite joue entre les temps.',
      tip: 'La gauche marque chaque temps, la droite répond juste après, entre deux temps.',
      right: 'r:0.5 E4@3 r E4@3 r G4@5 r E4@3 | r F4@4 r F4@4 r D4@2 r F4@4 | ' +
        'r E4@3 r E4@3 r G4@5 r E4@3 | r F4@4 r D4@2 r F4@4 r D4@2 | C4:4@1',
      left: 'C3:1@5 G3@1 C3@5 G3@1 | D3@4 G3@1 D3@4 G3@1 | C3@5 G3@1 C3@5 G3@1 | D3@4 G3@1 D3@4 G3@1 | C3:4@5'
    },
    {
      id: 'ex-deux-contre-un', title: 'Deux contre un', bpm: 66,
      short: 'Croches à droite, noires à gauche.',
      tip: 'La droite court en croches pendant que la gauche marche en noires.',
      right: 'C4:0.5@1 D4@2 E4@3 F4@4 G4@5 F4@4 E4@3 D4@2 | C4@1 D4@2 E4@3 F4@4 G4@5 F4@4 E4@3 D4@2 | ' +
        'C4@1 E4@3 D4@2 F4@4 E4@3 G4@5 F4@4 D4@2 | C4@1 E4@3 D4@2 F4@4 E4@3 G4@5 F4@4 D4@2 | C4:4@1',
      left: 'C3:1@5 E3@3 G3@1 E3@3 | C3@5 E3@3 G3@1 E3@3 | C3@5 G3@1 D3@4 G3@1 | C3@5 G3@1 D3@4 G3@1 | C3:4@5'
    }
  ].map(def => Object.assign({ kind: 'exercise' }, def));

  /* ---------- Morceaux (domaine public, arrangements simples) ---------- */

  // Une mesure du prélude de Bach : la droite répète deux fois trois notes après un demi-temps de silence.
  function bachBar(a, b, c, f) {
    const cell = 'r:0.5 ' + a + ':0.25@' + f[0] + ' ' + b + '@' + f[1] + ' ' + c + '@' + f[2] +
      ' ' + a + '@' + f[0] + ' ' + b + '@' + f[1] + ' ' + c + '@' + f[2];
    return cell + ' ' + cell;
  }
  function bachHold(note) {
    const cell = 'r:0.25 ' + note + ':1.75@1';
    return cell + ' ' + cell;
  }

  const ODE_A = 'E4:1@3 E4@3 F4@4 G4@5 | G4@5 F4@4 E4@3 D4@2 | C4@1 C4@1 D4@2 E4@3 | ';
  const LUNE_A = 'C4:1@1 C4@1 C4@1 D4@2 | E4:2@3 D4@2 | C4:1@1 E4@3 D4@2 D4@2 | C4:4@1';
  const LUNE_A_LEFT = 'C3:4@5 | C3:2@5 G3@1 | C3@5 G3@1 | C3:4@5';

  const PIECES = [
    {
      id: 'ode-joie', title: 'Ode à la joie', composer: 'Beethoven', level: 1, bpm: 100,
      tip: 'La droite chante, la gauche pose une ou deux basses par mesure. Mesure 12, le pouce droit descend chercher le sol.',
      right: ODE_A + 'E4:1.5@3 D4:0.5@2 D4:2@2 | ' +
        ODE_A + 'D4:1.5@2 C4:0.5@1 C4:2@1 | ' +
        'D4:1@2 D4@2 E4@3 C4@1 | D4@2 E4:0.5@3 F4@4 E4:1@3 C4@1 | D4@2 E4:0.5@3 F4@4 E4:1@3 D4@2 | C4@1 D4@2 G3:2@1 | ' +
        ODE_A + 'D4:1.5@2 C4:0.5@1 C4:2@1',
      left: 'C3:4@5 | G3@1 | C3@5 | C3:2@5 G3@1 | C3:4@5 | G3@1 | C3@5 | G3:2@1 C3@5 | ' +
        'G3:2@1 C3@5 | G3@1 C3@5 | G3:4@1 | C3:2@5 D3@4 | C3:4@5 | G3@1 | C3@5 | G3:2@1 C3@5'
    },
    {
      id: 'clair-lune', title: 'Au clair de la lune', composer: 'Traditionnel', level: 1, bpm: 100,
      tip: 'Au milieu, les deux mains descendent d\'une position : suis les doigtés.',
      right: LUNE_A + ' | ' + LUNE_A + ' | D4:1@5 D4@5 D4@5 D4@5 | A3:2@2 A3@2 | D4:1@5 C4@4 B3@3 A3@2 | G3:4@1 | ' + LUNE_A,
      left: LUNE_A_LEFT + ' | ' + LUNE_A_LEFT + ' | D3:4@1 | D3@1 | G2@5 | G2@5 | ' + LUNE_A_LEFT
    },
    {
      id: 'frere-jacques', title: 'Frère Jacques en canon', composer: 'Traditionnel', level: 2, bpm: 96,
      tip: 'La gauche rejoue la mélodie deux mesures après la droite : un vrai test d\'indépendance.',
      right: 'C5:1@1 D5@2 E5@3 C5@1 | C5@1 D5@2 E5@3 C5@1 | E5@3 F5@4 G5:2@5 | E5:1@3 F5@4 G5:2@5 | ' +
        'G5:0.5@4 A5@5 G5@4 F5@3 E5:1@2 C5@1 | G5:0.5@4 A5@5 G5@4 F5@3 E5:1@2 C5@1 | ' +
        'C5@2 G4@1 C5:2@2 | C5:1@2 G4@1 C5:2@2 | r:4 | r',
      left: 'r:4 | r | C3:1@5 D3@4 E3@3 C3@5 | C3@5 D3@4 E3@3 C3@5 | E3@3 F3@2 G3:2@1 | E3:1@3 F3@2 G3:2@1 | ' +
        'G3:0.5@2 A3@1 G3@2 F3@3 E3:1@4 C3@5 | G3:0.5@2 A3@1 G3@2 F3@3 E3:1@4 C3@5 | ' +
        'C3@2 G2@5 C3:2@2 | C3:1@2 G2@5 C3:2@2'
    },
    {
      id: 'prelude-do', title: 'Prélude en do majeur', composer: 'J.-S. Bach (début)', level: 2, bpm: 56,
      tip: 'Les mains se relaient sans jamais jouer ensemble : deux notes à gauche, trois à droite.',
      right: bachBar('G4', 'C5', 'E5', '135') + ' | ' + bachBar('A4', 'D5', 'F5', '135') + ' | ' +
        bachBar('G4', 'D5', 'F5', '145') + ' | ' + bachBar('G4', 'C5', 'E5', '135') + ' | [G4 C5 E5]:4@135',
      left: [
        'C4:2@2 C4@2 | C4@2 C4@2 | B3@2 B3@2 | C4@2 C4@2 | [C4 E4]:4@21',
        bachHold('E4') + ' | ' + bachHold('D4') + ' | ' + bachHold('D4') + ' | ' + bachHold('E4') + ' | r:4'
      ]
    }
  ];

  DM.LIBRARY = EXERCISES.concat(PIECES).map(DM.makePiece);
})(typeof window !== 'undefined' ? window : globalThis);
