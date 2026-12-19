/* Deux Mains — apprendre : le lecteur de leçons, les exercices de solfège,
   et les onglets « Aujourd'hui », « Parcours » et « Leçons » de l'accueil. */
(function () {
  'use strict';
  const DM = window.DM;
  const store = DM.store;
  const ui = DM.ui;
  const Z = DM.solfege;
  const C = DM.course;
  const P = DM.progress;
  const $ = ui.$;
  const esc = ui.esc;
  const ic = ui.ic;
  const app = ui.app;

  /* ---------- Schémas ---------- */

  let pending = [];     // dessins sur canvas à faire une fois la page posée

  function canvas(spec, kind) {
    pending.push({ spec: spec, kind: kind });
    return '<canvas class="fig-canvas ' + kind + '" data-fig="' + (pending.length - 1) + '"></canvas>';
  }

  function hairpin(dir) {
    const open = dir === 'cresc';
    const a = open ? 8 : 112;
    const b = open ? 112 : 8;
    return '<svg class="fig fig-hairpin" viewBox="0 0 120 36" role="img" aria-label="' + (open ? 'Soufflet qui s\'ouvre' : 'Soufflet qui se referme') + '">' +
      '<path d="M' + b + ' 5 L' + a + ' 18 L' + b + ' 31" fill="none" stroke="#e9ecf2" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  const cell = (inner, caption) => '<div class="fig-cell">' + inner + '<span>' + esc(caption) + '</span></div>';

  function figHtml(f) {
    if (!f) return '';
    if (Array.isArray(f)) return f.map(figHtml).join('');
    let inner = '';
    if (f.type === 'kb') inner = DM.fig.keyboard(f.o);
    else if (f.type === 'hands') inner = DM.fig.hands(f.o);
    else if (f.type === 'posture') inner = DM.fig.posture() + '<ol class="fig-legend">' + f.legend.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol>';
    else if (f.type === 'shapes') inner = '<div class="fig-row">' + f.list.map(x => cell(DM.fig.handShape(x.kind), x.caption)).join('') + '</div>';
    else if (f.type === 'staff') inner = canvas(f.spec, 'staff');
    else if (f.type === 'staffs') inner = '<div class="fig-row">' + f.list.map(x => cell(canvas(x.spec, 'staff'), x.caption)).join('') + '</div>';
    else if (f.type === 'symbol') inner = canvas(f.spec, 'symbol');
    else if (f.type === 'symbols') inner = '<div class="fig-row">' + f.list.map(x => cell(canvas(x.spec, 'symbol'), x.caption)).join('') + '</div>';
    else if (f.type === 'chips') inner = '<div class="fig-row chips">' + f.list.map(x => '<div class="fig-cell"><b class="dyn">' + esc(x.big) + '</b><span>' + esc(x.small) + '</span></div>').join('') + '</div>';
    else if (f.type === 'hairpins') inner = '<div class="fig-row">' + cell(hairpin('cresc'), 'Crescendo : de plus en plus fort') + cell(hairpin('dim'), 'Decrescendo : de moins en moins fort') + '</div>';
    else if (f.type === 'hairpin') inner = hairpin(f.dir);
    else if (f.type === 'text') inner = '<b class="dyn big">' + esc(f.text) + '</b>';
    return '<figure class="figure f-' + f.type + '">' + inner + (f.caption ? '<figcaption>' + esc(f.caption) + '</figcaption>' : '') + '</figure>';
  }

  function mountFigures(el) {
    const drawn = [];
    el.querySelectorAll('canvas[data-fig]').forEach(c => {
      const f = pending[+c.dataset.fig];
      if (!f) return;
      try {
        if (f.kind === 'symbol') DM.staffSymbol(c, f.spec);
        else drawn.push({ c: c, spec: f.spec, gap: DM.staffFigure(c, f.spec).gap });
      } catch (e) { /* un schéma raté ne doit pas bloquer la page */ }
    });
    // Des extraits présentés côte à côte (les choix d'une question, les exemples d'une leçon) se dessinent
    // à la même échelle : celle du plus serré.
    const rows = new Map();
    drawn.forEach(d => {
      const row = d.c.closest('.choices, .fig-row');
      if (!row) return;
      if (!rows.has(row)) rows.set(row, []);
      rows.get(row).push(d);
    });
    rows.forEach(list => {
      const min = Math.min.apply(null, list.map(d => d.gap));
      list.forEach(d => {
        if (d.gap > min + 0.01) {
          try { DM.staffFigure(d.c, Object.assign({}, d.spec, { gap: min })); } catch (e) { /* on garde le premier dessin */ }
        }
      });
    });
    pending = [];
  }

  /* ---------- Lecteur de leçons ---------- */

  let LS = null;     // { lesson, page, back, block, ended }

  // opts : { back (fonction de retour), block (bloc de la séance du jour) }
  function openLesson(id, opts) {
    const lesson = DM.lessons.get(id);
    if (!lesson) return;
    opts = opts || {};
    DM.audio.unlock();
    ui.show('lesson', '', { refresh: renderLesson });
    LS = { lesson: lesson, page: 0, back: opts.back || (() => DM.home.show()), block: opts.block || '', ended: false };
    renderLesson();
  }

  function renderLesson() {
    if (!LS) return;
    const l = LS.lesson;
    const n = l.pages.length;
    let main;
    if (LS.ended) {
      const piece = l.piece ? DM.pieces.get(l.piece) : null;
      const drills = (l.drills || []).length > 0;
      main = '<div class="lend">' +
        '<span class="lbadge">' + ic('check') + '</span>' +
        '<h2>Leçon terminée</h2>' +
        '<p>' + (l.tip ? '<strong>À retenir.</strong> ' + esc(l.tip)
          : drills ? 'Place aux exercices : c\'est en répondant que ça rentre. Ils reviendront ensuite dans tes séances, de plus en plus espacés.'
            : 'Elle reste disponible dans l\'onglet Leçons si tu veux la relire.') + '</p>' +
        '<div class="row">' +
          (drills ? '<button class="btn primary" data-act="l-drill">' + ic('play') + 'S\'entraîner · 8 questions</button>' : '') +
          (piece ? '<button class="btn' + (drills ? '' : ' primary') + '" data-act="l-piece">' + ic('keys') + 'Essayer au piano : ' + esc(piece.title) + '</button>' : '') +
          '<button class="btn' + (drills || piece ? '' : ' primary') + '" data-act="l-back">' + (LS.block ? 'Continuer la séance' : 'Terminer') + '</button>' +
        '</div></div>';
    } else {
      const pg = l.pages[LS.page];
      main = '<article class="lwrap">' +
        '<h2>' + esc(pg.title) + '</h2>' +
        pg.body.map(t => '<p>' + t + '</p>').join('') +
        figHtml(pg.fig) +
        '</article>';
    }
    let dots = '';
    for (let i = 0; i < n; i++) dots += '<i class="' + (LS.ended || i < LS.page ? 'past' : i === LS.page ? 'cur' : '') + '"></i>';
    app.innerHTML =
      '<div class="screen learn">' +
        '<header class="pbar">' +
          '<button class="ibtn" data-act="l-back" aria-label="Retour">' + ic('back') + '</button>' +
          '<div class="ptitle"><strong>' + esc(l.title) + '</strong><span>' + (l.kind === 'geste' ? 'Le bon geste' : 'Solfège') + '</span></div>' +
          '<span class="grow"></span>' +
          '<div class="dots" role="img" aria-label="Page ' + (Math.min(LS.page, n - 1) + 1) + ' sur ' + n + '">' + dots + '</div>' +
        '</header>' +
        '<main class="lmain">' + main + '</main>' +
        (LS.ended ? '' :
          '<footer class="ctl lfoot">' +
            '<button class="btn" data-act="l-prev"' + (LS.page === 0 ? ' disabled' : '') + '>' + ic('back') + 'Précédent</button>' +
            '<span class="grow"></span>' +
            '<button class="btn primary" data-act="l-next">' + (LS.page === n - 1 ? 'Terminer la leçon' : 'Suivant') + ic('next') + '</button>' +
          '</footer>') +
      '</div>';
    mountFigures(app);
  }

  function lessonStep(d) {
    if (!LS || LS.ended) return;
    const n = LS.lesson.pages.length;
    if (d > 0 && LS.page === n - 1) {
      DM.lessons.finish(LS.lesson.id);
      if (LS.block) store.markBlock(LS.block);
      C.did({ type: 'lesson', id: LS.lesson.id });
      LS.ended = true;
    } else {
      LS.page = DM.clamp(LS.page + d, 0, n - 1);
    }
    renderLesson();
  }

  ui.on('l-back', () => { if (LS) LS.back(); });
  ui.on('l-prev', () => lessonStep(-1));
  ui.on('l-next', () => lessonStep(1));
  ui.on('l-drill', () => { if (LS) openQuiz({ groups: LS.lesson.drills, n: 8, back: LS.back, title: LS.lesson.title }); });
  ui.on('l-piece', () => { if (LS) DM.player.open(LS.lesson.piece, { back: LS.back }); });

  /* ---------- Exercices de solfège ---------- */

  let QZ = null;     // { keys, i, q, phase: 'ask' | 'reveal' | 'answered' | 'end' | 'empty', picked, ok, results, … }

  // opts : { groups (identifiants ; par défaut tous les groupes ouverts), n, back, block, title }
  function openQuiz(opts) {
    opts = opts || {};
    DM.audio.unlock();
    ui.show('quiz', '', { leave: stopQuiz, refresh: renderQuiz });
    QZ = {
      opts: opts,
      keys: Z.pick({ groups: opts.groups, n: opts.n || 8, rng: DM.rng((DM.clock.now() / 1000) | 0) }),
      i: 0, q: null, phase: 'ask', picked: null, ok: null, results: [], played: null,
      back: opts.back || (() => DM.home.show()), block: opts.block || '', title: opts.title || 'Solfège',
      rng: DM.rng(((DM.clock.now() / 7) | 0) + 13), timer: 0, busyUntil: 0
    };
    if (!QZ.keys.length) {
      QZ.phase = 'empty';
      renderQuiz();
      return;
    }
    ask();
  }

  function stopQuiz() {
    if (QZ) clearTimeout(QZ.timer);
    store.flush();
    QZ = null;
  }

  function ask() {
    QZ.q = Z.ask(QZ.keys[QZ.i], QZ.rng);
    QZ.phase = 'ask';
    QZ.picked = null;
    QZ.ok = null;
    QZ.played = null;
    renderQuiz();
    if (QZ.q.kind === 'ear') QZ.timer = setTimeout(playRhythm, 450);
  }

  // Joue le rythme : quatre clics pour donner la pulsation, puis la mesure.
  function playRhythm() {
    if (!QZ || !QZ.q || QZ.q.kind !== 'ear') return;
    const now = DM.clock.now();
    if (now < QZ.busyUntil) return;
    DM.audio.unlock();
    const beat = 0.75;
    QZ.busyUntil = now + 8.4 * beat * 1000;
    for (let b = 0; b < 4; b++) DM.audio.click(0.1 + b * beat, b === 0, false);
    const t = 0.1 + 4 * beat;
    for (let b = 0; b < 4; b++) DM.audio.click(t + b * beat, false, true);
    let pos = 0;
    QZ.q.pattern.forEach(d => {
      DM.audio.playNote(72, t + pos * beat, d * beat * 0.9, 0.8);
      pos += d;
    });
  }

  function answer(ok, picked) {
    if (!QZ || (QZ.phase !== 'ask' && QZ.phase !== 'reveal')) return;
    clearTimeout(QZ.timer);
    QZ.picked = picked;
    QZ.ok = ok;
    QZ.phase = 'answered';
    Z.grade(QZ.q.key, ok);
    QZ.results.push({ key: QZ.q.key, ok: ok, explain: QZ.q.explain });
    renderQuiz();
    // Une bonne réponse n'a pas besoin de commentaire : on enchaîne.
    if (ok) QZ.timer = setTimeout(nextQuestion, 1000);
  }

  function nextQuestion() {
    if (!QZ) return;
    clearTimeout(QZ.timer);
    QZ.i++;
    if (QZ.i >= QZ.keys.length) {
      QZ.phase = 'end';
      store.flush();
      if (QZ.results.some(r => r.ok !== null)) {          // une série entièrement passée ne compte pas
        if (QZ.block) store.markBlock(QZ.block);
        C.did({ type: 'quiz' });
      }
      renderQuiz();
      return;
    }
    ask();
  }

  function renderQuiz() {
    if (!QZ) return;
    const total = QZ.keys.length;
    const head = (sub, count) =>
      '<header class="pbar">' +
        '<button class="ibtn" data-act="q-back" aria-label="Retour">' + ic('back') + '</button>' +
        '<div class="ptitle"><strong>' + esc(QZ.title) + '</strong><span>' + esc(sub) + '</span></div>' +
        '<span class="grow"></span>' +
        (count ? '<span class="qcount">' + count + '</span>' : '') +
      '</header>';

    if (QZ.phase === 'empty') {
      app.innerHTML = '<div class="screen learn">' + head('Exercices', '') +
        '<main class="lmain"><div class="lend"><h2>Rien à réviser pour l\'instant</h2>' +
        '<p>Les exercices s\'ouvrent au fil des leçons. Commence par la leçon « Le clavier », dans l\'onglet Leçons.</p>' +
        '<div class="row"><button class="btn primary" data-act="q-back">Retour</button></div></div></main></div>';
      return;
    }

    if (QZ.phase === 'end') {
      const graded = QZ.results.filter(r => r.ok !== null);
      const good = graded.filter(r => r.ok).length;
      const missed = [];
      graded.forEach(r => { if (!r.ok && missed.indexOf(r.explain) < 0) missed.push(r.explain); });
      const ratio = graded.length ? good / graded.length : 0;
      app.innerHTML = '<div class="screen learn">' + head('Série terminée', '') +
        '<main class="lmain"><div class="lend">' +
          (graded.length ? '<div class="score"><strong>' + good + '</strong> sur ' + graded.length + '</div>' : '') +
          '<h2>' + (!graded.length ? 'Série passée' : ratio === 1 ? 'Sans faute !' : ratio >= 0.75 ? 'C\'est en bonne voie' : 'Ça va rentrer') + '</h2>' +
          '<p>' + (!graded.length ? 'Tu n\'as répondu à aucune question cette fois.'
            : ratio === 1 ? 'Ces cartes reviendront dans quelques jours, pour vérifier que c\'est bien ancré.'
              : 'Les cartes manquées reviendront dès la prochaine série ; les autres s\'espaceront peu à peu.') + '</p>' +
          (missed.length ? '<ul class="missed">' + missed.slice(0, 4).map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
          '<div class="row"><button class="btn" data-act="q-again">Encore une série</button>' +
          '<button class="btn primary" data-act="q-back">' + (QZ.block ? 'Continuer la séance' : 'Terminer') + '</button></div>' +
        '</div></main></div>';
      return;
    }

    const q = QZ.q;
    const group = Z.groupOf(q.key);
    const answered = QZ.phase === 'answered';
    let body = '<h2 class="qprompt">' + esc(q.prompt) + '</h2>';

    if (q.kind === 'ear') {
      body += '<button class="btn listen" data-act="q-listen">' + ic('ear') + 'Écouter le rythme</button>';
    } else {
      body += figHtml(q.fig);
    }

    if (q.kind === 'play') {
      if (QZ.phase === 'ask') {
        body += DM.input.connected()
          ? '<p class="qhint">Joue la note : l\'app t\'écoute.</p>' +
            '<div class="row"><button class="btn" data-act="q-reveal">Voir la réponse</button></div>'
          : '<p class="qhint">Cherche la touche, joue-la, puis vérifie.</p>' +
            '<div class="row"><button class="btn primary" data-act="q-reveal">Voir la réponse</button></div>';
      } else {
        body += figHtml(q.reveal);
        if (QZ.phase === 'reveal') {
          body += '<p class="qhint">' + esc(q.explain) + '</p>' +
            '<div class="row"><button class="btn" data-act="q-self" data-ok="0">Pas tout à fait</button>' +
            '<button class="btn primary" data-act="q-self" data-ok="1">' + ic('check') + 'J\'avais bon</button></div>';
        }
      }
    } else {
      // La grille s'adapte : noms de notes sur une seule ligne, réponses longues l'une sous l'autre.
      const figs = q.choices.some(c => c.fig);
      const longest = Math.max.apply(null, q.choices.map(c => (c.label || '').length));
      const shape = figs ? ' figs' : longest <= 4 ? ' tiny' : longest > 22 ? ' long' : q.choices.length === 3 || q.choices.length > 4 ? ' many' : '';
      body += '<div class="choices' + shape + '" style="--n:' + q.choices.length + '">' +
        q.choices.map(c => {
          const cls = answered ? (String(c.id) === String(q.answer) ? ' right' : String(c.id) === String(QZ.picked) ? ' wrong' : '') : '';
          return '<button class="choice' + cls + '" data-act="q-pick" data-id="' + esc(c.id) + '"' + (answered ? ' disabled' : '') + '>' +
            (c.fig ? figHtml(c.fig) : esc(c.label)) + '</button>';
        }).join('') + '</div>';
    }

    if (answered) {
      body += '<div class="qfb ' + (QZ.ok ? 'ok' : 'bad') + '">' +
        '<strong>' + (QZ.ok ? 'Juste !' : QZ.played != null ? 'Tu as joué ' + esc(DM.hands.keyLabel(QZ.played)) + '.' : 'Pas tout à fait.') + '</strong>' +
        (QZ.ok ? '' : '<p>' + esc(q.explain) + '</p>') + '</div>';
    }

    app.innerHTML =
      '<div class="screen learn quiz">' +
        head(group ? group.title : 'Exercices', (QZ.i + 1) + ' / ' + total) +
        '<div class="qbar"><i style="width:' + Math.round((QZ.i + (answered ? 1 : 0)) / total * 100) + '%"></i></div>' +
        '<main class="lmain"><div class="qwrap">' + body + '</div></main>' +
        '<footer class="ctl lfoot">' +
          (answered ? '' : '<button class="btn" data-act="q-skip">Passer</button>') +
          '<span class="grow"></span>' +
          (answered && !QZ.ok ? '<button class="btn primary" data-act="q-next">' + (QZ.i === total - 1 ? 'Voir le résultat' : 'Suivant') + ic('next') + '</button>' : '') +
        '</footer>' +
      '</div>';
    mountFigures(app);
  }

  ui.on('q-back', () => { if (QZ) QZ.back(); });
  ui.on('q-pick', el => { if (QZ && QZ.phase === 'ask') answer(String(el.dataset.id) === String(QZ.q.answer), el.dataset.id); });
  ui.on('q-listen', () => playRhythm());
  ui.on('q-next', () => nextQuestion());
  ui.on('q-skip', () => {
    if (!QZ || QZ.phase === 'answered' || QZ.phase === 'end') return;
    QZ.results.push({ key: QZ.q.key, ok: null, explain: '' });
    nextQuestion();
  });
  ui.on('q-reveal', () => {
    if (!QZ || QZ.phase !== 'ask') return;
    QZ.phase = 'reveal';
    renderQuiz();
    DM.audio.playNote(QZ.q.midi, 0.05, 1.2, 0.8);     // pour comparer avec ce que tu viens de jouer
  });
  ui.on('q-self', el => {
    if (!QZ || QZ.phase !== 'reveal') return;
    const ok = el.dataset.ok === '1';
    Z.grade(QZ.q.key, ok);
    QZ.results.push({ key: QZ.q.key, ok: ok, explain: QZ.q.explain });
    nextQuestion();
  });
  ui.on('q-again', () => { if (QZ) openQuiz(QZ.opts); });

  // Piano branché : pour « joue cette note », c'est le piano qui répond.
  DM.input.on((type, midi, vel, src) => {
    if (type !== 'on' || src !== 'midi' || !QZ || QZ.phase !== 'ask' || !QZ.q || QZ.q.kind !== 'play') return;
    QZ.played = midi === QZ.q.midi ? null : midi;
    answer(midi === QZ.q.midi, null);
  });

  window.addEventListener('keydown', e => {
    if (ui.dialogOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
    const screen = ui.screen();
    if (screen === 'lesson' && LS && !LS.ended) {
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); lessonStep(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); lessonStep(-1); }
      else if (e.key === 'Escape') LS.back();
    } else if (screen === 'quiz' && QZ) {
      if (e.key === 'Escape') QZ.back();
      else if ((e.key === 'Enter' || e.key === 'ArrowRight') && QZ.phase === 'answered') { e.preventDefault(); nextQuestion(); }
    }
  });

  // Le temps passé à lire une leçon ou à répondre compte dans la pratique du jour,
  // tant qu'il se passe quelque chose à l'écran (on ne compte pas une tablette laissée ouverte).
  let lastAct = 0;
  const touch = () => { lastAct = DM.clock.now(); };
  ['pointerdown', 'keydown'].forEach(type => window.addEventListener(type, touch, { passive: true, capture: true }));
  DM.input.on(type => { if (type === 'on') touch(); });
  setInterval(() => {
    const screen = ui.screen();
    if ((screen === 'lesson' || screen === 'quiz') && !document.hidden && DM.clock.now() - lastAct < 90000) store.addPractice(5);
  }, 5000);

  // Les schémas sur canvas dépendent de la largeur : on les redessine quand la fenêtre change.
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (ui.dialogOpen()) return;
      if (ui.screen() === 'lesson') renderLesson();
      else if (ui.screen() === 'quiz' && QZ && QZ.phase !== 'end') renderQuiz();
    }, 200);
  });

  /* ---------- Onglet « Aujourd'hui » ---------- */

  const BLOCK_ICON = { geste: 'hand', warm: 'keys', solf: 'book', work: 'note', own: 'note', play: 'play' };

  function todayTab() {
    const s = C.session();
    const date = new Date(DM.clock.now()).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const nextIdx = s.blocks.findIndex(b => !b.done);
    const allDone = s.blocks.length > 0 && nextIdx < 0;
    const week = store.week();
    const peak = Math.max(20 * 60, Math.max.apply(null, week.map(d => d.sec)));
    const weekMin = Math.round(week.reduce((sum, d) => sum + d.sec, 0) / 60);
    const streak = store.streak();
    const chapters = C.chapters();
    const ch = chapters[C.current()];
    const next = C.next();
    const nextTitle = next ? (next.type === 'lesson' ? DM.lessons.get(next.id).title : DM.pieces.get(next.id).title) : '';

    return '<div class="today">' +
      '<section class="session">' +
        '<div class="sec-head row-head"><div><h2>Séance du jour</h2>' +
          '<p>' + esc(date.charAt(0).toUpperCase() + date.slice(1)) + ' · environ ' + Math.max(5, Math.round(s.minutes / 5) * 5) + ' min</p></div>' +
          '<div class="seg mini" role="group" aria-label="Durée de la séance">' +
            [['10', '10 min'], ['20', '20 min'], ['30', '30 min']].map(o =>
              '<label><input type="radio" name="slen" value="' + o[0] + '" data-act="slen"' + (o[0] === s.len ? ' checked' : '') + '><span>' + o[1] + '</span></label>'
            ).join('') + '</div></div>' +
        '<ol class="blocks">' + s.blocks.map((b, i) =>
          '<li class="blk' + (b.done ? ' done' : i === nextIdx ? ' next' : '') + '" role="button" tabindex="0" data-act="blk" data-key="' + b.key + '">' +
            '<span class="bnum">' + (b.done ? ic('check') : ic(BLOCK_ICON[b.key] || 'note')) + '</span>' +
            '<div class="btxt"><h3>' + esc(b.title) + '</h3><p>' + esc(b.sub) + '</p></div>' +
            '<span class="bmin">' + (b.done ? 'Fait' : b.minutes + ' min') + '</span>' +
            (i === nextIdx ? '<span class="btn primary bgo">' + (s.done ? 'Continuer' : 'Commencer') + '</span>' : '') +
          '</li>').join('') + '</ol>' +
        (allDone
          ? '<div class="alldone"><strong>Séance terminée, bravo.</strong> Reviens demain : c\'est la régularité qui fait progresser. ' +
            'Si tu as encore envie de jouer, le parcours et tes morceaux t\'attendent.</div>'
          : '<p class="quiet">La séance se fait dans l\'ordre, au piano. Elle ne change plus de la journée : tu peux la faire en plusieurs fois.</p>') +
      '</section>' +
      '<aside class="side">' +
        '<div class="box">' +
          '<h3>Cette semaine</h3>' +
          '<div class="week">' + week.map((d, i) =>
            '<div class="wd' + (i === 6 ? ' now' : '') + '"><span class="wbar"><i style="height:' + Math.round(Math.min(1, d.sec / peak) * 100) + '%"></i></span><b>' + d.label + '</b></div>'
          ).join('') + '</div>' +
          '<p><strong>' + weekMin + ' min</strong> sur sept jours' + (streak > 1 ? ' · <strong>' + streak + ' jours</strong> d\'affilée' : '') + '</p>' +
        '</div>' +
        '<div class="box" role="button" tabindex="0" data-act="tab" data-tab="course">' +
          '<h3>Où tu en es</h3>' +
          '<p class="where"><strong>Chapitre ' + ch.n + ' · ' + esc(ch.title) + '</strong></p>' +
          '<span class="bar"><i style="width:' + Math.round(ch.done / ch.total * 100) + '%"></i></span>' +
          '<p>' + ch.done + ' sur ' + ch.total + ' étapes' + (nextTitle ? ' · ensuite : ' + esc(nextTitle) : '') + '</p>' +
        '</div>' +
        '<div class="box tip"><h3>Le rappel du jour</h3><p>' + esc(DM.lessons.reminder(true)) + '</p></div>' +
      '</aside>' +
    '</div>';
  }

  function runBlock(key) {
    const b = C.session().blocks.find(x => x.key === key);
    if (!b) return;
    const back = () => DM.home.show('today');
    const a = b.action;
    if (a.type === 'lesson') {
      openLesson(a.id, { back: back, block: key });
    } else if (a.type === 'quiz') {
      openQuiz({ n: 8, back: back, block: key });
    } else {
      const p = DM.pieces.get(a.id);
      if (!p) return;
      const t = a.full ? null : P.next(p);
      DM.player.open(p.id, a.full ? { section: 'all', step: 'B3', back: back, block: key }
        : t ? { section: t.section.key, step: t.step.key, back: back, block: key } : { back: back, block: key });
    }
  }

  ui.on('blk', el => runBlock(el.dataset.key));
  ui.onChange('slen', el => {
    store.setSetting('sessionLen', el.value);
    DM.home.show('today');
  });

  /* ---------- Onglet « Parcours » ---------- */

  const STATUS = { todo: 'À faire', started: 'En cours', done: 'Acquis', mastered: 'Maîtrisé' };

  function itemRow(it) {
    const icon = it.type === 'lesson' ? (it.kind === 'geste' ? 'hand' : 'book') : it.kind === 'piece' ? 'note' : 'keys';
    let label = STATUS[it.status];
    if (it.type === 'lesson') label = it.status === 'done' ? 'Lue' : DM.lessons.get(it.id).minutes + ' min';
    else if (it.status === 'started') label = Math.round(P.piece(DM.pieces.get(it.id)) * 100) + ' %';
    const ok = it.status === 'done' || it.status === 'mastered';
    return '<li class="it ' + it.status + '" role="button" tabindex="0" data-act="item" data-type="' + it.type + '" data-id="' + esc(it.id) + '">' +
      '<span class="iico">' + (ok ? ic('check') : ic(icon)) + '</span>' +
      '<div class="itxt"><strong>' + esc(it.title) + '</strong><small>' + esc(it.sub) + '</small></div>' +
      '<span class="ist">' + label + '</span></li>';
  }

  function courseTab() {
    const chapters = C.chapters();
    return '<section><div class="sec-head"><h2>Le parcours</h2>' +
      '<p>Sept chapitres qui mêlent gestes, solfège, exercices et morceaux. Rien n\'est verrouillé : suis l\'ordre, ou pioche ce qui te fait envie.</p></div>' +
      '<div class="chapters">' + chapters.map(ch =>
        '<details class="chap ' + ch.state + '"' + (ch.state === 'current' ? ' open' : '') + '>' +
          '<summary>' +
            '<span class="cnum">' + (ch.done === ch.total ? ic('check') : ch.n) + '</span>' +
            '<div class="ctxt"><h3>' + esc(ch.title) + '</h3><p>' + esc(ch.goal) + '</p></div>' +
            '<span class="cprog">' + ch.done + ' / ' + ch.total + '</span>' +
            '<span class="bar"><i style="width:' + Math.round(ch.done / ch.total * 100) + '%"></i></span>' +
          '</summary>' +
          '<ul class="items">' + ch.items.map(itemRow).join('') + '</ul>' +
        '</details>').join('') +
      '</div></section>';
  }

  ui.on('item', el => {
    const back = () => DM.home.show(DM.home.tab());
    if (el.dataset.type === 'lesson') openLesson(el.dataset.id, { back: back });
    else DM.player.open(el.dataset.id, { back: back });
  });

  /* ---------- Onglet « Leçons » ---------- */

  function lessonCard(l, n) {
    const done = DM.lessons.done(l.id);
    return '<div class="card lesson' + (done ? ' done' : '') + '" role="button" tabindex="0" data-act="item" data-type="lesson" data-id="' + l.id + '">' +
      '<span class="tag">' + (l.kind === 'geste' ? 'Geste ' : 'Leçon ') + n + '</span>' +
      '<h3>' + esc(l.title) + '</h3><p>' + esc(l.short) + '</p>' +
      '<span class="pct">' + (done ? 'Lue' : l.minutes + ' min') + '</span></div>';
  }

  function lessonsTab() {
    const unlocked = Z.unlocked();
    const due = Z.due().length;
    const open = {};
    unlocked.forEach(g => { open[g.id] = true; });
    const ready = unlocked.map(g => {
      const m = Math.round(Z.mastery(g.id) * 100);
      return '<div class="drill' + (m === 100 ? ' done' : '') + '" role="button" tabindex="0" data-act="drill" data-id="' + g.id + '">' +
        '<strong>' + esc(g.title) + '</strong>' +
        '<span class="bar"><i style="width:' + m + '%"></i></span>' +
        '<small>' + (m === 100 ? 'Acquis' : m > 0 ? m + ' % acquis' : g.cards.length + ' cartes') + (g.play ? ' · au piano' : g.ear ? ' · à l\'oreille' : '') + '</small></div>';
    }).join('');
    const locked = Z.GROUPS.filter(g => !open[g.id]).map(g =>
      '<div class="drill locked" role="button" tabindex="0" data-act="item" data-type="lesson" data-id="' + g.lesson + '">' +
        '<strong>' + esc(g.title) + '</strong><small>' + ic('lock') + 'Leçon « ' + esc(DM.lessons.get(g.lesson).title) + ' »</small></div>'
    ).join('');
    const solf = DM.LESSONS.filter(l => l.kind === 'solfege');
    const gestes = DM.LESSONS.filter(l => l.kind === 'geste');

    return (unlocked.length
      ? '<section><div class="sec-head row-head"><div><h2>S\'entraîner</h2>' +
          '<p>Des séries courtes, à gros boutons. Ce que tu sais revient de moins en moins souvent ; ce qui coince revient vite.</p></div>' +
          '<button class="btn primary" data-act="review">' + ic('play') +
            '<span>' + (due > 1 ? 'Réviser · ' + due + ' cartes' : 'Série libre · 10 questions') + '</span></button>' +
        '</div><div class="drills">' + ready + '</div></section>'
      : '') +
      '<section><div class="sec-head"><h2>Les bons gestes</h2>' +
        '<p>Posture, forme de la main, doigtés, toucher : les habitudes à prendre dès le début.</p></div>' +
        '<div class="grid">' + gestes.map((l, i) => lessonCard(l, i + 1)).join('') + '</div></section>' +
      '<section><div class="sec-head"><h2>Solfège</h2>' +
        '<p>Quinze leçons courtes, à lire dans l\'ordre : chacune ouvre ses exercices.</p></div>' +
        '<div class="grid">' + solf.map((l, i) => lessonCard(l, i + 1)).join('') + '</div></section>' +
      (locked
        ? '<section><div class="sec-head"><h2>Exercices à débloquer</h2>' +
            '<p>Chaque série s\'ouvre quand tu as lu sa leçon.</p></div>' +
            '<div class="drills">' + locked + '</div></section>'
        : '');
  }

  ui.on('drill', el => {
    const g = Z.group(el.dataset.id);
    if (g) openQuiz({ groups: [g.id], n: Math.min(10, Math.max(6, g.cards.length)), back: () => DM.home.show('learn'), title: 'S\'entraîner' });
  });
  ui.on('review', () => openQuiz({ n: 10, back: () => DM.home.show('learn'), title: 'Révision' }));

  DM.home.addTab({ id: 'today', label: 'Aujourd\'hui', icon: 'sun', order: 1, render: todayTab });
  DM.home.addTab({ id: 'course', label: 'Parcours', icon: 'path', order: 2, render: courseTab });
  DM.home.addTab({ id: 'learn', label: 'Leçons', icon: 'book', order: 4, render: lessonsTab });

  DM.learn = {
    openLesson: openLesson, openQuiz: openQuiz, figHtml: figHtml, mountFigures: mountFigures,
    state: () => ({ lesson: LS, quiz: QZ })      // pour les vérifications
  };
})();
