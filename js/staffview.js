/* Deux Mains — dessin de la partition sur un canvas. Aucune police musicale : clés, notes, silences
   et altérations sont tracés ici, à la main.

   Deux usages :
     - dans le lecteur, la partition défile sous une tête de lecture fixe (draw) ;
     - dans les leçons, un extrait entier est dessiné d'un coup (drawStatic, DM.staffFigure).

   Toutes les mesures sont en interlignes (« g » = l'écart entre deux lignes de la portée). */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const N = DM.notation;

  const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
  const SERIF = 'Georgia, "Times New Roman", serif';
  const BG = '#0f1217';
  const INK = [233, 236, 242];
  const HAND = { R: [244, 163, 65], L: [79, 157, 247] };
  const HIT = [62, 207, 142];
  const MISS = [240, 106, 110];
  const TAU = Math.PI * 2;
  const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';

  // Largeur laissée après une note, selon le temps jusqu'à la suivante (en ticks).
  const space = dt => 2.5 * (1 + 0.42 * Math.log2(Math.max(1, dt)));
  const PER_TICK = space(4) / 4;        // pour prolonger la partition avant son début (décompte)

  /* ---------- Les signes ---------- */

  function head(c, x, y, g, type) {
    c.beginPath();
    if (type === 'w') {
      c.ellipse(x, y, 0.82 * g, 0.48 * g, 0, 0, TAU);
      c.ellipse(x, y, 0.36 * g, 0.26 * g, 0.95, 0, TAU);
      c.fill('evenodd');
    } else if (type === 'h') {
      c.ellipse(x, y, 0.63 * g, 0.44 * g, -0.36, 0, TAU);
      c.ellipse(x, y, 0.5 * g, 0.2 * g, -0.5, 0, TAU);
      c.fill('evenodd');
    } else {
      c.ellipse(x, y, 0.63 * g, 0.44 * g, -0.36, 0, TAU);
      c.fill();
    }
  }

  // Crochets d'une croche (1) ou d'une double croche (2), au bout de la hampe.
  function flags(c, x, y, g, n, up) {
    const k = up ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const y0 = y + k * i * 0.85 * g;
      c.beginPath();
      c.moveTo(x, y0);
      c.bezierCurveTo(x + 0.05 * g, y0 + k * 0.75 * g, x + 1.15 * g, y0 + k * 1.05 * g, x + 0.85 * g, y0 + k * 2.35 * g);
      c.bezierCurveTo(x + 1.0 * g, y0 + k * 1.55 * g, x + 0.45 * g, y0 + k * 1.15 * g, x, y0 + k * 0.95 * g);
      c.closePath();
      c.fill();
    }
  }

  // Silences. x : centre ; yt : ligne du haut de la portée.
  function rest(c, x, yt, g, type, dots) {
    const X = u => x + u * g;
    const Y = u => yt + u * g;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (type === 'w') {
      c.fillRect(X(-0.7), Y(1), 1.4 * g, 0.5 * g);
    } else if (type === 'h') {
      c.fillRect(X(-0.7), Y(1.5), 1.4 * g, 0.5 * g);
    } else if (type === 'q') {
      c.lineWidth = 0.3 * g;
      c.beginPath();
      c.moveTo(X(-0.2), Y(0.75));
      c.lineTo(X(0.34), Y(1.5));
      c.lineTo(X(-0.2), Y(2.1));
      c.lineTo(X(0.34), Y(2.75));
      c.stroke();
      c.lineWidth = 0.2 * g;
      c.beginPath();
      c.moveTo(X(0.34), Y(2.75));
      c.bezierCurveTo(X(-0.45), Y(2.45), X(-0.6), Y(3.05), X(-0.02), Y(3.4));
      c.stroke();
    } else {
      const n = type === 's' ? 2 : 1;
      c.lineWidth = 0.16 * g;
      c.beginPath();
      c.moveTo(X(0.48), Y(1.3));
      c.lineTo(X(n === 2 ? -0.18 : 0.0), Y(n === 2 ? 3.95 : 3.0));
      c.stroke();
      for (let i = 0; i < n; i++) {
        const dx = -0.24 * i;
        c.beginPath();
        c.arc(X(-0.32 + dx), Y(1.55 + i), 0.24 * g, 0, TAU);
        c.fill();
        c.beginPath();
        c.moveTo(X(-0.3 + dx), Y(1.72 + i));
        c.bezierCurveTo(X(-0.05 + dx), Y(1.85 + i), X(0.3 + dx), Y(1.7 + i), X(0.46 + dx), Y(1.36 + i));
        c.stroke();
      }
    }
    if (dots) {
      c.beginPath();
      c.arc(X(0.95), Y(1.5), 0.17 * g, 0, TAU);
      c.fill();
    }
  }

  // Dièse, bémol, bécarre, centrés sur (x, y).
  function accidental(c, x, y, g, kind) {
    const X = u => x + u * g;
    const Y = u => y + u * g;
    c.lineCap = 'butt';
    c.lineJoin = 'round';
    if (kind === '#') {
      c.lineWidth = Math.max(1, 0.1 * g);
      c.beginPath();
      c.moveTo(X(-0.2), Y(-1.25)); c.lineTo(X(-0.2), Y(1.4));
      c.moveTo(X(0.2), Y(-1.4)); c.lineTo(X(0.2), Y(1.25));
      c.stroke();
      c.lineWidth = 0.28 * g;
      c.beginPath();
      c.moveTo(X(-0.48), Y(-0.3)); c.lineTo(X(0.48), Y(-0.62));
      c.moveTo(X(-0.48), Y(0.62)); c.lineTo(X(0.48), Y(0.3));
      c.stroke();
    } else if (kind === 'b') {
      c.lineWidth = Math.max(1, 0.11 * g);
      c.beginPath();
      c.moveTo(X(-0.3), Y(-1.75));
      c.lineTo(X(-0.3), Y(0.55));
      c.stroke();
      c.lineWidth = 0.17 * g;
      c.beginPath();
      c.moveTo(X(-0.3), Y(-0.2));
      c.bezierCurveTo(X(0.05), Y(-0.75), X(0.62), Y(-0.45), X(0.38), Y(0.02));
      c.bezierCurveTo(X(0.2), Y(0.32), X(-0.1), Y(0.48), X(-0.3), Y(0.55));
      c.stroke();
    } else {
      c.lineWidth = Math.max(1, 0.1 * g);
      c.beginPath();
      c.moveTo(X(-0.22), Y(-1.4)); c.lineTo(X(-0.22), Y(0.5));
      c.moveTo(X(0.22), Y(-0.5)); c.lineTo(X(0.22), Y(1.4));
      c.stroke();
      c.lineWidth = 0.26 * g;
      c.beginPath();
      c.moveTo(X(-0.22), Y(-0.36)); c.lineTo(X(0.22), Y(-0.6));
      c.moveTo(X(-0.22), Y(0.6)); c.lineTo(X(0.22), Y(0.36));
      c.stroke();
    }
  }

  // Clé de sol : x est l'axe de la clé, yt la ligne du haut. La boucle s'enroule autour de la ligne du sol.
  function trebleClef(c, x, yt, g) {
    const X = u => x + u * g;
    const Y = u => yt + u * g;
    c.lineWidth = 0.22 * g;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(X(0.02), Y(3.3));
    c.bezierCurveTo(X(-0.28), Y(2.75), X(0.62), Y(2.3), X(0.9), Y(3.0));
    c.bezierCurveTo(X(1.12), Y(3.6), X(0.6), Y(4.08), X(0.02), Y(4.08));
    c.bezierCurveTo(X(-0.68), Y(4.08), X(-1.08), Y(3.55), X(-1.02), Y(2.9));
    c.bezierCurveTo(X(-0.95), Y(1.95), X(-0.1), Y(1.45), X(0.38), Y(0.5));
    c.bezierCurveTo(X(0.7), Y(-0.2), X(0.66), Y(-1.05), X(0.36), Y(-1.42));
    c.bezierCurveTo(X(0.14), Y(-1.66), X(-0.2), Y(-1.2), X(-0.2), Y(-0.55));
    c.bezierCurveTo(X(-0.2), Y(0.3), X(0.1), Y(2.6), X(0.36), Y(4.55));
    c.bezierCurveTo(X(0.46), Y(5.2), X(0.1), Y(5.55), X(-0.3), Y(5.5));
    c.bezierCurveTo(X(-0.52), Y(5.46), X(-0.7), Y(5.3), X(-0.68), Y(5.05));
    c.stroke();
    c.beginPath();
    c.arc(X(-0.5), Y(5.02), 0.27 * g, 0, TAU);
    c.fill();
  }

  // Clé de fa : le point et les deux petits points encadrent la ligne du fa (la deuxième en partant du haut).
  function bassClef(c, x, yt, g) {
    const X = u => x + u * g;
    const Y = u => yt + u * g;
    c.lineWidth = 0.22 * g;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.arc(X(-0.78), Y(1.08), 0.3 * g, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(X(-1.02), Y(1.0));
    c.bezierCurveTo(X(-1.02), Y(0.3), X(-0.45), Y(-0.02), X(0.08), Y(-0.02));
    c.bezierCurveTo(X(0.7), Y(-0.02), X(1.0), Y(0.48), X(1.0), Y(1.1));
    c.bezierCurveTo(X(1.0), Y(2.2), X(0.1), Y(3.0), X(-1.05), Y(3.5));
    c.stroke();
    c.beginPath();
    c.arc(X(1.55), Y(0.5), 0.15 * g, 0, TAU);
    c.arc(X(1.55), Y(1.5), 0.15 * g, 0, TAU);
    c.fill();
  }

  /* ---------- La vue ---------- */

  class StaffView {
    // opts : { hands: ['R', 'L'] (portées à dessiner), bare (ni chiffrage ni barres : une note seule) }
    constructor(piece, opts) {
      opts = opts || {};
      this.piece = piece;
      this.score = N.build(piece);
      this.hands = opts.hands || ['R', 'L'];
      this.bare = !!opts.bare;
      this.layout();
    }

    // Place chaque élément sur l'axe horizontal (en interlignes, 0 = juste après le chiffrage).
    layout() {
      const sc = this.score;
      const els = [];
      this.hands.forEach(h => {
        sc.staves[h].voices.forEach(list => {
          let prev = null;
          list.forEach(el => {
            if (prev) prev.next = el;
            prev = el;
            if (!el.hidden) els.push(el);
          });
        });
      });
      const at = {};
      els.forEach(el => {
        if (el.full) return;
        const s = at[el.t] || (at[el.t] = { acc: 0, side: 0 });
        el.heads.forEach(h => {
          if (h.acc) s.acc = Math.max(s.acc, (h.accCol || 0) + 1);
          if (h.side) s.side = 1;
        });
      });
      const ticks = Object.keys(at).map(Number).sort((a, b) => a - b);
      const pos = {};
      const barX = [0];
      const anchors = [];
      let x = 0;
      let k = 0;
      for (let b = 0; b < sc.bars; b++) {
        const start = b * sc.barLen;
        const end = start + sc.barLen;
        x += b === 0 ? 1.3 : 1.7;                 // de l'air après la barre de mesure
        if (!(k < ticks.length && ticks[k] === start)) anchors.push([start, x]);
        let any = false;
        while (k < ticks.length && ticks[k] < end) {
          const t = ticks[k];
          x += at[t].acc * 1.05;                  // la place des altérations
          pos[t] = x;
          anchors.push([t, x]);
          const next = k + 1 < ticks.length && ticks[k + 1] < end ? ticks[k + 1] : end;
          x += space(next - t) + (at[t].side ? 0.7 : 0);
          any = true;
          k++;
        }
        if (!any) x += 5.5;                       // mesure vide : la place d'une pause
        x += 0.3;
        barX.push(x);
      }
      anchors.push([sc.bars * sc.barLen, x]);
      els.forEach(el => { el.x = el.full ? (barX[el.bar] + barX[el.bar + 1]) / 2 + 0.3 : pos[el.t]; });

      this.extents = {};
      this.els = els.sort((a, b) => a.x - b.x);
      this.barX = barX;
      this.anchors = anchors;
      this.width = x;
      const ks = Math.min(7, Math.abs(sc.fifths));
      this.header = 0.9 + 3.3 + (ks ? ks * 1.0 + 0.5 : 0) + (this.bare ? 0 : 2.5) + 0.4;
      this.keyX = 0.9 + 3.3 + 0.5;
      this.sigX = 0.9 + 3.3 + (ks ? ks * 1.0 + 0.5 : 0) + 1.25;
    }

    // De combien les notes, les hampes et les étiquettes dépassent de chaque portée (en interlignes).
    // even : les étiquettes d'une portée sont alignées sur une seule ligne (schémas des leçons).
    measure(withLabels, even) {
      const key = withLabels ? (even ? 'even' : 'labels') : 'bare';
      if (this.extents[key]) return this.extents[key];
      const sc = this.score;
      const ext = {};
      const edge = {};
      this.hands.forEach(h => { ext[h] = { up: 0, down: 0 }; edge[h] = { top: 0, low: 4, n: 0 }; });
      this.els.forEach(el => {
        const e = ext[el.hand];
        const bottom = N.CLEF[sc.staves[el.hand].clef].bottom;
        if (el.kind === 'rest') {
          const c = 2 - (el.rise || 0) / 2;               // centre du silence, compté depuis la ligne du haut
          e.up = Math.max(e.up, 1.3 - c);
          e.down = Math.max(e.down, c + 2 - 4);
          return;
        }
        const yOf = dia => 4 - (dia - bottom) / 2;
        let top = yOf(el.heads[el.heads.length - 1].dia) - 0.5;
        let low = yOf(el.heads[0].dia) + 0.5;
        if (el.type !== 'w') {
          top = Math.min(top, yOf(el.stemEnd));
          low = Math.max(low, yOf(el.stemEnd));
        }
        const n = withLabels ? el.heads.filter(hd => !hd.tied).length : 0;
        const above = el.split ? el.stem > 0 : el.hand === 'R';
        if (n && !el.split) {
          const k = edge[el.hand];
          k.top = Math.min(k.top, top);
          k.low = Math.max(k.low, low);
          k.n = Math.max(k.n, n);
        }
        if (n && above) top = Math.min(top, 0) - 0.55 - n * 1.3;
        if (n && !above) low = Math.max(low, 4) + 0.55 + n * 1.3;
        e.up = Math.max(e.up, -top);
        e.down = Math.max(e.down, low - 4);
      });
      if (withLabels && even) {
        this.hands.forEach(h => {
          const k = edge[h];
          if (!k.n) return;
          if (h === 'R') ext[h].up = Math.max(ext[h].up, -(k.top - 0.55 - k.n * 1.3));
          else ext[h].down = Math.max(ext[h].down, k.low + 0.55 + k.n * 1.3 - 4);
        });
      }
      this.extents[key] = ext;
      return ext;
    }

    // Abscisse (en interlignes) d'un instant donné en ticks : la tête de lecture avance sans à-coups.
    xAt(tick) {
      const a = this.anchors;
      if (tick <= a[0][0]) return a[0][1] - (a[0][0] - tick) * PER_TICK;
      let lo = 0;
      let hi = a.length - 1;
      if (tick >= a[hi][0]) return a[hi][1] + (tick - a[hi][0]) * PER_TICK;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (a[m][0] <= tick) lo = m; else hi = m;
      }
      return a[lo][1] + (a[hi][1] - a[lo][1]) * (tick - a[lo][0]) / (a[hi][0] - a[lo][0]);
    }

    // Géométrie verticale : la place au-dessus, entre et sous les portées, d'après ce que le morceau contient.
    // extra : { labels (faux : sans étiquettes), numbers (numéros de mesure), above, below (interlignes en plus) }
    rows(extra) {
      const two = this.hands.length === 2;
      const ext = this.measure(!extra || extra.labels !== false, !!(extra && extra.even));
      const first = ext[this.hands[0]];
      const last = ext[this.hands[this.hands.length - 1]];
      const above = Math.max(extra && extra.numbers ? 3.8 : 1.5, first.up + 0.4) + (extra && extra.above || 0);
      const below = Math.max(1.5, last.down + 0.4) + (extra && extra.below || 0);
      const between = two ? Math.max(5, first.down + last.up + 0.8) : 0;
      return { above: above, below: below, between: between, total: above + 4 + (two ? between + 4 : 0) + below };
    }

    /* ----- Dans le lecteur : la partition défile ----- */

    // v : { session, labels } comme pour le reste du lecteur.
    draw(c, x0, y0, w, h, v) {
      const sc = this.score;
      const s = v.session;
      const r = this.rows({ numbers: true, above: 0.3, below: 0.3 });
      const g = DM.clamp(Math.min(h / r.total, w / 44), 4.5, 16);
      const top = y0 + Math.max(0, (h - r.total * g) / 2) + r.above * g;
      const tops = {};
      this.hands.forEach((hd, i) => { tops[hd] = top + i * (4 + r.between) * g; });
      const headerW = this.header * g;
      const xp = x0 + headerW + DM.clamp((w - headerW) * 0.24, 3 * g, 22 * g);
      const xNow = this.xAt((s ? s.t : 0) * sc.tpb);
      const px = u => xp + (u - xNow) * g;

      c.save();
      c.beginPath();
      c.rect(x0, y0, w, h);
      c.clip();
      c.fillStyle = BG;
      c.fillRect(x0, y0, w, h);

      // La tête de lecture : ce qui la touche se joue maintenant.
      const first = tops[this.hands[0]];
      const last = tops[this.hands[this.hands.length - 1]] + 4 * g;
      c.fillStyle = 'rgba(255,255,255,0.07)';
      c.fillRect(xp - 0.9 * g, first - 2.2 * g, 1.8 * g, last - first + 4.4 * g);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillRect(Math.round(xp) - 0.5, first - 2.2 * g, 1, last - first + 4.4 * g);

      this.lines(c, x0, x0 + w, tops, g);
      this.bars(c, px, x0 + headerW, x0 + w, tops, g, true);

      const color = el => {
        if (!s) return rgba(INK, 1);
        if (el.kind === 'rest') {
          const beat = el.t / sc.tpb;
          const mine = s.hands === 'B' || s.hands === el.hand;
          return rgba(INK, beat < s.from - 1e-6 || beat >= s.to - 1e-6 ? 0.18 : mine ? 0.6 : 0.3);
        }
        return null;
      };
      const headColor = hd => {
        if (!s) return rgba(INK, 1);
        const st = s.state[hd.idx];
        const hand = HAND[this.piece.notes[hd.idx].hand];
        return st === 'out' ? rgba(INK, 0.2) : st === 'ghost' ? rgba(INK, 0.42) : st === 'hit' ? rgba(HIT, 1)
          : st === 'missed' ? rgba(MISS, 0.9) : st === 'played' ? rgba(hand, 0.5) : rgba(hand, 1);
      };
      this.paint(c, px, x0 + headerW - 2 * g, x0 + w + 3 * g, tops, g, color, headColor, v.labels);

      // Le chiffrage reste en place à gauche ; la partition disparaît dessous.
      const fade = c.createLinearGradient(x0 + headerW, 0, x0 + headerW + 1.8 * g, 0);
      fade.addColorStop(0, BG);
      fade.addColorStop(1, 'rgba(15,18,23,0)');
      c.fillStyle = BG;
      c.fillRect(x0, y0, headerW, h);
      c.fillStyle = fade;
      c.fillRect(x0 + headerW, y0, 1.8 * g, h);
      this.lines(c, x0, x0 + headerW + 1.8 * g, tops, g);
      this.head(c, x0, tops, g, rgba(INK, 0.92));
      c.restore();
    }

    /* ----- Dans une leçon : un extrait entier ----- */

    // opts : { labels: 'none' | 'fingers' | 'names', count (compter les temps sous la portée), gap (interligne maximal),
    //          colors: 'hands' pour colorer chaque main, marks: { indice de note: couleur CSS } }
    drawStatic(canvas, opts) {
      opts = opts || {};
      const sc = this.score;
      const cssW = canvas.clientWidth || canvas.parentNode.clientWidth || 320;
      const labels = opts.labels || 'none';
      const r = this.rows({ labels: labels !== 'none', below: opts.count ? 2.2 : 0, even: true });
      const units = this.header + this.width + (this.bare ? 1.5 : 0.6);
      const g = DM.clamp(cssW / units, 3.5, opts.gap || 11);
      this.gap = g;                 // l'interligne retenu, pour dessiner des extraits voisins à la même échelle
      const cssH = Math.ceil(r.total * g);
      const dpr = root.devicePixelRatio || 1;
      canvas.style.height = cssH + 'px';
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      const c = canvas.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, cssW, cssH);

      const left = Math.max(0, (cssW - units * g) / 2);
      const right = left + units * g;
      const tops = {};
      this.hands.forEach((hd, i) => { tops[hd] = r.above * g + i * (4 + r.between) * g; });
      const origin = left + this.header * g;
      const px = u => origin + u * g;

      this.lines(c, left, right, tops, g);
      if (!this.bare) this.bars(c, px, left, right + 1, tops, g, false);
      const marks = opts.marks || {};
      const headColor = hd => marks[hd.idx] || (opts.colors === 'hands' ? rgba(HAND[this.piece.notes[hd.idx].hand], 1) : rgba(INK, 1));
      this.paint(c, px, left, right + 20, tops, g, () => rgba(INK, 0.85), headColor, labels, true);
      this.head(c, left, tops, g, rgba(INK, 0.92));

      if (opts.count) {
        // Les temps comptés sous la portée : « 1 2 3 4 », et « et » là où une note tombe entre deux temps.
        const y = tops[this.hands[this.hands.length - 1]] + (4 + r.below - 1.1) * g;
        const onsets = {};
        this.els.forEach(el => { if (el.kind === 'note' && !el.heads[0].tied) onsets[el.t] = true; });
        c.font = '600 ' + (1.35 * g).toFixed(1) + 'px ' + FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const step = sc.compound ? 1 : sc.tpb >= 4 ? 2 : 1;
        for (let t = 0; t < sc.bars * sc.barLen; t += step) {
          const label = N.countLabel(t % sc.barLen, sc);
          if (!label || (label === 'et' && !onsets[t])) continue;
          c.fillStyle = label === 'et' ? rgba(INK, 0.5) : rgba(HAND.R, 0.95);
          c.fillText(label, px(this.xAt(t)), y);
        }
      }
    }

    /* ----- Morceaux de dessin communs ----- */

    lines(c, xa, xb, tops, g) {
      c.fillStyle = 'rgba(255,255,255,0.3)';
      this.hands.forEach(hd => {
        for (let i = 0; i < 5; i++) c.fillRect(xa, Math.round(tops[hd] + i * g) - 0.5, xb - xa, 1);
      });
    }

    // Barres de mesure (elles traversent les deux portées) et numéros de mesure.
    bars(c, px, xa, xb, tops, g, numbers) {
      const sc = this.score;
      const y1 = tops[this.hands[0]];
      const y2 = tops[this.hands[this.hands.length - 1]] + 4 * g;
      c.font = '600 ' + Math.max(9, 0.9 * g).toFixed(1) + 'px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      for (let b = 0; b <= sc.bars; b++) {
        const x = px(this.barX[b]);
        if (x < xa - 2 || x > xb + 2) continue;
        if (b > 0) {
          c.fillStyle = 'rgba(255,255,255,0.42)';
          if (b === sc.bars) {
            c.fillRect(Math.round(x) - 0.3 * g - 1, y1, 1, y2 - y1);
            c.fillRect(Math.round(x), y1, Math.max(2, 0.32 * g), y2 - y1);
          } else {
            c.fillRect(Math.round(x), y1, 1, y2 - y1);
          }
        }
        if (numbers && b < sc.bars) {
          // Le numéro de la mesure, au-dessus de sa barre, plus haut que les doigtés.
          c.fillStyle = 'rgba(255,255,255,0.36)';
          c.fillText(String(b + 1), x, y1 - 2.7 * g);
        }
      }
    }

    // Clés, armure, chiffrage, et le trait qui relie les deux portées.
    head(c, x0, tops, g, ink) {
      const sc = this.score;
      c.fillStyle = ink;
      c.strokeStyle = ink;
      if (this.hands.length === 2) {
        const y1 = tops[this.hands[0]];
        const y2 = tops[this.hands[1]] + 4 * g;
        c.fillRect(x0 + 0.3 * g, y1, Math.max(1, 0.12 * g), y2 - y1);
      }
      this.hands.forEach(hd => {
        const staff = sc.staves[hd];
        const yt = tops[hd];
        c.fillStyle = ink;
        c.strokeStyle = ink;
        if (staff.clef === 'treble') trebleClef(c, x0 + 2.35 * g, yt, g);
        else bassClef(c, x0 + 2.25 * g, yt, g);
        const kind = sc.fifths > 0 ? '#' : 'b';
        N.keySignature(sc.fifths, staff.clef).forEach((p, i) => {
          accidental(c, x0 + (this.keyX + i * 1.0) * g, yt + 4 * g - p * g / 2, g, kind);
        });
        if (!this.bare) {
          c.fillStyle = ink;
          c.font = '700 ' + (2.3 * g).toFixed(1) + 'px ' + SERIF;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(String(sc.sig[0]), x0 + this.sigX * g, yt + 1.06 * g);
          c.fillText(String(sc.sig[1]), x0 + this.sigX * g, yt + 3.06 * g);
        }
      });
    }

    // Notes, silences, hampes, ligatures, liaisons et étiquettes, entre xa et xb.
    // restColor(el) : couleur d'un silence ; headColor(tête) : couleur d'une note.
    // even : dans un schéma, les étiquettes d'une même portée s'alignent sur une seule ligne.
    paint(c, px, xa, xb, tops, g, restColor, headColor, labels, even) {
      const sc = this.score;
      const yOf = (hand, dia) => tops[hand] + 4 * g - (dia - N.CLEF[sc.staves[hand].clef].bottom) * g / 2;
      const stemW = Math.max(1, 0.13 * g);
      const fingered = this.piece.fingered;
      const showNames = labels === 'names' || (labels === 'fingers' && !fingered);
      c.lineCap = 'butt';

      const stemX = (el, x) => x + (el.stem > 0 ? 0.57 : -0.57) * g;
      const labelTop = (el, yt) => Math.min(yOf(el.hand, el.heads[el.heads.length - 1].dia), el.type !== 'w' ? yOf(el.hand, el.stemEnd) : Infinity, yt) - 0.55 * g;
      const labelBottom = (el, yt) => Math.max(yOf(el.hand, el.heads[0].dia), el.type !== 'w' ? yOf(el.hand, el.stemEnd) : -Infinity, yt + 4 * g) + 0.55 * g;
      const line = {};
      if (even && labels && labels !== 'none') {
        this.els.forEach(el => {
          if (el.kind !== 'note' || el.hidden || el.split || tops[el.hand] == null) return;
          const y = el.hand === 'R' ? labelTop(el, tops[el.hand]) : labelBottom(el, tops[el.hand]);
          line[el.hand] = line[el.hand] == null ? y : el.hand === 'R' ? Math.min(line[el.hand], y) : Math.max(line[el.hand], y);
        });
      }

      // Les ligatures d'abord : elles fixent la longueur des hampes.
      for (let b = 0; b < sc.beams.length; b++) {
        const group = sc.beams[b];
        const f = group[0];
        const l = group[group.length - 1];
        if (f.hidden || tops[f.hand] == null) continue;
        const xf = stemX(f, px(f.x));
        const xl = stemX(l, px(l.x));
        if (xl < xa || xf > xb) continue;
        const yf = yOf(f.hand, f.stemEnd);
        const yl = yOf(l.hand, l.stemEnd);
        const k = f.stem > 0 ? 1 : -1;
        const th = 0.5 * g;
        const at = x => yf + (yl - yf) * (x - xf) / (xl - xf);
        const bar = (x1, x2, off) => {
          c.beginPath();
          c.moveTo(x1, at(x1) + off);
          c.lineTo(x2, at(x2) + off);
          c.lineTo(x2, at(x2) + off + k * th);
          c.lineTo(x1, at(x1) + off + k * th);
          c.closePath();
          c.fill();
        };
        c.fillStyle = headColor(f.heads[0]);
        bar(xf - stemW / 2, xl + stemW / 2, 0);
        for (let i = 0; i < group.length; i++) {
          if (group[i].type !== 's') continue;
          const x = stemX(group[i], px(group[i].x));
          const nextS = i + 1 < group.length && group[i + 1].type === 's';
          const prevS = i > 0 && group[i - 1].type === 's';
          if (nextS) bar(x - stemW / 2, stemX(group[i + 1], px(group[i + 1].x)) + stemW / 2, k * 0.78 * g);
          else if (!prevS) bar(i > 0 ? x - 0.95 * g : x, i > 0 ? x : x + 0.95 * g, k * 0.78 * g);
        }
      }

      for (let i = 0; i < this.els.length; i++) {
        const el = this.els[i];
        const x = px(el.x);
        if (x < xa) continue;
        if (x > xb) break;
        const yt = tops[el.hand];

        if (el.kind === 'rest') {
          const col = restColor(el);
          c.fillStyle = col;
          c.strokeStyle = col;
          rest(c, x, yt - (el.rise || 0) * g / 2, g, el.type, el.dots);
          continue;
        }

        const bottom = N.CLEF[sc.staves[el.hand].clef].bottom;
        const up = el.stem > 0;
        const lo = el.heads[0];
        const hi = el.heads[el.heads.length - 1];
        const main = headColor(lo);
        const headX = hd => x + (hd.side ? (up || el.type === 'w' ? 1.14 : -1.14) * g : 0);

        // Lignes supplémentaires, au-dessus et en dessous de la portée.
        c.fillStyle = 'rgba(255,255,255,0.4)';
        const wide = el.heads.some(hd => hd.side);
        const lx1 = x - (el.type === 'w' ? 1.25 : 1.05) * g - (wide && !up ? 1.1 * g : 0);
        const lx2 = x + (el.type === 'w' ? 1.25 : 1.05) * g + (wide && up ? 1.1 * g : 0);
        for (let p = -2; p >= lo.dia - bottom; p -= 2) c.fillRect(lx1, Math.round(yt + 4 * g - p * g / 2) - 0.5, lx2 - lx1, 1);
        for (let p = 10; p <= hi.dia - bottom; p += 2) c.fillRect(lx1, Math.round(yt + 4 * g - p * g / 2) - 0.5, lx2 - lx1, 1);

        // Hampe et crochets.
        if (el.type !== 'w') {
          const sx = stemX(el, x);
          const y1 = yOf(el.hand, up ? lo.dia : hi.dia);
          const y2 = yOf(el.hand, el.stemEnd);
          c.fillStyle = main;
          c.fillRect(sx - stemW / 2, Math.min(y1, y2), stemW, Math.abs(y2 - y1));
          if (el.flags) flags(c, sx, y2, g, el.flags, up);
        }

        for (let j = 0; j < el.heads.length; j++) {
          const hd = el.heads[j];
          const y = yOf(el.hand, hd.dia);
          const hx = headX(hd);
          const col = headColor(hd);
          c.fillStyle = col;
          c.strokeStyle = col;
          head(c, hx, y, g, el.type);
          if (hd.acc) accidental(c, x - (1.45 + (hd.accCol || 0) * 1.05) * g - (wide && !up ? 1.1 * g : 0), y, g, hd.acc);
          if (el.dots) {
            c.beginPath();
            c.arc(x + (wide && up ? 2.2 : 1.12) * g, y - ((hd.dia - bottom) % 2 === 0 ? g / 2 : 0), 0.17 * g, 0, TAU);
            c.fill();
          }
          // Liaison vers la suite de la même note.
          if (hd.tie && el.next && el.next.kind === 'note') {
            const x2 = px(el.next.x != null ? el.next.x : el.x + 4);
            // À l'opposé de la hampe ; à deux voix, du côté de la hampe pour ne pas croiser l'autre voix.
            const k = (up ? 1 : -1) * (el.split ? -1 : 1);
            const ya = y + k * 0.62 * g;
            const xa = hx + (el.dots ? 1.5 : k < 0 && up ? 0.95 : 0.75) * g;
            c.lineWidth = Math.max(1, 0.16 * g);
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(xa, ya);
            c.quadraticCurveTo((xa + x2) / 2, ya + k * 1.15 * g, x2 - 0.75 * g, ya);
            c.stroke();
            c.lineCap = 'butt';
          }
        }

        // Étiquettes : doigtés ou noms de notes, hors de la portée, du côté de la main.
        if (labels && labels !== 'none') {
          const above = el.split ? up : el.hand === 'R';
          const list = (above ? el.heads.slice().reverse() : el.heads).filter(hd => !hd.tied && (showNames || hd.finger));
          if (list.length) {
            const shared = !el.split && line[el.hand] != null;
            const yTop = shared ? line[el.hand] : labelTop(el, yt);
            const yBot = shared ? line[el.hand] : labelBottom(el, yt);
            const size = showNames ? 1.05 * g : 1.35 * g;
            c.font = (showNames ? '600 ' : '700 ') + Math.max(8, size).toFixed(1) + 'px ' + FONT;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            list.forEach((hd, n) => {
              const txt = showNames ? DM.noteName(hd.midi, this.piece.flats) : String(hd.finger);
              const y = above ? yTop - (list.length - 1 - n) * 1.3 * g - 0.6 * g : yBot + n * 1.3 * g + 0.6 * g;
              c.fillStyle = headColor(hd);
              c.fillText(txt, x, y);
            });
          }
        }
      }
    }
  }

  DM.StaffView = StaffView;

  // Un signe seul sur cinq lignes : une figure de note, un silence ou une altération.
  // spec : { kind: 'note' | 'rest' | 'acc', value: 'w' | 'h' | 'hd' | 'q' | 'qd' | 'e' | 's' | '#' | 'b' | 'n', gap }
  DM.staffSymbol = function (canvas, spec) {
    const g = spec.gap || 14;
    const cssW = Math.round(g * 12);
    const cssH = Math.round(g * 9.5);
    const dpr = root.devicePixelRatio || 1;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cssW, cssH);
    const yt = 3.4 * g;
    c.fillStyle = 'rgba(255,255,255,0.3)';
    for (let i = 0; i < 5; i++) c.fillRect(0, Math.round(yt + i * g) - 0.5, cssW, 1);
    const ink = rgba(INK, 1);
    c.fillStyle = ink;
    c.strokeStyle = ink;
    const x = cssW / 2;
    if (spec.kind === 'rest') {
      rest(c, x, yt, g, spec.value[0], 0);
      return;
    }
    // La note se pose dans le deuxième interligne (un la en clé de sol), hampe vers le haut.
    const type = spec.kind === 'acc' ? 'q' : spec.value[0];
    const dotted = spec.kind === 'note' && spec.value[1] === 'd';
    const nx = spec.kind === 'acc' ? x + 0.8 * g : x;
    const y = yt + 2.5 * g;
    head(c, nx, y, g, type);
    if (type !== 'w') {
      const sw = Math.max(1, 0.13 * g);
      c.fillRect(nx + 0.57 * g - sw / 2, y - 3.5 * g, sw, 3.5 * g);
      if (type === 'e' || type === 's') flags(c, nx + 0.57 * g, y - 3.5 * g, g, type === 's' ? 2 : 1, true);
    }
    if (dotted) {
      c.beginPath();
      c.arc(nx + 1.15 * g, y, 0.18 * g, 0, TAU);
      c.fill();
    }
    if (spec.kind === 'acc') {
      c.fillStyle = rgba(HAND.R, 1);
      c.strokeStyle = rgba(HAND.R, 1);
      accidental(c, nx - 1.6 * g, y, g * 1.15, spec.value);
    }
  };

  // Dessine un extrait écrit dans la notation compacte du contenu (« C4:1 D4 E4 »).
  // spec : { right, left, beatsPerBar, beatUnit, fifths, flats, bare, labels, count, gap, colors, marks }
  DM.staffFigure = function (canvas, spec) {
    const piece = DM.makePiece({
      id: 'figure', title: '', right: spec.right || undefined, left: spec.left || undefined,
      beatsPerBar: spec.beatsPerBar, beatUnit: spec.beatUnit, fifths: spec.fifths, flats: spec.flats
    });
    const hands = spec.right && spec.left ? ['R', 'L'] : spec.left ? ['L'] : ['R'];
    const view = new StaffView(piece, { hands: hands, bare: spec.bare });
    view.drawStatic(canvas, spec);
    return view;
  };
})(typeof window !== 'undefined' ? window : globalThis);
