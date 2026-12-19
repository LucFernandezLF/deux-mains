/* Deux Mains — l'accueil : un en-tête, des onglets, et l'onglet « Morceaux » (bibliothèque, écoute et import).
   Les autres onglets (Aujourd'hui, Parcours, Leçons) s'ajoutent d'eux-mêmes depuis leurs fichiers. */
(function () {
  'use strict';
  const DM = window.DM;
  const store = DM.store;
  const ui = DM.ui;
  const P = DM.progress;
  const $ = ui.$;
  const esc = ui.esc;
  const ic = ui.ic;

  const LEVEL = ['', 'Débutant', 'Facile', 'Intermédiaire'];
  const tabs = [];
  let current = '';

  const home = DM.home = {
    // t : { id, label, icon, order, render() → html, mount(el) facultatif }
    addTab(t) {
      tabs.push(t);
      tabs.sort((a, b) => a.order - b.order);
    },

    show(id) {
      if (id) current = id;
      if (!tabs.some(t => t.id === current)) current = tabs[0].id;
      const tab = tabs.find(t => t.id === current);
      const mins = Math.round(store.today() / 60);
      const streak = store.streak();
      ui.show('home',
        '<div class="screen library">' +
          '<header class="top">' +
            '<div class="brand"><span class="logo"><i></i><i></i></span><div><h1>Deux Mains</h1><p>Ton répétiteur de piano</p></div></div>' +
            '<div class="top-right">' +
              '<span class="stat"><strong>' + mins + ' min</strong> aujourd\'hui' +
                (streak > 1 ? ' · <strong>' + streak + ' jours</strong> d\'affilée' : '') + '</span>' +
              ui.midiPill() +
              '<button class="ibtn" data-act="settings" aria-label="Réglages">' + ic('sliders') + '</button>' +
            '</div>' +
          '</header>' +
          (tabs.length > 1
            ? '<nav class="tabs" aria-label="Rubriques">' + tabs.map(t =>
              '<button class="tab' + (t === tab ? ' cur' : '') + '" data-act="tab" data-tab="' + t.id + '"' + (t === tab ? ' aria-current="page"' : '') + '>' +
              ic(t.icon) + '<span>' + esc(t.label) + '</span></button>').join('') + '</nav>'
            : '') +
          '<main class="lib" data-tab="' + tab.id + '">' + tab.render() + '</main>' +
        '</div>',
        { refresh: () => home.show(), leave: () => DM.preview.stop() });
      if (tab.mount) tab.mount($('.lib', ui.app));
    },

    tab() { return current; },

    // Une carte de morceau, réutilisée par les autres onglets.
    card: card,
    level: p => (p.imported ? 'Importé' : p.kind === 'exercise' ? 'Exercice' : p.kind === 'technique' ? 'Technique' : LEVEL[p.level] || '')
  };

  /* ---------- Onglet Morceaux ---------- */

  function card(p, tag) {
    const done = P.piece(p);
    const pc = Math.round(done * 100);
    const sub = p.imported ? (p.autoFingered ? 'Fichier MIDI · doigtés proposés' : 'Fichier MIDI') : p.kind === 'piece' ? p.composer : p.short;
    return '<div class="card' + (pc === 100 ? ' done' : '') + '" role="button" tabindex="0" data-act="piece" data-id="' + esc(p.id) + '">' +
      '<span class="tag">' + esc(tag || home.level(p)) + '</span>' +
      '<h3>' + esc(p.title) + '</h3>' +
      '<p>' + esc(sub) + '</p>' +
      '<div class="foot"><div class="prog">' +
        '<span class="bar"><i style="width:' + pc + '%"></i></span>' +
        '<span class="pct">' + (pc === 100 ? 'Maîtrisé' : pc > 0 ? pc + ' %' : 'À découvrir') + '</span>' +
      '</div>' + DM.preview.button(p) + '</div>' +
      (p.imported ? '<button class="del" data-act="del" data-id="' + esc(p.id) + '" aria-label="Supprimer ' + esc(p.title) + '">' + ic('close') + '</button>' : '') +
      '</div>';
  }

  function piecesTab() {
    const all = DM.pieces.all();
    // Du plus simple au plus difficile ; à niveau égal, l'ordre du parcours. Les morceaux importés ferment la marche.
    const rank = p => (p.imported ? 9 : p.level || 1);
    const pieces = all.filter(p => p.kind === 'piece').sort((a, b) => rank(a) - rank(b));
    const exercises = all.filter(p => p.kind === 'exercise');
    const technique = all.filter(p => p.kind === 'technique');
    return '<section><div class="sec-head"><h2>Morceaux</h2>' +
        '<p>Chaque morceau se travaille par petites sections : une main, puis l\'autre, puis les deux. ' +
          'Le bouton rond d\'une carte te le fait écouter.</p></div>' +
        '<div class="grid">' + pieces.map(p => card(p)).join('') +
          '<label class="card import">' + ic('plus') + '<h3>Importer un morceau</h3><p>Ajoute un fichier MIDI (.mid) de ton choix : l\'app propose les doigtés.</p>' +
          '<input type="file" data-act="import" accept=".mid,.midi,audio/midi,audio/x-midi" hidden></label>' +
        '</div></section>' +
      '<section><div class="sec-head"><h2>Exercices de coordination</h2>' +
        '<p>Dix exercices gradués pour apprendre aux deux mains à faire des choses différentes.</p></div>' +
        '<div class="grid">' + exercises.map((p, i) => card(p, 'Exercice ' + (i + 1))).join('') + '</div></section>' +
      '<section><div class="sec-head"><h2>Technique et gammes</h2>' +
        '<p>Gammes, arpèges et déliateurs : cinq minutes en début de séance suffisent.</p></div>' +
        '<div class="grid">' + technique.map(p => card(p)).join('') + '</div></section>';
  }

  home.addTab({ id: 'pieces', label: 'Morceaux', icon: 'note', order: 3, render: piecesTab });

  /* ---------- Import d'un fichier MIDI ---------- */

  function importFile(file) {
    const reader = new FileReader();
    reader.onerror = () => ui.errorDialog('Import impossible', "Le fichier n'a pas pu être lu.");
    reader.onload = () => {
      let parsed;
      let sources;
      try {
        parsed = DM.parseMidi(reader.result);
        sources = DM.midiSources(parsed);
        if (!sources.length) throw new Error('Ce fichier ne contient aucune note à jouer.');
      } catch (e) {
        ui.errorDialog('Import impossible', e.message);
        return;
      }
      const guess = DM.guessHands(sources);
      const name = file.name.replace(/\.(mid|midi|kar)$/i, '').replace(/[_]+/g, ' ').trim() || 'Morceau importé';
      const option = (value, cur, label) => '<option value="' + value + '"' + (value === cur ? ' selected' : '') + '>' + label + '</option>';
      const register = avg => (avg < 55 ? 'grave' : avg < 67 ? 'médium' : 'aigu');
      ui.dialog('<h2>Importer un morceau</h2>' +
        '<label class="field"><span>Titre</span><input type="text" name="title" value="' + esc(name) + '"></label>' +
        '<div class="field"><span>Quelle piste pour quelle main ?</span><div class="tracks">' +
          sources.map((s, i) => '<div class="trk"><div><strong>' + esc(s.name) + '</strong>' +
            '<small>' + s.count + ' notes · registre ' + register(s.avg) + '</small></div>' +
            '<select data-src="' + i + '" aria-label="Main pour ' + esc(s.name) + '">' +
              option('R', guess[i], 'Main droite') + option('L', guess[i], 'Main gauche') +
              option('split', guess[i], 'Les deux, coupées au do central') + option('skip', guess[i], 'Ignorer') +
            '</select></div>').join('') +
        '</div></div>' +
        '<p class="quiet">L\'app proposera un doigté pour chaque note. C\'est une suggestion calculée : si un doigté te gêne, fie-toi à ta main.</p>' +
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
              DM.pieces.reload();
              ui.closeDialog();
              DM.player.open(piece.id);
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
    const p = DM.pieces.get(id);
    if (!p) return;
    ui.dialog('<h2>Supprimer ce morceau ?</h2><p>« ' + esc(p.title) + ' » et sa progression seront effacés de cet appareil.</p>' +
      '<div class="row"><button class="btn" data-close>Annuler</button><button class="btn danger" data-sure>Supprimer</button></div>',
      el => {
        $('[data-sure]', el).addEventListener('click', () => {
          store.removeImported(id);
          DM.pieces.reload();
          ui.closeDialog();
          home.show();
        });
      });
  }

  ui.on('tab', el => home.show(el.dataset.tab));
  ui.on('piece', el => DM.player.open(el.dataset.id));
  ui.on('del', el => deleteDialog(el.dataset.id));
  ui.onChange('import', el => {
    if (el.files && el.files[0]) importFile(el.files[0]);
    el.value = '';
  });
})();
