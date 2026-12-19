/* Tests du moteur, du contenu et de la lecture MIDI. Lancer avec : node tests/run.js */
'use strict';
const path = require('path');
const assert = require('assert');

['core', 'library', 'engine', 'midifile'].forEach(f => require(path.join(__dirname, '..', 'js', f + '.js')));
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

test('le contenu fourni se compile : 10 exercices et 4 morceaux', () => {
  assert.strictEqual(DM.LIBRARY.filter(p => p.kind === 'exercise').length, 10);
  assert.strictEqual(DM.LIBRARY.filter(p => p.kind === 'piece').length, 4);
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

test('les exercices ont un doigté sur chaque note', () => {
  DM.LIBRARY.filter(p => p.kind === 'exercise').forEach(p => p.notes.forEach(n => {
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

console.log('\n' + passed + ' tests réussis' + (process.exitCode ? ', des échecs ci-dessus' : ''));
