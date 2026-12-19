/* Deux Mains — interface : bibliothèque, lecteur, dialogues. */
(function () {
  'use strict';
  const DM = window.DM;
  const store = DM.store;
  const input = DM.input;
  const audio = DM.audio;
  const app = document.getElementById('app');
  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = DM.escape;

  const ICON = {
    back: '<path d="M15 6l-6 6 6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>',
    restart: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  const ic = name => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICON[name] + '</svg>';

  // iPhone ou iPad (l'iPad récent se présente comme un Mac, mais avec un écran tactile).
  const APPLE_MOBILE = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const LEVEL = ['', 'Facile', 'Intermédiaire', 'Avancé'];
  const HINT = {
    R: "Main droite seule. Prends ton temps : la partition t'attend.",
    L: "Main gauche seule. Prends ton temps : la partition t'attend.",
    B0: 'Les deux mains, sans tempo. Les notes alignées se posent ensemble.',
    B1: 'Les deux mains en rythme, à la moitié du tempo. Continue même si tu accroches.',
    B2: 'Même chose, un cran plus vite.',
    B3: 'Au tempo réel du morceau.'
  };

  const S = {
    pieces: [], piece: null, sections: [], section: null, stepIdx: 0, speed: 1,
    session: null, armed: false, listening: false, loop: false, result: null,
    feedback: {}, renderer: null, observer: null, dialog: null, avail: {},
    raf: 0, last: 0, lastNote: 0, loopTimer: 0, toastTimer: 0
  };

  function loadPieces() {
    S.pieces = DM.LIBRARY.concat(store.data().imported.map(p => DM.finalizePiece(p)));
    S.avail = {};
  }

  /* ---------- Parcours et progression ---------- */

  // Quelles étapes du parcours ont un sens pour cette section (une main peut ne rien y jouer).
  function avail(piece, sec) {
    const key = piece.id + '|' + sec.key;
    if (!S.avail[key]) {
      let r = false;
      let l = false;
      piece.notes.forEach(n => {
        if (n.start < sec.from - 1e-6 || n.start >= sec.to - 1e-6) return;
        if (n.hand === 'R') r = true; else l = true;
      });
      S.avail[key] = DM.PATH.map(st => (
        st.hands === 'R' ? r : st.hands === 'L' ? l : st.mode === 'wait' ? (r && l) : (r || l)
      ));
    }
    return S.avail[key];
  }

  function sectionProgress(piece, sec) {
    const a = avail(piece, sec);
    let done = 0;
    let total = 0;
    DM.PATH.forEach((st, i) => {
      if (!a[i]) return;
      total++;
      const e = store.step(piece.id, sec.key, st.key);
      if (e && e.ok) done++;
    });
    return { done: done, total: total };
  }

  function pieceProgress(piece) {
    const secs = DM.sectionsFor(piece);
    const list = secs.length > 1 ? secs.slice(0, -1) : secs;
    let done = 0;
    let total = 0;
    list.forEach(sec => {
      const p = sectionProgress(piece, sec);
      done += p.done;
      total += p.total;
    });
    return total ? done / total : 0;
  }

  // Première étape pas encore validée de la section courante.
  function pickStep() {
    const a = avail(S.piece, S.section);
    let lastOk = 0;
    for (let i = 0; i < DM.PATH.length; i++) {
      if (!a[i]) continue;
      const e = store.step(S.piece.id, S.section.key, DM.PATH[i].key);
      if (!(e && e.ok)) return i;
      lastOk = i;
    }
    return lastOk;
  }

  function nextTarget() {
    const a = avail(S.piece, S.section);
    for (let i = S.stepIdx + 1; i < DM.PATH.length; i++) if (a[i]) return { step: i };
    const k = S.sections.indexOf(S.section);
    if (k + 1 < S.sections.length) return { section: S.sections[k + 1] };
    return null;
  }

  /* ---------- Piano : état de la connexion ---------- */

  function midiLabel() {
    const st = input.status;
    if (input.connected()) return { cls: 'on', text: 'Piano connecté' };
    if (st.state === 'unsupported') return { cls: 'off', text: 'Piano non pris en charge ici' };
    if (st.state === 'denied') return { cls: 'off', text: 'Accès au piano refusé' };
    return { cls: 'off', text: 'Piano non détecté' };
  }

  function midiPill() {
    const m = midiLabel();
    return '<button class="pill ' + m.cls + '" data-act="midi"><i></i><span>' + m.text + '</span></button>';
  }

  function updateMidiPills() {
    const m = midiLabel();
    document.querySelectorAll('.pill[data-act="midi"]').forEach(el => {
      el.className = 'pill ' + m.cls;
      $('span', el).textContent = m.text;
    });
  }

  /* ---------- Bibliothèque ---------- */

  function card(p, idx) {
    const pct = Math.round(pieceProgress(p) * 100);
    const tag = p.kind === 'exercise' ? 'Exercice ' + (idx + 1) : p.imported ? 'Importé' : LEVEL[p.level] || '';
    const sub = p.kind === 'exercise' ? p.short : p.imported ? 'Fichier MIDI' : p.composer;
    return '<div class="card' + (pct === 100 ? ' done' : '') + '" role="button" tabindex="0" data-piece="' + esc(p.id) + '">' +
      '<span class="tag">' + esc(tag) + '</span>' +
      '<h3>' + esc(p.title) + '</h3>' +
      '<p>' + esc(sub) + '</p>' +
      '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
      '<span class="pct">' + (pct === 100 ? 'Maîtrisé' : pct > 0 ? pct + ' %' : 'À découvrir') + '</span>' +
      (p.imported ? '<button class="del" data-del="' + esc(p.id) + '" aria-label="Supprimer ' + esc(p.title) + '">' + ic('close') + '</button>' : '') +
      '</div>';
  }

  function showLibrary() {
    stopPlayer();
    const exercises = S.pieces.filter(p => p.kind === 'exercise');
    const pieces = S.pieces.filter(p => p.kind !== 'exercise');
    const mins = Math.round(store.today() / 60);
    const streak = store.streak();
    app.innerHTML =
      '<div class="screen library">' +
        '<header class="top">' +
          '<div class="brand"><span class="logo"><i></i><i></i></span><div><h1>Deux Mains</h1><p>Ton répétiteur de piano</p></div></div>' +
          '<div class="top-right">' +
            '<span class="stat"><strong>' + mins + ' min</strong> aujourd\'hui' +
              (streak > 1 ? ' · <strong>' + streak + ' jours</strong> d\'affilée' : '') + '</span>' +
            midiPill() +
            '<button class="ibtn" data-act="settings" aria-label="Réglages">' + ic('sliders') + '</button>' +
          '</div>' +
        '</header>' +
        '<main class="lib">' +
          '<section><div class="sec-head"><h2>Exercices de coordination</h2>' +
            '<p>Dix exercices gradués pour apprendre aux deux mains à faire des choses différentes.</p></div>' +
            '<div class="grid">' + exercises.map(card).join('') + '</div></section>' +
          '<section><div class="sec-head"><h2>Morceaux</h2>' +
            '<p>Chaque morceau se travaille par petites sections : une main, puis l\'autre, puis les deux.</p></div>' +
            '<div class="grid">' + pieces.map(card).join('') +
              '<label class="card import">' + ic('plus') + '<h3>Importer un morceau</h3><p>Ajoute un fichier MIDI (.mid) de ton choix.</p>' +
              '<input type="file" data-act="import" accept=".mid,.midi,audio/midi,audio/x-midi" hidden></label>' +
            '</div></section>' +
        '</main>' +
      '</div>';
  }

  /* ---------- Lecteur ---------- */

  function openPiece(id) {
    const p = S.pieces.find(x => x.id === id);
    if (!p) return;
    audio.unlock();
    S.piece = p;
    S.sections = DM.sectionsFor(p);
    const saved = store.setting('sec:' + p.id, null);
    S.section = S.sections.find(s => s.key === saved) ||
      S.sections.find(s => { const pr = sectionProgress(p, s); return pr.done < pr.total; }) ||
      S.sections[0];
    S.stepIdx = pickStep();
    S.speed = DM.PATH[S.stepIdx].speed || 1;
    renderPlayer();
    startStep();
  }

  function renderPlayer() {
    const p = S.piece;
    const sectionSelect = S.sections.length > 1
      ? '<select class="sel" data-act="section" aria-label="Section du morceau">' +
        S.sections.map(s => '<option value="' + esc(s.key) + '"' + (s === S.section ? ' selected' : '') + '>' + esc(s.label) + '</option>').join('') +
        '</select>'
      : '';
    app.innerHTML =
      '<div class="screen player">' +
        '<header class="pbar">' +
          '<button class="ibtn" data-act="back" aria-label="Retour à la bibliothèque">' + ic('back') + '</button>' +
          '<div class="ptitle"><strong>' + esc(p.title) + '</strong><span>' + esc(p.kind === 'exercise' ? p.short : p.composer) + '</span></div>' +
          sectionSelect +
          '<span class="grow"></span>' +
          midiPill() +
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
          '<label class="chk"><input type="checkbox" data-act="loop"' + (S.loop ? ' checked' : '') + '><span>En boucle</span></label>' +
          '<div class="tempo" hidden><span>Tempo</span>' +
            '<input type="range" data-act="tempo" min="30" max="120" step="5" aria-label="Tempo, en pourcentage du tempo réel">' +
            '<output></output></div>' +
          '<span class="grow"></span>' +
          '<div class="legend"><i class="dot l"></i>Main gauche<i class="dot r"></i>Main droite</div>' +
        '</footer>' +
      '</div>';

    const canvas = $('canvas', app);
    S.renderer = new DM.Renderer(canvas);
    S.renderer.setRange(p.lo, p.hi);
    S.renderer.resize();
    bindCanvas(canvas);
    if (S.observer) S.observer.disconnect();
    if (window.ResizeObserver) {
      S.observer = new ResizeObserver(() => { if (S.renderer) S.renderer.resize(); });
      S.observer.observe(canvas.parentNode);
    }
    S.last = 0;
    S.coachHidden = false;
    cancelAnimationFrame(S.raf);
    S.raf = requestAnimationFrame(frame);
  }

  function stopPlayer() {
    cancelAnimationFrame(S.raf);
    clearTimeout(S.loopTimer);
    if (S.observer) S.observer.disconnect();
    S.observer = null;
    S.renderer = null;
    S.session = null;
    S.piece = null;
    S.result = null;
    S.armed = false;
    S.listening = false;
    store.flush();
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
    S.toastTimer = setTimeout(() => { el.hidden = true; }, 1300);
  }

  // Lance (ou relance) l'étape courante sur la section courante.
  function startStep(opts) {
    if (!S.piece) return;
    clearTimeout(S.loopTimer);
    overlay('');
    S.result = null;
    S.feedback = {};
    S.listening = !!(opts && opts.listen);
    const st = DM.PATH[S.stepIdx];
    const mode = S.listening ? 'listen' : st.mode;
    const speed = st.mode === 'tempo' ? S.speed : S.listening ? 0.7 : 1;
    S.session = new DM.Session(S.piece, { hands: st.hands, mode: mode, speed: speed, from: S.section.from, to: S.section.to });
    // En rythme, on attend un signal avant de lancer le décompte : les mains doivent être prêtes.
    S.armed = mode === 'tempo';
    refreshChrome();
  }

  function begin() {
    S.armed = false;
    audio.unlock();
    const go = $('.coach .go', app);
    if (go) go.remove();
  }

  function refreshChrome() {
    const nav = $('.path', app);
    if (!nav || !S.piece) return;
    const a = avail(S.piece, S.section);
    nav.innerHTML = DM.PATH.map((st, i) => {
      const e = store.step(S.piece.id, S.section.key, st.key);
      const ok = !!(e && e.ok);
      return '<button class="step' + (i === S.stepIdx ? ' cur' : '') + (ok ? ' ok' : '') + '" data-act="step" data-idx="' + i + '"' +
        (a[i] ? '' : ' disabled') + (i === S.stepIdx ? ' aria-current="step"' : '') + '>' +
        '<span class="num">' + (ok ? ic('check') : (i + 1)) + '</span>' +
        '<span class="lab"><b>' + st.label + '</b><small>' + st.sub + '</small></span></button>';
    }).join('');
    // Sur un écran étroit le parcours défile : l'étape en cours doit rester visible.
    const cur = $('.step.cur', nav);
    if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;

    const st = DM.PATH[S.stepIdx];
    let coach = '<p>' + esc(HINT[st.key]) + '</p>';
    if (S.listening) {
      coach = '<p>Écoute ce que cette étape doit donner.</p>';
    } else if (st.mode === 'tempo') {
      if (S.armed) {
        coach += '<div class="go"><button class="btn primary" data-act="start">' + ic('play') + '<span>Démarrer</span></button>' +
          '<small>ou joue une note. Le métronome compte une mesure, puis c\'est à toi.</small></div>';
      }
    } else if (S.piece.tip) {
      coach += '<small>' + esc(S.piece.tip) + '</small>';
    }
    $('.coach', app).innerHTML = coach;
    $('[data-act="listen"]', app).innerHTML = S.listening ? ic('stop') + '<span>Arrêter</span>' : ic('play') + '<span>Écouter</span>';

    const tempo = $('.tempo', app);
    tempo.hidden = st.mode !== 'tempo';
    if (st.mode === 'tempo') {
      $('input', tempo).value = Math.round(S.speed * 100);
      tempoLabel();
    }
    updateMidiPills();
  }

  function tempoLabel(pct) {
    const tempo = $('.tempo', app);
    if (!tempo || !S.piece) return;
    if (pct == null) pct = Math.round(S.speed * 100);
    $('output', tempo).textContent = pct + ' % · ' + Math.round(S.piece.bpm * pct / 100) + ' à la noire';
  }

  // Programme un peu à l'avance les clics du métronome et les notes que l'app joue elle-même.
  function pumpAudio(s) {
    const ev = s.audioEvents(0.15 * s.bps);
    ev.clicks.forEach(c => audio.click((c.beat - s.t) / s.bps, c.accent, c.soft));
    ev.notes.forEach(n => audio.playNote(n.midi, (n.start - s.t) / s.bps, n.dur / s.bps, 0.75));
  }

  function frame(ts) {
    S.raf = requestAnimationFrame(frame);
    const dt = S.last ? Math.min(0.1, (ts - S.last) / 1000) : 0;
    S.last = ts;
    const s = S.session;
    if (s && !s.done && !S.armed) {
      s.tick(dt);
      if (s.mode !== 'wait') pumpAudio(s);
      if (s.done) finish();
    }
    // Le conseil s'efface dès qu'on joue, pour laisser voir les notes qui arrivent.
    const hide = !!s && s.mode !== 'listen' && (s.mode === 'wait' ? s.stats.hit > 0 : !S.armed && s.t > s.from - 0.25);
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
        labels: store.setting('labels', 'names'),
        running: !S.armed
      });
    }
  }

  function finish() {
    const s = S.session;
    if (s.mode === 'listen') { startStep(); return; }
    const r = s.result();
    const st = DM.PATH[S.stepIdx];
    // Une étape en rythme ne compte que jouée au moins à son tempo.
    const ok = r.validated && (st.mode !== 'tempo' || s.speed >= st.speed - 1e-6);
    store.record(S.piece.id, S.section.key, st.key, r.score, ok);
    refreshChrome();
    if (S.loop) {
      toast(Math.round(r.score * 100) + ' % · on recommence');
      S.loopTimer = setTimeout(() => {
        startStep();
        if (S.armed) begin();
      }, 1400);
      return;
    }
    showResult(r, ok);
  }

  function showResult(r, ok) {
    S.result = r;
    const next = nextTarget();
    const slow = !ok && r.validated;          // bien joué, mais en dessous du tempo de l'étape
    const title = slow ? 'Juste, mais au ralenti' : !ok ? 'Encore un essai' : (r.wrong === 0 && r.missed === 0) ? 'Sans faute' : 'Étape validée';
    const bits = [r.wrong === 0 ? 'aucune fausse note' : r.wrong === 1 ? '1 fausse note' : r.wrong + ' fausses notes'];
    if (r.mode === 'tempo') bits.push(r.missed === 0 ? 'aucune note manquée' : r.missed === 1 ? '1 note manquée' : r.missed + ' notes manquées');
    const need = Math.round(DM.PASS[r.mode] * 100);
    let advice = '';
    if (slow) advice = 'Remonte le tempo à ' + Math.round(DM.PATH[S.stepIdx].speed * 100) + " % pour valider l'étape.";
    else if (!ok && r.mode === 'wait') advice = 'Vise ' + need + ' % pour valider cette étape.';
    else if (!ok) advice = 'Vise ' + need + " %. Si ça accroche, reviens un instant à l'étape précédente.";
    else if (!next) advice = 'Tu as fait le tour de ce morceau.';
    const nextLabel = !next ? 'Retour à la bibliothèque' : next.section ? 'Section suivante' : 'Étape suivante';
    overlay('<div class="panel result ' + (ok ? 'ok' : 'ko') + '">' +
      '<span class="badge">' + ic(ok ? 'check' : 'restart') + '</span>' +
      '<h2>' + title + '</h2>' +
      '<p class="big"><strong>' + Math.round(r.score * 100) + ' %</strong> de précision</p>' +
      '<p class="sub">' + bits.join(' · ') + '</p>' +
      (advice ? '<p class="advice">' + esc(advice) + '</p>' : '') +
      '<div class="row">' + (ok
        ? '<button class="btn primary" data-act="next"><span>' + nextLabel + '</span></button><button class="btn" data-act="restart"><span>Recommencer</span></button>'
        : '<button class="btn primary" data-act="restart"><span>Recommencer</span></button><button class="btn" data-act="next"><span>Passer à la suite</span></button>') +
      '</div>' +
      (input.connected() ? '<small>Depuis le piano : la touche la plus grave recommence, la plus aiguë continue.</small>' : '') +
      '</div>');
  }

  function goNext() {
    const next = nextTarget();
    if (!next) { showLibrary(); return; }
    if (next.section) {
      S.section = next.section;
      store.setSetting('sec:' + S.piece.id, next.section.key);
      const sel = $('[data-act="section"]', app);
      if (sel) sel.value = next.section.key;
      S.stepIdx = pickStep();
    } else {
      S.stepIdx = next.step;
    }
    S.speed = DM.PATH[S.stepIdx].speed || 1;
    startStep();
  }

  /* ---------- Ce que le piano déclenche ---------- */

  input.on((type, midi, vel, src) => {
    if (type === 'off') {
      if (src !== 'midi') audio.liveOff(midi);
      delete S.feedback[midi];
      if (S.session) S.session.noteOff(midi);
      return;
    }
    audio.unlock();
    if (src !== 'midi') audio.liveOn(midi, vel);     // le vrai piano, lui, sonne tout seul
    if (!S.piece || !S.session) return;

    // Temps de pratique : on compte les intervalles entre deux notes, tant qu'ils restent courts.
    const now = performance.now();
    if (S.lastNote && now - S.lastNote < 30000) store.addPractice((now - S.lastNote) / 1000);
    S.lastNote = now;

    // Mains sur le piano : les deux touches extrêmes pilotent la suite sans toucher l'écran.
    if (S.result && src === 'midi' && (midi === DM.PIANO_LO || midi === DM.PIANO_HI)) {
      if (midi === DM.PIANO_LO) startStep(); else goNext();
      return;
    }
    if (S.armed) {
      begin();
      S.feedback[midi] = 'free';
      return;
    }
    S.feedback[midi] = S.session.noteOn(midi);
  });

  input.onStatus(updateMidiPills);

  /* ---------- Dialogues ---------- */

  function dialog(html, onMount) {
    closeDialog();
    const el = document.createElement('div');
    el.className = 'modal';
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-close]')) closeDialog();
    });
    document.body.appendChild(el);
    S.dialog = el;
    if (onMount) onMount(el);
  }

  function closeDialog() {
    if (S.dialog) S.dialog.remove();
    S.dialog = null;
  }

  // Bouton à deux temps pour les actions qu'on ne peut pas défaire.
  function confirmButton(btn, label, run) {
    btn.addEventListener('click', () => {
      if (btn.dataset.sure) { run(); return; }
      btn.dataset.sure = '1';
      btn.textContent = label;
    });
  }

  function midiDialog() {
    const st = input.status;
    let body;
    if (input.connected()) {
      body = '<p>Ton piano est reconnu : <strong>' + esc(st.inputs.join(', ')) + '</strong>.</p>' +
        "<p>Joue une note : la touche doit s'allumer à l'écran.</p>";
    } else if (st.state === 'unsupported' && APPLE_MOBILE) {
      body = "<p>Sur iPad et iPhone, Safari ne sait pas écouter un piano branché en USB.</p>" +
        "<p>Le jour où tu branches ton piano, il faudra passer par un navigateur qui le permet. " +
        "En attendant, tu peux écouter chaque étape et jouer sur les touches dessinées à l'écran.</p>";
    } else if (st.state === 'unsupported') {
      body = "<p>Ce navigateur ne sait pas écouter un piano branché en USB.</p>" +
        "<p>Sur Mac, ouvre l'app dans Chrome. En attendant, tu peux jouer sur les touches dessinées à l'écran.</p>";
    } else if (st.state === 'denied') {
      body = "<p>L'accès aux appareils MIDI a été refusé.</p>" +
        "<p>Autorise-le dans les réglages du site (l'icône à gauche de l'adresse), puis réessaie.</p>";
    } else {
      body = "<p>Aucun piano détecté pour l'instant.</p><ol>" +
        '<li>Relie la prise <strong>USB TO HOST</strong> du piano à cet appareil.</li>' +
        '<li>Allume le piano.</li>' +
        "<li>Accepte la demande d'accès aux appareils MIDI si le navigateur la pose.</li></ol>";
    }
    dialog('<h2>Connexion du piano</h2>' + body +
      '<div class="row"><button class="btn" data-retry>Réessayer</button><button class="btn primary" data-close>Fermer</button></div>',
      el => {
        $('[data-retry]', el).addEventListener('click', () => {
          input.initMIDI().then(() => { if (S.dialog === el) midiDialog(); });
        });
      });
  }

  function settingsDialog() {
    const seg = (name, cur, options) => '<div class="seg">' + options.map(o =>
      '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (o[0] === cur ? ' checked' : '') + '><span>' + o[1] + '</span></label>'
    ).join('') + '</div>';
    dialog('<h2>Réglages</h2>' +
      '<div class="field"><span>Sur les notes qui descendent</span>' +
        seg('labels', store.setting('labels', 'names'), [['names', 'Nom des notes'], ['fingers', 'Doigtés'], ['none', 'Rien']]) + '</div>' +
      (input.connected() && input.outputs.length
        ? "<div class=\"field\"><span>Quand l'app joue (bouton Écouter)</span>" +
          seg('sound', store.setting('sound', 'piano'), [['piano', 'Sur le piano'], ['device', 'Sur cet appareil']]) + '</div>'
        : '') +
      '<div class="field version"><span>Version du ' + esc(DM.VERSION) + '</span>' +
        '<button class="btn" data-reload>' + ic('restart') + '<span>Recharger l\'app</span></button></div>' +
      '<div class="row"><button class="btn danger" data-reset>Effacer ma progression</button><button class="btn primary" data-close>Fermer</button></div>',
      el => {
        el.addEventListener('change', e => {
          if (e.target.name) store.setSetting(e.target.name, e.target.value);
        });
        // Installée sur l'écran d'accueil, l'app n'a pas de bouton d'actualisation : celui-ci le remplace.
        $('[data-reload]', el).addEventListener('click', () => {
          store.flush();
          location.reload();
        });
        confirmButton($('[data-reset]', el), "Confirmer l'effacement", () => {
          store.reset();
          closeDialog();
          if (S.piece) refreshChrome(); else showLibrary();
        });
      });
  }

  function errorDialog(title, message) {
    dialog('<h2>' + esc(title) + '</h2><p>' + esc(message) + '</p><div class="row"><button class="btn primary" data-close>Fermer</button></div>');
  }

  function importFile(file) {
    const reader = new FileReader();
    reader.onerror = () => errorDialog('Import impossible', "Le fichier n'a pas pu être lu.");
    reader.onload = () => {
      let parsed;
      let sources;
      try {
        parsed = DM.parseMidi(reader.result);
        sources = DM.midiSources(parsed);
        if (!sources.length) throw new Error('Ce fichier ne contient aucune note à jouer.');
      } catch (e) {
        errorDialog('Import impossible', e.message);
        return;
      }
      const guess = DM.guessHands(sources);
      const name = file.name.replace(/\.(mid|midi|kar)$/i, '').replace(/[_]+/g, ' ').trim() || 'Morceau importé';
      const option = (value, cur, label) => '<option value="' + value + '"' + (value === cur ? ' selected' : '') + '>' + label + '</option>';
      const register = avg => (avg < 55 ? 'grave' : avg < 67 ? 'médium' : 'aigu');
      dialog('<h2>Importer un morceau</h2>' +
        '<label class="field"><span>Titre</span><input type="text" name="title" value="' + esc(name) + '"></label>' +
        '<div class="field"><span>Quelle piste pour quelle main ?</span><div class="tracks">' +
          sources.map((s, i) => '<div class="trk"><div><strong>' + esc(s.name) + '</strong>' +
            '<small>' + s.count + ' notes · registre ' + register(s.avg) + '</small></div>' +
            '<select data-src="' + i + '" aria-label="Main pour ' + esc(s.name) + '">' +
              option('R', guess[i], 'Main droite') + option('L', guess[i], 'Main gauche') +
              option('split', guess[i], 'Les deux, coupées au do central') + option('skip', guess[i], 'Ignorer') +
            '</select></div>').join('') +
        '</div></div>' +
        '<p class="err" hidden></p>' +
        '<div class="row"><button class="btn" data-close>Annuler</button><button class="btn primary" data-add>Ajouter</button></div>',
        el => {
          $('[data-add]', el).addEventListener('click', () => {
            const hands = sources.map((s, i) => $('[data-src="' + i + '"]', el).value);
            try {
              const piece = DM.pieceFromMidi(parsed, sources, hands, {
                id: 'imp-' + Date.now().toString(36),
                title: $('[name="title"]', el).value.trim() || name
              });
              store.addImported(piece);
              loadPieces();
              closeDialog();
              openPiece(piece.id);
            } catch (e) {
              const err = $('.err', el);
              err.textContent = e.message;
              err.hidden = false;
            }
          });
        });
    };
    reader.readAsArrayBuffer(file);
  }

  function deleteDialog(id) {
    const p = S.pieces.find(x => x.id === id);
    if (!p) return;
    dialog('<h2>Supprimer ce morceau ?</h2><p>« ' + esc(p.title) + ' » et sa progression seront effacés de cet appareil.</p>' +
      '<div class="row"><button class="btn" data-close>Annuler</button><button class="btn danger" data-sure>Supprimer</button></div>',
      el => {
        $('[data-sure]', el).addEventListener('click', () => {
          store.removeImported(id);
          loadPieces();
          closeDialog();
          showLibrary();
        });
      });
  }

  /* ---------- Clics, réglages, raccourcis ---------- */

  function act(name, el) {
    if (name === 'back') showLibrary();
    else if (name === 'midi') midiDialog();
    else if (name === 'settings') settingsDialog();
    else if (name === 'listen') startStep(S.listening ? null : { listen: true });
    else if (name === 'restart') startStep();
    else if (name === 'start') begin();
    else if (name === 'next') goNext();
    else if (name === 'step') {
      S.stepIdx = +el.dataset.idx;
      S.speed = DM.PATH[S.stepIdx].speed || 1;
      startStep();
    }
  }

  app.addEventListener('click', e => {
    const del = e.target.closest('[data-del]');
    if (del) { e.stopPropagation(); deleteDialog(del.dataset.del); return; }
    const pieceCard = e.target.closest('[data-piece]');
    if (pieceCard) { openPiece(pieceCard.dataset.piece); return; }
    const el = e.target.closest('button[data-act]');
    if (el && !el.disabled) act(el.dataset.act, el);
  });

  app.addEventListener('change', e => {
    const el = e.target;
    const name = el.dataset && el.dataset.act;
    if (name === 'section') {
      S.section = S.sections.find(s => s.key === el.value) || S.sections[0];
      store.setSetting('sec:' + S.piece.id, S.section.key);
      S.stepIdx = pickStep();
      S.speed = DM.PATH[S.stepIdx].speed || 1;
      startStep();
      el.blur();
    } else if (name === 'loop') {
      S.loop = el.checked;
    } else if (name === 'tempo') {
      S.speed = el.value / 100;
      startStep();
    } else if (name === 'import') {
      if (el.files && el.files[0]) importFile(el.files[0]);
      el.value = '';
    }
  });

  app.addEventListener('input', e => {
    if (e.target.dataset && e.target.dataset.act === 'tempo') tempoLabel(+e.target.value);
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && S.dialog) { closeDialog(); return; }
    if (S.dialog) return;
    const tag = e.target.tagName;
    if (e.key === 'Enter' && e.target.matches && e.target.matches('.card[data-piece]')) { openPiece(e.target.dataset.piece); return; }
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'TEXTAREA') return;
    if (!S.piece) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (S.armed) begin(); else startStep();
    } else if (e.key === 'Enter' && S.result) {
      e.preventDefault();
      goNext();
    } else if (e.key === 'Escape') {
      showLibrary();
    }
  });

  // Le son ne démarre qu'après un geste. Au doigt, Safari ne compte que le moment où le doigt se lève :
  // on écoute donc aussi la fin du toucher, pas seulement l'appui.
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(type => {
    document.addEventListener(type, () => audio.unlock(), { passive: true, capture: true });
  });

  /* ---------- Démarrage ---------- */

  loadPieces();
  showLibrary();
  input.initMIDI();

  DM.app = { state: S, openPiece: openPiece, showLibrary: showLibrary, startStep: startStep };
})();
