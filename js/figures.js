/* Deux Mains — les schémas des leçons, dessinés en SVG : clavier annoté, mains et numéros de doigts,
   forme de la main vue de côté, posture au piano. Chaque fonction renvoie le texte d'un <svg>. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const F = DM.fig = {};

  const TONE = { rh: 'var(--rh)', lh: 'var(--lh)', ok: 'var(--ok)', bad: 'var(--bad)', dim: '#8c95a8' };
  const SOFT = { rh: '#fbdcae', lh: '#bcd9fb', ok: '#b5ecd3', bad: '#f8c3c5', dim: '#d5d8de' };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = v => Math.round(v * 10) / 10;

  /* ---------- Clavier ----------
     o : { from, to : touches blanches aux deux bouts (numéros MIDI),
           marks : [{ midi, tone: 'rh' | 'lh' | 'ok' | 'bad' | 'dim', text, badge (texte dans une pastille) }],
           names : 'white' (nom sur chaque touche blanche) | 'c' (seulement les do) | rien,
           arcs : [{ from, to, text, tone }] flèches courbes au-dessus des touches,
           middle : vrai pour signaler le do central au-dessus du clavier,
           label : texte lu par les lecteurs d'écran } */
  F.keyboard = function (o) {
    const W = 28;
    const H = 108;
    const BW = 17;
    const BH = 66;
    const marks = {};
    (o.marks || []).forEach(m => { marks[m.midi] = m; });
    const whites = [];
    for (let m = o.from; m <= o.to; m++) if (!DM.isBlack(m)) whites.push(m);
    const xOf = {};
    whites.forEach((m, i) => { xOf[m] = i * W; });
    const blacks = [];
    for (let m = o.from; m <= o.to; m++) {
      if (DM.isBlack(m) && xOf[m - 1] != null && xOf[m + 1] != null) blacks.push(m);
    }
    const centre = m => (DM.isBlack(m) ? xOf[m - 1] + W : xOf[m] + W / 2);
    const middle = !!o.middle && xOf[60] != null;          // un repère « do central » au-dessus du clavier
    const tall = middle || (o.marks || []).some(m => DM.isBlack(m.midi) && m.text && !m.badge);
    const arcs = o.arcs || [];
    const top = (arcs.length ? 40 : 0) + (tall ? 24 : 0) + 2;
    const width = whites.length * W;
    let s = '';

    whites.forEach(m => {
      const k = marks[m];
      s += '<rect x="' + (xOf[m] + 0.75) + '" y="' + top + '" width="' + (W - 1.5) + '" height="' + H + '" rx="3" fill="' +
        (k ? SOFT[k.tone || 'rh'] : '#efece4') + '"/>';
      const name = o.names === 'white' || (o.names === 'c' && DM.pc(m) === 0);
      if (k && k.text && k.badge) {
        s += '<circle cx="' + (xOf[m] + W / 2) + '" cy="' + (top + H - 20) + '" r="10.5" style="fill:' + TONE[k.tone || 'rh'] + '"/>' +
          '<text x="' + (xOf[m] + W / 2) + '" y="' + (top + H - 15.5) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#10131a">' + esc(k.text) + '</text>';
      } else if (k && k.text) {
        s += '<text x="' + (xOf[m] + W / 2) + '" y="' + (top + H - 12) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="#10131a">' + esc(k.text) + '</text>';
      } else if (name) {
        s += '<text x="' + (xOf[m] + W / 2) + '" y="' + (top + H - 10) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="#5d6472">' +
          esc(DM.noteName(m)) + '</text>';
      }
    });
    blacks.forEach(m => {
      const k = marks[m];
      const x = centre(m) - BW / 2;
      s += '<rect x="' + num(x) + '" y="' + top + '" width="' + BW + '" height="' + BH + '" rx="2.5" ' +
        (k ? 'style="fill:' + TONE[k.tone || 'rh'] + '"' : 'fill="#14171d"') + '/>';
      if (k && k.text && k.badge) {
        s += '<text x="' + num(centre(m)) + '" y="' + (top + BH - 9) + '" text-anchor="middle" font-size="12.5" font-weight="700" fill="#10131a">' + esc(k.text) + '</text>';
      } else if (k && k.text) {
        s += '<text x="' + num(centre(m)) + '" y="' + (top - 8) + '" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:' + TONE[k.tone || 'rh'] + '">' + esc(k.text) + '</text>';
      }
    });
    if (middle) {
      const x = xOf[60] + W / 2;
      const tx = Math.max(30, Math.min(width - 30, x));
      s += '<text x="' + num(tx) + '" y="' + (top - 11) + '" text-anchor="middle" font-size="11" font-weight="600" fill="#9aa3b5">do central</text>' +
        '<path d="M' + num(x - 4) + ' ' + (top - 7) + ' L' + num(x + 4) + ' ' + (top - 7) + ' L' + num(x) + ' ' + (top - 1.5) + ' Z" fill="#9aa3b5"/>';
    }
    // Un petit pont fléché d'une touche à l'autre, avec son texte au-dessus.
    arcs.forEach(a => {
      const x1 = centre(a.from);
      const x2 = centre(a.to);
      const y = top - (tall ? 26 : 5);
      const col = TONE[a.tone || 'rh'];
      s += '<path d="M' + num(x1) + ' ' + y + ' C' + num(x1) + ' ' + (y - 15) + ' ' + num(x2) + ' ' + (y - 15) + ' ' + num(x2) + ' ' + (y - 4) +
        '" fill="none" stroke-width="2" stroke-linecap="round" style="stroke:' + col + '"/>' +
        '<path d="M' + num(x2 - 4.5) + ' ' + (y - 6) + ' L' + num(x2 + 4.5) + ' ' + (y - 6) + ' L' + num(x2) + ' ' + (y + 1) + ' Z" style="fill:' + col + '"/>';
      if (a.text) {
        s += '<text x="' + num((x1 + x2) / 2) + '" y="' + (y - 17) + '" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:' + col + '">' + esc(a.text) + '</text>';
      }
    });
    return '<svg class="fig fig-kb" viewBox="0 0 ' + width + ' ' + (top + H + 2) + '" style="max-width:' + Math.round(width * 1.35) + 'px" role="img" aria-label="' +
      esc(o.label || 'Clavier') + '">' + s + '</svg>';
  };

  /* ---------- Les deux mains vues de dessus, avec les numéros des doigts ----------
     o : { which: 'both' | 'L' | 'R', highlight: { L: doigt, R: doigt }, numbers: faux pour les cacher } */
  F.hands = function (o) {
    o = o || {};
    const which = o.which || 'both';
    const hi = o.highlight || {};
    const FINGERS = [                       // main droite : x de la base, longueur, inclinaison
      { n: 2, x: -27, len: 66, a: -7 },
      { n: 3, x: -9, len: 74, a: -2 },
      { n: 4, x: 9, len: 68, a: 4 },
      { n: 5, x: 27, len: 52, a: 11 }
    ];
    const hand = (side, cx) => {
      const k = side === 'R' ? 1 : -1;
      const tone = side === 'R' ? 'rh' : 'lh';
      const fill = n => (hi[side] === n ? 'style="fill:' + TONE[tone] + '"' : 'fill="#3a4354"');
      let s = '<g transform="translate(' + cx + ' 96)">';
      const tips = [];
      FINGERS.forEach(f => {
        const a = f.a * k;
        s += '<rect x="-8.5" y="' + (-f.len) + '" width="17" height="' + (f.len + 14) + '" rx="8.5" transform="translate(' + (f.x * k) + ' 4) rotate(' + a + ')" ' + fill(f.n) + '/>';
        const r = a * Math.PI / 180;
        tips.push({ n: f.n, x: f.x * k + Math.sin(r) * (f.len - 11), y: 4 - Math.cos(r) * (f.len - 11) });
      });
      const ta = -52 * k;
      s += '<rect x="-9.5" y="-48" width="19" height="62" rx="9.5" transform="translate(' + (-34 * k) + ' 52) rotate(' + ta + ')" ' + fill(1) + '/>';
      const tr = ta * Math.PI / 180;
      tips.push({ n: 1, x: -34 * k + Math.sin(tr) * 37, y: 52 - Math.cos(tr) * 37 });
      s += '<path d="M-40 6 Q-42 -2 -34 -2 L34 -2 Q42 -2 40 6 L36 70 Q34 86 18 86 L-18 86 Q-34 86 -36 70 Z" fill="#3a4354"/>';
      if (o.numbers !== false) {
        tips.forEach(t => {
          const on = hi[side] === t.n;
          s += '<circle cx="' + num(t.x) + '" cy="' + num(t.y) + '" r="9.5" fill="' + (on ? '#10131a' : '#eef0f4') + '"/>' +
            '<text x="' + num(t.x) + '" y="' + num(t.y + 4.4) + '" text-anchor="middle" font-size="12.5" font-weight="700" ' +
            (on ? 'style="fill:' + TONE[tone] + '"' : 'fill="#10131a"') + '>' + t.n + '</text>';
        });
      }
      s += '<text x="0" y="112" text-anchor="middle" font-size="13" font-weight="600" style="fill:' + TONE[tone] + '">' +
        (side === 'R' ? 'Main droite' : 'Main gauche') + '</text></g>';
      return s;
    };
    const both = which === 'both';
    const width = both ? 340 : 170;
    const body = both ? hand('L', 85) + hand('R', 255) : hand(which, 85);
    return '<svg class="fig fig-hands" viewBox="0 0 ' + width + ' 218" style="max-width:' + (both ? 440 : 220) + 'px" role="img" aria-label="' +
      (both ? 'Les deux mains avec les numéros des doigts' : 'Une main avec les numéros des doigts') + '">' + body + '</svg>';
  };

  /* ---------- La main vue de côté ----------
     kind : 'good' (arrondie, poignet aligné) | 'flat' (doigts à plat) | 'low' (poignet cassé) | 'high' (poignet trop haut) */
  F.handShape = function (kind) {
    const SHAPE = {
      good: 'M-6 56 L72 56 L118 49 Q148 50 141 82',
      flat: 'M-6 70 L72 70 L116 72 L170 83',
      low: 'M-6 78 L60 96 L112 60 Q144 54 141 82',
      high: 'M-6 44 L64 24 L112 44 Q142 54 139 82',
      // Gros plan sur un doigt : la dernière phalange tient ferme, ou se creuse sous l'appui.
      tip: 'M-6 28 L46 28 L98 40 L128 58 L133 81',
      dent: 'M-6 28 L46 28 L98 40 L134 73 L168 80'
    };
    const LABEL = {
      good: 'Main arrondie, poignet dans le prolongement du bras', flat: 'Doigts à plat', low: 'Poignet trop bas', high: 'Poignet trop haut',
      tip: 'Le bout du doigt sur la touche, dernière phalange ferme', dent: 'La dernière phalange se creuse'
    };
    const good = kind === 'good' || kind === 'tip';
    const close = kind === 'tip' || kind === 'dent';
    const mark = good
      ? '<circle cx="24" cy="22" r="13" style="fill:var(--ok)"/><path d="M17.5 22.5l4.5 4.5 8.500-9.500" fill="none" stroke="#10131a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<circle cx="24" cy="22" r="13" style="fill:var(--bad)"/><path d="M18.500 16.500l11 11M29.500 16.500l-11 11" fill="none" stroke="#10131a" stroke-width="2.6" stroke-linecap="round"/>';
    const keyX = close ? 62 : 100;
    return '<svg class="fig fig-shape" viewBox="0 0 200 122" role="img" aria-label="' + LABEL[kind] + '">' +
      (kind === 'good' ? '<path d="M0 56 L122 56" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" stroke-dasharray="4 5" transform="translate(0 -17)"/>' : '') +
      '<rect x="' + keyX + '" y="90" width="' + (200 - keyX) + '" height="15" rx="2.5" fill="#efece4"/>' +
      '<rect x="' + keyX + '" y="105" width="' + (200 - keyX) + '" height="9" fill="#2a3140"/>' +
      '<path d="' + SHAPE[kind] + '" fill="none" stroke="' + (good ? '#d6dbe6' : '#9aa3b5') + '" stroke-width="' + (close ? 19 : 15) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
      // En gros plan : un point à l'endroit où le doigt touche la touche.
      (kind === 'tip' ? '<circle cx="134" cy="89" r="3.2" style="fill:var(--rh)"/>' : '') +
      mark + '</svg>';
  };

  /* ---------- La posture, vue de côté, avec quatre repères numérotés ---------- */
  F.posture = function () {
    const body = 'stroke="#d6dbe6" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"';
    const dot = (n, x, y) => '<circle cx="' + x + '" cy="' + y + '" r="11" style="fill:var(--rh)"/>' +
      '<text x="' + x + '" y="' + (y + 4.500) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#10131a">' + n + '</text>';
    return '<svg class="fig fig-posture" viewBox="0 0 340 236" style="max-width:430px" role="img" aria-label="Posture au piano, vue de côté">' +
      '<path d="M10 222 H330" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>' +
      // le piano : clavier, meuble, pupitre et écran
      '<rect x="196" y="121" width="112" height="20" rx="3" fill="#2a3140"/>' +
      '<rect x="196" y="117" width="62" height="7" rx="2" fill="#efece4"/>' +
      '<path d="M214 141 V222 M296 141 V222" stroke="#2a3140" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M272 121 L286 66" stroke="#3a4354" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="262" y="52" width="44" height="60" rx="5" transform="rotate(14 284 82)" fill="#1f2430" stroke="#4a5468" stroke-width="2"/>' +
      // le siège
      '<rect x="62" y="140" width="76" height="11" rx="4" fill="#3a4354"/>' +
      '<path d="M74 151 V222 M126 151 V222" stroke="#3a4354" stroke-width="6" stroke-linecap="round"/>' +
      // le pianiste
      '<path d="M118 136 L176 138 L180 214 L206 216" ' + body + '/>' +
      '<path d="M118 134 L126 70" ' + body + '/>' +
      '<circle cx="131" cy="42" r="17" fill="#d6dbe6"/>' +
      '<path d="M126 74 L140 118 L206 116" ' + body + '/>' +
      '<path d="M140 104 H216" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" stroke-dasharray="4 5"/>' +
      dot(1, 96, 84) + dot(2, 172, 92) + dot(3, 100, 172) + dot(4, 238, 200) +
      '</svg>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
