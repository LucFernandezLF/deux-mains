/* Deux Mains — le parcours (sept chapitres qui mêlent gestes, solfège, exercices et morceaux)
   et la séance du jour, composée chaque matin d'après l'endroit où tu en es. Logique pure.

   L'ordre du parcours suit une règle : dès le chapitre 2, tout ce qu'un morceau demande de lire (clé, notes,
   valeurs, silences, altérations, accords) a été expliqué par une leçon placée avant lui. Le chapitre 1 se joue
   d'abord par imitation ; seule la clé de fa y est expliquée avant le premier morceau à deux mains.
   Les tests vérifient cette règle : pense-y avant de déplacer une leçon ou un morceau. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};
  const C = DM.course = {};

  const L = id => ({ type: 'lesson', id: id });
  const M = id => ({ type: 'piece', id: id });

  DM.COURSE = [
    {
      id: 'c1', title: 'Poser les mains',
      goal: 'S\'installer, trouver ses notes, jouer des deux mains sans déplacer la main.',
      items: [L('G1'), L('G2'), L('G3'), L('S1'), L('G4'), M('ex-miroir'), L('S2'), L('S3'), M('ex-parallele'), L('G8'), M('tech-tierces'), L('S4'), M('ode-joie')]
    },
    {
      id: 'c2', title: 'Une main tient, l\'autre chante',
      goal: 'Faire deux choses différentes : une main tient une note pendant que l\'autre joue.',
      items: [L('G5'), M('ex-gauche-tient'), L('S5'), M('ex-deux-pour-une'), L('S6'), L('S7'), M('vous-dirai-je')]
    },
    {
      id: 'c3', title: 'Chacun son tour',
      goal: 'Les mains se relaient, échangent leurs rôles et changent de place.',
      items: [M('ex-chacun-son-tour'), L('G9'), L('S8'), M('ex-gauche-marche'), M('clair-lune'), L('S9'), M('claire-fontaine'), M('frere-jacques')]
    },
    {
      id: 'c4', title: 'Les accords',
      goal: 'Accompagner une mélodie avec des accords, sans regarder la main gauche.',
      items: [L('S10'), L('S11'), L('G7'), M('ex-accords'), M('nouveau-monde'), M('tech-arpege-do'), M('canon-pachelbel'), M('berceuse-brahms'), M('douce-nuit')]
    },
    {
      id: 'c5', title: 'Les croches',
      goal: 'Deux notes par temps, et des mains qui ne vont plus à la même vitesse.',
      items: [M('ex-deux-contre-un'), M('ex-alberti'), M('ex-contretemps'), M('oh-susanna'), M('vive-le-vent'), M('anges-campagnes')]
    },
    {
      id: 'c6', title: 'Gammes et tonalités',
      goal: 'Le passage du pouce, les touches noires, une première tonalité.',
      items: [L('G6'), M('tech-gamme-do-miroir'), M('tech-gamme-do'), M('cancan'), L('S12'), M('greensleeves'), L('S13'), M('tech-cinq-doigts-sol'), M('tech-gamme-sol'), M('menuet-sol')]
    },
    {
      id: 'c7', title: 'Vers les vrais morceaux',
      goal: 'Doubles croches, mesures à la croche, nuances, et de vraies pages du grand répertoire.',
      items: [L('S14'), M('tech-hanon-1'), M('au-matin'), M('prelude-do'), M('sonate-facile'), L('S15'), M('gymnopedie-1'), M('lettre-elise')]
    }
  ];

  const ACQUIRED = 0.6;       // part des étapes validées à partir de laquelle un morceau compte comme acquis
  C.ACQUIRED = ACQUIRED;

  const piece = id => DM.pieces.get(id);

  // 'todo' (à faire) | 'started' (commencé) | 'done' (acquis) | 'mastered' (maîtrisé)
  C.status = function (item) {
    if (item.type === 'lesson') return DM.lessons.done(item.id) ? 'done' : 'todo';
    const p = piece(item.id);
    if (!p) return 'todo';
    const v = DM.progress.piece(p);
    return v >= 1 - 1e-9 ? 'mastered' : v >= ACQUIRED ? 'done' : v > 0 ? 'started' : 'todo';
  };
  const isDone = item => {
    const s = C.status(item);
    return s === 'done' || s === 'mastered';
  };

  // Le chapitre en cours : le premier où il reste quelque chose à faire.
  C.current = function () {
    for (let i = 0; i < DM.COURSE.length; i++) {
      if (!DM.COURSE[i].items.every(isDone)) return i;
    }
    return DM.COURSE.length - 1;
  };

  // Les chapitres, prêts à afficher.
  C.chapters = function () {
    const cur = C.current();
    return DM.COURSE.map((ch, i) => {
      const items = ch.items.map(it => {
        const status = C.status(it);
        if (it.type === 'lesson') {
          const l = DM.lessons.get(it.id);
          return { type: 'lesson', id: it.id, kind: l.kind, title: l.title, sub: l.kind === 'geste' ? 'Le bon geste' : 'Solfège', status: status };
        }
        const p = piece(it.id);
        return { type: 'piece', id: it.id, kind: p.kind, title: p.title, sub: p.kind === 'piece' ? 'Morceau' : p.kind === 'technique' ? 'Technique' : 'Coordination', status: status };
      });
      const done = items.filter(x => x.status === 'done' || x.status === 'mastered').length;
      return {
        id: ch.id, n: i + 1, title: ch.title, goal: ch.goal, items: items, done: done, total: items.length,
        state: done === items.length ? 'done' : i === cur ? 'current' : i < cur ? 'done' : 'ahead'
      };
    });
  };

  // La prochaine chose à faire dans le parcours.
  C.next = function () {
    const ch = DM.COURSE[C.current()];
    return ch.items.find(it => !isDone(it)) || null;
  };

  /* ---------- La séance du jour ---------- */

  // Compose la séance : une liste de blocs { key, action }.
  // len : '10', '20' ou '30' (minutes, comme dans les réglages)
  C.plan = function (day, len) {
    const cur = C.current();
    const open = [];                                   // tout ce qui est accessible : chapitres jusqu'à celui en cours
    for (let i = 0; i <= cur; i++) DM.COURSE[i].items.forEach(it => open.push(it));
    const lessons = kind => open.filter(it => it.type === 'lesson' && DM.lessons.get(it.id).kind === kind && !isDone(it));
    const pieces = kinds => open.filter(it => it.type === 'piece' && kinds.indexOf(piece(it.id).kind) >= 0);
    const blocks = [];

    // Le bon geste : la prochaine leçon de technique à lire.
    const geste = lessons('geste')[0];
    // Solfège : on révise s'il y a de quoi, sinon on lit la leçon suivante.
    const nextSolf = lessons('solfege')[0];
    const unlocked = DM.solfege.unlocked();
    const due = DM.solfege.due(day, unlocked).length;
    let solf = null;
    if (unlocked.length && (due >= 5 || !nextSolf)) solf = { type: 'quiz' };
    else if (nextSolf) solf = { type: 'lesson', id: nextSolf.id };

    // Échauffement : un exercice en cours, sinon le prochain, sinon un déjà acquis (il change chaque jour).
    const drills = pieces(['exercise', 'technique']);
    const warmItem = drills.find(it => C.status(it) === 'started') || drills.find(it => C.status(it) === 'todo') ||
      (drills.length ? drills[day % drills.length] : null);

    // Le morceau du moment : le premier qui n'est pas encore acquis, sinon le premier pas encore maîtrisé.
    const songs = pieces(['piece']);
    const workItem = songs.find(it => !isDone(it)) || songs.find(it => C.status(it) !== 'mastered') ||
      (songs.length ? songs[day % songs.length] : null);

    // Un morceau importé en cours de travail.
    const own = DM.pieces.all().filter(p => p.imported && DM.progress.piece(p) < 1 - 1e-9)[0];

    // Pour le plaisir : rejouer en entier un morceau déjà acquis.
    const known = DM.pieces.all().filter(p => p.kind === 'piece' && DM.progress.piece(p) >= ACQUIRED && (!workItem || p.id !== workItem.id));
    const fun = known.length ? known[day % known.length] : null;

    const add = (key, action) => { if (action) blocks.push({ key: key, action: action }); };
    if (len === '10') {
      // Une seule lecture ou révision, puis le morceau.
      if (geste && (!solf || day % 2 === 0)) add('geste', { type: 'lesson', id: geste.id });
      else add('solf', solf);
      add('work', workItem ? { type: 'piece', id: workItem.id } : warmItem ? { type: 'piece', id: warmItem.id } : null);
    } else {
      add('geste', geste ? { type: 'lesson', id: geste.id } : null);
      add('warm', warmItem ? { type: 'piece', id: warmItem.id } : null);
      add('solf', solf);
      add('work', workItem ? { type: 'piece', id: workItem.id } : null);
      add('own', own ? { type: 'piece', id: own.id } : null);
      if (len === '30') add('play', fun ? { type: 'piece', id: fun.id, full: true } : null);
    }
    return { len: len, blocks: blocks };
  };

  const TITLE = { geste: 'Le bon geste', warm: 'Échauffement', solf: 'Solfège', work: 'Ton morceau du moment', own: 'Ton morceau importé', play: 'Pour le plaisir' };
  const MINUTES = { warm: 4, work: 8, own: 6, play: 3 };

  // Ce qu'il faut afficher pour un bloc : { title, sub, minutes }, ou null si son contenu n'existe plus.
  // done : le bloc est déjà fait (on n'annonce plus alors l'étape suivante du morceau).
  C.describe = function (block, day, done) {
    const a = block.action;
    const out = { title: TITLE[block.key] || '', sub: '', minutes: MINUTES[block.key] || 3 };
    if (a.type === 'lesson') {
      const l = DM.lessons.get(a.id);
      if (!l) return null;
      out.sub = l.title;
      out.minutes = l.minutes;
    } else if (a.type === 'quiz') {
      const due = DM.solfege.due(day).length;
      out.sub = done ? 'Série faite' : due > 1 ? due + ' cartes à revoir' : 'Huit questions pour s\'entraîner';
    } else {
      const p = piece(a.id);
      if (!p) return null;
      const next = a.full ? null : DM.progress.next(p);
      out.sub = p.title + (done ? '' : a.full ? ' · en entier' : next ? ' · ' + DM.progress.describe(next) : ' · tout est validé, rejoue-le pour le plaisir');
    }
    return out;
  };

  // Ce qui vient d'être fait compte pour la séance du jour, d'où qu'on l'ait ouvert (séance, parcours ou onglets).
  // what : { type: 'lesson', id } ou { type: 'quiz' }
  C.did = function (what) {
    const plan = DM.store.day().plan;
    if (!plan) return;
    plan.blocks.forEach(b => {
      if (b.action.type === what.type && (what.type === 'quiz' || b.action.id === what.id)) DM.store.markBlock(b.key);
    });
  };

  // Un morceau vient d'être joué. Son bloc de la séance est fait quand l'étape est validée, ou quand on y a joué
  // assez longtemps (une étape qui résiste ne doit pas bloquer la séance) ; « pour le plaisir », une fois suffit.
  // info : { validated, seconds (temps passé à jouer depuis l'ouverture du morceau) }
  C.ENOUGH = 0.6;                                   // part de la durée annoncée qu'il faut avoir vraiment jouée
  C.played = function (id, info) {
    const plan = DM.store.day().plan;
    if (!plan) return;
    plan.blocks.forEach(b => {
      if (b.action.type !== 'piece' || b.action.id !== id) return;
      const enough = info.seconds >= (MINUTES[b.key] || 3) * 60 * C.ENOUGH;
      if (info.validated || enough || b.key === 'play') DM.store.markBlock(b.key);
    });
  };

  // La séance d'aujourd'hui. Elle est fixée à la première ouverture de la journée, pour ne pas changer en cours de route.
  C.session = function () {
    const store = DM.store;
    const day = DM.dayNum();
    const len = String(store.setting('sessionLen', '20'));
    const rec = store.day();
    let plan = rec.plan;
    if (!plan || plan.len !== len) {
      const old = plan;
      plan = C.plan(day, len);
      // Changement de durée en cours de journée : ce qui est déjà fait reste tel qu'il a été fait,
      // même si une durée intermédiaire n'avait pas ce bloc (kept s'en souvient).
      const kept = Object.assign({}, old && old.kept);
      if (old) old.blocks.forEach(b => { if (rec[b.key]) kept[b.key] = b.action; });
      plan.blocks.forEach(b => { if (kept[b.key]) b.action = kept[b.key]; });
      plan.kept = kept;
      // On ne garde que la séance du jour : celles des jours passés ne servent plus.
      const days = store.data().days;
      Object.keys(days).forEach(k => { delete days[k].plan; });
      store.setDay({ plan: plan });
    }
    const now = store.day();
    const blocks = [];
    plan.blocks.forEach(b => {
      const done = !!now[b.key];
      const d = C.describe(b, day, done);
      if (d) blocks.push(Object.assign({ key: b.key, action: b.action, done: done }, d));
    });
    return {
      len: len,
      blocks: blocks,
      minutes: blocks.reduce((sum, b) => sum + b.minutes, 0),
      done: blocks.filter(b => b.done).length
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
