/* Deux Mains — mémoire locale : progression, leçons lues, révisions de solfège, séances, réglages, morceaux importés.
   Tout reste sur l'appareil (localStorage). */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const KEY = 'deuxmains.v1';
  let mem = null;
  let dirty = false;

  function shape(m) {
    m.progress = m.progress || {};     // morceau → section → étape → { best, ok, tries, at, by }
    m.imported = m.imported || [];
    m.settings = m.settings || {};
    m.log = m.log || {};               // jour → secondes de pratique
    m.lessons = m.lessons || {};       // leçon → { done: jour, quiz: meilleure note }
    m.cards = m.cards || {};           // carte de solfège → { box, due, seen, ok }
    m.days = m.days || {};             // jour → { bloc de la séance : 1 }
    return m;
  }

  function data() {
    if (mem) return mem;
    try {
      mem = JSON.parse(root.localStorage.getItem(KEY)) || {};
    } catch (e) {
      mem = {};
    }
    return shape(mem);
  }

  function save() {
    dirty = false;
    try {
      root.localStorage.setItem(KEY, JSON.stringify(mem));
    } catch (e) { /* stockage plein ou indisponible : on continue sans sauvegarder */ }
  }

  const keyOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  DM.store = {
    data,
    save,

    step(pieceId, secKey, stepKey) {
      const p = data().progress[pieceId];
      return (p && p[secKey] && p[secKey][stepKey]) || null;
    },

    // by : qui a jugé. 'midi' ou 'screen' quand l'app a entendu les notes, 'self' quand c'est toi qui valides.
    record(pieceId, secKey, stepKey, score, validated, by) {
      const d = data();
      const p = d.progress[pieceId] = d.progress[pieceId] || {};
      const s = p[secKey] = p[secKey] || {};
      const e = s[stepKey] = s[stepKey] || { best: 0, ok: false, tries: 0 };
      e.tries++;
      if (score > e.best) e.best = Math.round(score * 1000) / 1000;
      if (validated) {
        // Une étape validée à l'oreille peut ensuite être confirmée par l'app, jamais l'inverse.
        if (!e.ok || (e.by === 'self' && by && by !== 'self')) e.by = by || 'midi';
        e.ok = true;
      }
      e.at = DM.clock.now();
      save();
    },

    setting(name, def) {
      const v = data().settings[name];
      return v == null ? def : v;
    },

    setSetting(name, value) {
      data().settings[name] = value;
      save();
    },

    /* ----- Leçons et cartes de révision ----- */

    lesson(id) {
      return data().lessons[id] || null;
    },

    setLesson(id, patch) {
      const d = data();
      d.lessons[id] = Object.assign(d.lessons[id] || {}, patch);
      save();
    },

    card(key) {
      return data().cards[key] || null;
    },

    setCard(key, card) {
      data().cards[key] = card;
      dirty = true;
    },

    /* ----- Séance du jour ----- */

    day(key) {
      return data().days[key || DM.dayKey()] || {};
    },

    // Complète la fiche du jour (par exemple avec la séance prévue).
    setDay(patch) {
      const d = data();
      const k = DM.dayKey();
      d.days[k] = Object.assign(d.days[k] || {}, patch);
      save();
    },

    markBlock(name) {
      const d = data();
      const k = DM.dayKey();
      d.days[k] = d.days[k] || {};
      if (!d.days[k][name]) {
        d.days[k][name] = 1;
        save();
      }
    },

    /* ----- Temps de pratique ----- */

    // En secondes, rangé par jour.
    addPractice(sec) {
      if (!(sec > 0)) return;
      const d = data();
      const k = DM.dayKey();
      d.log[k] = (d.log[k] || 0) + sec;
      dirty = true;
    },

    flush() {
      if (dirty) save();
    },

    today() {
      return data().log[DM.dayKey()] || 0;
    },

    // Nombre de jours d'affilée avec au moins une minute de pratique.
    streak() {
      const log = data().log;
      const d = new Date(DM.clock.now());
      let n = 0;
      if ((log[keyOf(d)] || 0) < 60) d.setDate(d.getDate() - 1);
      while ((log[keyOf(d)] || 0) >= 60) {
        n++;
        d.setDate(d.getDate() - 1);
      }
      return n;
    },

    // Les sept derniers jours, du plus ancien à aujourd'hui : [{ key, label, sec }].
    week() {
      const log = data().log;
      const out = [];
      const d = new Date(DM.clock.now());
      d.setDate(d.getDate() - 6);
      for (let i = 0; i < 7; i++) {
        out.push({ key: keyOf(d), label: 'DLMMJVS'[d.getDay()], sec: log[keyOf(d)] || 0 });
        d.setDate(d.getDate() + 1);
      }
      return out;
    },

    /* ----- Morceaux importés ----- */

    addImported(piece) {
      const d = data();
      d.imported = d.imported.filter(p => p.id !== piece.id);
      d.imported.push(piece);
      save();
    },

    removeImported(id) {
      const d = data();
      d.imported = d.imported.filter(p => p.id !== id);
      delete d.progress[id];
      save();
    },

    /* ----- Tout effacer, tout emporter ----- */

    // Efface la progression, les leçons, les révisions et le temps de pratique.
    // Les morceaux importés et les préférences restent.
    reset() {
      const d = data();
      d.progress = {};
      d.log = {};
      d.lessons = {};
      d.cards = {};
      d.days = {};
      Object.keys(d.settings).forEach(k => {
        if (k.indexOf('sec:') === 0) delete d.settings[k];   // dernière section ouverte de chaque morceau
      });
      save();
    },

    // Tout ce que l'app a retenu, sous forme de texte à copier vers un autre navigateur ou un autre appareil.
    exportText() {
      return JSON.stringify({ app: 'deux-mains', version: 1, saved: DM.dayKey(), data: data() });
    },

    // Remplace la mémoire de cet appareil par un texte exporté. Lève une erreur lisible si le texte n'en est pas un.
    importText(text) {
      let parsed;
      try {
        parsed = JSON.parse(String(text).trim());
      } catch (e) {
        throw new Error("Ce texte n'est pas une sauvegarde de Deux Mains : il est incomplet ou abîmé.");
      }
      if (!parsed || parsed.app !== 'deux-mains' || !parsed.data || typeof parsed.data !== 'object') {
        throw new Error("Ce texte n'est pas une sauvegarde de Deux Mains.");
      }
      mem = shape(parsed.data);
      save();
    }
  };

  if (root.setInterval && root.addEventListener) {
    root.setInterval(() => DM.store.flush(), 5000);
    root.addEventListener('pagehide', () => DM.store.flush());
  }
})(typeof window !== 'undefined' ? window : globalThis);
