/* Deux Mains — moteur de répétition. Logique pure, sans écran ni son, pour pouvoir la tester seule.

   Quatre façons de dérouler une section :
     wait    la partition attend : elle n'avance que quand les bonnes notes sont posées
     tempo   en rythme : le temps avance tout seul, chaque note doit tomber dans sa fenêtre
     follow  sans écoute : le temps avance tout seul, on joue sur son piano et rien n'est jugé
     listen  l'app joue, on écoute */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};

  // Le parcours d'une section : une main, l'autre, chacune avec l'app qui joue l'autre,
  // puis les deux ensemble, sans tempo d'abord, en rythme ensuite, de plus en plus vite.
  DM.PATH = [
    { key: 'R', hands: 'R', mode: 'wait', slow: 0.6, label: 'Main droite', sub: 'seule' },
    { key: 'L', hands: 'L', mode: 'wait', slow: 0.6, label: 'Main gauche', sub: 'seule' },
    { key: 'DR', hands: 'R', mode: 'tempo', speed: 0.6, duo: true, label: 'Duo droite', sub: "l'app joue la gauche" },
    { key: 'DL', hands: 'L', mode: 'tempo', speed: 0.6, duo: true, label: 'Duo gauche', sub: "l'app joue la droite" },
    { key: 'B0', hands: 'B', mode: 'wait', label: 'Ensemble', sub: 'sans tempo' },
    { key: 'B1', hands: 'B', mode: 'tempo', speed: 0.5, label: 'Ensemble', sub: 'à 50 %' },
    { key: 'B2', hands: 'B', mode: 'tempo', speed: 0.75, label: 'Ensemble', sub: 'à 75 %' },
    { key: 'B3', hands: 'B', mode: 'tempo', speed: 1, label: 'Au tempo', sub: 'à 100 %' }
  ];

  // Le parcours tel qu'il se joue. Quand l'app entend le piano (heard), elle attend et elle juge.
  // Sinon tout se joue « en suivant » : pas d'étape sans tempo, et les mains seules se font lentement.
  DM.pathFor = function (heard) {
    if (heard) return DM.PATH;
    return DM.PATH.filter(st => st.key !== 'B0').map(st => (
      st.mode === 'wait'
        ? Object.assign({}, st, { mode: 'follow', speed: st.slow, sub: 'lentement' })
        : Object.assign({}, st, { mode: 'follow' })
    ));
  };

  // Précision à atteindre pour valider une étape.
  DM.PASS = { wait: 0.9, tempo: 0.8 };

  // Découpe un morceau en sections de quatre mesures, plus le morceau entier.
  // Quand il commence par une levée (une mesure presque vide avant la première vraie mesure), cette mesure
  // reste avec la première section : les sections suivantes tombent alors sur les phrases.
  DM.sectionsFor = function (piece) {
    const bpb = piece.beatsPerBar;
    const bars = Math.ceil(piece.totalBeats / bpb - 1e-6);
    const out = [];
    if (bars > 6) {
      for (let b = 0; b < bars;) {
        let e = Math.min(bars, b + 4 + (b === 0 && piece.pickup ? 1 : 0));
        if (bars - e === 1) e = bars;   // pas de section d'une seule mesure en fin de morceau
        out.push({
          key: (b + 1) + '-' + e,
          label: 'Mesures ' + (b + 1) + ' à ' + e,
          from: b * bpb,
          to: Math.min(piece.totalBeats, e * bpb)
        });
        b = e;
      }
    }
    out.push({ key: 'all', label: bars > 6 ? 'Morceau entier' : 'En entier', from: 0, to: piece.totalBeats });
    return out;
  };

  // L'aperçu d'un morceau : ce que l'on entend quand l'app le joue en entier, à son tempo.
  // Renvoie { notes: [{ midi, at, dur, vel }], length }, heures et durées en secondes. On part de la première
  // note (pas du silence d'une levée) et le chant de la main droite passe un peu au-dessus de la gauche.
  DM.listenPlan = function (piece) {
    const spb = 60 / piece.bpm;
    let first = Infinity;
    let end = 0;
    let right = false;
    let left = false;
    piece.notes.forEach(n => {
      first = Math.min(first, n.start);
      end = Math.max(end, n.start + n.dur);
      if (n.hand === 'R') right = true; else left = true;
    });
    if (!piece.notes.length) return { notes: [], length: 0 };
    const duo = right && left;
    return {
      notes: piece.notes.map(n => ({
        midi: n.midi,
        at: (n.start - first) * spb,
        dur: n.dur * spb,
        vel: !duo ? 0.75 : n.hand === 'R' ? 0.8 : 0.58
      })).sort((a, b) => a.at - b.at || a.midi - b.midi),
      length: (end - first) * spb
    };
  };

  // Regroupe les notes qui partent ensemble : un « pas » = ce qu'il faut poser en même temps.
  DM.buildSteps = function (notes, indices) {
    const steps = [];
    let cur = null;
    indices.forEach(i => {
      const n = notes[i];
      if (!cur || n.start - cur.start > DM.EPS) {
        cur = { start: n.start, idx: [], midis: [] };
        steps.push(cur);
      }
      cur.idx.push(i);
      if (cur.midis.indexOf(n.midi) < 0) cur.midis.push(n.midi);
    });
    return steps;
  };

  class Session {
    constructor(piece, opts) {
      opts = opts || {};
      this.piece = piece;
      this.hands = opts.hands || 'B';          // 'R', 'L' ou 'B' (les deux)
      this.mode = opts.mode || 'wait';
      this.speed = opts.speed || 1;
      this.from = opts.from != null ? opts.from : 0;
      this.to = opts.to != null ? opts.to : piece.totalBeats;
      this.accompany = !!opts.accompany;       // l'app joue l'autre main
      this.guide = !!opts.guide;               // sans écoute : l'app joue aussi, doucement, la main travaillée
      this.click = opts.click !== false;       // métronome
      this.timed = this.mode !== 'wait';       // le temps avance tout seul
      this.bps = piece.bpm * this.speed / 60;  // temps par seconde
      // Tolérance autour de chaque note, en temps : 0,22 s, jamais moins de 0,12 temps.
      this.window = Math.max(0.12, 0.22 * this.bps);

      const lead = opts.lead != null ? opts.lead
        : (this.mode === 'tempo' || this.mode === 'follow') ? piece.beatsPerBar   // une mesure de décompte
        : this.mode === 'listen' ? 1 : 0;
      this.t = this.from - lead;                // position courante, en temps

      // État de chaque note : out (hors section), ghost (l'autre main), pending, hit, missed,
      // played (passée, en mode sans écoute : ni juste ni fausse).
      this.state = [];
      this.active = [];
      piece.notes.forEach((n, i) => {
        const inRange = n.start >= this.from - 1e-6 && n.start < this.to - 1e-6;
        if (!inRange) this.state[i] = 'out';
        else if (this.hands === 'B' || n.hand === this.hands) {
          this.state[i] = 'pending';
          this.active.push(i);
        } else this.state[i] = 'ghost';
      });

      this.steps = DM.buildSteps(piece.notes, this.active);
      this.stepIdx = 0;
      this.pressed = {};
      this.stats = { total: this.active.length, hit: 0, missed: 0, wrong: 0 };
      this.scan = 0;                            // première note active pas encore tranchée
      this.live = [];                           // notes en train de sonner (écoute et sans écoute)
      this.sched = this.t;                      // jusqu'où le son a déjà été programmé
      this.cursor = 0;
      while (this.cursor < piece.notes.length && piece.notes[this.cursor].start < this.from - 1e-6) this.cursor++;
      this.elapsed = 0;
      this.done = false;
      this.finishing = this.mode === 'wait' && this.steps.length === 0;
    }

    // Les notes à jouer maintenant (pour allumer les touches).
    expected() {
      const out = [];
      const notes = this.piece.notes;
      if (this.done || this.mode === 'listen') return out;
      if (this.mode === 'wait') {
        const step = this.steps[this.stepIdx];
        if (step) step.idx.forEach(i => out.push(notes[i]));
        return out;
      }
      // Avant le départ et pendant le décompte : les premières notes, pour placer ses mains.
      if (this.t < this.from - 0.3 && this.steps.length) {
        this.steps[0].idx.forEach(i => out.push(notes[i]));
        return out;
      }
      if (this.mode === 'follow') {
        // La touche reste allumée tant que la note doit être tenue, et s'allume un rien en avance.
        this.live.forEach(i => out.push(notes[i]));
        for (let a = this.scan; a < this.active.length; a++) {
          const n = notes[this.active[a]];
          if (n.start - this.t > 0.15) break;
          out.push(n);
        }
        return out;
      }
      for (let a = this.scan; a < this.active.length; a++) {
        const n = notes[this.active[a]];
        if (n.start - this.t > 0.3) break;
        if (this.state[this.active[a]] === 'pending') out.push(n);
      }
      return out;
    }

    // Les notes en train de sonner quand c'est l'app qui joue.
    sounding() {
      const notes = this.piece.notes;
      return this.live.map(i => notes[i]);
    }

    // Une note de l'autre main, jouée par-dessus : on ne la compte ni juste ni fausse.
    _ghostNear(midi, t, tol) {
      const notes = this.piece.notes;
      for (let i = 0; i < notes.length; i++) {
        if (this.state[i] === 'ghost' && notes[i].midi === midi && Math.abs(notes[i].start - t) <= tol) return true;
      }
      return false;
    }

    // Renvoie 'good', 'wrong' ou 'free' (ne compte pas).
    noteOn(midi) {
      if (this.done || this.mode === 'listen' || this.mode === 'follow') return 'free';

      if (this.mode === 'wait') {
        const step = this.steps[this.stepIdx];
        if (!step) return 'free';
        if (step.midis.indexOf(midi) >= 0) {
          this.pressed[midi] = true;
          if (step.midis.every(m => this.pressed[m])) this._completeStep();
          return 'good';
        }
        if (this._ghostNear(midi, step.start, 1)) return 'free';
        this.stats.wrong++;
        return 'wrong';
      }

      const notes = this.piece.notes;
      let best = -1;
      let bestD = Infinity;
      for (let a = this.scan; a < this.active.length; a++) {
        const i = this.active[a];
        const n = notes[i];
        if (n.start - this.t > this.window) break;
        if (this.state[i] !== 'pending' || n.midi !== midi) continue;
        const d = Math.abs(n.start - this.t);
        if (d <= this.window && d < bestD) {
          best = i;
          bestD = d;
        }
      }
      if (best >= 0) {
        this.state[best] = 'hit';
        this.stats.hit++;
        return 'good';
      }
      if (this.t < this.from - this.window) return 'free';       // pendant le décompte
      if (this._ghostNear(midi, this.t, this.window)) return 'free';
      this.stats.wrong++;
      return 'wrong';
    }

    // En mode attente, les notes d'un même pas doivent être tenues ensemble.
    noteOff(midi) {
      delete this.pressed[midi];
    }

    _completeStep() {
      const step = this.steps[this.stepIdx];
      step.idx.forEach(i => { this.state[i] = 'hit'; });
      this.stats.hit += step.idx.length;
      this.stepIdx++;
      this.pressed = {};
      if (this.stepIdx >= this.steps.length) this.finishing = true;
    }

    // Fait avancer la séance de dt secondes.
    tick(dt) {
      if (this.done) return;
      this.elapsed += dt;
      const notes = this.piece.notes;

      if (this.mode === 'wait') {
        const step = this.steps[this.stepIdx];
        const target = this.finishing || !step ? this.to : step.start;
        const diff = target - this.t;
        this.t = Math.abs(diff) < 0.003 ? target : this.t + diff * Math.min(1, dt * 12);
        if (this.finishing && this.t === this.to) this.done = true;
        return;
      }

      this.t += dt * this.bps;

      if (this.mode === 'listen' || this.mode === 'follow') {
        const mark = this.mode === 'listen' ? 'hit' : 'played';
        while (this.scan < this.active.length && notes[this.active[this.scan]].start <= this.t) {
          const i = this.active[this.scan++];
          this.state[i] = mark;
          this.live.push(i);
          if (mark === 'hit') this.stats.hit++;
        }
        if (this.live.length) this.live = this.live.filter(i => notes[i].start + notes[i].dur > this.t);
        if (this.t >= this.to) this.done = true;
        return;
      }

      while (this.scan < this.active.length) {
        const i = this.active[this.scan];
        if (notes[i].start >= this.t - this.window) break;
        if (this.state[i] === 'pending') {
          this.state[i] = 'missed';
          this.stats.missed++;
        }
        this.scan++;
      }
      if (this.t >= this.to + this.window) this.done = true;
    }

    // Ce qu'il faut faire sonner d'ici « lookahead » temps : clics du métronome et notes jouées par l'app.
    audioEvents(lookahead) {
      const out = { clicks: [], notes: [] };
      if (this.mode === 'wait' || this.done) return out;
      const a = this.sched;
      const b = Math.min(this.t + lookahead, this.to);
      if (b <= a) return out;

      if ((this.mode === 'tempo' || this.mode === 'follow') && this.click) {
        const bpb = this.piece.beatsPerBar;
        // À tempo très lent, un clic par temps est dur à suivre : on fait aussi entendre les demi-temps, plus doucement.
        const div = this.bps * 60 < 54 ? 2 : 1;
        for (let k = Math.ceil(a * div - 1e-9) || 0; k < b * div - 1e-9; k++) {
          const beat = k / div;
          const onBeat = k % div === 0;
          out.clicks.push({ beat: beat, accent: onBeat && (((beat - this.from) % bpb) + bpb) % bpb === 0, soft: !onBeat });
        }
      }

      const notes = this.piece.notes;
      while (this.cursor < notes.length && notes[this.cursor].start < b - 1e-9) {
        const i = this.cursor++;
        const st = this.state[i];
        if (st === 'out') continue;
        const mine = st !== 'ghost';
        const play = this.mode === 'listen' ? mine
          : this.mode === 'follow' ? (mine ? this.guide : this.accompany)
          : (this.accompany && !mine);
        // guide : vrai quand l'app double la main que l'on travaille (à jouer plus doucement).
        if (play) out.notes.push(Object.assign({ guide: this.mode === 'follow' && mine }, notes[i]));
      }
      this.sched = b;
      return out;
    }

    result() {
      const s = this.stats;
      if (this.mode === 'follow') {
        return { mode: 'follow', hands: this.hands, speed: this.speed, total: s.total, score: null, validated: false, seconds: this.elapsed };
      }
      const denom = this.mode === 'wait' ? s.hit + s.wrong : s.total + s.wrong;
      const score = denom > 0 ? s.hit / denom : 1;
      const pass = DM.PASS[this.mode === 'wait' ? 'wait' : 'tempo'];
      return {
        mode: this.mode,
        hands: this.hands,
        speed: this.speed,
        total: s.total,
        hit: s.hit,
        missed: s.missed,
        wrong: s.wrong,
        score: score,
        validated: this.done && s.total > 0 && score >= pass,
        seconds: this.elapsed
      };
    }
  }

  DM.Session = Session;
})(typeof window !== 'undefined' ? window : globalThis);
