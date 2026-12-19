/* Tests de toute la logique : moteur, contenu, lecture MIDI, mains et doigtés, partition, mémoire,
   solfège, leçons, parcours et séance du jour. Lancer avec : node tests/run.js */
'use strict';
const path = require('path');
const assert = require('assert');

['core', 'library', 'engine', 'midifile', 'hands', 'store', 'progress', 'notation', 'figures', 'solfege', 'lessons', 'course']
  .forEach(f => require(path.join(__dirname, '..', 'js', f + '.js')));
const DM = globalThis.DM;

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  ' + name);
  } catch (e) {
    console.log('ECHEC ' + name + '\n      ' + e.message);
    process.exitCode = 1;
  }
}

const piece = id => DM.LIBRARY.find(p => p.id === id);

// Joue toute la séance en mode attente, sans faute.
function playThrough(session) {
  let guard = 0;
  while (!session.done && guard++ < 100000) {
    const step = session.steps[session.stepIdx];
    if (step) step.midis.forEach(m => session.noteOn(m));
    if (step) step.midis.forEach(m => session.noteOff(m));
    session.tick(0.05);
  }
}

/* ---------- Contenu ---------- */

test('le contenu fourni se compile : 10 exercices, 7 fiches de technique et 20 morceaux', () => {
  assert.strictEqual(DM.LIBRARY.filter(p => p.kind === 'exercise').length, 10);
  assert.strictEqual(DM.LIBRARY.filter(p => p.kind === 'technique').length, 7);
  assert.strictEqual(DM.LIBRARY.filter(p => p.kind === 'piece').length, 20);
  assert.strictEqual(new Set(DM.LIBRARY.map(p => p.id)).size, DM.LIBRARY.length, 'identifiants en double');
});

test('chaque main dure exactement la longueur du morceau, en mesures entières', () => {
  DM.LIBRARY.forEach(p => {
    assert.strictEqual(p.totalBeats % p.beatsPerBar, 0, p.id + ' : mesures incomplètes');
    p.voiceLengths.forEach(len => assert.strictEqual(len, p.totalBeats, p.id + ' : une voix dure ' + len + ' au lieu de ' + p.totalBeats));
  });
});

test('toutes les notes tiennent sur 88 touches et ont une main', () => {
  DM.LIBRARY.forEach(p => p.notes.forEach(n => {
    assert(n.midi >= DM.PIANO_LO && n.midi <= DM.PIANO_HI, p.id + ' : note hors clavier');
    assert(n.hand === 'R' || n.hand === 'L', p.id + ' : main manquante');
    assert(n.dur > 0, p.id + ' : durée nulle');
  }));
});

test('les deux mains ne se disputent jamais la même touche', () => {
  DM.LIBRARY.forEach(p => {
    const R = p.notes.filter(n => n.hand === 'R');
    const L = p.notes.filter(n => n.hand === 'L');
    R.forEach(r => L.forEach(l => {
      const overlap = r.start < l.start + l.dur - 1e-6 && l.start < r.start + r.dur - 1e-6;
      assert(!(overlap && r.midi === l.midi), p.id + ' : collision sur la note ' + r.midi + ' au temps ' + r.start);
    }));
  });
});

test('la main gauche reste sous la main droite quand elles jouent ensemble', () => {
  DM.LIBRARY.forEach(p => {
    const R = p.notes.filter(n => n.hand === 'R');
    const L = p.notes.filter(n => n.hand === 'L');
    R.forEach(r => L.forEach(l => {
      if (Math.abs(r.start - l.start) < DM.EPS) assert(l.midi < r.midi, p.id + ' : mains croisées au temps ' + r.start);
    }));
  });
});

test('tout le contenu fourni a un doigté sur chaque note', () => {
  DM.LIBRARY.forEach(p => p.notes.forEach(n => {
    assert(n.finger >= 1 && n.finger <= 5, p.id + ' : doigté manquant au temps ' + n.start);
  }));
});

test("l'Ode à la joie commence par mi mi fa sol", () => {
  const first = piece('ode-joie').notes.filter(n => n.hand === 'R').slice(0, 4).map(n => n.midi);
  assert.deepStrictEqual(first, [64, 64, 65, 67]);
});

/* ---------- Sections ---------- */

test('un exercice court forme une seule section', () => {
  const secs = DM.sectionsFor(piece('ex-miroir'));
  assert.strictEqual(secs.length, 1);
  assert.deepStrictEqual([secs[0].from, secs[0].to], [0, 20]);
});

test('un morceau de 16 mesures se découpe en 4 sections plus le morceau entier', () => {
  const secs = DM.sectionsFor(piece('ode-joie'));
  assert.deepStrictEqual(secs.map(s => s.key), ['1-4', '5-8', '9-12', '13-16', 'all']);
  assert.deepStrictEqual([secs[1].from, secs[1].to], [16, 32]);
});

test('pas de section finale d\'une seule mesure', () => {
  const secs = DM.sectionsFor({ beatsPerBar: 4, totalBeats: 36 });   // 9 mesures
  assert.deepStrictEqual(secs.map(s => s.key), ['1-4', '5-9', 'all']);
});

test('une levée reste avec la première section : les suivantes tombent sur les phrases', () => {
  const secs = DM.sectionsFor(piece('berceuse-brahms'));   // 1 mesure de levée + 16 mesures
  assert.deepStrictEqual(secs.map(s => s.key), ['1-5', '6-9', '10-13', '14-17', 'all']);
  assert.deepStrictEqual(DM.sectionsFor(piece('greensleeves')).map(s => s.key).slice(0, 3), ['1-5', '6-9', '10-13']);
  assert.deepStrictEqual(DM.sectionsFor({ beatsPerBar: 4, totalBeats: 40, pickup: true }).map(s => s.key), ['1-5', '6-10', 'all']);
  DM.LIBRARY.filter(p => p.pickup).forEach(p => {
    const first = Math.min.apply(null, p.notes.map(n => n.start));
    assert(first >= p.beatsPerBar / 2 && first < p.beatsPerBar, p.id + ' est marqué « levée » mais commence au temps ' + (first + 1));
  });
});

/* ---------- Aperçu ---------- */

test('l\'aperçu joue tout le morceau à son tempo, en partant de la première note', () => {
  const p = piece('oh-susanna');                           // 3 temps de silence, puis la levée
  const plan = DM.listenPlan(p);
  const spb = 60 / p.bpm;
  assert.strictEqual(plan.notes.length, p.notes.length);
  assert.strictEqual(plan.notes[0].at, 0);
  assert(Math.abs(plan.length - (p.totalBeats - 3) * spb) < 1e-9, 'durée : ' + plan.length);
  plan.notes.forEach((n, i) => {
    assert(n.at >= 0 && n.dur > 0 && n.at + n.dur <= plan.length + 1e-9, 'note hors du morceau');
    assert(i === 0 || n.at >= plan.notes[i - 1].at, 'notes dans le désordre');
  });
  // La première mesure pleine : mi à la main droite, accord de do à la gauche, au même instant.
  const at = plan.notes.filter(n => Math.abs(n.at - spb) < 1e-9);
  assert.deepStrictEqual(at.map(n => n.midi), [48, 52, 55, 64]);
  assert(at[3].vel > at[0].vel, 'le chant doit passer au-dessus de l\'accompagnement');
});

test('l\'aperçu existe pour tout le contenu, et un silence final ne le rallonge pas', () => {
  DM.LIBRARY.forEach(p => {
    const plan = DM.listenPlan(p);
    assert(plan.notes.length === p.notes.length && plan.length > 2, p.id + ' : aperçu vide ou trop court');
    assert(plan.length <= p.totalBeats * 60 / p.bpm + 1e-9, p.id + ' : aperçu plus long que le morceau');
  });
  const c = piece('cancan');                               // finit par une blanche puis deux temps de silence
  assert(Math.abs(DM.listenPlan(c).length - (c.totalBeats - 2) * 60 / c.bpm) < 1e-9);
  assert.deepStrictEqual(DM.listenPlan({ bpm: 60, notes: [] }), { notes: [], length: 0 });
});

/* ---------- Mode attente ---------- */

test('attente : jouer toutes les bonnes notes termine la séance sans faute', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'B', mode: 'wait' });
  playThrough(s);
  const r = s.result();
  assert(s.done, 'la séance devrait être terminée');
  assert.strictEqual(r.hit, r.total);
  assert.strictEqual(r.wrong, 0);
  assert.strictEqual(r.score, 1);
  assert(r.validated);
});

test('attente : le temps ne bouge pas tant que la note n\'est pas jouée', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'R', mode: 'wait' });
  for (let i = 0; i < 200; i++) s.tick(0.05);
  assert.strictEqual(s.t, 0);
  assert.strictEqual(s.stepIdx, 0);
  s.noteOn(60);
  for (let i = 0; i < 200; i++) s.tick(0.05);
  assert.strictEqual(s.stepIdx, 1);
  assert.strictEqual(s.t, 1);
});

test('attente : une fausse note est comptée et ne fait pas avancer', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'R', mode: 'wait' });
  assert.strictEqual(s.noteOn(61), 'wrong');
  assert.strictEqual(s.stepIdx, 0);
  assert.strictEqual(s.stats.wrong, 1);
  assert.strictEqual(s.noteOn(60), 'good');
  assert.strictEqual(s.stepIdx, 1);
});

test('attente à deux mains : il faut tenir les deux notes en même temps', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'B', mode: 'wait' });   // premier pas : do4 + sol3
  s.noteOn(60);
  assert.strictEqual(s.stepIdx, 0, 'une seule main ne suffit pas');
  s.noteOff(60);
  s.noteOn(55);
  assert.strictEqual(s.stepIdx, 0, 'les notes l\'une après l\'autre ne suffisent pas');
  s.noteOn(60);
  assert.strictEqual(s.stepIdx, 1, 'les deux notes tenues ensemble valident le pas');
});

test('attente : jouer la bonne note de l\'autre main n\'est pas une faute', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'R', mode: 'wait' });
  assert.strictEqual(s.noteOn(55), 'free');   // sol3 : la note de la main gauche à cet instant
  assert.strictEqual(s.stats.wrong, 0);
});

test('attente : trop de fausses notes empêchent la validation', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'R', mode: 'wait' });
  for (let i = 0; i < 4; i++) { s.noteOn(70); s.noteOff(70); }
  playThrough(s);
  const r = s.result();
  assert.strictEqual(r.wrong, 4);
  assert(r.score < 0.9, 'précision ' + r.score);
  assert(!r.validated);
});

test('une main seule : les notes de l\'autre main sont mises de côté', () => {
  const p = piece('ex-gauche-tient');
  const s = new DM.Session(p, { hands: 'L', mode: 'wait' });
  assert.strictEqual(s.stats.total, 5);
  assert.strictEqual(s.state.filter(x => x === 'ghost').length, p.notes.length - 5);
});

test('une section ne retient que ses propres notes', () => {
  const p = piece('ode-joie');
  const s = new DM.Session(p, { hands: 'R', mode: 'wait', from: 16, to: 32 });
  assert.strictEqual(s.steps[0].start, 16);
  assert(s.active.every(i => p.notes[i].start >= 16 && p.notes[i].start < 32));
  playThrough(s);
  assert(s.result().validated);
});

test('une main qui entre plus tard : la partition avance jusqu\'à sa première note', () => {
  const s = new DM.Session(piece('frere-jacques'), { hands: 'L', mode: 'wait', from: 0, to: 16 });
  for (let i = 0; i < 200; i++) s.tick(0.05);
  assert.strictEqual(s.t, 8);
});

/* ---------- Mode en rythme ---------- */

// Fait tourner une séance en rythme avec un « joueur » qui décide quoi jouer à chaque instant.
function runTempo(session, player) {
  const dt = 0.005;
  const played = {};
  let guard = 0;
  while (!session.done && guard++ < 400000) {
    session.tick(dt);
    session.active.forEach(i => {
      const n = session.piece.notes[i];
      if (!played[i] && player(n, session.t)) {
        played[i] = true;
        session.noteOn(n.midi);
        session.noteOff(n.midi);
      }
    });
  }
}

test('en rythme : le décompte dure une mesure', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'B', mode: 'tempo', speed: 0.5 });
  assert.strictEqual(s.t, -4);
});

test('en rythme : jouer chaque note à l\'heure donne 100 %', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'B', mode: 'tempo', speed: 0.5 });
  runTempo(s, (n, t) => t >= n.start);
  const r = s.result();
  assert.strictEqual(r.hit, r.total);
  assert.strictEqual(r.missed, 0);
  assert.strictEqual(r.wrong, 0);
  assert(r.validated);
});

test('en rythme : ne rien jouer donne 0 % et toutes les notes manquées', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'B', mode: 'tempo', speed: 1 });
  runTempo(s, () => false);
  const r = s.result();
  assert.strictEqual(r.hit, 0);
  assert.strictEqual(r.missed, r.total);
  assert(!r.validated);
});

test('en rythme : jouer beaucoup trop tard ne compte pas', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'R', mode: 'tempo', speed: 1 });
  runTempo(s, (n, t) => t >= n.start + 0.6);    // plus d'un demi-temps de retard
  const r = s.result();
  assert.strictEqual(r.hit, 0);
  assert(!r.validated);
});

test('en rythme : un léger retard reste accepté', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'R', mode: 'tempo', speed: 1 });
  runTempo(s, (n, t) => t >= n.start + 0.1);
  assert.strictEqual(s.result().hit, s.result().total);
});

test('en rythme : une note jouée pendant le décompte n\'est pas une faute', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'R', mode: 'tempo', speed: 1 });
  assert.strictEqual(s.noteOn(72), 'free');
  assert.strictEqual(s.stats.wrong, 0);
});

test('en rythme : le métronome clique une fois par temps, accent sur le premier', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'B', mode: 'tempo', speed: 1 });
  const clicks = [];
  let guard = 0;
  while (!s.done && guard++ < 400000) {
    s.tick(0.005);
    s.audioEvents(0.2).clicks.forEach(c => clicks.push(c));
  }
  assert.deepStrictEqual(clicks.map(c => c.beat), Array.from({ length: 24 }, (_, i) => i - 4));
  assert.deepStrictEqual(clicks.filter(c => c.accent).map(c => c.beat), [-4, 0, 4, 8, 12, 16]);
  assert(clicks.every(c => !c.soft));
});

test('en rythme, tempo très lent : le métronome marque aussi les demi-temps, plus doucement', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'B', mode: 'tempo', speed: 0.5 });   // 38 à la noire
  const clicks = [];
  let guard = 0;
  while (!s.done && guard++ < 400000) {
    s.tick(0.005);
    s.audioEvents(0.2).clicks.forEach(c => clicks.push(c));
  }
  assert.strictEqual(clicks.length, 48);
  assert.deepStrictEqual(clicks.slice(0, 4).map(c => [c.beat, c.accent, c.soft]),
    [[-4, true, false], [-3.5, false, true], [-3, false, false], [-2.5, false, true]]);
});

test('en rythme : avant le départ, les premières touches sont indiquées pour placer ses mains', () => {
  const s = new DM.Session(piece('ex-miroir'), { hands: 'B', mode: 'tempo', speed: 1 });
  assert.deepStrictEqual(s.expected().map(n => n.midi).sort(), [55, 60]);
  s.tick(2 / s.bps);                              // au milieu du décompte
  assert.deepStrictEqual(s.expected().map(n => n.midi).sort(), [55, 60]);
  s.tick(2.5 / s.bps);                            // un demi-temps après le départ, rien joué
  assert.deepStrictEqual(s.expected().map(n => n.midi), [], 'les notes manquées ne restent pas allumées');
});

/* ---------- Écoute ---------- */

test('écoute : chaque note de la section est jouée une seule fois, sans métronome', () => {
  const p = piece('ex-gauche-tient');
  const s = new DM.Session(p, { hands: 'B', mode: 'listen', speed: 1 });
  const notes = [];
  let clicks = 0;
  let guard = 0;
  while (!s.done && guard++ < 400000) {
    s.tick(0.005);
    const ev = s.audioEvents(0.2);
    ev.notes.forEach(n => notes.push(n));
    clicks += ev.clicks.length;
  }
  assert.strictEqual(notes.length, p.notes.length);
  assert.strictEqual(new Set(notes).size, p.notes.length);
  assert.strictEqual(clicks, 0);
  assert.strictEqual(s.noteOn(60), 'free');
});

test('écoute d\'une main seule : l\'autre main reste muette', () => {
  const p = piece('ex-gauche-tient');
  const s = new DM.Session(p, { hands: 'L', mode: 'listen', speed: 1 });
  const notes = [];
  let guard = 0;
  while (!s.done && guard++ < 400000) {
    s.tick(0.005);
    s.audioEvents(0.2).notes.forEach(n => notes.push(n));
  }
  assert.strictEqual(notes.length, 5);
  assert(notes.every(n => n.hand === 'L'));
});

/* ---------- Fichiers MIDI ---------- */

function vlq(n) {
  const bytes = [n & 0x7f];
  while ((n >>= 7) > 0) bytes.unshift((n & 0x7f) | 0x80);
  return bytes;
}
function chunk(id, body) {
  const len = body.length;
  return [...id].map(c => c.charCodeAt(0)).concat([(len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255], body);
}
// Construit un petit fichier MIDI à 480 ticks par noire. events : [delta, ...octets]
function smf(tracks) {
  const header = chunk('MThd', [0, 1, 0, tracks.length, 0x01, 0xe0]);
  const body = tracks.map(events => {
    let bytes = [];
    events.forEach(ev => { bytes = bytes.concat(vlq(ev[0]), ev.slice(1)); });
    return chunk('MTrk', bytes.concat([0, 0xff, 0x2f, 0]));
  });
  return new Uint8Array(header.concat(...body)).buffer;
}
const name = s => [0xff, 0x03, s.length].concat([...s].map(c => c.charCodeAt(0)));

const SAMPLE = smf([
  [[0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20],          // 120 à la noire
   [0, 0xff, 0x58, 4, 3, 2, 24, 8],               // 3/4
   [0, 0xff, 0x59, 2, 0xff, 0]],                  // un bémol
  [[0].concat(name('Droite')),
   [1440, 0x90, 72, 80],                          // do5 au début de la 2e mesure
   [480, 0x80, 72, 0],
   [0, 0x90, 74, 80],                             // ré5, puis mi5 en « running status »
   [480, 74, 0],
   [0, 76, 80],
   [480, 76, 0]],
  [[0].concat(name('Gauche')),
   [1440, 0x90, 48, 70],                          // do3 tenu trois temps
   [1440, 0x80, 48, 0]],
  [[0].concat(name('Batterie')),
   [1440, 0x99, 36, 100],
   [240, 0x89, 36, 0]]
]);

test('MIDI : tempo, mesure, armure et noms de pistes sont lus', () => {
  const m = DM.parseMidi(SAMPLE);
  assert.strictEqual(m.division, 480);
  assert.strictEqual(Math.round(m.bpm), 120);
  assert.deepStrictEqual([m.num, m.den], [3, 4]);
  assert.strictEqual(m.flats, true);
  assert.deepStrictEqual(m.tracks.map(t => t.name), ['', 'Droite', 'Gauche', 'Batterie']);
  assert.strictEqual(m.tracks[1].notes.length, 3, 'le running status doit être compris');
});

test('MIDI : la batterie est écartée et les mains sont devinées', () => {
  const sources = DM.midiSources(DM.parseMidi(SAMPLE));
  assert.deepStrictEqual(sources.map(s => s.name), ['Droite', 'Gauche']);
  assert.deepStrictEqual(DM.guessHands(sources), ['R', 'L']);
});

test('MIDI : le morceau importé démarre sur sa première mesure jouée', () => {
  const parsed = DM.parseMidi(SAMPLE);
  const sources = DM.midiSources(parsed);
  const p = DM.pieceFromMidi(parsed, sources, DM.guessHands(sources), { id: 'imp-test', title: 'Essai' });
  assert.strictEqual(p.beatsPerBar, 3);
  assert.strictEqual(p.bpm, 120);
  assert.strictEqual(p.totalBeats, 3);
  assert.deepStrictEqual(p.notes.map(n => [n.midi, n.start, n.dur, n.hand]), [[48, 0, 3, 'L'], [72, 0, 1, 'R'], [74, 1, 1, 'R'], [76, 2, 1, 'R']]);
  const s = new DM.Session(p, { hands: 'B', mode: 'wait' });
  playThrough(s);
  assert(s.result().validated);
});

test('MIDI : une piste unique est coupée au do central', () => {
  const one = smf([[[0, 0x90, 48, 80], [0, 0x90, 64, 80], [480, 0x80, 48, 0], [0, 0x80, 64, 0]]]);
  const parsed = DM.parseMidi(one);
  const sources = DM.midiSources(parsed);
  assert.deepStrictEqual(DM.guessHands(sources), ['split']);
  const p = DM.pieceFromMidi(parsed, sources, ['split'], { id: 'x', title: 'x' });
  assert.deepStrictEqual(p.notes.map(n => n.hand), ['L', 'R']);
});

test('MIDI : un fichier qui n\'en est pas un est refusé avec un message clair', () => {
  assert.throws(() => DM.parseMidi(new Uint8Array(64).buffer), /pas un fichier MIDI/);
});

/* ---------- Outils pour les tests qui touchent à la mémoire ---------- */

// Remet la mémoire à zéro et fixe l'horloge à midi, le jour donné.
function fresh(date) {
  const at = new Date((date || '2026-12-19') + 'T12:00:00').getTime();
  DM.clock.now = () => at;
  DM.store.importText(JSON.stringify({ app: 'deux-mains', data: {} }));
  DM.pieces.reload();
}

// Joue une séance « en suivant » jusqu'au bout.
function runThrough(session) {
  let guard = 0;
  while (!session.done && guard++ < 200000) session.tick(0.05);
}

// Les extraits sur portée d'un schéma de leçon (ou d'une liste de schémas).
function staffSpecs(fig) {
  if (!fig) return [];
  if (Array.isArray(fig)) return [].concat.apply([], fig.map(staffSpecs));
  if (fig.type === 'staff') return [fig.spec];
  if (fig.type === 'staffs') return fig.list.map(x => x.spec);
  return [];
}

// Le même morceau miniature que celui que dessine DM.staffFigure.
const figurePiece = spec => DM.makePiece({
  id: 'figure', title: '', right: spec.right || undefined, left: spec.left || undefined,
  beatsPerBar: spec.beatsPerBar, beatUnit: spec.beatUnit, fifths: spec.fifths, flats: spec.flats
});

/* ---------- Jouer sans écoute ---------- */

test('sans écoute : sept étapes, toutes « en suivant », les mains seules au ralenti', () => {
  assert.strictEqual(DM.pathFor(true), DM.PATH);
  const path = DM.pathFor(false);
  assert.deepStrictEqual(path.map(st => st.key), ['R', 'L', 'DR', 'DL', 'B1', 'B2', 'B3']);
  path.forEach(st => assert.strictEqual(st.mode, 'follow', st.key));
  assert.strictEqual(path[0].speed, 0.6);
  assert.strictEqual(path[1].speed, 0.6);
  assert.strictEqual(path[6].speed, 1);
  assert.strictEqual(DM.PATH[0].mode, 'wait', 'le parcours avec écoute ne doit pas être modifié');
});

test('sans écoute : le temps avance seul, rien n\'est jugé, la séance finit d\'elle-même', () => {
  const p = piece('ode-joie');
  const s = new DM.Session(p, { hands: 'R', mode: 'follow', speed: 0.6, from: 0, to: 16 });
  assert.strictEqual(s.timed, true);
  assert.strictEqual(s.t, -p.beatsPerBar, 'une mesure de décompte');
  assert.strictEqual(s.noteOn(64), 'free');
  runThrough(s);
  assert(s.done);
  assert.strictEqual(s.stats.wrong, 0);
  s.active.forEach(i => assert.strictEqual(s.state[i], 'played'));
  const r = s.result();
  assert.strictEqual(r.validated, false, 'sans écoute, seul le joueur valide');
  assert.strictEqual(r.score, null);
  // 16 temps + 4 de décompte, à 60 % du tempo
  const expected = 20 / (p.bpm * 0.6 / 60);
  assert(Math.abs(r.seconds - expected) < 0.2, 'durée ' + r.seconds + ' au lieu de ' + expected);
});

test('duo sans écoute : l\'app joue l\'autre main, et ne double la main travaillée que si on le demande', () => {
  const p = piece('ode-joie');
  const sounds = opts => {
    const s = new DM.Session(p, Object.assign({ hands: 'R', mode: 'follow', speed: 1, from: 0, to: 16 }, opts));
    const out = [];
    let guard = 0;
    while (!s.done && guard++ < 100000) {
      s.audioEvents(0.5).notes.forEach(n => out.push(n));
      s.tick(0.05);
    }
    return out;
  };
  const alone = sounds({ accompany: false, guide: false });
  assert.strictEqual(alone.length, 0, 'main seule sans son guide : l\'app ne joue rien');
  const duo = sounds({ accompany: true, guide: false });
  assert(duo.length > 0 && duo.every(n => n.hand === 'L' && !n.guide), 'le duo fait entendre la main gauche');
  assert.strictEqual(duo.length, p.notes.filter(n => n.hand === 'L' && n.start < 16).length);
  const guided = sounds({ accompany: true, guide: true });
  assert(guided.some(n => n.hand === 'R' && n.guide), 'le son guide double la main droite');
  assert(guided.filter(n => n.hand === 'R').every(n => n.guide));
});

test('sans écoute : le métronome bat aussi les demi-temps quand c\'est très lent', () => {
  const p = piece('ode-joie');
  const clicks = speed => {
    const s = new DM.Session(p, { hands: 'R', mode: 'follow', speed: speed, from: 0, to: 4 });
    return s.audioEvents(2).clicks;
  };
  assert(clicks(1).every(c => !c.soft), 'au tempo : un clic par temps');
  const slow = clicks(0.3);
  assert(p.bpm * 0.3 < 54, 'le test suppose un tempo très lent');
  assert(slow.some(c => c.soft), 'très lent : les demi-temps s\'entendent');
});

/* ---------- Mains et doigtés ---------- */

test('doigtés : chaque note du contenu fourni a son doigt, de 1 à 5', () => {
  DM.LIBRARY.forEach(p => p.notes.forEach(n => {
    assert(n.finger >= 1 && n.finger <= 5, p.id + ' : note sans doigt au temps ' + n.start);
  }));
});

test('positions de main : elles se suivent sans trou et couvrent tout le morceau', () => {
  DM.LIBRARY.forEach(p => ['R', 'L'].forEach(hand => {
    const segs = DM.hands.positions(p, hand);
    if (!p.notes.some(n => n.hand === hand)) return;
    assert(segs.length > 0, p.id + ' ' + hand);
    segs.forEach((s, i) => {
      if (i + 1 < segs.length) assert.strictEqual(s.to, segs[i + 1].from, p.id + ' ' + hand + ' : trou après la position ' + i);
      assert(s.to > s.from, p.id + ' ' + hand + ' : position vide');
    });
    assert.strictEqual(segs[segs.length - 1].to, p.totalBeats);
  }));
});

test('positions de main : les doigts ne se croisent pas, et chaque note est sous le doigt annoncé', () => {
  DM.LIBRARY.forEach(p => ['R', 'L'].forEach(hand => {
    const segs = DM.hands.positions(p, hand);
    segs.forEach((s, i) => {
      const fs = Object.keys(s.keys).map(Number).sort();
      for (let a = 0; a + 1 < fs.length; a++) {
        const lo = s.keys[fs[a]];
        const hi = s.keys[fs[a + 1]];
        assert(hand === 'R' ? lo < hi : lo > hi, p.id + ' ' + hand + ' : doigts croisés en position ' + i);
      }
    });
    p.notes.forEach(n => {
      if (n.hand !== hand) return;
      const s = segs.find(x => n.start >= x.from - 1e-9 && n.start < x.to - 1e-9);
      assert(s, p.id + ' ' + hand + ' : aucune position au temps ' + n.start);
      // Un doigt peut alterner entre une touche et sa voisine (ré et ré dièse) sans que la main bouge.
      assert(Math.abs(s.keys[n.finger] - n.midi) <= 1, p.id + ' ' + hand + ' : au temps ' + n.start + ', le doigt ' + n.finger + ' est annoncé ailleurs');
    });
  }));
});

test('positions de main : cinq doigts sur cinq notes voisines, la main ne bouge pas', () => {
  const p = DM.makePiece({ id: 't', title: 't', right: 'C4:1@1 D4@2 E4@3 F4@4 G4@5 F4@4 E4@3 D4@2', left: 'C3:4@5 G3:4@1' });
  const R = DM.hands.positions(p, 'R');
  const L = DM.hands.positions(p, 'L');
  assert.strictEqual(R.length, 1);
  assert.deepStrictEqual(R[0].keys, { 1: 60, 2: 62, 3: 64, 4: 65, 5: 67 });
  assert.strictEqual(L.length, 1);
  assert.deepStrictEqual(L[0].keys, { 1: 55, 2: 53, 3: 52, 4: 50, 5: 48 });
  assert.strictEqual(DM.hands.describe(R[0], 'R'), 'Main droite : pouce sur do central');
  assert.strictEqual(DM.hands.describe(L[0], 'L'), 'Main gauche : petit doigt sur do, une octave en dessous du do central');
  assert.deepStrictEqual(DM.hands.shifts(R, 'R', 0, 8, 4), []);
});

test('positions de main : le passage du pouce d\'une gamme est signalé', () => {
  const p = piece('tech-gamme-do');
  const segs = DM.hands.positions(p, 'R');
  const shifts = DM.hands.shifts(segs, 'R', 0, p.totalBeats, p.beatsPerBar);
  assert(shifts.length >= 1, 'aucun déplacement trouvé dans la gamme de do');
  assert(shifts.some(x => x.kind === 'pouce'), 'le passage du pouce n\'est pas reconnu : ' + JSON.stringify(shifts.map(x => x.kind)));
});

test('doigtés proposés : les gammes et les accords prennent les doigtés d\'usage', () => {
  const line = (midis, hand) => DM.hands.fingering(midis.map((m, i) => ({ midi: m, start: i, dur: 1 })), hand, 0.6).join('');
  const chord = (midis, hand) => DM.hands.fingering(midis.map(m => ({ midi: m, start: 0, dur: 2 })), hand, 0.6).join('');
  assert.strictEqual(line([60, 62, 64, 65, 67], 'R'), '12345');
  assert.strictEqual(line([48, 50, 52, 53, 55], 'L'), '54321');
  assert.strictEqual(line([60, 62, 64, 65, 67, 69, 71, 72], 'R'), '12312345', 'gamme de do, main droite, en montant');
  assert.strictEqual(line([72, 71, 69, 67, 65, 64, 62, 60], 'R'), '54321321', 'gamme de do, main droite, en descendant');
  assert.strictEqual(line([48, 50, 52, 53, 55, 57, 59, 60], 'L'), '54321321', 'gamme de do, main gauche, en montant');
  assert.strictEqual(chord([60, 64, 67], 'R'), '135');
  assert.strictEqual(chord([48, 52, 55], 'L'), '531');
});

test('doigtés proposés : un morceau importé sans doigtés en reçoit, un morceau doigté n\'est pas touché', () => {
  const bare = DM.makePiece({ id: 'b', title: 'b', right: 'C4:1 D4 E4 F4 G4:2 E4:2', left: 'C3:4 G3:4' });
  assert(bare.notes.every(n => !n.finger));
  DM.hands.fingerPiece(bare);
  assert(bare.notes.every(n => n.finger >= 1 && n.finger <= 5));
  assert.strictEqual(bare.autoFingered, true);
  const done = DM.makePiece({ id: 'd', title: 'd', right: 'C4:1@2 D4@3 E4@4 F4@5', left: 'C3:4@1' });
  const before = done.notes.map(n => n.finger);
  DM.hands.fingerPiece(done);
  assert.deepStrictEqual(done.notes.map(n => n.finger), before);
  assert(!done.autoFingered);
});

/* ---------- Partition ---------- */

test('partition : chaque voix remplit exactement chaque mesure, avec des valeurs qu\'on sait écrire', () => {
  DM.LIBRARY.forEach(p => {
    const score = DM.notation.build(p);
    assert.strictEqual(score.bars * score.barLen, Math.round(p.totalBeats * score.tpb), p.id);
    ['R', 'L'].forEach(hand => {
      const staff = score.staves[hand];
      if (!staff) return;
      staff.voices.forEach((voice, v) => {
        const filled = {};
        voice.forEach(el => {
          assert('whqes'.indexOf(el.type) >= 0, p.id + ' : valeur inconnue ' + el.type);
          assert(el.dots === 0 || el.dots === 1, p.id + ' : point inattendu');
          filled[el.bar] = (filled[el.bar] || 0) + el.d;
        });
        Object.keys(filled).forEach(b => {
          assert.strictEqual(filled[b], score.barLen, p.id + ' ' + hand + ' voix ' + v + ' : mesure ' + (+b + 1) + ' mal remplie');
        });
      });
    });
  });
});

test('partition : chaque note est écrite une fois, plus les suites de liaisons', () => {
  DM.LIBRARY.forEach(p => {
    const score = DM.notation.build(p);
    const seen = {};
    ['R', 'L'].forEach(hand => {
      const staff = score.staves[hand];
      if (!staff) return;
      staff.voices.forEach(voice => voice.forEach(el => {
        if (el.kind !== 'note') return;
        el.heads.forEach(h => { if (!h.tied) seen[h.idx] = (seen[h.idx] || 0) + 1; });
      }));
    });
    p.notes.forEach((n, i) => assert.strictEqual(seen[i], 1, p.id + ' : la note ' + i + ' est écrite ' + (seen[i] || 0) + ' fois'));
  });
});

test('partition : main droite en clé de sol, main gauche en clé de fa, armure reprise du morceau', () => {
  const p = piece('menuet-sol');
  const score = DM.notation.build(p);
  assert.strictEqual(score.staves.R.clef, 'treble');
  assert.strictEqual(score.staves.L.clef, 'bass');
  assert.strictEqual(score.fifths, 1, 'sol majeur : un dièse à la clé');
  assert.deepStrictEqual(score.sig, [3, 4]);
  // Le fa dièse est à la clé : aucune altération à écrire devant les fa dièse.
  score.staves.R.voices.forEach(v => v.forEach(el => {
    if (el.kind === 'note') el.heads.forEach(h => { if (DM.pc(h.midi) === 6) assert(!h.acc, 'fa dièse réécrit alors qu\'il est à la clé'); });
  }));
});

test('partition : on compte « 1 et 2 et » en croches, et par croche dans une mesure à 6/8', () => {
  const four = DM.notation.build(DM.makePiece({ id: 'c', title: 'c', right: 'C4:0.5 D4 E4 F4 G4:2' }));
  assert.deepStrictEqual([0, 2, 4, 6, 8].map(pos => DM.notation.countLabel(pos, four)), ['1', 'et', '2', 'et', '3']);
  const six = DM.notation.build(DM.makePiece({ id: 'c6', title: 'c6', right: 'G4:1 A4:1 B4:1 C5:1 B4:1 A4:1', beatsPerBar: 6, beatUnit: 8 }));
  assert.strictEqual(six.compound, true);
  assert.deepStrictEqual([0, 2, 4, 6].map(pos => DM.notation.countLabel(pos, six)), ['1', '2', '3', '4']);
});

/* ---------- Mémoire ---------- */

test('mémoire : une étape validée par toi peut être confirmée par l\'app, jamais l\'inverse', () => {
  fresh();
  DM.store.record('ode-joie', '1-4', 'R', 1, true, 'self');
  assert.strictEqual(DM.store.step('ode-joie', '1-4', 'R').by, 'self');
  DM.store.record('ode-joie', '1-4', 'R', 0.95, true, 'midi');
  assert.strictEqual(DM.store.step('ode-joie', '1-4', 'R').by, 'midi');
  DM.store.record('ode-joie', '1-4', 'R', 1, true, 'self');
  assert.strictEqual(DM.store.step('ode-joie', '1-4', 'R').by, 'midi');
  assert.strictEqual(DM.store.step('ode-joie', '1-4', 'R').tries, 3);
  // Un essai raté ne retire pas une validation.
  DM.store.record('ode-joie', '1-4', 'R', 0.2, false, 'midi');
  assert.strictEqual(DM.store.step('ode-joie', '1-4', 'R').ok, true);
});

test('mémoire : la sauvegarde se copie d\'un appareil à l\'autre sans rien perdre', () => {
  fresh();
  DM.store.record('ode-joie', '1-4', 'R', 1, true, 'self');
  DM.lessons.finish('S1');
  DM.solfege.grade('kb:0', true);
  DM.store.setSetting('sessionLen', '30');
  DM.store.addPractice(125);
  const text = DM.store.exportText();
  const before = JSON.parse(JSON.stringify(DM.store.data()));
  fresh();
  assert.strictEqual(DM.store.step('ode-joie', '1-4', 'R'), null);
  DM.store.importText(text);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(DM.store.data())), before);
  assert.strictEqual(DM.lessons.done('S1'), true);
  assert.strictEqual(DM.store.today(), 125);
});

test('mémoire : un texte qui n\'est pas une sauvegarde est refusé sans rien effacer', () => {
  fresh();
  DM.lessons.finish('S1');
  assert.throws(() => DM.store.importText('bonjour'), /pas une sauvegarde/);
  assert.throws(() => DM.store.importText('{"app":"autre","data":{}}'), /pas une sauvegarde/);
  assert.throws(() => DM.store.importText('{"app":"deux-mains"}'), /pas une sauvegarde/);
  assert.strictEqual(DM.lessons.done('S1'), true);
});

test('mémoire : tout effacer garde les morceaux importés et les préférences', () => {
  fresh();
  DM.store.addImported({ id: 'imp-1', title: 'Essai', notes: [], beatsPerBar: 4, bpm: 100, totalBeats: 4 });
  DM.store.setSetting('sessionLen', '10');
  DM.store.setSetting('sec:ode-joie', '5-8');
  DM.store.record('ode-joie', '1-4', 'R', 1, true, 'self');
  DM.lessons.finish('S1');
  DM.store.addPractice(90);
  DM.store.markBlock('work');
  DM.store.reset();
  assert.strictEqual(DM.store.step('ode-joie', '1-4', 'R'), null);
  assert.strictEqual(DM.lessons.done('S1'), false);
  assert.strictEqual(DM.store.today(), 0);
  assert.deepStrictEqual(DM.store.day(), {});
  assert.strictEqual(DM.store.data().imported.length, 1);
  assert.strictEqual(DM.store.setting('sessionLen'), '10');
  assert.strictEqual(DM.store.setting('sec:ode-joie', ''), '');
});

test('mémoire : la série de jours compte les jours d\'affilée avec au moins une minute', () => {
  fresh('2026-12-17');
  DM.store.addPractice(120);
  DM.clock.now = () => new Date('2026-12-18T12:00:00').getTime();
  DM.store.addPractice(59);                 // moins d'une minute : le jour ne compte pas
  assert.strictEqual(DM.store.streak(), 1, 'hier compte encore tant que la journée n\'est pas finie');
  DM.store.addPractice(1);
  assert.strictEqual(DM.store.streak(), 2);
  DM.clock.now = () => new Date('2026-12-20T12:00:00').getTime();
  assert.strictEqual(DM.store.streak(), 0, 'un jour sauté remet la série à zéro');
  assert.deepStrictEqual(DM.store.week().map(d => d.sec), [0, 0, 0, 120, 60, 0, 0]);
});

/* ---------- Progression ---------- */

test('progression : la prochaine étape suit le parcours, puis passe à la section suivante', () => {
  fresh();
  const p = DM.pieces.get('ode-joie');
  const path = DM.progress.path();
  assert.strictEqual(path.length, 7, 'sans piano branché, on joue sans écoute');
  let next = DM.progress.next(p);
  assert.strictEqual(next.section.key, '1-4');
  assert.strictEqual(next.step.key, 'R');
  assert.strictEqual(DM.progress.describe(next), 'Mesures 1 à 4 · main droite');
  DM.store.record(p.id, '1-4', 'R', 1, true, 'self');
  next = DM.progress.next(p);
  assert.strictEqual(next.step.key, 'L');
  path.forEach(st => DM.store.record(p.id, '1-4', st.key, 1, true, 'self'));
  next = DM.progress.next(p);
  assert.strictEqual(next.section.key, '5-8');
  assert.strictEqual(next.step.key, 'R');
  assert(DM.progress.piece(p) > 0 && DM.progress.piece(p) < 1);
});

test('progression : un morceau entièrement validé n\'a plus de prochaine étape', () => {
  fresh();
  const p = DM.pieces.get('ex-miroir');
  DM.sectionsFor(p).forEach(sec => DM.progress.path().forEach(st => DM.store.record(p.id, sec.key, st.key, 1, true, 'self')));
  assert.strictEqual(DM.progress.next(p), null);
  assert.strictEqual(DM.progress.piece(p), 1);
  assert.strictEqual(DM.progress.describe(null), 'Tout est validé');
});

/* ---------- Solfège ---------- */

test('solfège : 22 groupes de cartes sans doublon, chacun ouvert par une leçon qui le cite', () => {
  const Z = DM.solfege;
  assert.strictEqual(Z.GROUPS.length, 22);
  const all = [].concat.apply([], Z.GROUPS.map(g => g.cards));
  assert.strictEqual(new Set(all).size, all.length, 'une carte figure dans deux groupes');
  assert.strictEqual(all.length, 148);
  Z.GROUPS.forEach(g => {
    const l = DM.lessons.get(g.lesson);
    assert(l, g.id + ' : leçon ' + g.lesson + ' introuvable');
    assert((l.drills || []).indexOf(g.id) >= 0, g.id + ' : la leçon ' + g.lesson + ' ne propose pas ce groupe');
    g.cards.forEach(k => assert.strictEqual(Z.groupOf(k), g));
  });
});

test('solfège : chaque carte pose une question complète, dont la bonne réponse figure parmi les choix', () => {
  const Z = DM.solfege;
  Z.GROUPS.forEach(g => g.cards.forEach(key => {
    for (let seed = 1; seed <= 6; seed++) {
      const q = Z.ask(key, DM.rng(seed));
      assert(q.prompt && q.explain, key + ' : question ou explication manquante');
      if (q.kind === 'play') {
        assert(q.midi >= DM.PIANO_LO && q.midi <= DM.PIANO_HI, key);
        assert(q.hand === 'R' || q.hand === 'L', key);
        assert(q.reveal && q.reveal.type === 'kb', key + ' : pas de clavier pour montrer la réponse');
        assert(q.reveal.o.marks.some(m => m.midi === q.midi), key + ' : la touche attendue n\'est pas montrée');
        assert(q.midi >= q.reveal.o.from && q.midi <= q.reveal.o.to, key + ' : touche hors du clavier montré');
      } else {
        assert(q.kind === 'choice' || q.kind === 'ear', key + ' : type inconnu ' + q.kind);
        assert(q.choices.length >= 2, key + ' : pas assez de choix');
        const ids = q.choices.map(c => String(c.id));
        assert.strictEqual(new Set(ids).size, ids.length, key + ' : deux choix identiques');
        assert(ids.indexOf(String(q.answer)) >= 0, key + ' : la bonne réponse n\'est pas proposée');
        q.choices.forEach(c => assert(c.label || c.fig, key + ' : choix vide'));
        if (q.kind === 'ear') assert(Array.isArray(q.pattern) && q.pattern.length, key + ' : rien à faire entendre');
      }
      // Tout extrait sur portée montré dans la question doit pouvoir se dessiner.
      const figs = [q.fig].concat((q.choices || []).map(c => c.fig)).filter(Boolean);
      figs.forEach(f => staffSpecs(f).forEach(spec => {
        const p = figurePiece(spec);
        assert.strictEqual(p.totalBeats % p.beatsPerBar, 0, key + ' : mesure incomplète dans la figure');
        DM.notation.build(p);
      }));
    }
  }));
});

test('solfège : les réponses proposées ne changent pas d\'ordre au hasard pour les familles ordonnées', () => {
  // Noms de notes et numéros de doigts gardent leur ordre naturel : on cherche la réponse, pas le bouton.
  const Z = DM.solfege;
  const labels = key => Z.ask(key, DM.rng(3)).choices.map(c => c.label);
  assert.deepStrictEqual(labels('kb:0'), ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']);
  assert.deepStrictEqual(labels('tr:64'), ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']);
  assert.deepStrictEqual(labels('fg:L1'), ['1', '2', '3', '4', '5']);
});

test('solfège : les rythmes à reconnaître remplissent tous une mesure à quatre temps, sans doublon', () => {
  const R = DM.solfege.RHYTHMS;
  R.forEach((r, i) => assert.strictEqual(r.reduce((a, b) => a + b, 0), 4, 'rythme ' + i));
  assert.strictEqual(new Set(R.map(r => r.join(' '))).size, R.length);
  // Les trois rythmes proposés pour une question sont bien différents à l'oreille.
  for (let seed = 1; seed <= 20; seed++) {
    const q = DM.solfege.ask('ry:3', DM.rng(seed));
    assert.strictEqual(new Set(q.choices.map(c => R[+c.id].join(' '))).size, q.choices.length);
  }
});

test('solfège : une réponse juste espace la carte, une erreur la fait repartir du début', () => {
  fresh();
  const Z = DM.solfege;
  const day = DM.dayNum();
  let c = Z.grade('kb:0', true);
  assert.deepStrictEqual([c.box, c.due - day], [1, 1]);
  c = Z.grade('kb:0', true, day + 1);
  assert.deepStrictEqual([c.box, c.due - day], [2, 3]);
  c = Z.grade('kb:0', true, day + 3);
  assert.deepStrictEqual([c.box, c.due - day], [3, 7]);
  c = Z.grade('kb:0', false, day + 7);
  assert.deepStrictEqual([c.box, c.due - day], [0, 7], 'une erreur : la carte revient le jour même');
  for (let i = 0; i < 10; i++) c = Z.grade('kb:0', true, day + 7);
  assert.strictEqual(c.box, Z.GAPS.length - 1, 'la dernière boîte est un plafond');
  assert.strictEqual(c.due, day + 7 + 16);
  assert.strictEqual(c.seen, 14);
});

test('solfège : un groupe de cartes s\'ouvre quand sa leçon est lue, et sa maîtrise monte avec les réponses', () => {
  fresh();
  const Z = DM.solfege;
  assert.deepStrictEqual(Z.unlocked(), []);
  assert.deepStrictEqual(Z.pick({ n: 8 }), []);
  DM.lessons.finish('S1');
  assert.deepStrictEqual(Z.unlocked().map(g => g.id), ['kb-white', 'kb-black']);
  assert.strictEqual(Z.mastery('kb-white'), 0);
  Z.group('kb-white').cards.forEach(k => { Z.grade(k, true); Z.grade(k, true); Z.grade(k, true); });
  assert.strictEqual(Z.mastery('kb-white'), 1);
  assert.strictEqual(Z.mastery('kb-black'), 0);
});

test('solfège : la série commence par les cartes à revoir et pioche dans tous les groupes ouverts', () => {
  fresh();
  const Z = DM.solfege;
  ['S1', 'G3', 'S2'].forEach(id => DM.lessons.finish(id));
  const open = Z.unlocked().map(g => g.id);
  assert.deepStrictEqual(open, ['kb-white', 'kb-black', 'fingers', 'tr-1', 'pl-tr']);
  const first = Z.pick({ n: 8, rng: DM.rng(1) });
  assert.strictEqual(first.length, 8);
  assert.strictEqual(new Set(first).size, 8, 'pas deux fois la même carte tant qu\'il y en a assez');
  first.forEach(k => assert(open.indexOf(Z.groupOf(k).id) >= 0, k + ' vient d\'un groupe fermé'));
  assert.strictEqual(new Set(first.map(k => Z.groupOf(k).id)).size, 5, 'les cinq groupes ouverts sont représentés');
  // Deux erreurs aujourd'hui : elles reviennent dans la série suivante.
  Z.grade(first[0], false);
  Z.grade(first[1], false);
  Z.grade(first[2], true);
  const again = Z.pick({ n: 8, rng: DM.rng(2) });
  assert(again.indexOf(first[0]) >= 0 && again.indexOf(first[1]) >= 0, 'les cartes manquées ne reviennent pas');
  assert.deepStrictEqual(Z.due().sort(), [first[0], first[1]].sort());
  // Une carte réussie aujourd'hui ne revient que demain.
  assert(Z.due(DM.dayNum() + 1).indexOf(first[2]) >= 0);
});

test('solfège : avec peu de cartes, la série se complète sans jamais répéter deux fois de suite', () => {
  fresh();
  const Z = DM.solfege;
  for (let seed = 1; seed <= 30; seed++) {
    const list = Z.pick({ groups: ['du-2'], n: 8, rng: DM.rng(seed) });
    assert.strictEqual(list.length, 8);
    for (let i = 1; i < list.length; i++) assert.notStrictEqual(list[i], list[i - 1], 'graine ' + seed + ' : ' + list.join(' '));
  }
});

/* ---------- Leçons ---------- */

test('leçons : 15 leçons de solfège et 9 de gestes, chacune avec des pages, un schéma et, pour les gestes, un conseil à retenir', () => {
  const L = DM.LESSONS;
  assert.strictEqual(L.filter(l => l.kind === 'solfege').length, 15);
  assert.strictEqual(L.filter(l => l.kind === 'geste').length, 9);
  assert.strictEqual(new Set(L.map(l => l.id)).size, L.length);
  L.forEach(l => {
    assert(l.title && l.short && l.minutes > 0, l.id + ' : fiche incomplète');
    assert(l.pages.length >= 2, l.id + ' : trop courte');
    // « Bien travailler » (G8) parle de méthode : c'est la seule leçon sans schéma.
    if (l.id !== 'G8') assert(l.pages.some(pg => pg.fig), l.id + ' : aucun schéma');
    l.pages.forEach(pg => assert(pg.title && pg.body.length, l.id + ' : page vide'));
    if (l.kind === 'geste') assert(l.tip, l.id + ' : pas de conseil à retenir');
  });
});

test('leçons : chaque extrait sur portée se dessine en mesures entières, chaque clavier est valide', () => {
  let staves = 0;
  let keyboards = 0;
  DM.LESSONS.forEach(l => l.pages.forEach((pg, i) => {
    const where = l.id + ' page ' + (i + 1);
    staffSpecs(pg.fig).forEach(spec => {
      const p = figurePiece(spec);
      assert.strictEqual(p.totalBeats % p.beatsPerBar, 0, where + ' : mesure incomplète');
      DM.notation.build(p);
      staves++;
    });
    (Array.isArray(pg.fig) ? pg.fig : [pg.fig]).forEach(f => {
      if (!f || f.type !== 'kb') return;
      const o = f.o;
      assert(!DM.isBlack(o.from) && !DM.isBlack(o.to) && o.to > o.from, where + ' : bornes du clavier');
      (o.marks || []).forEach(m => assert(m.midi >= o.from && m.midi <= o.to, where + ' : marque hors du clavier'));
      (o.arcs || []).forEach(a => assert(a.from >= o.from && a.to <= o.to && a.from !== a.to, where + ' : flèche hors du clavier'));
      assert(/^<svg[\s\S]*<\/svg>$/.test(DM.fig.keyboard(o)), where + ' : le clavier ne se dessine pas');
      keyboards++;
    });
  }));
  assert(staves >= 40 && keyboards >= 20, staves + ' portées et ' + keyboards + ' claviers seulement');
});

test('leçons : les exercices et les morceaux qu\'elles proposent existent', () => {
  DM.LESSONS.forEach(l => {
    (l.drills || []).forEach(g => assert(DM.solfege.group(g), l.id + ' : groupe ' + g + ' inconnu'));
    if (l.piece) assert(DM.pieceById(l.piece), l.id + ' : morceau ' + l.piece + ' inconnu');
  });
});

test('leçons : le rappel du jour vient des leçons de geste déjà lues', () => {
  fresh();
  const tips = ids => ids.map(id => DM.lessons.get(id).tip);
  assert(tips(['G1', 'G2']).indexOf(DM.lessons.reminder(true)) >= 0, 'avant toute lecture : une des deux premières');
  DM.lessons.finish('G5');
  assert.strictEqual(DM.lessons.reminder(true), DM.lessons.get('G5').tip);
  assert.strictEqual(DM.lessons.reminder(true), DM.lessons.reminder(true), 'le rappel du jour ne change pas dans la journée');
});

/* ---------- Parcours ---------- */

test('parcours : sept chapitres où chaque leçon et chaque morceau figure une fois et une seule', () => {
  assert.strictEqual(DM.COURSE.length, 7);
  const seen = {};
  DM.COURSE.forEach(ch => ch.items.forEach(it => {
    const k = it.type + ':' + it.id;
    assert(!seen[k], k + ' figure deux fois');
    seen[k] = true;
    assert(it.type === 'lesson' ? DM.lessons.get(it.id) : DM.pieceById(it.id), k + ' n\'existe pas');
  }));
  DM.LESSONS.forEach(l => assert(seen['lesson:' + l.id], 'la leçon ' + l.id + ' n\'est dans aucun chapitre'));
  DM.LIBRARY.forEach(p => assert(seen['piece:' + p.id], p.id + ' n\'est dans aucun chapitre'));
});

// Ce qu'il faut savoir lire pour suivre la partition d'un morceau : [groupe de cartes, raison].
function readingNeeds(p) {
  const score = DM.notation.build(p);
  const types = {};
  let chord = false;
  let accidental = false;
  ['R', 'L'].forEach(hand => score.staves[hand] && score.staves[hand].voices.forEach(v => v.forEach(el => {
    types[el.kind + ':' + el.type + (el.dots ? '.' : '')] = true;
    if (el.kind !== 'note') return;
    if (el.heads.length > 1) chord = true;
    if (el.heads.some(h => h.acc)) accidental = true;
  })));
  const range = hand => {
    const m = p.notes.filter(n => n.hand === hand).map(n => n.midi);
    return m.length ? [Math.min.apply(null, m), Math.max.apply(null, m)] : null;
  };
  const R = range('R');
  const L = range('L');
  const needs = [];
  const need = (cond, group, why) => { if (cond) needs.push([group, why]); };
  need(L, 'ba-1', 'la clé de fa');
  need(L && (L[0] < 48 || L[1] > 60) , 'ba-2', 'la clé de fa au-delà de do-sol');
  need(R && R[1] > 67, 'tr-2', 'la clé de sol au-dessus du sol');
  need(R && (R[0] < 60 || R[1] > 77), 'tr-3', 'la clé de sol au-delà de la portée');
  need(types['note:h.'] || p.beatsPerBar !== 4, 'du-2', 'la blanche pointée ou une mesure qui n\'est pas à 4 temps');
  need(Object.keys(types).some(t => t.indexOf('rest:') === 0), 'du-3', 'les silences');
  need(types['note:e'] || types['note:q.'] || types['rest:e'], 'du-4', 'les croches ou la noire pointée');
  need(types['note:s'] || p.beatUnit === 8, 'du-5', 'les doubles croches ou une mesure à la croche');
  need(accidental, 'st-1', 'les altérations');
  need(p.fifths, 'ks-1', 'une armure');
  need(chord, 'ch-1', 'les accords');
  return needs;
}

test('parcours : dès le chapitre 2, ce qu\'un morceau demande de lire a été expliqué avant lui', () => {
  const order = {};
  let n = 0;
  DM.COURSE.forEach(ch => ch.items.forEach(it => { order[it.id] = n++; }));
  const lessonOf = group => DM.solfege.group(group).lesson;
  // Chapitre 1 : le clavier, la portée et les valeurs de notes, puis la clé de fa avant le premier morceau à deux mains.
  const first = DM.COURSE[0].items;
  ['S1', 'S2', 'S3', 'S4'].forEach(id => assert(first.some(it => it.id === id), id + ' devrait être au chapitre 1'));
  const firstSong = first.find(it => it.type === 'piece' && DM.pieceById(it.id).kind === 'piece');
  assert(order.S4 < order[firstSong.id], 'la clé de fa doit être expliquée avant ' + firstSong.id);
  const late = [];
  DM.COURSE.slice(1).forEach(ch => ch.items.forEach(it => {
    if (it.type !== 'piece') return;
    readingNeeds(DM.pieceById(it.id)).forEach(need => {
      const lesson = lessonOf(need[0]);
      if (order[lesson] > order[it.id]) late.push(it.id + ' demande ' + need[1] + ', expliqué(e) après, dans ' + lesson);
    });
  }));
  assert.deepStrictEqual(late, []);
});

test('parcours : les leçons de solfège restent dans un ordre qui se tient (chaque notion s\'appuie sur les précédentes)', () => {
  const order = {};
  let n = 0;
  DM.COURSE.forEach(ch => ch.items.forEach(it => { order[it.id] = n++; }));
  // Les leçons de solfège se suivent dans l'ordre de leurs numéros (celui de l'onglet Leçons).
  for (let i = 1; i < 15; i++) assert(order['S' + i] < order['S' + (i + 1)], 'S' + i + ' doit venir avant S' + (i + 1));
  // Les gestes : s'installer, puis la main, puis les cinq doigts, avant le pouce et les déplacements.
  [['G1', 'G2'], ['G2', 'G4'], ['G3', 'G4'], ['G4', 'G6'], ['G4', 'G9']]
    .forEach(pair => assert(order[pair[0]] < order[pair[1]], pair[0] + ' doit venir avant ' + pair[1]));
  // Le morceau proposé à la fin d'une leçon n'est jamais plus de deux chapitres devant elle.
  const chapter = {};
  DM.COURSE.forEach((ch, c) => ch.items.forEach(it => { chapter[it.id] = c; }));
  DM.LESSONS.forEach(l => {
    if (l.piece) assert(chapter[l.piece] - chapter[l.id] <= 2, l.id + ' propose ' + l.piece + ', bien plus loin dans le parcours');
  });
});

test('parcours : on avance chapitre par chapitre, une leçon lue ou un morceau acquis compte', () => {
  fresh();
  const C = DM.course;
  assert.strictEqual(C.current(), 0);
  assert.deepStrictEqual(C.next(), DM.COURSE[0].items[0]);
  const ch = C.chapters();
  assert.strictEqual(ch.length, 7);
  assert.deepStrictEqual(ch.map(c => c.state), ['current', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead']);
  assert.strictEqual(ch[0].done, 0);
  DM.lessons.finish(DM.COURSE[0].items[0].id);
  assert.strictEqual(C.status(DM.COURSE[0].items[0]), 'done');
  assert.strictEqual(C.chapters()[0].done, 1);
  // Un morceau commencé puis entièrement validé.
  const item = DM.COURSE[0].items.find(it => it.type === 'piece');
  const p = DM.pieces.get(item.id);
  assert.strictEqual(C.status(item), 'todo');
  DM.store.record(p.id, DM.sectionsFor(p)[0].key, 'R', 1, true, 'self');
  assert.strictEqual(C.status(item), 'started');
  DM.sectionsFor(p).forEach(sec => DM.progress.path().forEach(st => DM.store.record(p.id, sec.key, st.key, 1, true, 'self')));
  assert.strictEqual(C.status(item), 'mastered');
  // Tout le chapitre 1 fait : on passe au suivant.
  DM.COURSE[0].items.forEach(it => {
    if (it.type === 'lesson') DM.lessons.finish(it.id);
    else {
      const q = DM.pieces.get(it.id);
      DM.sectionsFor(q).forEach(sec => DM.progress.path().forEach(st => DM.store.record(q.id, sec.key, st.key, 1, true, 'self')));
    }
  });
  assert.strictEqual(C.current(), 1);
  assert.deepStrictEqual(C.chapters().map(c => c.state).slice(0, 3), ['done', 'current', 'ahead']);
});

/* ---------- Séance du jour ---------- */

const blockList = s => s.blocks.map(b => b.key + ':' + (b.action.id || b.action.type));

test('séance : le premier jour, 20 minutes = un geste, un échauffement, une leçon de solfège, le morceau', () => {
  fresh();
  const s = DM.course.session();
  assert.strictEqual(s.len, '20');
  assert.deepStrictEqual(blockList(s), ['geste:G1', 'warm:ex-miroir', 'solf:S1', 'work:ode-joie']);
  assert.strictEqual(s.done, 0);
  assert(s.minutes >= 15 && s.minutes <= 22, s.minutes + ' minutes annoncées pour une séance de 20');
  assert.strictEqual(s.blocks[3].sub, 'Ode à la joie · Mesures 1 à 4 · main droite');
});

test('séance : 10 minutes = une lecture et le morceau ; 30 minutes ajoute de quoi jouer pour le plaisir', () => {
  fresh();
  DM.store.setSetting('sessionLen', '10');
  const short = DM.course.session();
  assert.strictEqual(short.blocks.length, 2);
  assert.strictEqual(short.blocks[1].key, 'work');
  assert(short.minutes <= 12, short.minutes + ' minutes pour une séance de 10');
  // Chapitre 1 terminé : la séance longue propose de rejouer en entier le morceau acquis.
  fresh();
  DM.COURSE[0].items.forEach(it => {
    if (it.type === 'lesson') { DM.lessons.finish(it.id); return; }
    const q = DM.pieces.get(it.id);
    DM.sectionsFor(q).forEach(sec => DM.progress.path().forEach(st => DM.store.record(q.id, sec.key, st.key, 1, true, 'self')));
  });
  DM.store.setSetting('sessionLen', '30');
  const long = DM.course.session();
  const play = long.blocks.find(b => b.key === 'play');
  assert(play, 'pas de bloc « pour le plaisir » : ' + blockList(long).join(', '));
  assert.deepStrictEqual(play.action, { type: 'piece', id: 'ode-joie', full: true });
  assert.notStrictEqual(long.blocks.find(b => b.key === 'work').action.id, 'ode-joie', 'le morceau du moment doit être le suivant');
});

test('séance : elle est fixée pour la journée, et change le lendemain', () => {
  fresh('2026-12-19');
  const a = DM.course.session();
  DM.lessons.finish('G1');
  DM.course.did({ type: 'lesson', id: 'G1' });
  const b = DM.course.session();
  assert.deepStrictEqual(blockList(b), blockList(a), 'la séance a changé en cours de journée');
  assert.deepStrictEqual(b.blocks.map(x => x.done), [true, false, false, false]);
  assert.strictEqual(b.done, 1);
  DM.clock.now = () => new Date('2026-12-20T12:00:00').getTime();
  const next = DM.course.session();
  assert.strictEqual(next.blocks[0].action.id, 'G2', 'le lendemain, la leçon de geste suivante');
  assert.strictEqual(next.done, 0);
  assert.strictEqual(Object.keys(DM.store.data().days).filter(k => DM.store.data().days[k].plan).length, 1, 'une seule séance gardée en mémoire');
});

test('séance : une leçon lue coche son bloc, d\'où qu\'on l\'ait ouverte ; une série de questions aussi', () => {
  fresh();
  DM.course.session();
  DM.course.did({ type: 'quiz' });
  assert.strictEqual(DM.course.session().done, 0, 'le bloc de solfège du jour est une leçon, pas une série');
  DM.lessons.finish('S1');
  DM.course.did({ type: 'lesson', id: 'S1' });
  assert.deepStrictEqual(DM.course.session().blocks.map(x => x.done), [false, false, true, false]);
  // Le lendemain, avec des cartes à revoir, le bloc de solfège devient une série de questions.
  ['kb:0', 'kb:2', 'kb:4', 'kb:5', 'kb:7', 'kb:9'].forEach(k => DM.solfege.grade(k, true));
  DM.clock.now = () => new Date('2026-12-20T12:00:00').getTime();
  const s = DM.course.session();
  const solf = s.blocks.find(x => x.key === 'solf');
  assert.deepStrictEqual(solf.action, { type: 'quiz' });
  assert.strictEqual(solf.sub, '6 cartes à revoir');
  DM.course.did({ type: 'quiz' });
  const after = DM.course.session().blocks.find(x => x.key === 'solf');
  assert.strictEqual(after.done, true);
  assert.strictEqual(after.sub, 'Série faite');
});

test('séance : un bloc au piano se coche quand l\'étape est validée, ou quand on y a assez joué', () => {
  const work = () => DM.course.session().blocks.find(b => b.key === 'work');
  fresh();
  DM.course.session();
  DM.course.played('ode-joie', { validated: false, seconds: 40 });
  assert.strictEqual(work().done, false, 'un seul passage raté ne suffit pas');
  DM.course.played('frere-jacques', { validated: true, seconds: 900 });
  assert.strictEqual(work().done, false, 'un autre morceau ne coche pas ce bloc');
  DM.course.played('ode-joie', { validated: true, seconds: 60 });
  assert.strictEqual(work().done, true);
  assert.strictEqual(work().sub, 'Ode à la joie', 'un bloc fait n\'annonce plus l\'étape suivante');
  // Une étape qui résiste ne bloque pas la séance : le temps passé à jouer finit par compter.
  fresh();
  DM.course.session();
  DM.course.played('ode-joie', { validated: false, seconds: 8 * 60 * DM.course.ENOUGH - 1 });
  assert.strictEqual(work().done, false);
  DM.course.played('ode-joie', { validated: false, seconds: 8 * 60 * DM.course.ENOUGH });
  assert.strictEqual(work().done, true);
});

test('séance : changer de durée en cours de journée garde ce qui est fait, sans rien cocher à tort', () => {
  fresh();
  DM.course.session();
  ['G1', 'S1'].forEach(id => { DM.lessons.finish(id); DM.course.did({ type: 'lesson', id: id }); });
  const check = len => {
    DM.store.setSetting('sessionLen', len);
    const s = DM.course.session();
    assert.strictEqual(s.len, len);
    s.blocks.forEach(b => {
      if (!b.done) return;
      assert.strictEqual(b.action.type, 'lesson', len + ' min : ' + b.key + ' coché sans avoir été fait');
      assert(DM.lessons.done(b.action.id), len + ' min : la leçon ' + b.action.id + ' est cochée sans avoir été lue');
    });
    return s;
  };
  check('10');
  const long = check('30');
  assert.deepStrictEqual(blockList(long).slice(0, 4), ['geste:G1', 'warm:ex-miroir', 'solf:S1', 'work:ode-joie']);
  assert.deepStrictEqual(long.blocks.map(b => b.done).slice(0, 4), [true, false, true, false]);
  const back = check('20');
  assert.deepStrictEqual(back.blocks.map(b => b.done), [true, false, true, false]);
});

test('séance : au fil des jours, elle suit le parcours sans jamais proposer un contenu d\'un chapitre fermé', () => {
  fresh('2026-12-19');
  const open = () => {
    const ids = {};
    for (let i = 0; i <= DM.course.current(); i++) DM.COURSE[i].items.forEach(it => { ids[it.id] = true; });
    return ids;
  };
  for (let d = 0; d < 40; d++) {
    const at = new Date(2026, 11, 19 + d, 12).getTime();
    DM.clock.now = () => at;
    const allowed = open();
    const s = DM.course.session();
    assert(s.blocks.length >= 1, 'jour ' + d + ' : séance vide');
    s.blocks.forEach(b => {
      if (b.action.id) assert(allowed[b.action.id], 'jour ' + d + ' : ' + b.action.id + ' vient d\'un chapitre pas encore ouvert');
      // On fait le bloc : la leçon est lue, la série est faite, l'étape du morceau est validée.
      if (b.action.type === 'lesson') { DM.lessons.finish(b.action.id); DM.course.did(b.action); }
      else if (b.action.type === 'quiz') {
        DM.solfege.pick({ n: 8 }).forEach(k => DM.solfege.grade(k, true));
        DM.course.did({ type: 'quiz' });
      } else {
        const p = DM.pieces.get(b.action.id);
        // Trois étapes validées par jour sur chaque morceau travaillé.
        for (let k = 0; k < 3; k++) {
          const next = DM.progress.next(p);
          if (next) DM.store.record(p.id, next.section.key, next.step.key, 1, true, 'self');
        }
        DM.course.played(p.id, { validated: true, seconds: 120 });
      }
    });
    assert.strictEqual(DM.course.session().done, s.blocks.length, 'jour ' + d + ' : séance pas terminée');
  }
  assert(DM.course.current() >= 1, 'après 40 séances complètes, le premier chapitre devrait être derrière');
  assert(DM.LESSONS.filter(l => DM.lessons.done(l.id)).length >= 8, 'trop peu de leçons lues en 40 séances');
});

/* ---------- Nouveaux morceaux : ce que l'app annonce de la main ---------- */

test('un doigt qui s\'allonge ou un accord qui change de forme n\'est pas annoncé comme un déplacement', () => {
  const moves = (id, hand) => {
    const p = piece(id);
    return DM.hands.shifts(DM.hands.positions(p, hand), hand, 0, p.totalBeats, p.beatsPerBar);
  };
  assert.deepStrictEqual(moves('au-matin', 'L'), [], 'le pouce va du sol au la : la main ne bouge pas');
  assert.deepStrictEqual(moves('au-matin', 'R'), []);
  assert.deepStrictEqual(moves('berceuse-brahms', 'L'), [], 'do, fa et sol7 se jouent sans déplacer la main');
  assert.deepStrictEqual(moves('oh-susanna', 'L'), []);
  assert.deepStrictEqual(moves('claire-fontaine', 'R').concat(moves('claire-fontaine', 'L')), []);
});

test('les vrais déplacements des nouveaux morceaux sont annoncés au bon endroit', () => {
  const moves = (id, hand) => {
    const p = piece(id);
    return DM.hands.shifts(DM.hands.positions(p, hand), hand, 0, p.totalBeats, p.beatsPerBar)
      .map(x => x.bar + ' ' + (x.kind === 'deplace' ? x.dir : x.kind));
  };
  assert.deepStrictEqual(moves('nouveau-monde', 'R'), ['9 monte', '17 descend']);
  assert.deepStrictEqual(moves('nouveau-monde', 'L'), ['9 descend', '17 monte']);
  assert.deepStrictEqual(moves('berceuse-brahms', 'R'), ['5 descend', '8 monte']);
  // Le Cancan : la gamme de do descendante, où le majeur enjambe le pouce.
  assert.deepStrictEqual(moves('cancan', 'R').slice(0, 3), ['2 monte', '4 monte', '4 croise']);
  // La Gymnopédie : le majeur enjambe le pouce une fois, et la main gauche saute à chaque mesure.
  assert.deepStrictEqual(moves('gymnopedie-1', 'R'), ['7 croise']);
  assert.strictEqual(moves('gymnopedie-1', 'L').length, 23);
});

test('une section où une main se tait reste jouable avec l\'autre', () => {
  const p = piece('gymnopedie-1');                         // quatre mesures de main gauche seule avant le chant
  const sec = DM.sectionsFor(p)[0];
  assert.strictEqual(sec.key, '1-4');
  [true, false].forEach(heard => {
    const path = DM.pathFor(heard);
    const ok = DM.progress.avail(p, sec, path);
    const open = path.filter((st, i) => ok[i]);
    assert(open.length >= 1, 'aucune étape possible');
    open.forEach(st => assert(st.hands !== 'R' && !st.duo, 'étape impossible proposée : ' + st.key));
    assert(open.some(st => st.hands === 'L'), 'la main gauche seule devrait être proposée');
    const total = DM.progress.section(p, DM.sectionsFor(p), sec, path).total;
    assert.strictEqual(total, open.length);
  });
  const s = new DM.Session(p, { from: sec.from, to: sec.to, hands: 'L', mode: 'follow' });
  assert(s.steps.length > 0, 'aucune note à jouer');
});

console.log('\n' + passed + ' tests réussis' + (process.exitCode ? ', des échecs ci-dessus' : ''));
