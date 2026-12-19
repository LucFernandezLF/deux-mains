/* Deux Mains — contenu fourni : exercices de coordination, technique et morceaux du domaine public.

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

  function compileHand(src, hand, voice) {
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
          if (voice) note.v = voice;               // deuxième voix d'une même main (pour la partition)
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
      [].concat(pair[1] || []).forEach((src, voice) => {
        const c = compileHand(src, pair[0], voice);
        notes = notes.concat(c.notes);
        lens.push(c.length);
      });
    });
    const bpb = def.beatsPerBar || 4;
    const len = Math.max.apply(null, lens);
    const piece = {
      id: def.id,
      title: def.title,
      composer: def.composer || '',
      kind: def.kind || 'piece',
      level: def.level || 1,
      short: def.short || '',
      tip: def.tip || '',
      gesture: def.gesture || '',       // le geste à soigner dans ce morceau
      bpm: def.bpm || 80,
      beatsPerBar: bpb,
      flats: !!def.flats,
      notes: notes,
      totalBeats: Math.ceil(len / bpb - 1e-9) * bpb,
      voiceLengths: lens
    };
    if (def.beatUnit) piece.beatUnit = def.beatUnit;     // 8 quand le temps est la croche (3/8, 6/8)
    if (def.fifths != null) piece.fifths = def.fifths;   // armure : +1 = un dièse, -1 = un bémol
    return DM.finalizePiece(piece);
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

  /* ---------- Technique : positions, gammes, arpèges ---------- */

  // Touche blanche numéro i (0 = do de l'octave 0) : pour écrire les exercices qui montent de touche en touche.
  const whiteName = i => 'CDEFGAB'[((i % 7) + 7) % 7] + Math.floor(i / 7);

  // Une mesure de Hanon : huit doubles croches à partir de la touche blanche « from ».
  function hanonBar(from, up, fingers) {
    const shape = up ? [0, 2, 3, 4, 5, 4, 3, 2] : [0, -2, -3, -4, -5, -4, -3, -2];
    return shape.map((k, i) => whiteName(from + k) + (i === 0 ? ':0.25' : '') + '@' + fingers[i]).join(' ');
  }
  function hanon(base, upFingers, downFingers, last) {
    const bars = [0, 1, 2, 3].map(k => hanonBar(base + k, true, upFingers))
      .concat([8, 7, 6, 5, 4].map(k => hanonBar(base + k, false, downFingers)));
    return bars.join(' | ') + ' | ' + whiteName(base) + ':2@' + last;
  }

  const SCALE_RIGHT = (a, b, c, d, e, f, g, h) =>
    a + ':1@1 ' + b + '@2 ' + c + '@3 ' + d + '@1 | ' + e + '@2 ' + f + '@3 ' + g + '@4 ' + h + '@5 | ' +
    g + '@4 ' + f + '@3 ' + e + '@2 ' + d + '@1 | ' + c + '@3 ' + b + '@2 ' + a + ':2@1';
  const SCALE_LEFT = (a, b, c, d, e, f, g, h) =>
    a + ':1@5 ' + b + '@4 ' + c + '@3 ' + d + '@2 | ' + e + '@1 ' + f + '@3 ' + g + '@2 ' + h + '@1 | ' +
    g + '@2 ' + f + '@3 ' + e + '@1 ' + d + '@2 | ' + c + '@3 ' + b + '@4 ' + a + ':2@5';

  const TECHNIQUE = [
    {
      id: 'tech-tierces', title: 'Tierces brisées', bpm: 72,
      short: 'Un doigt sur deux.',
      tip: 'On saute une touche à chaque fois. Les doigts qui ne jouent pas restent posés au-dessus de leur touche.',
      gesture: 'Doigts arrondis, bout du doigt sur la touche : aucun doigt ne se relève en l\'air.',
      right: 'C4:1@1 E4@3 D4@2 F4@4 | E4@3 G4@5 G4@5 E4@3 | F4@4 D4@2 E4@3 C4@1 | D4:2@2 C4@1',
      left: 'C3:1@5 E3@3 D3@4 F3@2 | E3@3 G3@1 G3@1 E3@3 | F3@2 D3@4 E3@3 C3@5 | D3:2@4 C3@5'
    },
    {
      id: 'tech-cinq-doigts-sol', title: 'Cinq doigts en sol', bpm: 76,
      short: 'La même main, une autre place.',
      tip: 'Même dessin que « En parallèle », mais les mains ont déménagé : pouce droit sur sol, petit doigt gauche sur sol.',
      gesture: 'Avant de jouer, pose les cinq doigts de chaque main sur leurs cinq touches. Ensuite, ne regarde plus tes mains.',
      right: 'G4:1@1 A4@2 B4@3 C5@4 | D5@5 C5@4 B4@3 A4@2 | G4@1 B4@3 A4@2 C5@4 | B4@3 D5@5 C5@4 A4@2 | G4:4@1',
      left: 'G3:1@5 A3@4 B3@3 C4@2 | D4@1 C4@2 B3@3 A3@4 | G3@5 B3@3 A3@4 C4@2 | B3@3 D4@1 C4@2 A3@4 | G3:4@5'
    },
    {
      id: 'tech-arpege-do', title: 'Arpège de do', bpm: 80, beatsPerBar: 3,
      short: 'La main s\'ouvre jusqu\'à l\'octave.',
      tip: 'Do, mi, sol, do : la main s\'ouvre pour couvrir huit touches. Mesure à trois temps : compte 1, 2, 3.',
      gesture: 'Laisse le poignet accompagner la main vers le haut puis vers le bas. Le pouce reste souple.',
      right: 'C4:1@1 E4@2 G4@3 | C5@5 G4@3 E4@2 | C4@1 E4@2 G4@3 | C5@5 G4@3 E4@2 | C4:3@1',
      left: 'C3:1@5 E3@4 G3@2 | C4@1 G3@2 E3@4 | C3@5 E3@4 G3@2 | C4@1 G3@2 E3@4 | C3:3@5'
    },
    {
      id: 'tech-gamme-do-miroir', title: 'Gamme de do en miroir', bpm: 72,
      short: 'Les deux pouces passent ensemble.',
      tip: 'Les mains partent en sens contraire avec les mêmes doigts. Le pouce passe sous le majeur des deux côtés au même moment.',
      gesture: 'Passage du pouce : il glisse sous la main pendant que le majeur joue. Le coude ne bouge pas, la main reste à plat.',
      right: SCALE_RIGHT('C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'),
      left: 'C3:1@1 B2@2 A2@3 G2@1 | F2@2 E2@3 D2@4 C2@5 | D2@4 E2@3 F2@2 G2@1 | A2@3 B2@2 C3:2@1'
    },
    {
      id: 'tech-gamme-do', title: 'Gamme de do en parallèle', bpm: 66,
      short: 'Les pouces ne passent pas en même temps.',
      tip: 'À droite le pouce passe après le mi ; à gauche le majeur enjambe après le sol. Très lentement, en regardant les doigtés.',
      gesture: 'Prépare le pouce à l\'avance : il se glisse sous la main dès que l\'index a joué.',
      right: SCALE_RIGHT('C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'),
      left: SCALE_LEFT('C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3', 'C4')
    },
    {
      id: 'tech-gamme-sol', title: 'Gamme de sol', bpm: 66, fifths: 1,
      short: 'Une touche noire : le fa dièse.',
      tip: 'Même doigté que la gamme de do. Juste avant d\'arriver en haut, l\'annulaire droit joue une touche noire : fa dièse.',
      gesture: 'Sur la touche noire, avance un peu la main vers le fond du clavier au lieu de tendre le doigt.',
      right: SCALE_RIGHT('G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5'),
      left: SCALE_LEFT('G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F#4', 'G4')
    },
    {
      id: 'tech-hanon-1', title: 'Hanon n° 1', composer: 'C.-L. Hanon (début)', bpm: 60, beatsPerBar: 2,
      short: 'Régularité des cinq doigts.',
      tip: 'Un dessin de huit notes qui monte d\'une touche à chaque mesure, puis redescend. Les deux mains jouent la même chose.',
      gesture: 'Chaque doigt frappe sa touche puis se détend. Vise la régularité, jamais la vitesse.',
      right: hanon(28, '12345432', '54321234', 2),
      left: hanon(21, '54321234', '12345432', 4)
    }
  ].map(def => Object.assign({ kind: 'technique' }, def));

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

  const DIRAI_A = 'C4:1@1 C4@1 G4@4 G4@4 | A4@5 A4@5 G4:2@4 | F4:1@4 F4@4 E4@3 E4@3 | D4@2 D4@2 C4:2@1';
  const DIRAI_B = 'G4:1@5 G4@5 F4@4 F4@4 | E4@3 E4@3 D4:2@2';
  const DIRAI_A_LEFT = 'C3:4@5 | F3:2@2 E3@3 | D3@4 C3@5 | G3@1 C3@5';
  const DIRAI_B_LEFT = 'E3:2@3 D3@4 | C3@5 G3@1';

  const VENT_A = 'E4:1@3 E4@3 E4:2@3 | E4:1@3 E4@3 E4:2@3 | E4:1@3 G4@5 C4:1.5@1 D4:0.5@2 | E4:4@3';
  const VENT_B = 'F4:1@4 F4@4 F4:1.5@4 F4:0.5@4 | F4:1@4 E4@3 E4@3 E4:0.5@3 E4@3';
  const VENT_DO = '[C3 G3]:4@51';

  const CANON_LEFT = 'C3:2@5 G3@2 | A3@1 E3@3 | F3@2 C3@5 | F3@2 G3@1';

  const NUIT_1 = 'G4:1.5@2 A4:0.5@3 G4:1@2 | E4:3@1';
  const NUIT_2 = 'A4:2@3 A4:1@3 | C5:1.5@5 B4:0.5@4 A4:1@3 | ' + NUIT_1;
  const DO = '[C3 E3 G3]:3@531';
  const FA = '[C3 F3 A3]:3@521';
  const SOL7 = '[B2 F3 G3]:3@521';

  const MENUET_A = 'D5:1@5 G4:0.5@1 A4@2 B4@3 C5@4 | D5:1@5 G4@1 G4@1 | E5:1@3 C5:0.5@1 D5@2 E5@3 F#5@4 | G5:1@5 G4@1 G4@1 | ' +
    'C5:1@4 D5:0.5@5 C5@4 B4@3 A4@2 | B4:1@3 C5:0.5@4 B4@3 A4@2 G4@1';
  const MENUET_A_LEFT = 'G3:2@5 A3:1@4 | B3:3@3 | C4@2 | B3@3 | A3@4 | G3@5';

  const ELISE_1 = 'E5:0.5@5 D#5@4 E5@5 B4@2 D5@4 C5@3';
  const ELISE_2 = 'A4:1@1 r:0.5 C4:0.5@1 E4@2 A4@4';
  const ELISE_LA = 'A2:0.5@5 E3@2 A3@1 r:1.5';
  const ELISE_MI = 'E2:0.5@5 E3@1 G#3@2 r:1.5';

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
      id: 'vous-dirai-je', title: 'Ah ! vous dirai-je, maman', composer: 'Traditionnel', level: 1, bpm: 100,
      tip: 'Mesure 3, la main droite descend d\'une touche : l\'annulaire passe du sol au fa. La gauche ne quitte pas sa position.',
      gesture: 'Les notes répétées se jouent du même doigt, sans quitter la touche : laisse-la juste remonter.',
      right: DIRAI_A + ' | ' + DIRAI_B + ' | ' + DIRAI_B + ' | ' + DIRAI_A,
      left: DIRAI_A_LEFT + ' | ' + DIRAI_B_LEFT + ' | ' + DIRAI_B_LEFT + ' | ' + DIRAI_A_LEFT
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
      id: 'canon-pachelbel', title: 'Canon', composer: 'D\'après Pachelbel', level: 2, bpm: 60,
      tip: 'La gauche répète toujours les mêmes huit notes : apprends-la par cœur d\'abord. La droite change de place toutes les deux mesures, puis à chaque mesure.',
      gesture: 'Notes longues : enfonce la touche jusqu\'au fond, puis relâche le poids du bras sans lâcher la touche.',
      right: 'E5:2@5 D5@4 | C5@3 B4@2 | A4@3 G4@2 | A4@3 B4@4 | C5@5 B4@4 | A4@3 G4@2 | F4@3 E4@2 | F4@3 D4@1 | ' +
        'E5:1@5 C5@3 D5@4 B4@2 | C5@5 A4@3 B4@4 G4@2 | A4@5 F4@3 G4@4 E4@2 | F4@1 A4@3 G4@2 B4@4 | C5:4@5',
      left: CANON_LEFT + ' | ' + CANON_LEFT + ' | ' + CANON_LEFT + ' | [C3 G3]:4@51'
    },
    {
      id: 'douce-nuit', title: 'Douce nuit', composer: 'Franz Gruber', level: 3, bpm: 84, beatsPerBar: 3,
      tip: 'Trois temps par mesure. La droite se déplace souvent : repère la main fantôme sur le clavier avant chaque déplacement.',
      gesture: 'Accords : les trois doigts descendent exactement ensemble, portés par le poids de la main.',
      right: NUIT_1 + ' | ' + NUIT_1 + ' | D5:2@5 D5:1@5 | B4:3@3 | C5:2@4 C5:1@4 | G4:3@1 | ' +
        NUIT_2 + ' | ' + NUIT_2 + ' | D5:2@3 D5:1@3 | F5:1.5@5 D5:0.5@3 B4:1@1 | C5:3@2 | E5:3@4 | ' +
        'C5:1@5 G4@2 E4@1 | G4:1.5@5 F4:0.5@4 D4:1@2 | C4:6@1',
      left: [DO, DO, DO, DO, SOL7, SOL7, DO, DO, FA, FA, DO, DO, FA, FA, DO, DO, SOL7, SOL7, DO, DO, DO, SOL7].join(' | ') +
        ' | [C3 E3 G3]:6@531'
    },
    {
      id: 'vive-le-vent', title: 'Vive le vent', composer: 'James Pierpont (Jingle Bells)', level: 2, bpm: 108,
      tip: 'La droite reste en position de do. Mesure 3 : une note longue, puis une courte glissée juste avant la mesure suivante.',
      gesture: 'Garde le poignet souple sur les notes répétées : c\'est le doigt qui rebondit, pas le bras.',
      right: VENT_A + ' | ' + VENT_B + ' | E4:1@3 D4@2 D4@2 E4@3 | D4:2@2 G4@5 | ' +
        VENT_A + ' | ' + VENT_B + ' | G4:1@5 G4@5 F4@4 D4@2 | C4:4@1',
      left: [VENT_DO, VENT_DO, VENT_DO, VENT_DO, 'F3:4@2', 'F3:1@2 E3:3@3', 'D3:4@4', 'G3:4@1',
        VENT_DO, VENT_DO, VENT_DO, VENT_DO, 'F3:4@2', 'F3:1@2 E3:3@3', 'G3:4@1', VENT_DO].join(' | ')
    },
    {
      id: 'menuet-sol', title: 'Menuet en sol', composer: 'Christian Petzold', level: 3, bpm: 96, beatsPerBar: 3, fifths: 1,
      tip: 'En sol majeur : tous les fa sont dièse. Mesure 4, grand écart : petit doigt sur le sol aigu, pouce sur le sol une octave plus bas.',
      gesture: 'Les croches coulent d\'un seul geste vers la note longue qui suit : ne les martèle pas.',
      right: MENUET_A + ' | F#4:1@2 G4:0.5@1 A4@2 B4@3 G4@1 | B4:1@3 A4:2@2 | ' +
        MENUET_A + ' | A4:1@2 B4:0.5@3 A4@2 G4@1 F#4@2 | G4:3@1',
      left: MENUET_A_LEFT + ' | D4:1@1 B3@3 G3@5 | D4:1@1 D3:2@5 | ' +
        MENUET_A_LEFT + ' | D4:1@1 D3:2@5 | G3:3@2'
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
    },
    {
      id: 'lettre-elise', title: 'Lettre à Élise', composer: 'Beethoven (le thème)', level: 3, bpm: 120, beatsPerBar: 3, beatUnit: 8,
      tip: 'Les mains se passent le relais : quand la droite se pose, la gauche monte en trois notes, puis la droite reprend.',
      gesture: 'Mi et ré dièse alternent entre le petit doigt et l\'annulaire : main posée, doigts près des touches, sans raideur.',
      right: 'r:2 E5:0.5@5 D#5@4 | ' + ELISE_1 + ' | ' + ELISE_2 + ' | B4:1@5 r:0.5 E4:0.5@1 G#4@2 B4@4 | C5:1@5 r:0.5 E4:0.5@1 E5@5 D#5@4 | ' +
        ELISE_1 + ' | ' + ELISE_2 + ' | B4:1@5 r:0.5 E4:0.5@1 C5@5 B4@4 | A4:3@3',
      left: 'r:3 | r:3 | ' + ELISE_LA + ' | ' + ELISE_MI + ' | ' + ELISE_LA + ' | r:3 | ' + ELISE_LA + ' | ' + ELISE_MI + ' | A2:0.5@5 E3@2 A3:2@1'
    }
  ];

  DM.LIBRARY = EXERCISES.concat(TECHNIQUE, PIECES).map(DM.makePiece);
  DM.pieceById = id => DM.LIBRARY.find(p => p.id === id) || null;
})(typeof window !== 'undefined' ? window : globalThis);
