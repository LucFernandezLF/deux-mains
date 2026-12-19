/* Deux Mains — son : métronome, petit synthé pour les touches à l'écran, pour « Écouter » et pour l'aperçu
   des morceaux. Quand le piano est branché, « Écouter » et l'aperçu peuvent le faire jouer lui-même (sortie MIDI). */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const live = {};

  const audio = DM.audio = {
    ctx: null,
    master: null,

    // À appeler depuis un geste de l'utilisateur : les navigateurs refusent le son avant.
    unlock() {
      if (!audio.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        // iPhone, iPad : sans ça, le son de la page se tait quand l'appareil est en mode silencieux.
        try {
          if (root.navigator && root.navigator.audioSession) root.navigator.audioSession.type = 'playback';
        } catch (e) { /* réglage facultatif */ }
        audio.ctx = new AC();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = 0.6;
        const comp = audio.ctx.createDynamicsCompressor();
        audio.master.connect(comp);
        comp.connect(audio.ctx.destination);
      }
      // « interrupted » : l'état d'un iPhone ou d'un iPad après un appel ou un passage en arrière-plan.
      if (audio.ctx.state !== 'running') {
        try {
          const p = audio.ctx.resume();
          if (p && p.catch) p.catch(() => { /* on réessaiera au prochain geste */ });
        } catch (e) { /* idem */ }
      }
    },

    // Vrai quand « Écouter » doit passer par le piano lui-même : il faut qu'il soit branché dans les deux sens.
    onPiano() {
      return DM.input.connected() && DM.input.outputs.length > 0 && DM.store.setting('sound', 'piano') === 'piano';
    },

    // Note programmée : delay et dur en secondes, vel entre 0 et 1.
    playNote(midi, delay, dur, vel) {
      delay = Math.max(0, delay);
      if (audio.onPiano()) {
        const t0 = root.performance.now() + delay * 1000;
        const len = Math.max(40, dur * 1000 - 30);
        DM.input.outputs.forEach(port => {
          try {
            port.send([0x90, midi, Math.round(DM.clamp(vel, 0.1, 1) * 100)], t0);
            port.send([0x80, midi, 0], t0 + len);
          } catch (e) { /* port débranché entre-temps */ }
        });
        return;
      }
      if (!audio.ctx) return;
      const t0 = audio.ctx.currentTime + delay;
      voice(midi, t0, vel).release(t0 + Math.max(0.08, dur));
    },

    // Un lot de notes programmées que l'on peut faire taire d'un coup : l'aperçu d'un morceau.
    // Les heures (« at ») se lisent sur l'horloge du lot, now(), en secondes.
    group() {
      const piano = audio.onPiano();
      const ctx = audio.ctx;
      let bus = null;
      let queued = [];       // au piano : ce qui est parti ou en file, { midi, on, off } en millisecondes
      if (!piano && ctx) {
        bus = ctx.createGain();
        bus.connect(audio.master);
      }
      const send = (msg, at) => DM.input.outputs.forEach(port => {
        try { port.send(msg, at); } catch (e) { /* port débranché entre-temps */ }
      });
      return {
        piano: piano,
        ready: piano || !!ctx,
        now() { return piano ? root.performance.now() / 1000 : ctx.currentTime; },
        // Faux tant que le navigateur garde le son en veille (avant le premier geste, par exemple).
        running() { return piano || ctx.state === 'running'; },

        play(midi, at, dur, vel) {
          if (piano) {
            const on = at * 1000;
            const off = on + Math.max(40, dur * 1000 - 30);
            send([0x90, midi, Math.round(DM.clamp(vel, 0.1, 1) * 100)], on);
            send([0x80, midi, 0], off);
            queued.push({ midi: midi, on: on, off: off });
            return;
          }
          if (bus) voice(midi, at, vel, bus).release(at + Math.max(0.08, dur));
        },

        stop() {
          if (piano) {
            // Une note déjà partie est relâchée tout de suite ; une note encore en file, dès son départ.
            const now = root.performance.now();
            queued.forEach(q => {
              if (q.off > now) send([0x80, q.midi, 0], q.on > now ? q.on + 20 : now);
            });
            queued = [];
            return;
          }
          if (!bus) return;
          const b = bus;
          bus = null;
          b.gain.cancelScheduledValues(ctx.currentTime);
          b.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
          root.setTimeout(() => { try { b.disconnect(); } catch (e) { /* déjà débranché */ } }, 400);
        }
      };
    },

    liveOn(midi, vel) {
      if (!audio.ctx || live[midi]) return;
      live[midi] = voice(midi, audio.ctx.currentTime, (vel == null ? 90 : vel) / 127);
    },

    liveOff(midi) {
      const v = live[midi];
      if (!v) return;
      delete live[midi];
      v.release(audio.ctx.currentTime);
    },

    // Clic du métronome : accent sur le premier temps, « soft » pour les demi-temps.
    click(delay, accent, soft) {
      if (!audio.ctx) return;
      const ctx = audio.ctx;
      const t0 = ctx.currentTime + Math.max(0, delay);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = accent ? 1760 : soft ? 880 : 1175;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(accent ? 0.5 : soft ? 0.1 : 0.3, t0 + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t0);
      osc.stop(t0 + 0.08);
    }
  };

  // Une voix : attaque franche puis extinction lente, comme une corde frappée.
  // « out » : où la brancher (la sortie générale, sauf pour un lot de notes).
  function voice(midi, t0, vel, out) {
    const ctx = audio.ctx;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const env = ctx.createGain();
    const rel = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    const END = 6.2;

    lp.type = 'lowpass';
    lp.frequency.value = Math.min(9000, 900 + f * 5);
    lp.Q.value = 0.3;
    o1.type = 'triangle';
    o1.frequency.value = f;
    o2.type = 'sine';
    o2.frequency.value = f * 2.001;
    g2.gain.value = 0.22;

    o1.connect(env);
    o2.connect(g2);
    g2.connect(env);
    env.connect(lp);
    lp.connect(rel);
    rel.connect(out || audio.master);

    const peak = 0.5 * (0.35 + 0.65 * DM.clamp(vel, 0, 1));
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(peak * 0.4, t0 + 0.3);
    env.gain.exponentialRampToValueAtTime(peak * 0.1, t0 + 2.2);
    env.gain.exponentialRampToValueAtTime(0.0002, t0 + 6);
    o1.start(t0);
    o2.start(t0);
    o1.stop(t0 + END);
    o2.stop(t0 + END);

    return {
      release(at) {
        rel.gain.setValueAtTime(1, at);
        rel.gain.setTargetAtTime(0, at, 0.07);
        const end = Math.min(at + 0.6, t0 + END);
        try { o1.stop(end); o2.stop(end); } catch (e) { /* déjà arrêtée */ }
      }
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
