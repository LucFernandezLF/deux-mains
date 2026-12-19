/* Deux Mains — dessin : les notes qui descendent et le clavier, sur un seul canvas.
   Le temps se lit de haut en bas ; une note se joue quand le bas de sa barre touche le clavier. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};

  const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
  const HAND = { R: [244, 163, 65], L: [79, 157, 247] };   // main droite ambre, main gauche bleue
  const HIT = [62, 207, 142];
  const MISS = [240, 106, 110];
  const KEY = {
    white: '#f4f2ec', edge: '#b9b5a9', black: '#1b1f27', label: '#8d8979',
    lit: { R: ['#fbd9ad', '#a8691f'], L: ['#b9d7fb', '#2f6dba'] },      // touche à jouer : [blanche, noire]
    on: { R: ['#f4a341', '#f4a341'], L: ['#4f9df7', '#4f9df7'] },       // touche que l'app fait sonner
    good: ['#a6ebca', '#2fae77'],
    wrong: ['#f6b3b5', '#cf4a4f'],
    free: ['#d3d9e6', '#5a657f']
  };
  const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) {
      c.roundRect(x, y, w, h, r);
      return;
    }
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.w = 0;
      this.h = 0;
      this.baseLo = 48;
      this.baseHi = 71;
      this.lo = 48;
      this.hi = 71;
      this.keys = {};
      this.rollH = 0;
      this.kbH = 0;
      this.blackH = 0;
    }

    // Étendue à montrer : des octaves entières autour des notes du morceau, deux au minimum.
    setRange(minMidi, maxMidi) {
      let lo = Math.floor(minMidi / 12) * 12;
      let hi = Math.floor(maxMidi / 12) * 12 + 11;
      while (hi - lo + 1 < 24) {
        if (hi + 12 <= DM.PIANO_HI) hi += 12; else lo -= 12;
      }
      this.baseLo = Math.max(DM.PIANO_LO, lo);
      this.baseHi = Math.min(DM.PIANO_HI, hi);
      this.layout();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = root.devicePixelRatio || 1;
      this.w = rect.width;
      this.h = rect.height;
      this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
      this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.layout();
    }

    layout() {
      const whitesIn = (a, b) => {
        let n = 0;
        for (let m = a; m <= b; m++) if (!DM.isBlack(m)) n++;
        return n;
      };
      // Sur un écran large, on ajoute des octaves pour que les touches ne deviennent pas énormes.
      let lo = this.baseLo;
      let hi = this.baseHi;
      let up = true;
      for (let guard = 0; guard < 8 && whitesIn(lo, hi) < this.w / 72; guard++) {
        const canUp = hi + 12 <= DM.PIANO_HI;
        const canDown = lo - 12 >= DM.PIANO_LO;
        if (up && canUp) hi += 12;
        else if (canDown) lo -= 12;
        else if (canUp) hi += 12;
        else break;
        up = !up;
      }
      this.lo = lo;
      this.hi = hi;

      this.kbH = Math.round(DM.clamp(this.h * 0.26, 64, 180));
      this.rollH = Math.max(0, this.h - this.kbH);
      this.blackH = Math.round(this.kbH * 0.62);

      const ww = this.w / Math.max(1, whitesIn(lo, hi));
      const bw = ww * 0.58;
      this.ww = ww;
      this.keys = {};
      let i = 0;
      for (let m = lo; m <= hi; m++) {
        if (!DM.isBlack(m)) this.keys[m] = { x: i++ * ww, w: ww, black: false };
      }
      for (let m = lo; m <= hi; m++) {
        if (DM.isBlack(m)) this.keys[m] = { x: this.keys[m - 1].x + ww - bw / 2, w: bw, black: true };
      }
    }

    // La touche sous le doigt, ou null au-dessus du clavier.
    keyAt(x, y) {
      if (y < this.rollH) return null;
      if (y < this.rollH + this.blackH) {
        for (let m = this.lo; m <= this.hi; m++) {
          const k = this.keys[m];
          if (k.black && x >= k.x && x <= k.x + k.w) return m;
        }
      }
      for (let m = this.lo; m <= this.hi; m++) {
        const k = this.keys[m];
        if (!k.black && x >= k.x && x < k.x + k.w) return m;
      }
      return null;
    }

    // Combien de temps tiennent dans la hauteur : moins quand les notes sont rapprochées.
    beatsVisible(piece) {
      const wanted = DM.clamp(piece.grain * 14, 3, 8);
      return Math.min(wanted, Math.max(3, this.rollH / 44));
    }

    // v : { piece, session, feedback, labels, running }
    draw(v) {
      const c = this.ctx;
      const w = this.w;
      const rollH = this.rollH;
      if (!w || !this.h) return;

      c.clearRect(0, 0, w, this.h);
      c.fillStyle = '#0f1217';
      c.fillRect(0, 0, w, rollH);
      for (let m = this.lo; m <= this.hi; m++) {
        const k = this.keys[m];
        if (k.black) {
          c.fillStyle = 'rgba(0,0,0,0.2)';
          c.fillRect(k.x, 0, k.w, rollH);
        } else if (DM.pc(m) === 0 && m > this.lo) {
          c.fillStyle = 'rgba(255,255,255,0.07)';
          c.fillRect(Math.round(k.x), 0, 1, rollH);
        }
      }

      const piece = v.piece;
      const s = v.session;
      const lit = {};

      if (piece && s) {
        const t = s.t;
        const bv = this.beatsVisible(piece);
        const ppb = rollH / bv;
        const Y = beat => rollH - (beat - t) * ppb;
        const bpb = piece.beatsPerBar;

        // Lignes de temps, et numéros de mesure.
        c.font = '600 11px ' + FONT;
        c.textAlign = 'left';
        c.textBaseline = 'bottom';
        for (let b = Math.ceil(t - 1e-6); b <= t + bv; b++) {
          if (b < 0 || b > piece.totalBeats) continue;
          const y = Math.round(Y(b));
          const bar = b / bpb;
          const isBar = Math.abs(bar - Math.round(bar)) < 1e-6;
          c.fillStyle = isBar ? 'rgba(255,255,255,0.17)' : 'rgba(255,255,255,0.045)';
          c.fillRect(0, y, w, 1);
          if (isBar && b < piece.totalBeats && y > 16) {
            c.fillStyle = 'rgba(255,255,255,0.38)';
            c.fillText(String(Math.round(bar) + 1), 6, y - 3);
          }
        }

        // Les notes.
        c.save();
        c.beginPath();
        c.rect(0, 0, w, rollH);
        c.clip();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const notes = piece.notes;
        for (let i = 0; i < notes.length; i++) {
          const n = notes[i];
          if (n.start > t + bv + 0.5) break;
          const yb = Y(n.start);
          const yt = Y(n.start + n.dur);
          if (yt > rollH || yb < 0) continue;
          const k = this.keys[n.midi];
          if (!k) continue;

          const st = s.state[i];
          const color = st === 'hit' ? HIT : st === 'missed' ? MISS : HAND[n.hand];
          const alpha = st === 'out' ? 0.13 : st === 'ghost' ? 0.3 : st === 'missed' ? 0.55 : 1;
          const bw = k.black ? k.w * 0.86 : k.w * 0.6;
          const x = k.x + (k.w - bw) / 2;
          const hh = Math.max(5, yb - yt - 2);
          c.fillStyle = rgba(color, alpha * (k.black ? 0.8 : 1));
          roundRect(c, x, yb - hh, bw, hh, Math.min(6, bw / 2, hh / 2));
          c.fill();

          if (v.labels !== 'none' && st === 'pending' && hh >= 15) {
            // Doigtés demandés mais morceau sans doigtés : on retombe sur le nom des notes.
            const txt = v.labels === 'fingers' && piece.fingered ? (n.finger ? String(n.finger) : '') : DM.noteName(n.midi, piece.flats);
            const size = Math.min(13, (bw - 4) / (0.62 * Math.max(2, txt.length)));
            if (txt && size >= 8.5) {
              c.font = '700 ' + size.toFixed(1) + 'px ' + FONT;
              c.fillStyle = 'rgba(15,18,23,0.88)';
              c.fillText(txt, x + bw / 2, yb - Math.min(hh / 2, 10));
            }
          }
        }
        c.restore();

        s.expected().forEach(n => { lit[n.midi] = { hand: n.hand, finger: n.finger, on: false }; });
        if (s.mode === 'listen') s.sounding().forEach(n => { lit[n.midi] = { hand: n.hand, finger: n.finger, on: true }; });

        // Décompte avant de jouer en rythme.
        if (s.mode === 'tempo' && v.running && t < s.from) {
          const count = DM.clamp(Math.floor(t - (s.from - bpb)) + 1, 1, bpb);
          c.font = '700 ' + Math.round(Math.min(120, rollH * 0.3)) + 'px ' + FONT;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = 'rgba(255,255,255,0.9)';
          c.fillText(String(count), w / 2, rollH * 0.42);
        }
      }

      this.drawKeyboard(c, lit, v.feedback || {}, v.labels !== 'none');
    }

    drawKeyboard(c, lit, feedback, showFingers) {
      const top = this.rollH;
      const kbH = this.kbH;
      const blackH = this.blackH;
      const ww = this.ww;

      const fillFor = (m, idx) => {
        const fb = feedback[m];
        if (fb) return (KEY[fb] || KEY.free)[idx];
        const l = lit[m];
        if (l) return (l.on ? KEY.on : KEY.lit)[l.hand][idx];
        return idx ? KEY.black : KEY.white;
      };
      const badge = (m, cx, cy, r) => {
        const l = lit[m];
        if (!showFingers || !l || !l.finger || feedback[m] || r < 6) return false;
        c.fillStyle = rgba(HAND[l.hand], 1);
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#0f1217';
        c.font = '700 ' + Math.round(r * 1.25) + 'px ' + FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(l.finger), cx, cy + 0.5);
        return true;
      };

      for (let m = this.lo; m <= this.hi; m++) {
        const k = this.keys[m];
        if (k.black) continue;
        c.fillStyle = fillFor(m, 0);
        c.fillRect(k.x, top, k.w, kbH);
        c.fillStyle = KEY.edge;
        c.fillRect(k.x + k.w - 1, top, 1, kbH);
        const cx = k.x + k.w / 2;
        const hasBadge = badge(m, cx, top + kbH - Math.min(22, kbH * 0.2), Math.min(11, ww * 0.34));
        if (!hasBadge && DM.pc(m) === 0 && ww >= 18) {
          c.fillStyle = KEY.label;
          c.font = (m === 60 ? '700 ' : '500 ') + '11px ' + FONT;
          c.textAlign = 'center';
          c.textBaseline = 'alphabetic';
          c.fillText('Do', cx, top + kbH - 8);
          if (m === 60) {            // repère du do central
            c.beginPath();
            c.arc(cx, top + kbH - 25, 2.5, 0, Math.PI * 2);
            c.fill();
          }
        }
      }

      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.fillRect(0, top, this.w, 3);
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fillRect(0, top - 2, this.w, 2);

      for (let m = this.lo; m <= this.hi; m++) {
        const k = this.keys[m];
        if (!k.black) continue;
        c.fillStyle = fillFor(m, 1);
        c.save();                    // on ne garde que le bas arrondi de la touche
        c.beginPath();
        c.rect(k.x - 1, top, k.w + 2, blackH + 1);
        c.clip();
        roundRect(c, k.x, top - 4, k.w, blackH + 4, 3);
        c.fill();
        c.restore();
        badge(m, k.x + k.w / 2, top + blackH - Math.min(14, blackH * 0.25), Math.min(9, k.w * 0.42));
      }
    }
  }

  DM.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : globalThis);
