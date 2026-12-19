/* Deux Mains — outils d'interface partagés : icônes, écrans, clics, dialogues, réglages. */
(function () {
  'use strict';
  const DM = window.DM;
  const store = DM.store;
  const input = DM.input;
  const app = document.getElementById('app');
  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = DM.escape;

  const ICON = {
    back: '<path d="M15 6l-6 6 6 6"/>',
    next: '<path d="M9 6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>',
    restart: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    ear: '<path d="M7 10a5 5 0 0 1 10 0c0 3-3 3.5-3 6.5a2.5 2.5 0 0 1-4.6 1.3"/><path d="M10 10.5a2 2 0 0 1 4 0"/>',
    hand: '<path d="M8 12.5V6.2a1.4 1.4 0 0 1 2.8 0V11M10.8 10.5V4.8a1.4 1.4 0 0 1 2.8 0v5.9M13.6 11V6.4a1.4 1.4 0 0 1 2.8 0v7.1"/><path d="M16.4 12.2l1.2-1.5a1.4 1.4 0 0 1 2.2 1.7l-2.9 5.3A5 5 0 0 1 12.5 20H12a5 5 0 0 1-4.4-2.6L5 12.6a1.4 1.4 0 0 1 2.4-1.4l.6 1.3"/>',
    note: '<path d="M10 17.5V6l9-2v11.5"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
    book: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5"/>',
    keys: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9.2 5v14M14.8 5v14M7.3 5v8M12 5v8M16.7 5v8" />',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
    path: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H14a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h5.8"/>',
    flame: '<path d="M12 21c3.6 0 6-2.5 6-6 0-4-3.5-5.5-4-10-3 1.5-4.5 4-4.5 6.5C8.5 11 7.5 10 7.5 8.5 6.3 10 6 12 6 14.500c0 3.800 2.400 6.500 6 6.500z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'
  };
  const ic = name => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[name] || '') + '</svg>';

  // iPhone ou iPad (l'iPad récent se présente comme un Mac, mais avec un écran tactile).
  const APPLE_MOBILE = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const clicks = {};
  const changes = {};
  const inputs = {};
  let current = null;      // écran affiché : { name, leave, refresh }
  let dialogEl = null;

  const ui = DM.ui = {
    app, $, esc, ic, ICON, APPLE_MOBILE,

    on(name, fn) { clicks[name] = fn; },
    onChange(name, fn) { changes[name] = fn; },
    onInput(name, fn) { inputs[name] = fn; },

    // Remplace l'écran. « leave » est appelé quand on le quitte, « refresh » quand un réglage a changé.
    show(name, html, hooks) {
      if (current && current.leave) current.leave();
      current = Object.assign({ name: name }, hooks || {});
      app.innerHTML = html;
      app.scrollTop = 0;
    },

    screen() { return current ? current.name : ''; },

    refresh() {
      if (current && current.refresh) current.refresh();
    },

    /* ---------- Piano : état de la connexion ---------- */

    midiLabel() {
      if (input.connected()) return { cls: 'on', text: 'Piano connecté' };
      return { cls: 'off', text: store.setting('noMidi', 'free') === 'screen' ? 'Sur l\'écran' : 'Sans écoute' };
    },

    midiPill() {
      const m = ui.midiLabel();
      return '<button class="pill ' + m.cls + '" data-act="midi"><i></i><span>' + m.text + '</span></button>';
    },

    updateMidiPills() {
      const m = ui.midiLabel();
      document.querySelectorAll('.pill[data-act="midi"]').forEach(el => {
        el.className = 'pill ' + m.cls;
        $('span', el).textContent = m.text;
      });
    },

    /* ---------- Dialogues ---------- */

    dialog(html, onMount) {
      ui.closeDialog();
      const el = document.createElement('div');
      el.className = 'modal';
      el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
      el.addEventListener('click', e => {
        if (e.target === el || e.target.closest('[data-close]')) ui.closeDialog();
      });
      document.body.appendChild(el);
      dialogEl = el;
      if (onMount) onMount(el);
      return el;
    },

    closeDialog() {
      if (dialogEl) dialogEl.remove();
      dialogEl = null;
    },

    dialogOpen() { return !!dialogEl; },

    // Bouton à deux temps pour les actions qu'on ne peut pas défaire.
    confirmButton(btn, label, run) {
      btn.addEventListener('click', () => {
        if (btn.dataset.sure) { run(); return; }
        btn.dataset.sure = '1';
        btn.textContent = label;
      });
    },

    errorDialog(title, message) {
      ui.dialog('<h2>' + esc(title) + '</h2><p>' + esc(message) + '</p><div class="row"><button class="btn primary" data-close>Fermer</button></div>');
    },

    seg(name, cur, options) {
      return '<div class="seg">' + options.map(o =>
        '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (o[0] === cur ? ' checked' : '') + '><span>' + o[1] + '</span></label>'
      ).join('') + '</div>';
    },

    midiDialog() {
      const st = input.status;
      let body;
      if (input.connected()) {
        body = '<p>Ton piano est reconnu : <strong>' + esc(st.inputs.join(', ')) + '</strong>.</p>' +
          "<p>L'app entend chaque note : elle attend la bonne touche, compte les erreurs et valide les étapes elle-même.</p>";
      } else {
        const why = st.state === 'unsupported' && APPLE_MOBILE
          ? "Sur iPad et iPhone, Safari ne sait pas écouter un piano branché en USB : le jour où tu auras ton câble, il faudra ouvrir l'app dans un navigateur qui le permet."
          : st.state === 'unsupported'
            ? "Ce navigateur ne sait pas écouter un piano branché en USB. Sur Mac, ouvre l'app dans Chrome."
            : st.state === 'denied'
              ? "L'accès aux appareils MIDI a été refusé. Autorise-le dans les réglages du site (l'icône à gauche de l'adresse), puis réessaie."
              : "Aucun piano détecté. Relie la prise USB TO HOST du piano à cet appareil, allume le piano, puis accepte la demande d'accès si le navigateur la pose.";
        body = "<p><strong>L'app n'entend pas ton piano pour l'instant.</strong></p>" +
          "<p>Ça n'empêche pas de travailler : tu joues sur ton vrai piano en suivant l'écran, l'app donne le tempo et peut jouer l'autre main. " +
          "À la fin de chaque passage, c'est toi qui dis si c'était réussi.</p>" +
          '<p class="quiet">' + esc(why) + '</p>';
      }
      ui.dialog('<h2>Ton piano et l\'app</h2>' + body +
        '<div class="row"><button class="btn" data-retry>Chercher le piano</button><button class="btn primary" data-close>Fermer</button></div>',
        el => {
          $('[data-retry]', el).addEventListener('click', () => {
            input.initMIDI().then(() => { if (dialogEl === el) ui.midiDialog(); });
          });
        });
    },

    settingsDialog() {
      const seg = ui.seg;
      ui.dialog('<h2>Réglages</h2>' +
        (DM.StaffView
          ? '<div class="field"><span>Dans le lecteur</span>' +
            seg('view', store.setting('view', 'roll'), [['roll', 'Notes qui descendent'], ['staff', 'Partition']]) + '</div>'
          : '') +
        '<div class="field"><span>Sur les notes</span>' +
          seg('labels', store.setting('labels', 'fingers'), [['fingers', 'Doigtés'], ['names', 'Nom des notes'], ['none', 'Rien']]) + '</div>' +
        '<div class="field"><span>Position des mains sur le clavier</span>' +
          seg('handsOn', store.setting('handsOn', 'on'), [['on', 'Afficher'], ['off', 'Masquer']]) + '</div>' +
        (input.connected()
          ? ''
          : '<div class="field"><span>Tant que le piano n\'est pas branché</span>' +
            seg('noMidi', store.setting('noMidi', 'free'), [['free', 'Je joue sur mon piano'], ['screen', 'Je joue sur l\'écran']]) + '</div>') +
        (input.connected() && input.outputs.length
          ? "<div class=\"field\"><span>Quand l'app joue</span>" +
            seg('sound', store.setting('sound', 'piano'), [['piano', 'Sur le piano'], ['device', 'Sur cet appareil']]) + '</div>'
          : '') +
        (DM.course
          ? '<div class="field"><span>Durée de la séance du jour</span>' +
            seg('sessionLen', String(store.setting('sessionLen', '20')), [['10', '10 min'], ['20', '20 min'], ['30', '30 min']]) + '</div>'
          : '') +
        '<div class="field version"><span>Ma progression</span>' +
          '<button class="btn" data-transfer>Transférer vers un autre appareil</button></div>' +
        '<div class="field version"><span>Version du ' + esc(DM.VERSION) + '</span>' +
          '<button class="btn" data-reload>' + ic('restart') + '<span>Recharger l\'app</span></button></div>' +
        '<div class="row"><button class="btn danger" data-reset>Effacer ma progression</button><button class="btn primary" data-close>Fermer</button></div>',
        el => {
          el.addEventListener('change', e => {
            if (!e.target.name) return;
            store.setSetting(e.target.name, e.target.value);
            ui.updateMidiPills();
            ui.refresh();
          });
          // Installée sur l'écran d'accueil, l'app n'a pas de bouton d'actualisation : celui-ci le remplace.
          $('[data-reload]', el).addEventListener('click', () => {
            store.flush();
            location.reload();
          });
          $('[data-transfer]', el).addEventListener('click', ui.transferDialog);
          ui.confirmButton($('[data-reset]', el), "Confirmer l'effacement", () => {
            store.reset();
            ui.closeDialog();
            ui.refresh();
          });
        });
    },

    // La progression vit dans ce navigateur. Pour changer de navigateur ou d'appareil, on l'emporte sous forme de texte.
    transferDialog() {
      ui.dialog('<h2>Transférer ma progression</h2>' +
        '<p>Ta progression est enregistrée dans ce navigateur, sur cet appareil. Pour la retrouver ailleurs, copie-la ici puis colle-la là-bas, au même endroit.</p>' +
        '<div class="row left"><button class="btn primary" data-copy>Copier ma progression</button></div>' +
        '<p class="note" data-copied hidden></p>' +
        '<label class="field"><span>Ou colle ici une progression copiée ailleurs</span>' +
          '<textarea name="paste" rows="3" placeholder="Colle le texte ici"></textarea></label>' +
        '<p class="err" hidden></p>' +
        '<div class="row"><button class="btn" data-close>Fermer</button><button class="btn danger" data-load>Remplacer la progression de cet appareil</button></div>',
        el => {
          $('[data-copy]', el).addEventListener('click', () => {
            const text = store.exportText();
            const done = ok => {
              const p = $('[data-copied]', el);
              p.hidden = false;
              p.textContent = ok
                ? 'Copié. Envoie-toi ce texte (Notes, message, e-mail) puis colle-le dans l\'app sur l\'autre appareil.'
                : 'La copie automatique n\'a pas marché : sélectionne le texte ci-dessous et copie-le.';
              if (!ok) {
                const area = $('textarea', el);
                area.value = text;
                area.focus();
                area.select();
              }
            };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
            else done(false);
          });
          ui.confirmButton($('[data-load]', el), 'Confirmer le remplacement', () => {
            const err = $('.err', el);
            try {
              store.importText($('textarea', el).value);
            } catch (e) {
              err.textContent = e.message;
              err.hidden = false;
              const btn = $('[data-load]', el);
              delete btn.dataset.sure;
              btn.textContent = 'Remplacer la progression de cet appareil';
              return;
            }
            DM.pieces.reload();
            ui.closeDialog();
            ui.refresh();
          });
        });
    }
  };

  /* ---------- Clics, réglages, raccourcis ---------- */

  app.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'LABEL') return;
    const fn = clicks[el.dataset.act];
    if (fn) fn(el, e);
  });
  app.addEventListener('change', e => {
    const name = e.target.dataset && e.target.dataset.act;
    if (name && changes[name]) changes[name](e.target, e);
  });
  app.addEventListener('input', e => {
    const name = e.target.dataset && e.target.dataset.act;
    if (name && inputs[name]) inputs[name](e.target, e);
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && dialogEl) { ui.closeDialog(); return; }
    if (dialogEl) return;
    // Une carte se déclenche aussi au clavier.
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[role="button"][data-act]')) e.target.click();
  });

  ui.on('midi', () => ui.midiDialog());
  ui.on('settings', () => ui.settingsDialog());
  input.onStatus(() => ui.updateMidiPills());
})();
