/* Deux Mains — l'aperçu : écouter un morceau depuis sa carte, sans ouvrir le lecteur.
   Un seul aperçu à la fois. Il joue le morceau en entier, à son tempo, avec le son choisi dans les réglages
   (le synthé de l'app, ou le piano lui-même quand il est branché dans les deux sens).
   Les boutons portent data-act="preview", data-id et data-title : ce fichier les tient à jour tout seul. */
(function () {
  'use strict';
  const DM = window.DM;
  const audio = DM.audio;
  const ui = DM.ui;

  const LEAD = 0.15;         // un souffle avant la première note, en secondes
  const TAIL = 0.7;          // le temps de laisser s'éteindre la dernière
  const AHEAD = 1.2;         // ce que l'on programme d'avance au synthé…
  const AHEAD_PIANO = 0.25;  // …et au piano, où une note envoyée ne se rattrape plus
  let cur = null;            // { id, plan, group, t0, next, timer, born }

  function paint() {
    const done = cur ? DM.clamp((cur.group.now() - cur.t0) / Math.max(0.1, cur.plan.length), 0, 1) : 0;
    document.querySelectorAll('[data-act="preview"]').forEach(b => {
      const on = !!cur && b.dataset.id === cur.id;
      if (b.classList.contains('on') !== on) {
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.setAttribute('aria-label', (on ? 'Arrêter l\'écoute de ' : 'Écouter ') + b.dataset.title);
        b.innerHTML = ui.ic(on ? 'stop' : 'play');
      }
      if (on) b.style.setProperty('--p', done.toFixed(3));
      else b.style.removeProperty('--p');
    });
  }

  function tick() {
    if (!cur) return;
    const g = cur.group;
    // Le navigateur garde le son en veille : on n'insiste pas, le prochain appui réessaiera.
    if (!g.running() && performance.now() - cur.born > 3000) { preview.stop(); return; }
    const now = g.now();
    const horizon = now + (g.piano ? AHEAD_PIANO : AHEAD);
    const notes = cur.plan.notes;
    while (cur.next < notes.length && cur.t0 + notes[cur.next].at < horizon) {
      const n = notes[cur.next++];
      g.play(n.midi, cur.t0 + n.at, n.dur, n.vel);
    }
    if (now >= cur.t0 + cur.plan.length + TAIL) { preview.stop(); return; }
    paint();
  }

  const preview = DM.preview = {
    // L'identifiant du morceau en cours d'écoute, ou ''.
    current() { return cur ? cur.id : ''; },

    // Lance l'aperçu d'un morceau (et arrête celui qui jouait). Faux si rien n'a pu partir.
    start(id) {
      preview.stop();
      const piece = DM.pieces.get(id);
      if (!piece) return false;
      audio.unlock();
      const group = audio.group();
      const plan = DM.listenPlan(piece);
      if (!group.ready || !plan.notes.length) return false;
      cur = { id: id, plan: plan, group: group, t0: group.now() + LEAD, next: 0, born: performance.now(), timer: 0 };
      cur.timer = setInterval(tick, 80);
      tick();
      return true;
    },

    stop() {
      if (!cur) return;
      clearInterval(cur.timer);
      cur.group.stop();
      cur = null;
      paint();
    },

    // Un appui sur le bouton : écouter, ou arrêter si c'est ce morceau qui joue.
    toggle(id) {
      if (cur && cur.id === id) { preview.stop(); return false; }
      return preview.start(id);
    },

    // Le bouton à poser sur une carte.
    button(piece) {
      return '<button class="pv" data-act="preview" data-id="' + ui.esc(piece.id) + '" data-title="' + ui.esc(piece.title) + '"' +
        ' aria-pressed="false" aria-label="Écouter ' + ui.esc(piece.title) + '">' + ui.ic('play') + '</button>';
    }
  };

  ui.on('preview', el => preview.toggle(el.dataset.id));

  // L'app passe à l'arrière-plan (autre onglet, écran verrouillé) : on se tait.
  document.addEventListener('visibilitychange', () => { if (document.hidden) preview.stop(); });
  window.addEventListener('pagehide', () => preview.stop());
})();
