/* Deux Mains — les exercices de solfège : des cartes (une note à lire, une valeur, un accord…),
   la question posée pour chacune, et la révision espacée qui fait revenir ce qui n'est pas encore su.
   Logique pure : l'affichage est dans learn.js. On répond avec de gros boutons, jamais sur un clavier dessiné. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const Z = DM.solfege = {};

  const NAMES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
  const WHITE = [0, 2, 4, 5, 7, 9, 11];
  const LETTER = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const letterOf = midi => WHITE.indexOf(DM.pc(midi));
  const dsl = midi => LETTER[letterOf(midi)] + (Math.floor(midi / 12) - 1);
  const nameChoices = () => NAMES.map((n, i) => ({ id: String(i), label: n }));

  /* ---------- Ce que chaque carte sait dire ---------- */

  const KEY_WHERE = {
    0: 'juste à gauche du groupe de deux touches noires',
    2: 'entre les deux touches noires',
    4: 'juste à droite du groupe de deux touches noires',
    5: 'juste à gauche du groupe de trois touches noires',
    7: 'dans le groupe de trois noires, entre la première et la deuxième',
    9: 'dans le groupe de trois noires, entre la deuxième et la troisième',
    11: 'juste à droite du groupe de trois touches noires'
  };
  const BLACK = [
    { pc: 1, label: 'Do♯ / Ré♭', say: 'Do dièse, qu\'on appelle aussi ré bémol : la première noire du groupe de deux.' },
    { pc: 3, label: 'Ré♯ / Mi♭', say: 'Ré dièse, qu\'on appelle aussi mi bémol : la seconde noire du groupe de deux.' },
    { pc: 6, label: 'Fa♯ / Sol♭', say: 'Fa dièse, qu\'on appelle aussi sol bémol : la première noire du groupe de trois.' },
    { pc: 8, label: 'Sol♯ / La♭', say: 'Sol dièse, qu\'on appelle aussi la bémol : la noire du milieu dans le groupe de trois.' },
    { pc: 10, label: 'La♯ / Si♭', say: 'La dièse, qu\'on appelle aussi si bémol : la dernière noire du groupe de trois.' }
  ];
  const FINGER = ['', 'le pouce', 'l\'index', 'le majeur', 'l\'annulaire', 'le petit doigt'];

  // Figures de notes et silences, dans l'ordre où les leçons les présentent.
  const VALUES = [
    { id: 'w', name: 'Ronde', rest: 'Pause', dur: '4 temps', level: 1 },
    { id: 'h', name: 'Blanche', rest: 'Demi-pause', dur: '2 temps', level: 1 },
    { id: 'q', name: 'Noire', rest: 'Soupir', dur: '1 temps', level: 1 },
    { id: 'hd', name: 'Blanche pointée', dur: '3 temps', level: 2 },
    { id: 'e', name: 'Croche', rest: 'Demi-soupir', dur: 'Un demi-temps', level: 4 },
    { id: 'qd', name: 'Noire pointée', dur: '1 temps et demi', level: 4 },
    { id: 's', name: 'Double croche', dur: 'Un quart de temps', level: 5 }
  ];
  const value = id => VALUES.find(v => v.id === id);
  const VALUE_SAY = {
    w: 'La ronde : un ovale vide, sans hampe. Elle dure 4 temps.',
    h: 'La blanche : un ovale vide avec une hampe. Elle dure 2 temps.',
    q: 'La noire : un ovale plein avec une hampe. Elle dure 1 temps.',
    hd: 'La blanche pointée : le point ajoute la moitié de la durée, 2 + 1 = 3 temps.',
    e: 'La croche : une noire avec un crochet. Elle dure un demi-temps : deux croches par temps.',
    qd: 'La noire pointée : 1 temps plus la moitié, donc 1 temps et demi.',
    s: 'La double croche : deux crochets. Elle dure un quart de temps : quatre par temps.'
  };
  const REST_SAY = {
    w: 'La pause : un petit rectangle accroché sous la quatrième ligne. 4 temps de silence (ou toute la mesure).',
    h: 'La demi-pause : un petit rectangle posé sur la troisième ligne. 2 temps de silence.',
    q: 'Le soupir : 1 temps de silence.',
    e: 'Le demi-soupir : un demi-temps de silence.'
  };

  const SIGS = {
    '4/4': { spec: { right: 'C5:2 B4:1 A4:1', beatsPerBar: 4 }, label: '4 temps par mesure, la noire vaut un temps' },
    '3/4': { spec: { right: 'G4:2 A4:1', beatsPerBar: 3 }, label: '3 temps par mesure, la noire vaut un temps' },
    '2/4': { spec: { right: 'G4:1 A4:1', beatsPerBar: 2 }, label: '2 temps par mesure, la noire vaut un temps' },
    '3/8': { spec: { right: 'G4:1 A4:1 B4:1', beatsPerBar: 3, beatUnit: 8 }, label: '3 croches par mesure' },
    '6/8': { spec: { right: 'G4:1 A4:1 B4:1 C5:1 B4:1 A4:1', beatsPerBar: 6, beatUnit: 8 }, label: '6 croches par mesure, en deux groupes de trois' }
  };

  // Rythmes d'une mesure à quatre temps, à reconnaître à l'oreille (durées en temps).
  const RHYTHMS = [
    [1, 1, 1, 1], [2, 1, 1], [1, 1, 2], [2, 2], [1, 2, 1], [3, 1],
    [0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [1, 1, 0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5, 1, 1], [1, 0.5, 0.5, 2],
    [1.5, 0.5, 1, 1], [1, 1, 1.5, 0.5], [0.5, 0.5, 1, 2],
    [0.25, 0.25, 0.25, 0.25, 1, 2], [1, 0.25, 0.25, 0.25, 0.25, 2], [0.5, 0.25, 0.25, 1, 2], [0.25, 0.25, 0.5, 1, 2]
  ];
  Z.RHYTHMS = RHYTHMS;
  const rhythmSpec = i => ({ right: RHYTHMS[i].map(d => 'B4:' + d).join(' '), beatsPerBar: 4 });

  const INTERVALS = {
    2: { name: 'Seconde', say: 'Une seconde : deux notes voisines, l\'une sur une ligne, l\'autre dans l\'interligne d\'à côté. Deux touches blanches qui se touchent.' },
    3: { name: 'Tierce', say: 'Une tierce : de ligne à ligne voisine, ou d\'interligne à interligne. On saute une touche blanche.' },
    4: { name: 'Quarte', say: 'Une quarte : quatre notes de la première à la dernière (do-ré-mi-fa). L\'une est sur une ligne, l\'autre dans un interligne.' },
    5: { name: 'Quinte', say: 'Une quinte : de ligne à ligne en sautant une ligne. C\'est l\'écart entre le pouce et le petit doigt en position de cinq doigts.' },
    6: { name: 'Sixte', say: 'Une sixte : six notes de la première à la dernière. La main s\'ouvre un peu plus que pour la quinte.' },
    7: { name: 'Septième', say: 'Une septième : sept notes de la première à la dernière, une de moins que l\'octave.' },
    8: { name: 'Octave', say: 'Une octave : huit notes, on retrouve le même nom de note, plus haut.' }
  };

  const CHORDS = {
    C: { name: 'Do majeur', notes: [60, 64, 67], say: 'Do – mi – sol : l\'accord de do majeur.' },
    F: { name: 'Fa majeur', notes: [65, 69, 72], say: 'Fa – la – do : l\'accord de fa majeur.' },
    G: { name: 'Sol majeur', notes: [67, 71, 74], say: 'Sol – si – ré : l\'accord de sol majeur.' },
    Am: { name: 'La mineur', notes: [69, 72, 76], say: 'La – do – mi : l\'accord de la mineur, plus sombre qu\'un accord majeur.' },
    Dm: { name: 'Ré mineur', notes: [62, 65, 69], say: 'Ré – fa – la : l\'accord de ré mineur.' },
    Em: { name: 'Mi mineur', notes: [64, 67, 71], say: 'Mi – sol – si : l\'accord de mi mineur.' }
  };

  // Deux touches voisines : un ton ou un demi-ton ?
  const STEPS = [[64, 65], [71, 72], [60, 62], [60, 61], [65, 67], [66, 68], [69, 71], [63, 64], [62, 64], [70, 71]];

  const KEYS = {
    '0': { name: 'Do majeur', say: 'Aucune altération à la clé : do majeur (toutes les touches blanches).' },
    '1': { name: 'Sol majeur', say: 'Un dièse à la clé, le fa dièse : sol majeur.' },
    '2': { name: 'Ré majeur', say: 'Deux dièses à la clé, fa et do : ré majeur.' },
    '-1': { name: 'Fa majeur', say: 'Un bémol à la clé, le si bémol : fa majeur.' },
    '-2': { name: 'Si♭ majeur', say: 'Deux bémols à la clé, si et mi : si bémol majeur.' }
  };

  const ACCS = {
    '#': { label: 'Il monte la note d\'un demi-ton', say: 'Le dièse monte la note d\'un demi-ton : on joue la touche juste à droite.' },
    b: { label: 'Il baisse la note d\'un demi-ton', say: 'Le bémol baisse la note d\'un demi-ton : on joue la touche juste à gauche.' },
    n: { label: 'Il annule le dièse ou le bémol', say: 'Le bécarre annule le dièse ou le bémol : on rejoue la touche blanche.' }
  };

  const DYNAMICS = {
    pp: { label: 'Très doucement', say: 'pp, pianissimo : très doucement.' },
    p: { label: 'Doucement', say: 'p, piano : doucement.' },
    mf: { label: 'Moyennement fort', say: 'mf, mezzo forte : moyennement fort, la nuance « normale ».' },
    f: { label: 'Fort', say: 'f, forte : fort.' },
    ff: { label: 'Très fort', say: 'ff, fortissimo : très fort.' },
    cresc: { label: 'De plus en plus fort', say: 'Le soufflet qui s\'ouvre : crescendo, de plus en plus fort.' },
    dim: { label: 'De moins en moins fort', say: 'Le soufflet qui se referme : decrescendo, de moins en moins fort.' }
  };

  /* ---------- Les groupes de cartes, chacun ouvert par une leçon ---------- */

  const notes = (prefix, list) => list.map(m => prefix + m);
  Z.GROUPS = [
    { id: 'kb-white', title: 'Les touches blanches', lesson: 'S1', cards: WHITE.map(pc => 'kb:' + pc) },
    { id: 'kb-black', title: 'Les touches noires', lesson: 'S1', cards: BLACK.map(b => 'kbb:' + b.pc) },
    { id: 'fingers', title: 'Les numéros des doigts', lesson: 'G3', cards: ['fg:L1', 'fg:L2', 'fg:L3', 'fg:L4', 'fg:L5', 'fg:R1', 'fg:R2', 'fg:R3', 'fg:R4', 'fg:R5'] },
    { id: 'tr-1', title: 'Clé de sol : de do à sol', lesson: 'S2', cards: notes('tr:', [60, 62, 64, 65, 67]) },
    { id: 'pl-tr', title: 'De la portée au clavier, main droite', lesson: 'S2', play: true, cards: notes('pl:R:', [60, 62, 64, 65, 67]) },
    { id: 'du-1', title: 'Ronde, blanche, noire', lesson: 'S3', cards: ['val:w', 'val:h', 'val:q', 'dur:w', 'dur:h', 'dur:q'] },
    { id: 'ba-1', title: 'Clé de fa : de do à sol', lesson: 'S4', cards: notes('ba:', [48, 50, 52, 53, 55, 60]) },
    { id: 'pl-ba', title: 'De la portée au clavier, main gauche', lesson: 'S4', play: true, cards: notes('pl:L:', [48, 50, 52, 53, 55]) },
    { id: 'du-2', title: 'Mesures et blanche pointée', lesson: 'S5', cards: ['val:hd', 'dur:hd', 'sig:4/4', 'sig:3/4', 'sig:2/4'] },
    { id: 'du-3', title: 'Les silences', lesson: 'S6', cards: ['rst:w', 'rst:h', 'rst:q', 'rdur:w', 'rdur:h', 'rdur:q'] },
    { id: 'tr-2', title: 'Clé de sol : toute la portée', lesson: 'S7', cards: notes('tr:', [69, 71, 72, 74, 76, 77]) },
    { id: 'tr-3', title: 'Clé de sol : au-delà de la portée', lesson: 'S7', cards: notes('tr:', [57, 59, 79, 81, 83, 84]) },
    { id: 'ba-2', title: 'Clé de fa : toute la portée', lesson: 'S8', cards: notes('ba:', [43, 45, 47, 57, 59]) },
    { id: 'ba-3', title: 'Clé de fa : au-delà de la portée', lesson: 'S8', cards: notes('ba:', [36, 38, 40, 41, 62, 64]) },
    { id: 'du-4', title: 'Croches et noire pointée', lesson: 'S9', cards: ['val:e', 'dur:e', 'val:qd', 'dur:qd', 'rst:e', 'rdur:e'] },
    { id: 'ry-1', title: 'Rythmes à l\'oreille', lesson: 'S9', ear: true, cards: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(i => 'ry:' + i) },
    { id: 'iv-1', title: 'Les intervalles', lesson: 'S10', cards: ['iv:2', 'iv:3', 'iv:4', 'iv:5', 'iv:6', 'iv:8'] },
    { id: 'ch-1', title: 'Les accords', lesson: 'S11', cards: ['ch:C', 'ch:F', 'ch:G', 'ch:Am', 'ch:Dm', 'ch:Em'] },
    { id: 'st-1', title: 'Tons, demi-tons et altérations', lesson: 'S12', cards: STEPS.map((p, i) => 'st:' + i).concat(['acc:#', 'acc:b', 'acc:n']) },
    { id: 'ks-1', title: 'Les armures', lesson: 'S13', cards: ['ks:0', 'ks:1', 'ks:2', 'ks:-1', 'ks:-2'] },
    { id: 'du-5', title: 'Doubles croches et mesures à la croche', lesson: 'S14', cards: ['val:s', 'dur:s', 'sig:3/8', 'sig:6/8', 'ry:14', 'ry:15', 'ry:16', 'ry:17'] },
    { id: 'dyn-1', title: 'Les nuances', lesson: 'S15', cards: Object.keys(DYNAMICS).map(k => 'dyn:' + k) }
  ];
  Z.group = id => Z.GROUPS.find(g => g.id === id) || null;
  const groupOf = {};
  Z.GROUPS.forEach(g => g.cards.forEach(k => { groupOf[k] = g; }));
  Z.groupOf = key => groupOf[key] || null;

  /* ---------- Où est une note sur la portée, en toutes lettres ---------- */

  Z.where = function (midi, clef) {
    const p = DM.notation.spell(midi, false).dia - DM.notation.CLEF[clef].bottom;
    const line = ['première', 'deuxième', 'troisième', 'quatrième', 'cinquième'];
    const space = ['premier', 'deuxième', 'troisième', 'quatrième'];
    if (p >= 0 && p <= 8) return p % 2 === 0 ? 'sur la ' + line[p / 2] + ' ligne' : 'dans le ' + space[(p - 1) / 2] + ' interligne';
    if (p === -1) return 'juste sous la portée';
    if (p === -2) return 'sur une petite ligne ajoutée sous la portée';
    if (p === -3) return 'sous la petite ligne ajoutée en bas';
    if (p === -4) return 'sur la deuxième petite ligne ajoutée sous la portée';
    if (p === 9) return 'juste au-dessus de la portée';
    if (p === 10) return 'sur une petite ligne ajoutée au-dessus de la portée';
    if (p === 11) return 'au-dessus de la petite ligne ajoutée en haut';
    if (p === 12) return 'sur la deuxième petite ligne ajoutée au-dessus de la portée';
    return p < 0 ? 'bien en dessous de la portée' : 'bien au-dessus de la portée';
  };

  const noteFig = (midi, clef) => ({
    type: 'staff',
    spec: clef === 'treble' ? { right: dsl(midi) + ':4', bare: true, gap: 18 } : { left: dsl(midi) + ':4', bare: true, gap: 18 }
  });

  /* ---------- Poser la question d'une carte ----------
     Renvoie { key, kind: 'choice' | 'ear' | 'play', prompt, fig, choices: [{ id, label | fig }], answer, explain }.
     Pour « play » : midi (la touche attendue), hand, reveal (le clavier à montrer). */
  Z.ask = function (key, rng) {
    const parts = key.split(':');
    const kind = parts[0];
    const arg = parts[1];
    const q = { key: key, kind: 'choice' };
    const level = (groupOf[key] && +groupOf[key].id.split('-')[1]) || 1;

    if (kind === 'kb') {
      const pc = +arg;
      const midi = 48 + 12 * rng.int(2) + pc;
      q.prompt = 'Quelle est cette touche ?';
      q.fig = { type: 'kb', o: { from: 48, to: 71, marks: [{ midi: midi, tone: 'rh', text: '?', badge: true }] } };
      q.choices = nameChoices();
      q.answer = String(WHITE.indexOf(pc));
      q.explain = NAMES[WHITE.indexOf(pc)] + ' : ' + KEY_WHERE[pc] + '.';
    } else if (kind === 'kbb') {
      const b = BLACK.find(x => x.pc === +arg);
      const midi = 48 + 12 * rng.int(2) + b.pc;
      q.prompt = 'Quelle est cette touche noire ?';
      q.fig = { type: 'kb', o: { from: 48, to: 71, marks: [{ midi: midi, tone: 'rh', text: '?', badge: true }] } };
      q.choices = BLACK.map(x => ({ id: String(x.pc), label: x.label }));
      q.answer = String(b.pc);
      q.explain = b.say;
    } else if (kind === 'fg') {
      const side = arg[0];
      const n = +arg[1];
      const hi = {};
      hi[side] = n;
      q.prompt = 'Quel est le numéro de ce doigt ?';
      q.fig = { type: 'hands', o: { which: side, highlight: hi, numbers: false } };
      q.choices = [1, 2, 3, 4, 5].map(i => ({ id: String(i), label: String(i) }));
      q.answer = String(n);
      q.explain = 'C\'est ' + FINGER[n] + ' : le doigt ' + n + ', à la main gauche comme à la main droite.';
    } else if (kind === 'tr' || kind === 'ba') {
      const midi = +arg;
      const clef = kind === 'tr' ? 'treble' : 'bass';
      q.prompt = 'Quelle est cette note ?';
      q.fig = noteFig(midi, clef);
      q.choices = nameChoices();
      q.answer = String(letterOf(midi));
      q.explain = NAMES[letterOf(midi)] + ' : ' + Z.where(midi, clef) + ' en clé de ' + (clef === 'treble' ? 'sol' : 'fa') +
        (midi === 60 ? ' : c\'est le do central' : '') + '.';
      q.midi = midi;
    } else if (kind === 'pl') {
      const midi = +parts[2];
      const clef = arg === 'R' ? 'treble' : 'bass';
      q.kind = 'play';
      q.hand = arg;
      q.midi = midi;
      q.prompt = 'Joue cette note sur ton piano, main ' + (arg === 'R' ? 'droite' : 'gauche') + '.';
      q.fig = noteFig(midi, clef);
      const from = midi < 60 ? 36 : 48;
      q.reveal = { type: 'kb', o: { from: from, to: from + 35, names: 'c', middle: true, marks: [{ midi: midi, tone: arg === 'R' ? 'rh' : 'lh', text: NAMES[letterOf(midi)] }] } };
      q.explain = NAMES[letterOf(midi)] + ' : ' + Z.where(midi, clef) + ' en clé de ' + (clef === 'treble' ? 'sol' : 'fa') + '. ' +
        (midi === 60 ? 'C\'est le do central.' : DM.hands.keyLabel(midi) === 'do central' ? '' : 'Sur le clavier : ' + DM.hands.keyLabel(midi) + '.');
    } else if (kind === 'val' || kind === 'dur') {
      const v = value(arg);
      const pool = VALUES.filter(x => x.level <= Math.max(level, v.level));
      q.prompt = kind === 'val' ? 'Comment s\'appelle cette figure de note ?' : 'Combien de temps dure cette note ?';
      q.fig = { type: 'symbol', spec: { kind: 'note', value: arg } };
      q.choices = pool.map(x => ({ id: x.id, label: kind === 'val' ? x.name : x.dur }));
      q.answer = arg;
      q.explain = VALUE_SAY[arg];
    } else if (kind === 'rst' || kind === 'rdur') {
      const pool = VALUES.filter(x => x.rest && x.level <= Math.max(level, value(arg).level, 3));
      q.prompt = kind === 'rst' ? 'Comment s\'appelle ce silence ?' : 'Combien de temps dure ce silence ?';
      q.fig = { type: 'symbol', spec: { kind: 'rest', value: arg } };
      q.choices = pool.map(x => ({ id: x.id, label: kind === 'rst' ? x.rest : x.dur }));
      q.answer = arg;
      q.explain = REST_SAY[arg];
    } else if (kind === 'sig') {
      const pool = level >= 5 ? ['4/4', '3/4', '2/4', '3/8', '6/8'] : ['4/4', '3/4', '2/4'];
      q.prompt = 'Que veut dire le chiffrage au début de cette mesure ?';
      q.fig = { type: 'staff', spec: Object.assign({ gap: 15 }, SIGS[arg].spec) };
      q.choices = pool.map(s => ({ id: s, label: SIGS[s].label }));
      q.answer = arg;
      q.explain = 'Le chiffre du haut compte les temps de chaque mesure ; celui du bas dit ce qui vaut un temps (4 : la noire, 8 : la croche). Ici : ' +
        SIGS[arg].label + '.';
    } else if (kind === 'ry') {
      const i = +arg;
      const pool = groupOf[key].cards.filter(k => k.indexOf('ry:') === 0 && k !== key).map(k => +k.split(':')[1]);
      const others = rng.shuffle(pool).slice(0, 2);
      q.kind = 'ear';
      q.prompt = 'Écoute, puis choisis le rythme que tu as entendu.';
      q.pattern = RHYTHMS[i];
      q.choices = rng.shuffle([i].concat(others)).map(j => ({ id: String(j), fig: { type: 'staff', spec: Object.assign({ gap: 9, count: true }, rhythmSpec(j)) } }));
      q.answer = String(i);
      q.explain = 'Réécoute en suivant la bonne réponse des yeux et en comptant les temps à voix haute.';
    } else if (kind === 'iv') {
      const n = +arg;
      const base = 64 + [0, 1, 3, 5][rng.int(4)];                 // mi, fa, sol ou la
      const whites = [];
      for (let m = base; whites.length < n; m++) if (!DM.isBlack(m)) whites.push(m);
      const top = whites[n - 1];
      const pool = groupOf[key].cards.map(k => +k.split(':')[1]);
      q.prompt = 'Quel intervalle sépare ces deux notes ?';
      q.fig = { type: 'staff', spec: { right: dsl(base) + ':2 ' + dsl(top) + ':2', bare: true, gap: 18 } };
      q.choices = pool.map(x => ({ id: String(x), label: INTERVALS[x].name }));
      q.answer = String(n);
      q.explain = INTERVALS[n].say;
    } else if (kind === 'ch') {
      const ch = CHORDS[arg];
      const onKeys = rng.int(2) === 1;
      q.prompt = 'Quel est cet accord ?';
      q.fig = onKeys
        ? { type: 'kb', o: { from: 60, to: 77, marks: ch.notes.map(m => ({ midi: m, tone: 'rh' })) } }
        : { type: 'staff', spec: { right: '[' + ch.notes.map(dsl).join(' ') + ']:4', bare: true, gap: 18 } };
      q.choices = Object.keys(CHORDS).map(k => ({ id: k, label: CHORDS[k].name }));
      q.answer = arg;
      q.explain = ch.say + ' Un accord porte le nom de sa note la plus grave quand ses notes sont empilées de tierce en tierce.';
    } else if (kind === 'st') {
      const pair = STEPS[+arg];
      const half = pair[1] - pair[0] === 1;
      q.prompt = 'Entre ces deux touches, il y a…';
      q.fig = { type: 'kb', o: { from: 60, to: 72, marks: pair.map(m => ({ midi: m, tone: 'rh' })) } };
      q.choices = [{ id: 'half', label: 'Un demi-ton' }, { id: 'tone', label: 'Un ton' }];
      q.answer = half ? 'half' : 'tone';
      q.explain = half
        ? 'Un demi-ton : les deux touches se suivent, aucune autre ne s\'intercale entre elles.'
        : 'Un ton : une touche (noire ou blanche) s\'intercale entre les deux. Un ton vaut deux demi-tons.';
    } else if (kind === 'acc') {
      q.prompt = 'Que fait ce signe, placé devant une note ?';
      q.fig = { type: 'symbol', spec: { kind: 'acc', value: arg } };
      q.choices = Object.keys(ACCS).map(k => ({ id: k, label: ACCS[k].label }));
      q.answer = arg;
      q.explain = ACCS[arg].say + ' Une altération vaut jusqu\'à la fin de la mesure.';
    } else if (kind === 'ks') {
      q.prompt = 'Quelle gamme majeure porte cette armure ?';
      q.fig = { type: 'staff', spec: { right: 'r:4', fifths: +arg, gap: 16 } };
      q.choices = Object.keys(KEYS).map(k => ({ id: k, label: KEYS[k].name }));
      q.answer = arg;
      q.explain = KEYS[arg].say;
    } else if (kind === 'dyn') {
      q.prompt = 'Que demande cette indication ?';
      q.fig = arg === 'cresc' || arg === 'dim' ? { type: 'hairpin', dir: arg } : { type: 'text', text: arg };
      q.choices = Object.keys(DYNAMICS).map(k => ({ id: k, label: DYNAMICS[k].label }));
      q.answer = arg;
      q.explain = DYNAMICS[arg].say;
    } else {
      return null;
    }
    return q;
  };

  /* ---------- Révision espacée (boîtes de Leitner) ---------- */

  const GAPS = [0, 1, 2, 4, 8, 16];       // jours avant de revoir une carte, selon sa boîte
  Z.GAPS = GAPS;

  // Note une réponse. Juste : la carte monte d'une boîte et revient plus tard. Faux : elle repart du début.
  Z.grade = function (key, ok, day) {
    day = day == null ? DM.dayNum() : day;
    const c = Object.assign({ box: 0, due: 0, seen: 0, ok: 0 }, DM.store.card(key));
    c.seen++;
    if (ok) {
      c.ok++;
      c.box = Math.min(GAPS.length - 1, c.box + 1);
      c.due = day + GAPS[c.box];
    } else {
      c.box = 0;
      c.due = day;
    }
    DM.store.setCard(key, c);
    return c;
  };

  // Les groupes ouverts : ceux dont la leçon a été lue.
  Z.unlocked = function () {
    return Z.GROUPS.filter(g => {
      const l = DM.store.lesson(g.lesson);
      return !!(l && l.done);
    });
  };

  // Part d'un groupe déjà acquise, entre 0 et 1 (une carte compte pleinement à partir de la troisième boîte).
  Z.mastery = function (groupId) {
    const g = Z.group(groupId);
    if (!g) return 0;
    let sum = 0;
    g.cards.forEach(k => {
      const c = DM.store.card(k);
      sum += c ? Math.min(c.box, 3) / 3 : 0;
    });
    return sum / g.cards.length;
  };

  // Les cartes à revoir aujourd'hui parmi les groupes ouverts.
  Z.due = function (day, groups) {
    day = day == null ? DM.dayNum() : day;
    const out = [];
    (groups || Z.unlocked()).forEach(g => g.cards.forEach(k => {
      const c = DM.store.card(k);
      if (c && c.seen && c.due <= day) out.push(k);
    }));
    return out;
  };

  // Choisit n cartes : d'abord celles à revoir, puis des nouvelles, puis les moins bien sues.
  // o : { groups: [identifiants], n, rng, day, fresh (nombre maximal de cartes nouvelles) }
  Z.pick = function (o) {
    const day = o.day == null ? DM.dayNum() : o.day;
    const rng = o.rng || DM.rng(day);
    const groups = (o.groups || Z.unlocked().map(g => g.id)).map(Z.group).filter(Boolean);
    const due = [];
    const rest = [];
    const perGroup = [];
    groups.forEach(g => {
      const list = [];
      g.cards.forEach(k => {
        const c = DM.store.card(k);
        if (!c || !c.seen) list.push(k);
        else if (c.due <= day) due.push(k);
        else rest.push(k);
      });
      perGroup.push(list);
    });
    // Les cartes nouvelles : une de chaque groupe à tour de rôle, pour varier.
    const fresh = [];
    for (let i = 0; perGroup.some(l => i < l.length); i++) {
      perGroup.forEach(l => { if (i < l.length) fresh.push(l[i]); });
    }
    const box = k => (DM.store.card(k) || { box: 0 }).box;
    const byBox = list => rng.shuffle(list).sort((a, b) => box(a) - box(b));
    const maxFresh = o.fresh == null ? o.n : o.fresh;
    let list = byBox(due).concat(fresh.slice(0, maxFresh), byBox(rest), fresh.slice(maxFresh));
    if (!list.length) return [];
    list = list.slice(0, o.n);
    // Pas assez de cartes pour remplir la séance : on repasse sur les mêmes, sans deux fois de suite.
    const base = list.slice();
    while (list.length < o.n && base.length > 1) {
      const next = base[rng.int(base.length)];
      if (next !== list[list.length - 1]) list.push(next);
    }
    // On mélange, pour ne pas enchaîner toutes les cartes d'une même famille, puis on pose les cartes une à une
    // sans jamais mettre deux fois de suite la même : parmi celles qui diffèrent de la précédente, on prend
    // celle qui reste le plus souvent à placer (à égalité, la première du mélange).
    const pool = rng.shuffle(list);
    const left = {};
    pool.forEach(k => { left[k] = (left[k] || 0) + 1; });
    const mixed = [];
    while (pool.length) {
      let best = -1;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i] === mixed[mixed.length - 1]) continue;
        if (best < 0 || left[pool[i]] > left[pool[best]]) best = i;
      }
      if (best < 0) best = 0;          // il ne reste que la même carte
      const k = pool.splice(best, 1)[0];
      left[k]--;
      mixed.push(k);
    }
    return mixed;
  };
})(typeof window !== 'undefined' ? window : globalThis);
