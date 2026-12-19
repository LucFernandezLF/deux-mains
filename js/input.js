/* Deux Mains — entrées : piano en MIDI (USB), touches à l'écran, clavier de l'ordinateur.
   Toutes les sources passent par noteOn / noteOff ; le reste de l'app ne voit qu'un seul flux. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const listeners = [];
  const statusListeners = [];

  const input = DM.input = {
    held: {},        // touches enfoncées en ce moment : { 60: true }
    outputs: [],     // sorties MIDI, pour faire jouer le piano lui-même
    // idle | asking | ready | denied | unsupported
    status: { state: 'idle', inputs: [] },

    on(fn) { listeners.push(fn); },
    onStatus(fn) { statusListeners.push(fn); },

    noteOn(midi, vel, src) {
      if (input.held[midi]) return;
      input.held[midi] = true;
      listeners.forEach(fn => fn('on', midi, vel == null ? 90 : vel, src || 'app'));
    },

    noteOff(midi, src) {
      if (!input.held[midi]) return;
      delete input.held[midi];
      listeners.forEach(fn => fn('off', midi, 0, src || 'app'));
    },

    connected() {
      return input.status.state === 'ready' && input.status.inputs.length > 0;
    },

    initMIDI() {
      const st = input.status;
      if (st.native) return Promise.resolve(true);
      if (!root.navigator || !root.navigator.requestMIDIAccess) {
        st.state = 'unsupported';
        emitStatus();
        return Promise.resolve(false);
      }
      st.state = 'asking';
      emitStatus();
      return root.navigator.requestMIDIAccess({ sysex: false }).then(access => {
        const refresh = () => {
          const names = [];
          input.outputs = [];
          access.inputs.forEach(port => {
            if (port.state === 'disconnected') return;
            port.onmidimessage = onMessage;
            names.push(port.name || 'Clavier MIDI');
          });
          access.outputs.forEach(port => {
            if (port.state !== 'disconnected') input.outputs.push(port);
          });
          st.inputs = names;
          st.state = 'ready';
          emitStatus();
        };
        access.onstatechange = refresh;
        refresh();
        return true;
      }, () => {
        st.state = 'denied';
        emitStatus();
        return false;
      });
    }
  };

  function emitStatus() {
    statusListeners.forEach(fn => fn(input.status));
  }

  function onMessage(e) {
    const d = e.data;
    if (!d || d.length < 3) return;
    const cmd = d[0] & 0xf0;
    if (cmd === 0x90 && d[2] > 0) input.noteOn(d[1], d[2], 'midi');
    else if (cmd === 0x80 || cmd === 0x90) input.noteOff(d[1], 'midi');
  }

  // Point d'entrée pour une future coque native (iPad, iPhone) : elle relaie le MIDI du système ici.
  root.DMBridge = {
    noteOn(midi, vel) { input.noteOn(midi, vel, 'midi'); },
    noteOff(midi) { input.noteOff(midi, 'midi'); },
    device(name) {
      input.status.native = true;
      input.status.state = 'ready';
      input.status.inputs = name ? [name] : [];
      emitStatus();
    }
  };

  // Clavier de l'ordinateur, pour essayer sans piano. On lit la position physique des touches
  // (e.code), donc la disposition est la même en AZERTY et en QWERTY :
  // rangée du bas = octave de la main gauche, rangée du haut = octave de la main droite.
  const KEYS = {
    KeyZ: 48, KeyS: 49, KeyX: 50, KeyD: 51, KeyC: 52, KeyV: 53, KeyG: 54, KeyB: 55, KeyH: 56, KeyN: 57, KeyJ: 58, KeyM: 59,
    KeyQ: 60, Digit2: 61, KeyW: 62, Digit3: 63, KeyE: 64, KeyR: 65, Digit5: 66, KeyT: 67, Digit6: 68, KeyY: 69, Digit7: 70,
    KeyU: 71, KeyI: 72, Digit9: 73, KeyO: 74, Digit0: 75, KeyP: 76
  };

  if (root.addEventListener) {
    root.addEventListener('keydown', e => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const midi = KEYS[e.code];
      if (midi == null) return;
      e.preventDefault();
      input.noteOn(midi, 90, 'keys');
    });
    root.addEventListener('keyup', e => {
      const midi = KEYS[e.code];
      if (midi != null) input.noteOff(midi, 'keys');
    });
    root.addEventListener('blur', () => {
      Object.keys(input.held).forEach(m => input.noteOff(+m, 'keys'));
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
