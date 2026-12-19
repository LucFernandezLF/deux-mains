/* Deux Mains — mémoire locale : progression, temps de pratique, réglages, morceaux importés.
   Tout reste sur l'appareil (localStorage). */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const KEY = 'deuxmains.v1';
  let mem = null;
  let dirty = false;

  function data() {
    if (mem) return mem;
    try {
      mem = JSON.parse(root.localStorage.getItem(KEY)) || {};
    } catch (e) {
      mem = {};
    }
    mem.progress = mem.progress || {};
    mem.imported = mem.imported || [];
    mem.settings = mem.settings || {};
    mem.log = mem.log || {};
    return mem;
  }

  function save() {
    dirty = false;
    try {
      root.localStorage.setItem(KEY, JSON.stringify(mem));
    } catch (e) { /* stockage plein ou indisponible : on continue sans sauvegarder */ }
  }

  function dayKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  DM.store = {
    data,
    save,

    step(pieceId, secKey, stepKey) {
      const p = data().progress[pieceId];
      return (p && p[secKey] && p[secKey][stepKey]) || null;
    },

    record(pieceId, secKey, stepKey, score, validated) {
      const d = data();
      const p = d.progress[pieceId] = d.progress[pieceId] || {};
      const s = p[secKey] = p[secKey] || {};
      const e = s[stepKey] = s[stepKey] || { best: 0, ok: false, tries: 0 };
      e.tries++;
      if (score > e.best) e.best = Math.round(score * 1000) / 1000;
      if (validated) e.ok = true;
      e.at = Date.now();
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

    // Temps de pratique, en secondes, rangé par jour.
    addPractice(sec) {
      const d = data();
      const k = dayKey(new Date());
      d.log[k] = (d.log[k] || 0) + sec;
      dirty = true;
    },

    flush() {
      if (dirty) save();
    },

    today() {
      return data().log[dayKey(new Date())] || 0;
    },

    // Nombre de jours d'affilée avec au moins une minute de pratique.
    streak() {
      const log = data().log;
      const d = new Date();
      let n = 0;
      if ((log[dayKey(d)] || 0) < 60) d.setDate(d.getDate() - 1);
      while ((log[dayKey(d)] || 0) >= 60) {
        n++;
        d.setDate(d.getDate() - 1);
      }
      return n;
    },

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

    // Efface la progression et le temps de pratique. Les morceaux importés et les préférences restent.
    reset() {
      const d = data();
      d.progress = {};
      d.log = {};
      Object.keys(d.settings).forEach(k => {
        if (k.indexOf('sec:') === 0) delete d.settings[k];   // dernière section ouverte de chaque morceau
      });
      save();
    }
  };

  if (root.setInterval && root.addEventListener) {
    root.setInterval(() => DM.store.flush(), 5000);
    root.addEventListener('pagehide', () => DM.store.flush());
  }
})(typeof window !== 'undefined' ? window : globalThis);
