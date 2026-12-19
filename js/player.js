/* Deux Mains — le lecteur : une section, une étape, et le déroulé « place tes mains, joue, fais le point ».
   Deux façons de travailler :
     - l'app entend le piano (MIDI, ou touches de l'écran) : elle attend, compte les erreurs et valide ;
     - sans écoute : on joue sur son vrai piano en suivant l'écran, et c'est soi-même qui juge. */
(function () {
  'use strict';
  const DM = window.DM;
  const store = DM.store;
  const input = DM.input;
  const audio = DM.audio;
  const ui = DM.ui;
  const P = DM.progress;
  const H = DM.hands;
  const $ = ui.$;
  const esc = ui.esc;
  const ic = ui.ic;
  const app = ui.app;

  const HINT = {
    wait: {
      R: "Main droite seule. Prends ton temps : la partition t'attend.",
      L: "Main gauche seule. Prends ton temps : la partition t'attend.",
      B0: 'Les deux mains, sans tempo. Les notes alignées se posent ensemble.'
    },
    tempo: {
      DR: "Main droite en rythme. L'app joue la main gauche : écoute-la en jouant.",
      DL: "Main gauche en rythme. L'app joue la main droite : écoute-la en jouant.",
      B1: 'Les deux mains en rythme, à la moitié du tempo. Continue même si tu accroches.',
      B2: 'Même chose, un cran plus vite.',
      B3: 'Au tempo réel du morceau.'
    },
    follow: {
      R: 'Main droite seule, lentement. Joue sur ton piano en suivant les touches qui s\'allument.',
      L: 'Main gauche seule, lentement. Joue sur ton piano en suivant les touches qui s\'allument.',
      DR: "Main droite seule : l'app joue la main gauche. Écoute comment les deux s'emboîtent.",
      DL: "Main gauche seule : l'app joue la main droite. Écoute comment les deux s'emboîtent.",
      B1: "Les deux mains, à la moitié du tempo. Si tu accroches, ne t'arrête pas : rattrape le temps suivant.",
      B2: 'Les deux mains, un cran plus vite.',
      B3: 'Les deux mains, au tempo réel.'
    }
  };

  const S = {
    piece: null, sections: [], section: null, path: [], heard: false, stepIdx: 0, speed: 1,
    session: null, phase: '', listening: false, loop: false, result: null,
    feedback: {}, renderer: null, staff: null, observer: null,
    hands: { R: [], L: [] }, shown: null, shifts: [],
    back: null, block: '', coachHidden: false,
    raf: 0, last: 0, lastNote: 0, loopTimer: 0, toastTimer: 0
  };

  const step = () => S.path[S.stepIdx];
  const isOn = name => store.setting(name, 'on') === 'on';
  const pct = v => Math.round(v * 100);
  const handsOf = h => (h === 'B' ? ['R', 'L'] : [h]);

  /* ---------- Où on en est dans le morceau ---------- */

  function sectionOpen(sec) {
    const pr = P.section(S.piece, S.sections, sec, S.path);
    return pr.done < pr.total;
  }

  // Première étape pas encore validée de la section courante (la dernière, si tout est fait).
  function pickStep() {
    const a = P.avail(S.piece, S.section, S.path);
    let first = -1;
    let last = -1;
    for (let i = 0; i < S.path.length; i++) {
      if (!a[i]) continue;
      if (first < 0) first = i;
      if (!P.counts(S.piece, S.sections, S.section, S.path[i])) continue;
      const e = store.step(S.piece.id, S.section.key, S.path[i].key);
      if (!(e && e.ok)) return i;
      last = i;
    }
    return last >= 0 ? last : Math.max(0, first);
  }

  function nextTarget() {
    const a = P.avail(S.piece, S.section, S.path);
    for (let i = S.stepIdx + 1; i < S.path.length; i++) if (a[i]) return { step: i };
    const k = S.sections.indexOf(S.section);
    if (k + 1 < S.sections.length) return { section: S.sections[k + 1] };
    return null;
  }

  const defaultSpeed = () => step().speed || 1;

  /* ---------- Ouverture ---------- */

  // opts : { section, step (clé d'étape), back (fonction de retour), block (bloc de la séance du jour) }
  function open(id, opts) {
    const p = DM.pieces.get(id);
    if (!p) return;
    opts = opts || {};
    audio.unlock();
    // On quitte d'abord l'écran en cours (y compris un lecteur déjà ouvert), puis on prépare le nouveau.
    ui.show('player', '', { leave: stop, refresh: onSettings });
    S.piece = p;
    S.back = opts.back || null;
    S.block = opts.block || '';
    S.played = 0;                    // secondes passées à jouer ce morceau depuis son ouverture
    S.heard = P.heard();
    S.path = P.path();
    S.sections = DM.sectionsFor(p);
    S.hands = { R: H.positions(p, 'R'), L: H.positions(p, 'L') };
    S.loop = false;

    const find = key => S.sections.find(s => s.key === key);
    const saved = find(store.setting('sec:' + p.id, ''));
    S.section = find(opts.section) ||
      (saved && sectionOpen(saved) ? saved : S.sections.find(sectionOpen) || saved || S.sections[0]);
    const wanted = opts.step ? S.path.findIndex(st => st.key === opts.step) : -1;
    S.stepIdx = wanted >= 0 && P.avail(p, S.section, S.path)[wanted] ? wanted : pickStep();
    S.speed = defaultSpeed();
    render();
    prepare();
  }

  function leave() {
    if (S.back) S.back();
    else DM.home.show();
  }

  function render() {
    const p = S.piece;
    const sectionSelect = S.sections.length > 1
      ? '<select class="sel" data-act="section" aria-label="Section du morceau">' +
        S.sections.map(s => '<option value="' + esc(s.key) + '"' + (s === S.section ? ' selected' : '') + '>' + esc(s.label) + '</option>').join('') +
        '</select>'
      : '';
    const view = store.setting('view', 'roll');
    const viewSeg = DM.StaffView
      ? '<div class="seg mini" role="group" aria-label="Affichage">' +
        [['roll', 'Clavier'], ['staff', 'Partition']].map(o =>
          '<label><input type="radio" name="pview" value="' + o[0] + '" data-act="view"' + (o[0] === view ? ' checked' : '') + '><span>' + o[1] + '</span></label>'
        ).join('') + '</div>'
      : '';
    const sub = p.imported ? 'Fichier MIDI' : p.kind === 'piece' ? p.composer : p.short;
    app.innerHTML =
      '<div class="screen player">' +
        '<header class="pbar">' +
          '<button class="ibtn" data-act="back" aria-label="Retour">' + ic('back') + '</button>' +
          '<div class="ptitle"><strong>' + esc(p.title) + '</strong><span>' + esc(sub) + '</span></div>' +
          sectionSelect +
          '<span class="grow"></span>' +
          viewSeg +
          ui.midiPill() +
          '<button class="ibtn" data-act="settings" aria-label="Réglages">' + ic('sliders') + '</button>' +
        '</header>' +
        '<nav class="path" aria-label="Parcours de la section"></nav>' +
        '<div class="stage">' +
          '<canvas></canvas>' +
          '<div class="coach"></div>' +
          '<div class="overlay" hidden></div>' +
          '<div class="toast" hidden></div>' +
        '</div>' +
        '<footer class="ctl">' +
          '<button class="btn" data-act="listen"></button>' +
          '<button class="btn" data-act="restart">' + ic('restart') + '<span>Recommencer</span></button>' +
          '<label class="chk"><input type="checkbox" data-act="loop"><span>En boucle</span></label>' +
          '<div class="tempo" hidden><span>Tempo</span>' +
            '<input type="range" data-act="tempo" min="30" max="120" step="5" aria-label="Tempo, en pourcentage du tempo réel">' +
            '<output></output></div>' +
          '<span class="grow"></span>' +
          '<label class="chk opt" data-opt="click" hidden><input type="checkbox" data-act="click"><span>Métronome</span></label>' +
          '<label class="chk opt" data-opt="guide" hidden><input type="checkbox" data-act="guide"><span>Son guide</span></label>' +
          '<div class="legend"><i class="dot l"></i>Main gauche<i class="dot r"></i>Main droite</div>' +
        '</footer>' +
      '</div>';

    const canvas = $('canvas', app);
    S.renderer = new DM.Renderer(canvas);
    S.renderer.setRange(p.lo, p.hi);
    S.renderer.resize();
    S.staff = DM.StaffView ? new DM.StaffView(p) : null;
    bindCanvas(canvas);
    if (window.ResizeObserver) {
      S.observer = new ResizeObserver(() => { if (S.renderer) S.renderer.resize(); });
      S.observer.observe(canvas.parentNode);
    }
    S.last = 0;
    S.coachHidden = false;
    cancelAnimationFrame(S.raf);
    S.raf = requestAnimationFrame(frame);
  }

  // Appelé quand on quitte le lecteur.
  function stop() {
    cancelAnimationFrame(S.raf);
    clearTimeout(S.loopTimer);
    clearTimeout(S.toastTimer);
    if (S.observer) S.observer.disconnect();
    S.observer = null;
    S.renderer = null;
    S.staff = null;
    S.session = null;
    S.piece = null;
    S.result = null;
    S.phase = '';
    S.listening = false;
    store.flush();
  }

  // Un réglage a changé pendant que le lecteur est ouvert.
  function onSettings() {
    if (!S.piece) return;
    if (syncMode()) return;
    if (S.session) {
      S.session.click = isOn('click');
      S.session.guide = isOn('guide');
    }
    setShown();
    chrome();
  }

  // Le piano vient d'être branché ou débranché (ou on a changé de façon de jouer) : le parcours n'est plus le même.
  function syncMode() {
    if (!S.piece) return false;
    const heard = P.heard();
    if (heard === S.heard) return false;
    const key = step().key;
    S.heard = heard;
    S.path = P.path();
    const i = S.path.findIndex(st => st.key === key);
    S.stepIdx = i >= 0 ? i : pickStep();
    S.speed = defaultSpeed();
    prepare();
    return true;
  }

  // Les touches dessinées se jouent au doigt ou à la souris.
  function bindCanvas(canvas) {
    const pointers = {};
    const keyAt = e => {
      const r = canvas.getBoundingClientRect();
      return S.renderer ? S.renderer.keyAt(e.clientX - r.left, e.clientY - r.top) : null;
    };
    const release = e => {
      if (!(e.pointerId in pointers)) return;
      input.noteOff(pointers[e.pointerId], 'touch');
      delete pointers[e.pointerId];
    };
    canvas.addEventListener('pointerdown', e => {
      const m = keyAt(e);
      if (m == null) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointeur déjà relâché */ }
      pointers[e.pointerId] = m;
      input.noteOn(m, 90, 'touch');
    });
    canvas.addEventListener('pointermove', e => {
      if (!(e.pointerId in pointers)) return;
      const m = keyAt(e);
      if (m === pointers[e.pointerId]) return;
      input.noteOff(pointers[e.pointerId], 'touch');
      if (m == null) { delete pointers[e.pointerId]; return; }
      pointers[e.pointerId] = m;
      input.noteOn(m, 90, 'touch');
    });
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  function overlay(html) {
    const el = $('.overlay', app);
    if (!el) return;
    el.innerHTML = html || '';
    el.hidden = !html;
  }

  function toast(msg) {
    const el = $('.toast', app);
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => { el.hidden = true; }, 1800);
  }

  /* ---------- Une étape : préparer, lancer, finir ---------- */

  // Quelles mains montrer sur le clavier, et quels déplacements annoncer.
  function setShown() {
    const s = S.session;
    S.shown = null;
    S.shifts = [];
    if (!s) return;
    const show = isOn('handsOn');
    if (show) S.shown = {};
    handsOf(s.hands).forEach(h => {
      if (show) S.shown[h] = S.hands[h];
      H.shifts(S.hands[h], h, S.section.from, S.section.to, S.piece.beatsPerBar).forEach(x => {
        x.hand = h;
        S.shifts.push(x);
      });
    });
  }

  // Prépare (ou relance) l'étape courante sur la section courante.
  function prepare(opts) {
    if (!S.piece) return;
    clearTimeout(S.loopTimer);
    S.result = null;
    S.feedback = {};
    S.listening = !!(opts && opts.listen);
    const st = step();
    const mode = S.listening ? 'listen' : st.mode;
    // On écoute au tempo où l'on va jouer.
    const speed = st.mode !== 'wait' ? S.speed : S.listening ? 0.7 : 1;
    S.session = new DM.Session(S.piece, {
      hands: S.listening && st.duo ? 'B' : st.hands,      // un duo s'écoute à deux mains
      mode: mode, speed: speed, from: S.section.from, to: S.section.to,
      accompany: !!st.duo, guide: isOn('guide'), click: isOn('click')
    });
    setShown();
    // Avant de jouer en rythme, on prend le temps de placer ses mains.
    S.phase = mode === 'tempo' || mode === 'follow' ? 'armed' : 'run';
    if (S.phase === 'armed') showArmed(); else overlay('');
    chrome();
  }

  function begin() {
    if (S.phase !== 'armed') return;
    S.phase = 'run';
    audio.unlock();
    overlay('');
  }

  // Où poser chaque main au début de la section.
  function placeLines() {
    return handsOf(step().hands).map(h => {
      const seg = H.positionAt(S.hands[h], S.section.from);
      return { hand: h, text: seg ? H.describe(seg, h, S.piece.flats) : '' };
    }).filter(l => l.text);
  }

  const SHIFT_VERB = { pouce: 'passe le pouce dessous', croise: 'enjambe le pouce', monte: 'monte', descend: 'descend' };

  function moveSummary() {
    const parts = [];
    let moving = false;
    let playing = false;
    handsOf(step().hands).forEach(h => {
      const inside = S.hands[h].filter(seg => seg.from < S.section.to - 1e-6 && seg.to > S.section.from + 1e-6);
      if (inside.length) playing = true;
      if (inside.length > 1) moving = true;
      const sh = S.shifts.filter(x => x.hand === h);
      if (!sh.length) return;
      const name = h === 'R' ? 'La main droite' : 'La main gauche';
      if (sh.length > 3) {
        parts.push(name + ' se déplace ' + sh.length + ' fois : suis les repères en pointillés.');
        return;
      }
      parts.push(name + ' ' + sh.map(x => SHIFT_VERB[x.kind === 'deplace' ? x.dir : x.kind] + ' mesure ' + x.bar).join(', puis ') + '.');
    });
    if (parts.length) return parts.join(' ');
    return playing && !moving ? 'Chaque doigt garde sa touche : la main ne se déplace pas.' : '';
  }

  // Ouvert depuis la séance du jour : dès que le bloc est fait, de quoi y revenir d'un geste.
  function seanceLine() {
    if (!S.block || !store.day()[S.block]) return '';
    return '<button class="seance" data-act="back">' + ic('check') + '<span>Bloc de la séance fait · continuer la séance</span></button>';
  }

  function showArmed() {
    const st = step();
    const lines = placeLines();
    const moves = moveSummary();
    const reminder = DM.lessons && DM.lessons.reminder ? DM.lessons.reminder() : '';
    overlay('<div class="panel ready">' +
      '<span class="kicker">' + esc(st.label + ' · ' + st.sub) + '</span>' +
      '<h2>Place tes mains</h2>' +
      (lines.length
        ? '<ul class="place">' + lines.map(l => '<li><i class="dot ' + l.hand.toLowerCase() + '"></i><span>' + esc(l.text) + '</span></li>').join('') + '</ul>'
        : '') +
      (moves ? '<p class="moves">' + esc(moves) + '</p>' : '') +
      (S.piece.gesture ? '<p class="gesture"><b>Le geste à soigner</b>' + esc(S.piece.gesture) + '</p>'
        : reminder ? '<p class="gesture"><b>Rappel</b>' + esc(reminder) + '</p>' : '') +
      '<div class="row">' +
        '<button class="btn primary" data-act="start">' + ic('play') + '<span>Démarrer</span></button>' +
        '<button class="btn" data-act="listen">' + ic('ear') + '<span>Écouter d\'abord</span></button>' +
      '</div>' +
      seanceLine() +
      '<small>' + (S.session.mode === 'follow'
        ? "Le métronome compte une mesure, puis tu joues sur ton piano en suivant l'écran."
        : 'Ou joue une note. Le métronome compte une mesure, puis c\'est à toi.') + '</small>' +
      '</div>');
  }

  function chrome() {
    const nav = $('.path', app);
    if (!nav || !S.piece) return;
    const a = P.avail(S.piece, S.section, S.path);
    nav.innerHTML = S.path.map((st, i) => {
      const e = store.step(S.piece.id, S.section.key, st.key);
      const ok = !!(e && e.ok);
      const self = ok && e.by === 'self';
      return '<button class="step' + (i === S.stepIdx ? ' cur' : '') + (ok ? ' ok' : '') + (self ? ' self' : '') + '" data-act="step" data-idx="' + i + '"' +
        (a[i] ? '' : ' disabled') + (i === S.stepIdx ? ' aria-current="step"' : '') +
        (self ? ' title="Validée par toi, sans écoute"' : '') + '>' +
        '<span class="num">' + (ok ? ic('check') : (i + 1)) + '</span>' +
        '<span class="lab"><b>' + esc(st.label) + '</b><small>' + esc(st.sub) + '</small></span></button>';
    }).join('');
    // Sur un écran étroit le parcours défile : l'étape en cours doit rester visible.
    const cur = $('.step.cur', nav);
    if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;

    const st = step();
    let coach = '<p>' + esc((HINT[st.mode] || {})[st.key] || '') + '</p>';
    if (S.listening) {
      coach = '<p>Écoute ce que cette étape doit donner' + (st.duo ? ', les deux mains ensemble' : '') + '.</p>';
    } else if (st.mode === 'wait') {
      const lines = placeLines().map(l => l.text);
      if (lines.length) coach += '<small>' + esc(lines.join(' · ')) + '</small>';
      else if (S.piece.tip) coach += '<small>' + esc(S.piece.tip) + '</small>';
    }
    $('.coach', app).innerHTML = coach;
    $('[data-act="listen"]', $('.ctl', app)).innerHTML = S.listening ? ic('stop') + '<span>Arrêter</span>' : ic('play') + '<span>Écouter</span>';
    $('[data-act="loop"]', app).checked = S.loop;

    const timed = st.mode !== 'wait';
    const tempo = $('.tempo', app);
    tempo.hidden = !timed;
    if (timed) {
      $('input', tempo).value = pct(S.speed);
      tempoLabel();
    }
    const click = $('[data-opt="click"]', app);
    click.hidden = !timed;
    $('input', click).checked = isOn('click');
    const guide = $('[data-opt="guide"]', app);
    guide.hidden = st.mode !== 'follow';
    $('input', guide).checked = isOn('guide');
    ui.updateMidiPills();
  }

  function tempoLabel(value) {
    const tempo = $('.tempo', app);
    if (!tempo || !S.piece) return;
    if (value == null) value = pct(S.speed);
    $('output', tempo).textContent = value + ' % · ' + Math.round(S.piece.bpm * value / 100) +
      (S.piece.beatUnit === 8 ? ' à la croche' : ' à la noire');
  }

  // Programme un peu à l'avance les clics du métronome et les notes que l'app joue elle-même.
  function pumpAudio(s) {
    const ev = s.audioEvents(0.15 * s.bps);
    ev.clicks.forEach(c => audio.click((c.beat - s.t) / s.bps, c.accent, c.soft));
    // « guide » : l'app double la main qu'on travaille, en retrait.
    ev.notes.forEach(n => audio.playNote(n.midi, (n.start - s.t) / s.bps, n.dur / s.bps, n.guide ? 0.4 : 0.75));
  }

  function frame(ts) {
    cancelAnimationFrame(S.raf);
    S.raf = requestAnimationFrame(frame);
    const dt = S.last ? DM.clamp((ts - S.last) / 1000, 0, 0.1) : 0;
    S.last = ts;
    const s = S.session;
    if (s && !s.done && S.phase === 'run') {
      s.tick(dt);
      if (s.mode !== 'listen') S.played += dt;
      if (s.timed) {
        pumpAudio(s);
        store.addPractice(dt);          // sans écoute, c'est le temps passé à jouer qui compte
      }
      if (s.done) finish();
    }
    // Le conseil s'efface dès qu'on joue, pour laisser voir les notes qui arrivent.
    const hide = !s || S.phase !== 'run' ||
      (s.mode !== 'listen' && (s.mode === 'wait' ? s.stats.hit > 0 : s.t > s.from - 0.25));
    if (hide !== S.coachHidden) {
      S.coachHidden = hide;
      const coach = $('.coach', app);
      if (coach) coach.classList.toggle('away', hide);
    }
    if (S.renderer) {
      S.renderer.draw({
        piece: S.piece,
        session: S.session,
        feedback: S.feedback,
        labels: store.setting('labels', 'fingers'),
        running: S.phase === 'run',
        staff: S.staff && store.setting('view', 'roll') === 'staff' ? S.staff : null,
        hands: S.shown,
        shifts: S.shifts
      });
    }
  }

  function finish() {
    const s = S.session;
    if (s.mode === 'listen') { prepare(); return; }
    const st = step();

    if (s.mode === 'follow') {
      played(false);
      if (S.loop) {
        toast('On recommence');
        S.loopTimer = setTimeout(() => { prepare(); begin(); }, 900);
        return;
      }
      S.phase = 'rate';
      showRate();
      return;
    }

    const r = s.result();
    // Une étape en rythme ne compte que jouée au moins à son tempo.
    const ok = r.validated && (st.mode !== 'tempo' || s.speed >= st.speed - 1e-6);
    store.record(S.piece.id, S.section.key, st.key, r.score, ok, input.connected() ? 'midi' : 'screen');
    played(ok);
    chrome();
    if (S.loop) {
      toast(pct(r.score) + ' % · on recommence');
      S.loopTimer = setTimeout(() => { prepare(); begin(); }, 1400);
      return;
    }
    S.phase = 'result';
    showResult(r, ok);
  }

  // Ce qui vient d'être joué compte pour la séance du jour (voir course.js).
  function played(validated) {
    if (DM.course) DM.course.played(S.piece.id, { validated: validated, seconds: S.played });
  }

  /* ---------- Sans écoute : c'est toi qui juges ---------- */

  function showRate() {
    overlay('<div class="panel rate">' +
      '<h2>Alors, c\'était comment ?</h2>' +
      "<p class=\"sub\">L'app ne t'entend pas : c'est toi qui juges.</p>" +
      '<div class="rate-row">' +
        '<button class="rbtn again" data-act="rate" data-v="again"><b>À refaire</b><small>trop d\'accrocs</small></button>' +
        '<button class="rbtn almost" data-act="rate" data-v="almost"><b>Presque</b><small>un ou deux accrocs</small></button>' +
        '<button class="rbtn good" data-act="rate" data-v="good"><b>Réussi</b><small>fluide, sans m\'arrêter</small></button>' +
      '</div>' +
      '<small>Réussi : les bonnes notes, les bons doigts, sans t\'arrêter.</small>' +
      '</div>');
  }

  function rate(v) {
    if (S.phase !== 'rate') return;
    const st = step();
    const s = S.session;
    const id = S.piece.id;
    const sec = S.section.key;
    if (v === 'good') {
      if (s.speed >= st.speed - 1e-6) {
        store.record(id, sec, st.key, 1, true, 'self');
        played(true);
        const next = nextTarget();
        if (!next) { chrome(); showDone(); return; }
        goNext();
        toast(next.section ? 'Section validée · ' + next.section.label.toLowerCase() : 'Étape validée');
        return;
      }
      // Réussi, mais en dessous du tempo de l'étape : on remonte d'un cran.
      store.record(id, sec, st.key, 0.8, false, 'self');
      S.speed = Math.min(st.speed, Math.round((S.speed + 0.1) * 20) / 20);
      prepare();
      toast('Bien ! On remonte le tempo à ' + pct(S.speed) + ' %');
      return;
    }
    if (v === 'almost') {
      store.record(id, sec, st.key, 0.7, false, 'self');
      prepare();
      toast('Encore une fois, au même tempo');
      return;
    }
    store.record(id, sec, st.key, 0.4, false, 'self');
    S.speed = Math.max(0.3, Math.round((S.speed - 0.1) * 20) / 20);
    prepare();
    toast('On ralentit : ' + pct(S.speed) + ' %');
  }

  function showDone() {
    S.phase = 'done';
    overlay('<div class="panel result ok">' +
      '<span class="badge">' + ic('check') + '</span>' +
      '<h2>Tu as fait le tour</h2>' +
      '<p class="sub">Toutes les étapes de « ' + esc(S.piece.title) + ' » sont derrière toi. Rejoue-le de temps en temps pour le garder dans les doigts.</p>' +
      '<div class="row"><button class="btn primary" data-act="back"><span>' + (S.block ? 'Continuer la séance' : 'Terminer') + '</span></button>' +
      '<button class="btn" data-act="restart"><span>Rejouer</span></button></div>' +
      '</div>');
  }

  /* ---------- Avec écoute : l'app compte ---------- */

  function showResult(r, ok) {
    S.result = r;
    const st = step();
    const next = nextTarget();
    const slow = !ok && r.validated;          // bien joué, mais en dessous du tempo de l'étape
    const title = slow ? 'Juste, mais au ralenti' : !ok ? 'Encore un essai' : (r.wrong === 0 && r.missed === 0) ? 'Sans faute' : 'Étape validée';
    const bits = [r.wrong === 0 ? 'aucune fausse note' : r.wrong === 1 ? '1 fausse note' : r.wrong + ' fausses notes'];
    if (r.mode === 'tempo') bits.push(r.missed === 0 ? 'aucune note manquée' : r.missed === 1 ? '1 note manquée' : r.missed + ' notes manquées');
    const need = pct(DM.PASS[r.mode]);
    let advice = '';
    if (slow) advice = 'Remonte le tempo à ' + pct(st.speed) + " % pour valider l'étape.";
    else if (!ok && r.mode === 'wait') advice = 'Vise ' + need + ' % pour valider cette étape.';
    else if (!ok) advice = 'Vise ' + need + " %. Si ça accroche, reviens un instant à l'étape précédente.";
    else if (!next) advice = 'Tu as fait le tour de ce morceau.';
    const nextLabel = !next ? 'Terminer' : next.section ? 'Section suivante' : 'Étape suivante';
    overlay('<div class="panel result ' + (ok ? 'ok' : 'ko') + '">' +
      '<span class="badge">' + ic(ok ? 'check' : 'restart') + '</span>' +
      '<h2>' + title + '</h2>' +
      '<p class="big"><strong>' + pct(r.score) + ' %</strong> de précision</p>' +
      '<p class="sub">' + bits.join(' · ') + '</p>' +
      (advice ? '<p class="advice">' + esc(advice) + '</p>' : '') +
      '<div class="row">' + (ok
        ? '<button class="btn primary" data-act="next"><span>' + nextLabel + '</span></button><button class="btn" data-act="restart"><span>Recommencer</span></button>'
        : '<button class="btn primary" data-act="restart"><span>Recommencer</span></button><button class="btn" data-act="next"><span>Passer à la suite</span></button>') +
      '</div>' +
      seanceLine() +
      (input.connected() ? '<small>Depuis le piano : la touche la plus grave recommence, la plus aiguë continue.</small>' : '') +
      '</div>');
  }

  function goNext() {
    const next = nextTarget();
    if (!next) { leave(); return; }
    if (next.section) {
      S.section = next.section;
      store.setSetting('sec:' + S.piece.id, next.section.key);
      const sel = $('[data-act="section"]', app);
      if (sel) sel.value = next.section.key;
      S.stepIdx = pickStep();
    } else {
      S.stepIdx = next.step;
    }
    S.speed = defaultSpeed();
    prepare();
  }

  /* ---------- Ce que le piano déclenche ---------- */

  input.on((type, midi, vel, src) => {
    if (!S.piece || !S.session) return;
    if (type === 'off') {
      delete S.feedback[midi];
      S.session.noteOff(midi);
      return;
    }
    // Quand rien ne fait avancer le temps (la partition attend), on compte les intervalles entre deux notes.
    const now = performance.now();
    if (!S.session.timed && S.lastNote && now - S.lastNote < 30000) store.addPractice((now - S.lastNote) / 1000);
    S.lastNote = now;

    // Mains sur le piano : les deux touches extrêmes pilotent la suite sans toucher l'écran.
    if (S.phase === 'result' && src === 'midi' && (midi === DM.PIANO_LO || midi === DM.PIANO_HI)) {
      if (midi === DM.PIANO_LO) prepare(); else goNext();
      return;
    }
    if (S.phase === 'armed') {
      begin();
      S.feedback[midi] = 'free';
      return;
    }
    if (S.phase !== 'run') return;
    S.feedback[midi] = S.session.noteOn(midi);
  });

  input.onStatus(() => { if (ui.screen() === 'player') syncMode(); });

  /* ---------- Boutons et raccourcis ---------- */

  ui.on('back', leave);
  ui.on('listen', () => prepare(S.listening ? null : { listen: true }));
  ui.on('restart', () => prepare());
  ui.on('start', begin);
  ui.on('next', goNext);
  ui.on('rate', el => rate(el.dataset.v));
  ui.on('step', el => {
    S.stepIdx = +el.dataset.idx;
    S.speed = defaultSpeed();
    prepare();
  });

  ui.onChange('section', el => {
    S.section = S.sections.find(s => s.key === el.value) || S.sections[0];
    store.setSetting('sec:' + S.piece.id, S.section.key);
    S.stepIdx = pickStep();
    S.speed = defaultSpeed();
    prepare();
    el.blur();
  });
  ui.onChange('loop', el => { S.loop = el.checked; });
  ui.onChange('tempo', el => {
    S.speed = el.value / 100;
    prepare();
  });
  ui.onInput('tempo', el => tempoLabel(+el.value));
  ui.onChange('click', el => {
    store.setSetting('click', el.checked ? 'on' : 'off');
    if (S.session) S.session.click = el.checked;
  });
  ui.onChange('guide', el => {
    store.setSetting('guide', el.checked ? 'on' : 'off');
    if (S.session) S.session.guide = el.checked;
  });
  ui.onChange('view', el => { store.setSetting('view', el.value); });

  window.addEventListener('keydown', e => {
    if (ui.screen() !== 'player' || ui.dialogOpen() || !S.piece) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (S.phase === 'armed') begin(); else prepare();
    } else if (e.key === 'Enter' && S.phase === 'result') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'Escape') {
      leave();
    }
  });

  DM.player = { state: S, open: open, prepare: prepare, begin: begin, rate: rate, frame: frame };
})();
