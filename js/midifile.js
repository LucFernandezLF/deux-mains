/* Deux Mains — lecture des fichiers MIDI (.mid) pour importer ses propres morceaux.
   On garde les notes, le premier tempo et la première mesure ; les changements en cours de route sont ignorés. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};

  function text(bytes) {
    try {
      if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes).replace(/\u0000/g, '').trim();
    } catch (e) { /* on retombe sur la lecture octet par octet */ }
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s.trim();
  }

  DM.parseMidi = function (buffer) {
    const d = new Uint8Array(buffer);
    let p = 0;
    const u16 = () => { const v = (d[p] << 8) | d[p + 1]; p += 2; return v; };
    const u32 = () => { const v = ((d[p] << 24) | (d[p + 1] << 16) | (d[p + 2] << 8) | d[p + 3]) >>> 0; p += 4; return v; };
    const tag = () => { const s = String.fromCharCode(d[p], d[p + 1], d[p + 2], d[p + 3]); p += 4; return s; };
    const vlq = () => {
      let v = 0;
      let b;
      do {
        b = d[p++];
        v = (v << 7) | (b & 0x7f);
      } while ((b & 0x80) && p < d.length);
      return v;
    };

    if (d.length < 14 || tag() !== 'MThd') throw new Error("Ce fichier n'est pas un fichier MIDI.");
    const headerLen = u32();
    u16();                                   // format (0, 1 ou 2) : sans importance ici
    u16();                                   // nombre de pistes annoncé : on lit ce qu'on trouve
    const division = u16();
    p = 8 + headerLen;
    if (division & 0x8000 || !division) throw new Error("Ce fichier MIDI utilise un format de temps qui n'est pas pris en charge.");

    const out = { division: division, tracks: [], bpm: null, num: 4, den: 4, flats: false };
    let sigSet = false;
    let keySet = false;

    while (p + 8 <= d.length) {
      const id = tag();
      const len = u32();
      const end = Math.min(d.length, p + len);
      if (id !== 'MTrk') { p = end; continue; }

      const track = { name: '', notes: [] };
      const open = {};
      let tick = 0;
      let status = 0;

      while (p < end) {
        tick += vlq();
        const b = d[p];

        if (b === 0xff) {                      // méta-événement
          p++;
          const type = d[p++];
          const ml = vlq();
          if (type === 0x03 && !track.name) track.name = text(d.subarray(p, p + ml));
          else if (type === 0x51 && ml === 3 && out.bpm === null) out.bpm = 60000000 / ((d[p] << 16) | (d[p + 1] << 8) | d[p + 2]);
          else if (type === 0x58 && ml >= 2 && !sigSet) { out.num = d[p] || 4; out.den = 1 << d[p + 1]; sigSet = true; }
          else if (type === 0x59 && ml >= 1 && !keySet) { out.flats = d[p] > 127; keySet = true; }
          p += ml;
          continue;
        }
        if (b === 0xf0 || b === 0xf7) {        // message exclusif : on saute
          p++;
          const sl = vlq();
          p += sl;
          continue;
        }

        if (b & 0x80) { status = b; p++; }     // sinon « running status » : on garde le précédent
        if (!status) { p++; continue; }
        const cmd = status & 0xf0;
        const ch = status & 0x0f;
        const d1 = d[p++];
        const d2 = (cmd === 0xc0 || cmd === 0xd0) ? 0 : d[p++];
        const key = ch + ':' + d1;

        if (cmd === 0x90 && d2 > 0) {
          (open[key] = open[key] || []).push(tick);
        } else if (cmd === 0x80 || cmd === 0x90) {
          const start = open[key] && open[key].shift();
          if (start != null) track.notes.push({ midi: d1, tick: start, dur: Math.max(1, tick - start), ch: ch });
        }
      }

      Object.keys(open).forEach(key => {       // notes jamais relâchées : on les ferme en fin de piste
        const parts = key.split(':');
        open[key].forEach(start => {
          track.notes.push({ midi: +parts[1], tick: start, dur: Math.max(1, tick - start), ch: +parts[0] });
        });
      });

      p = end;
      out.tracks.push(track);
    }
    return out;
  };

  // Ce qu'on peut attribuer à une main : une « source » par piste et par canal. Les percussions (canal 10) sont écartées.
  DM.midiSources = function (parsed) {
    const sources = [];
    parsed.tracks.forEach((track, ti) => {
      const byChannel = {};
      track.notes.forEach(n => {
        if (n.ch === 9) return;
        (byChannel[n.ch] = byChannel[n.ch] || []).push(n);
      });
      Object.keys(byChannel).forEach(ch => {
        const notes = byChannel[ch];
        let sum = 0;
        notes.forEach(n => { sum += n.midi; });
        sources.push({ name: track.name || ('Piste ' + (ti + 1)), count: notes.length, avg: sum / notes.length, notes: notes });
      });
    });
    return sources;
  };

  // Proposition de départ : les deux sources les plus fournies, la plus aiguë à droite.
  // Avec une seule source, on coupe au do central.
  DM.guessHands = function (sources) {
    if (sources.length === 1) return ['split'];
    const order = sources.map((s, i) => i).sort((a, b) => sources[b].count - sources[a].count).slice(0, 2);
    order.sort((a, b) => sources[b].avg - sources[a].avg);
    const hands = sources.map(() => 'skip');
    hands[order[0]] = 'R';
    hands[order[1]] = 'L';
    return hands;
  };

  DM.pieceFromMidi = function (parsed, sources, hands, meta) {
    const notes = [];
    sources.forEach((src, i) => {
      const choice = hands[i];
      if (choice === 'skip') return;
      src.notes.forEach(n => {
        if (n.midi < DM.PIANO_LO || n.midi > DM.PIANO_HI) return;
        notes.push({
          midi: n.midi,
          start: n.tick / parsed.division,
          dur: n.dur / parsed.division,
          hand: choice === 'split' ? (n.midi >= 60 ? 'R' : 'L') : choice
        });
      });
    });
    if (!notes.length) throw new Error('Aucune note à jouer avec ce choix de pistes.');

    let bpb = parsed.num * 4 / parsed.den;
    if (!(bpb >= 1)) bpb = 4;

    // On cale le début sur la mesure où arrive la première note, pour ne pas commencer par du silence.
    let first = Infinity;
    notes.forEach(n => { if (n.start < first) first = n.start; });
    const shift = Math.floor(first / bpb + 1e-6) * bpb;
    let last = 0;
    notes.forEach(n => {
      n.start = Math.round((n.start - shift) * 1000) / 1000;
      n.dur = Math.max(0.1, Math.round(n.dur * 1000) / 1000);
      if (n.start + n.dur > last) last = n.start + n.dur;
    });

    return DM.finalizePiece({
      id: meta.id,
      title: meta.title,
      composer: 'Importé',
      kind: 'piece',
      imported: true,
      level: 0,
      short: '',
      tip: '',
      bpm: DM.clamp(Math.round(parsed.bpm || 100), 30, 240),
      beatsPerBar: bpb,
      flats: parsed.flats,
      notes: notes,
      totalBeats: Math.ceil(last / bpb - 1e-6) * bpb
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
