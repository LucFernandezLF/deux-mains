/* Deux Mains — dessin du lecteur, sur un seul canvas : en haut les notes qui descendent (ou la partition),
   en bas le clavier, avec les touches à jouer et la place de chaque doigt.
   Dans la vue « notes qui descendent », le temps se lit de haut en bas : une note se joue quand le bas
   de sa barre touche le clavier. */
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
  // Doigt posé sans jouer : [sur touche blanche, sur touche noire].
  const GHOST = { R: ['#9a5d14', '#fbd9ad'], L: ['#2a62a8', '#b9d7fb'] };
  const SHIFT_TEXT = {
    pouce: 'le pouce passe dessous', croise: 'un doigt enjambe le pouce',
    monte: 'la main monte →', descend: '← la main descend'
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
  DM.roundRect = roundRect;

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
      this.ghost = { R: {}, L: {} };     // où sont dessinés les doigts en ce moment (ils glissent vers leur touche)
      this.lastDraw = 0;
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
      this.ghost = { R: {}, L: {} };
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

    // Où poser la pastille d'un doigt sur une touche.
    spot(m) {
      const k = this.keys[m];
      if (!k) return null;
      const top = this.rollH;
      return k.black
        ? { x: k.x + k.w / 2, y: top + this.blackH - Math.min(14, this.blackH * 0.25), r: Math.min(9, k.w * 0.42), black: true }
        : { x: k.x + k.w / 2, y: top + this.kbH - Math.min(22, this.kbH * 0.2), r: Math.min(11, this.ww * 0.34), black: false };
    }

    // v : { piece, session, feedback, labels, running, staff, hands: { R, L }, shifts }
    //   staff  : vue partition à dessiner à la place des notes qui descendent (ou rien)
    //   hands  : positions de chaque main jouée (DM.hands.positions), pour montrer où poser les doigts
    //   shifts : déplacements de main à annoncer
    draw(v) {
      const c = this.ctx;
      const w = this.w;
      const rollH = this.rollH;
      if (!w || !this.h) return;
      const now = root.performance ? root.performance.now() : 0;
      const dt = this.lastDraw ? Math.min(0.1, (now - this.lastDraw) / 1000) : 0;
      this.lastDraw = now;

      c.clearRect(0, 0, w, this.h);
      const piece = v.piece;
      const s = v.session;
      const lit = {};

      if (v.staff) {
        v.staff.draw(c, 0, 0, w, rollH, v);
      } else {
        this.drawRoll(c, v);
      }

      if (piece && s) {
        const t = s.t;
        const bpb = piece.beatsPerBar;
        // Les touches que l'app fait sonner pour l'autre main (duo).
        if (s.accompany && s.timed && v.running) {
          const notes = piece.notes;
          for (let i = 0; i < notes.length; i++) {
            const n = notes[i];
            if (n.start > t) break;
            if (s.state[i] === 'ghost' && n.start + n.dur > t) lit[n.midi] = { hand: n.hand, finger: 0, on: true };
          }
        }
        s.expected().forEach(n => { lit[n.midi] = { hand: n.hand, finger: n.finger, on: false }; });
        if (s.mode === 'listen') s.sounding().forEach(n => { lit[n.midi] = { hand: n.hand, finger: n.finger, on: true }; });

        // Décompte avant de jouer en rythme.
        if ((s.mode === 'tempo' || s.mode === 'follow') && v.running && t < s.from) {
          const count = DM.clamp(Math.floor(t - (s.from - bpb)) + 1, 1, bpb);
          c.font = '700 ' + Math.round(Math.min(120, rollH * 0.3)) + 'px ' + FONT;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = v.staff ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.9)';
          c.fillText(String(count), w / 2, rollH * (v.staff ? 0.5 : 0.42));
        }
      }

      const hands = [];
      if (piece && s && v.hands) {
        ['L', 'R'].forEach(h => {
          const seg = v.hands[h] && DM.hands.positionAt(v.hands[h], Math.max(s.t, s.from));
          if (seg && seg.keys) hands.push({ hand: h, seg: seg });
        });
      }
      this.drawKeyboard(c, lit, v.feedback || {}, v.labels !== 'none' || hands.length > 0, hands, dt);
    }

    drawRoll(c, v) {
      const w = this.w;
      const rollH = this.rollH;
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
      if (!piece || !s) return;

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
        const alpha = st === 'out' ? 0.13 : st === 'ghost' ? 0.3 : st === 'missed' ? 0.55 : st === 'played' ? 0.5 : 1;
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

      // Les déplacements de main annoncés : un trait pointillé là où la main change de place,
      // et son étiquette à côté, pour ne pas cacher les notes.
      (v.shifts || []).forEach(sh => {
        const y = Y(sh.beat);
        if (y < -4 || y > rollH + 4) return;
        const a = this.keys[Math.max(this.lo, sh.lo - 1)];
        const b = this.keys[Math.min(this.hi, sh.hi + 1)];
        if (!a || !b) return;
        const x0 = a.x;
        const x1 = b.x + b.w;
        c.strokeStyle = rgba(HAND[sh.hand], 0.85);
        c.lineWidth = 2;
        c.setLineDash([7, 5]);
        c.beginPath();
        c.moveTo(x0, y + 1);
        c.lineTo(x1, y + 1);
        c.stroke();
        c.setLineDash([]);
        const text = SHIFT_TEXT[sh.kind === 'deplace' ? sh.dir : sh.kind];
        c.font = '650 11.5px ' + FONT;
        const tw = c.measureText(text).width + 14;
        // À droite du trait s'il y a la place, sinon à gauche, sinon au-dessus.
        let lx = x1 + 6;
        let ly = y - 9;
        if (lx + tw > w - 4) lx = x0 - 6 - tw;
        if (lx < 4) { lx = DM.clamp((x0 + x1) / 2 - tw / 2, 4, w - tw - 4); ly = y + 5; }
        c.fillStyle = rgba(HAND[sh.hand], 0.95);
        roundRect(c, lx, ly, tw, 19, 9.5);
        c.fill();
        c.fillStyle = '#0f1217';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, lx + tw / 2, ly + 10);
      });
      c.restore();
    }

    // hands : [{ hand, seg }] : la position de chaque main jouée, dessinée en « main fantôme ».
    drawKeyboard(c, lit, feedback, showFingers, hands, dt) {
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
      const hasBadge = m => {
        const l = lit[m];
        return !!(showFingers && l && l.finger && !feedback[m]);
      };
      const badge = m => {
        if (!hasBadge(m)) return false;
        const p = this.spot(m);
        if (p.r < 6) return false;
        const l = lit[m];
        c.fillStyle = rgba(HAND[l.hand], 1);
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#0f1217';
        c.font = '700 ' + Math.round(p.r * 1.25) + 'px ' + FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(l.finger), p.x, p.y + 0.5);
        return true;
      };

      // Où va chaque doigt de la main fantôme : il glisse vers sa touche au lieu de sauter.
      const fingers = [];
      const ease = dt > 0 ? 1 - Math.exp(-dt * 13) : 1;
      (hands || []).forEach(h => {
        const pos = this.ghost[h.hand];
        const seen = {};
        for (let f = 1; f <= 5; f++) {
          const m = h.seg.keys[f];
          const target = m != null ? this.spot(m) : null;
          if (!target) continue;
          seen[f] = true;
          const p = pos[f] || (pos[f] = { x: target.x, y: target.y });
          p.x += (target.x - p.x) * ease;
          p.y += (target.y - p.y) * ease;
          fingers.push({ hand: h.hand, f: f, m: m, x: p.x, y: p.y, r: target.r, black: target.black, played: !!h.seg.played[f] });
        }
        Object.keys(pos).forEach(f => { if (!seen[f]) delete pos[f]; });
      });
      Object.keys(this.ghost).forEach(h => {
        if (!(hands || []).some(x => x.hand === h)) this.ghost[h] = {};
      });

      for (let m = this.lo; m <= this.hi; m++) {
        const k = this.keys[m];
        if (k.black) continue;
        c.fillStyle = fillFor(m, 0);
        c.fillRect(k.x, top, k.w, kbH);
        c.fillStyle = KEY.edge;
        c.fillRect(k.x + k.w - 1, top, 1, kbH);
      }

      // La main : une bande claire sous les doigts, pour voir d'un coup d'œil où elle est posée.
      (hands || []).forEach(h => {
        const mine = fingers.filter(f => f.hand === h.hand);
        if (mine.length < 2) return;
        const whites = mine.filter(f => !f.black);
        const y = whites.length ? whites[0].y : top + kbH - Math.min(22, kbH * 0.2);
        const r = Math.min(11, ww * 0.34);
        let x0 = Infinity;
        let x1 = -Infinity;
        mine.forEach(f => { x0 = Math.min(x0, f.x); x1 = Math.max(x1, f.x); });
        c.fillStyle = rgba(HAND[h.hand], 0.2);
        roundRect(c, x0 - r - 5, y - r - 5, x1 - x0 + 2 * r + 10, 2 * r + 10, r + 5);
        c.fill();
      });

      const ghostDot = f => {
        if (f.r < 6 || (hasBadge(f.m) && lit[f.m].hand === f.hand)) return;
        const col = GHOST[f.hand][f.black ? 1 : 0];
        c.globalAlpha = f.played ? 1 : 0.5;
        c.fillStyle = f.black ? 'rgba(27,31,39,0.85)' : 'rgba(244,242,236,0.9)';
        c.beginPath();
        c.arc(f.x, f.y, f.r - 0.75, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = col;
        c.font = '700 ' + Math.round(f.r * 1.2) + 'px ' + FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(f.f), f.x, f.y + 0.5);
        c.globalAlpha = 1;
      };

      const ghostWhite = {};
      fingers.forEach(f => { if (!f.black) ghostWhite[f.m] = true; });
      for (let m = this.lo; m <= this.hi; m++) {
        const k = this.keys[m];
        if (k.black) continue;
        const cx = k.x + k.w / 2;
        const drawn = badge(m);
        if (!drawn && !ghostWhite[m] && DM.pc(m) === 0 && ww >= 18) {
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
      fingers.forEach(f => { if (!f.black) ghostDot(f); });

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
        badge(m);
      }
      fingers.forEach(f => { if (f.black) ghostDot(f); });
    }
  }

  DM.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : globalThis);
