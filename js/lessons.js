/* Deux Mains — les leçons : le solfège (S1 à S15) et les bons gestes (G1 à G9).
   Chaque leçon tient en quelques pages courtes, avec un schéma, et ouvre des exercices.

   Une page : { title, body: [paragraphes], fig: un schéma ou une liste de schémas }
   Un schéma : { type: 'kb', o }                    clavier annoté (voir figures.js)
               { type: 'staff', spec }              extrait sur portée (voir DM.staffFigure)
               { type: 'staffs', list: [{ spec, caption }] }
               { type: 'symbols', list: [{ spec, caption }] }     signes seuls (voir DM.staffSymbol)
               { type: 'hands', o } · { type: 'shapes', list } · { type: 'posture', legend } · { type: 'chips', list }
               { type: 'hairpins' }
   Sur chacun, caption ajoute une légende. */
(function (root) {
  'use strict';
  const DM = root.DM = root.DM || {};

  const badge = (midi, text, tone) => ({ midi: midi, text: String(text), badge: true, tone: tone || 'rh' });
  const named = (list, tone) => list.map(m => ({ midi: m, text: DM.noteName(m), tone: tone || 'rh' }));
  const RH5 = [badge(60, 1), badge(62, 2), badge(64, 3), badge(65, 4), badge(67, 5)];
  const LH5 = [badge(48, 5, 'lh'), badge(50, 4, 'lh'), badge(52, 3, 'lh'), badge(53, 2, 'lh'), badge(55, 1, 'lh')];

  const SOLFEGE = [
    {
      id: 'S1', title: 'Le clavier', short: 'Retrouver chaque note grâce aux touches noires.', minutes: 4,
      drills: ['kb-white', 'kb-black'],
      pages: [
        {
          title: 'Les touches noires sont tes repères',
          body: [
            'Regarde ton clavier : les touches noires ne sont pas réparties au hasard. Elles vont par <strong>groupes de deux</strong> et par <strong>groupes de trois</strong>, qui alternent d\'un bout à l\'autre.',
            'Ce motif est ta carte. C\'est lui qui permet de reconnaître n\'importe quelle touche blanche sans compter depuis le bord.'
          ],
          fig: {
            type: 'kb', caption: 'En orange les groupes de deux, en vert les groupes de trois.',
            o: { from: 48, to: 71, marks: [49, 51, 61, 63].map(m => ({ midi: m, tone: 'rh' })).concat([54, 56, 58, 66, 68, 70].map(m => ({ midi: m, tone: 'ok' }))) }
          }
        },
        {
          title: 'Do, ré, mi : autour des deux noires',
          body: [
            'Le <strong>do</strong> est la touche blanche juste à gauche d\'un groupe de deux noires. Le <strong>ré</strong> se trouve entre les deux noires, le <strong>mi</strong> juste à droite.'
          ],
          fig: { type: 'kb', o: { from: 48, to: 71, marks: named([48, 50, 52, 60, 62, 64]) } }
        },
        {
          title: 'Fa, sol, la, si : autour des trois noires',
          body: [
            'Le <strong>fa</strong> est juste à gauche d\'un groupe de trois noires. Viennent ensuite <strong>sol</strong> et <strong>la</strong>, entre les noires, puis <strong>si</strong>, juste à droite.'
          ],
          fig: { type: 'kb', o: { from: 48, to: 71, marks: named([53, 55, 57, 59, 65, 67, 69, 71], 'ok') } }
        },
        {
          title: 'Sept notes, puis ça recommence',
          body: [
            'Do, ré, mi, fa, sol, la, si… et de nouveau do. D\'un do au do suivant, il y a une <strong>octave</strong> : les mêmes notes, plus aiguës vers la droite, plus graves vers la gauche.',
            'Un piano a 88 touches, un peu plus de sept octaves. Le do le plus proche du milieu du clavier s\'appelle le <strong>do central</strong> : c\'est le point de rendez-vous des deux mains, et le repère de toute l\'app.'
          ],
          fig: { type: 'kb', caption: 'Tous les do se ressemblent. En orange : le do central.', o: { from: 36, to: 84, names: 'c', marks: [{ midi: 60, tone: 'rh', text: 'Do' }] } }
        },
        {
          title: 'Les touches noires ont deux noms',
          body: [
            'Une touche noire emprunte le nom de sa voisine. Le <strong>dièse</strong> (♯) désigne la touche juste à droite : la noire à droite de do est <strong>do dièse</strong>. Le <strong>bémol</strong> (♭) désigne la touche juste à gauche : cette même noire est aussi <strong>ré bémol</strong>.',
            'Deux noms pour une seule touche : c\'est la partition qui choisit. Inutile de tout retenir maintenant.'
          ],
          fig: { type: 'kb', o: { from: 59, to: 72, names: 'white', marks: [{ midi: 61, tone: 'rh', text: 'Do♯ = Ré♭' }, { midi: 66, tone: 'ok', text: 'Fa♯ = Sol♭' }] } }
        }
      ]
    },
    {
      id: 'S2', title: 'La portée et la clé de sol', short: 'Lire les cinq premières notes de la main droite.', minutes: 5,
      drills: ['tr-1', 'pl-tr'],
      pages: [
        {
          title: 'Cinq lignes pour écrire la hauteur',
          body: [
            'La musique s\'écrit sur une <strong>portée</strong> : cinq lignes et quatre interlignes. Une note se pose soit sur une ligne, soit dans un interligne.',
            'Plus la note est écrite haut, plus le son est aigu — donc plus la touche est à droite sur le clavier.'
          ],
          fig: { type: 'staff', spec: { right: 'E4:1 F4 G4 A4 B4 C5 D5 E5 F5', beatsPerBar: 9, bare: true } }
        },
        {
          title: 'La clé de sol',
          body: [
            'Le signe au début de la portée est une <strong>clé</strong> : elle dit quelle note habite sur quelle ligne. La <strong>clé de sol</strong> s\'enroule autour de la deuxième ligne en partant du bas : toute note posée sur cette ligne est un <strong>sol</strong>.',
            'La clé de sol sert aux notes aiguës : c\'est presque toujours la portée de la <strong>main droite</strong>.'
          ],
          fig: { type: 'staff', spec: { right: 'G4:4', bare: true, labels: 'names', gap: 13 } }
        },
        {
          title: 'De do à sol',
          body: [
            'Le <strong>do central</strong> est trop grave pour tenir sur la portée : on lui ajoute une petite ligne, juste en dessous. Ensuite on monte d\'un cran à chaque note : ré sous la première ligne, mi sur la première ligne, fa dans le premier interligne, sol sur la deuxième ligne.',
            'Ligne, interligne, ligne, interligne : monter d\'un cran sur la portée, c\'est passer à la touche blanche suivante.'
          ],
          fig: [
            { type: 'staff', spec: { right: 'C4:1 D4 E4 F4 G4', beatsPerBar: 5, bare: true, labels: 'names' } },
            { type: 'kb', caption: 'Les mêmes notes sous les cinq doigts de la main droite.', o: { from: 57, to: 71, marks: RH5 } }
          ]
        },
        {
          title: 'Lire sans compter',
          body: [
            'Deux repères suffisent pour commencer : le <strong>do</strong> sur sa petite ligne et le <strong>sol</strong> sur la ligne de la clé. Les autres notes se lisent par rapport à eux : juste au-dessus, juste en dessous.',
            'Dans le lecteur de l\'app, le bouton <strong>Partition</strong> affiche la vraie partition à la place des notes qui descendent. Les doigtés restent écrits au-dessus des notes : essaie dès que tu connais ces cinq notes.'
          ],
          fig: { type: 'staff', spec: { right: 'C4:2 G4:2', bare: true, labels: 'names', gap: 13 } }
        }
      ]
    },
    {
      id: 'S3', title: 'Ronde, blanche, noire', short: 'Combien de temps tenir chaque note.', minutes: 4,
      drills: ['du-1'],
      pages: [
        {
          title: 'La pulsation',
          body: [
            'Tape du pied régulièrement, comme une horloge : c\'est la <strong>pulsation</strong>. Chaque battement est un <strong>temps</strong>. Le métronome de l\'app marque ces temps pour toi.',
            'La hauteur d\'une note dit quelle touche jouer ; sa <strong>forme</strong> dit combien de temps la tenir.'
          ]
        },
        {
          title: 'Trois figures pour commencer',
          body: [
            'La <strong>noire</strong> (ovale plein, avec une hampe) dure <strong>1 temps</strong>. La <strong>blanche</strong> (ovale vide, avec une hampe) dure <strong>2 temps</strong>. La <strong>ronde</strong> (ovale vide, sans hampe) dure <strong>4 temps</strong>.'
          ],
          fig: {
            type: 'symbols', list: [
              { spec: { kind: 'note', value: 'q' }, caption: 'Noire · 1 temps' },
              { spec: { kind: 'note', value: 'h' }, caption: 'Blanche · 2 temps' },
              { spec: { kind: 'note', value: 'w' }, caption: 'Ronde · 4 temps' }
            ]
          }
        },
        {
          title: 'Compter à voix haute',
          body: [
            'Une ronde vaut deux blanches, une blanche vaut deux noires. Pour tenir chaque note juste assez longtemps, <strong>compte à voix haute</strong> : « 1, 2, 3, 4 ».',
            'Sur une blanche, tu joues sur « 1 » et tu tiens pendant « 2 ». C\'est tout simple, et c\'est ce qui sépare « jouer en rythme » de « jouer à peu près ».'
          ],
          fig: { type: 'staff', spec: { right: 'G4:4 | G4:2 G4:2 | G4:1 G4 G4 G4', count: true } }
        }
      ]
    },
    {
      id: 'S4', title: 'La clé de fa', short: 'Lire les notes de la main gauche.', minutes: 5,
      drills: ['ba-1', 'pl-ba'],
      pages: [
        {
          title: 'Une clé pour les notes graves',
          body: [
            'Les notes de la main gauche sont trop graves pour la clé de sol. On les écrit en <strong>clé de fa</strong> : ses deux points encadrent la quatrième ligne, et toute note posée sur cette ligne est un <strong>fa</strong> — le fa juste en dessous du do central.'
          ],
          fig: { type: 'staff', spec: { left: 'F3:4', bare: true, labels: 'names', gap: 13 } }
        },
        {
          title: 'Le do central, vu d\'en bas',
          body: [
            'En clé de fa, le <strong>do central</strong> s\'écrit sur une petite ligne ajoutée <em>au-dessus</em> de la portée. C\'est la même touche que le do écrit <em>sous</em> la portée en clé de sol : les deux portées se rejoignent là.'
          ],
          fig: { type: 'staff', caption: 'Deux écritures, une seule touche : le do central.', spec: { right: 'C4:4', left: 'C4:4', bare: true, labels: 'names', gap: 12 } }
        },
        {
          title: 'De do à sol, main gauche',
          body: [
            'Une octave sous le do central, le <strong>do</strong> de la main gauche est dans le deuxième interligne. Puis on monte : ré sur la troisième ligne, mi dans le troisième interligne, fa sur la quatrième ligne (celle de la clé), sol dans le dernier interligne.'
          ],
          fig: [
            { type: 'staff', spec: { left: 'C3:1 D3 E3 F3 G3', beatsPerBar: 5, bare: true, labels: 'names' } },
            { type: 'kb', caption: 'Les mêmes notes sous les cinq doigts de la main gauche.', o: { from: 45, to: 59, marks: LH5 } }
          ]
        },
        {
          title: 'Deux portées, deux mains',
          body: [
            'Une partition de piano superpose les deux portées, reliées par un trait : en haut la main droite, en bas la main gauche. Ce qui est écrit l\'un au-dessus de l\'autre se joue <strong>en même temps</strong>.',
            'Attention : la même position ne donne pas la même note dans les deux clés. La deuxième ligne est un sol en clé de sol, mais un si en clé de fa.'
          ],
          fig: { type: 'staff', spec: { right: 'E4:1@3 D4@2 C4:2@1', left: 'C3:2@5 G3:2@1', labels: 'fingers', colors: 'hands' } }
        }
      ]
    },
    {
      id: 'S5', title: 'La mesure et la blanche pointée', short: 'Barres de mesure, chiffrage, et la note de 3 temps.', minutes: 4,
      drills: ['du-2'],
      pages: [
        {
          title: 'Des mesures pour s\'y retrouver',
          body: [
            'Les <strong>barres de mesure</strong> découpent la partition en cases de même durée : les <strong>mesures</strong>. Le <strong>chiffrage</strong>, au début, donne leur taille : le chiffre du haut compte les temps, celui du bas dit quelle figure vaut un temps (4 pour la noire).',
            '4/4 : quatre temps par mesure. 3/4 : trois temps, le balancement de la valse. 2/4 : deux temps, le pas de la marche.'
          ],
          fig: { type: 'staff', spec: { right: 'C5:1 B4 A4 G4 | A4:2 G4:2', count: true } }
        },
        {
          title: 'Le premier temps',
          body: [
            'On recommence à compter « 1 » à chaque barre de mesure. Le premier temps est un appui léger : il donne son élan à la musique.',
            'Dans l\'app, le métronome le marque d\'un son plus aigu, et les mesures sont numérotées pour que tu puisses reprendre exactement où tu veux.'
          ]
        },
        {
          title: 'La blanche pointée',
          body: [
            'Un <strong>point</strong> placé après une note lui ajoute la moitié de sa durée. La <strong>blanche pointée</strong> dure donc 2 + 1 = <strong>3 temps</strong> : elle remplit à elle seule une mesure à trois temps.'
          ],
          fig: { type: 'staff', spec: { right: 'G4:3 | E4:2 G4:1 | C5:3', beatsPerBar: 3, count: true } }
        }
      ]
    },
    {
      id: 'S6', title: 'Les silences', short: 'Compter aussi quand on ne joue pas.', minutes: 4,
      drills: ['du-3'], piece: 'ex-chacun-son-tour',
      pages: [
        {
          title: 'Le silence fait partie de la musique',
          body: [
            'Chaque figure de note a son <strong>silence</strong> de même durée. Pendant un silence, la main se lève, mais le temps continue de s\'écouler : on le compte exactement comme une note.'
          ],
          fig: {
            type: 'symbols', list: [
              { spec: { kind: 'rest', value: 'q' }, caption: 'Soupir · 1 temps' },
              { spec: { kind: 'rest', value: 'h' }, caption: 'Demi-pause · 2 temps' },
              { spec: { kind: 'rest', value: 'w' }, caption: 'Pause · 4 temps' }
            ]
          }
        },
        {
          title: 'Pause ou demi-pause ?',
          body: [
            'Elles se ressemblent : deux petits rectangles. La <strong>pause</strong> est accrochée <em>sous</em> la quatrième ligne ; la <strong>demi-pause</strong> est posée <em>sur</em> la troisième.',
            'Pour s\'en souvenir : la pause, plus longue, est plus lourde — elle pend. La demi-pause, plus légère, tient debout comme un chapeau. Une pause seule dans une mesure veut dire « toute la mesure en silence », quel que soit le chiffrage.'
          ]
        },
        {
          title: 'Les mains qui se relaient',
          body: [
            'Les silences servent beaucoup quand les mains alternent : pendant que l\'une joue, l\'autre attend son tour.',
            'Garde la main qui attend <strong>posée au-dessus de ses touches</strong>, prête à repartir : ne la laisse ni tomber sur les genoux, ni se crisper en l\'air.'
          ],
          fig: { type: 'staff', spec: { right: 'E4:1 G4:1 r:2 | E4:1 G4:1 r:2', left: 'r:2 C3:1 G3:1 | r:2 C3:1 G3:1', count: true, colors: 'hands' } }
        }
      ]
    },
    {
      id: 'S7', title: 'Plus haut en clé de sol', short: 'Toute la portée de la main droite, et au-delà.', minutes: 5,
      drills: ['tr-2', 'tr-3'],
      pages: [
        {
          title: 'Les cinq lignes',
          body: ['Les notes posées sur les lignes de la clé de sol sont, de bas en haut : <strong>mi, sol, si, ré, fa</strong>.'],
          fig: { type: 'staff', spec: { right: 'E4:1 G4 B4 D5 F5', beatsPerBar: 5, bare: true, labels: 'names' } }
        },
        {
          title: 'Les quatre interlignes',
          body: [
            'Dans les interlignes, de bas en haut : <strong>fa, la, do, mi</strong>.',
            'Inutile de tout réciter à chaque note : garde quelques <strong>repères</strong> — le sol de la clé sur la deuxième ligne, le do dans le troisième interligne — et lis les autres par rapport à eux.'
          ],
          fig: { type: 'staff', spec: { right: 'F4:1 A4 C5 E5', beatsPerBar: 4, bare: true, labels: 'names' } }
        },
        {
          title: 'Au-delà de la portée',
          body: [
            'Quand la musique sort de la portée, on ajoute de <strong>petites lignes supplémentaires</strong>, comme pour le do central. Vers le haut : sol posé sur la portée, la sur la première petite ligne, si au-dessus, do sur la deuxième petite ligne. Vers le bas, sous le do central : si, puis la.'
          ],
          fig: [
            { type: 'staff', spec: { right: 'G5:1 A5 B5 C6', beatsPerBar: 4, bare: true, labels: 'names' } },
            { type: 'staff', spec: { right: 'C4:1 B3 A3', beatsPerBar: 3, bare: true, labels: 'names' } }
          ]
        },
        {
          title: 'Lire le dessin de la mélodie',
          body: [
            'Les bons lecteurs ne nomment pas chaque note : ils voient le <strong>dessin</strong>. Ça monte d\'un cran ? Doigt suivant. Ça saute une ligne ? On saute un doigt. Ça reste à la même place ? On rejoue la même touche.'
          ],
          fig: { type: 'staff', spec: { right: 'E4:1@1 F4@2 G4@3 G4@3 | E4@1 G4@3 E4:2@1', labels: 'fingers' } }
        }
      ]
    },
    {
      id: 'S8', title: 'Plus bas en clé de fa', short: 'Toute la portée de la main gauche, et au-delà.', minutes: 5,
      drills: ['ba-2', 'ba-3'],
      pages: [
        {
          title: 'Les cinq lignes',
          body: ['Les notes posées sur les lignes de la clé de fa sont, de bas en haut : <strong>sol, si, ré, fa, la</strong>.'],
          fig: { type: 'staff', spec: { left: 'G2:1 B2 D3 F3 A3', beatsPerBar: 5, bare: true, labels: 'names' } }
        },
        {
          title: 'Les quatre interlignes',
          body: [
            'Dans les interlignes, de bas en haut : <strong>la, do, mi, sol</strong>.',
            'Tes repères : le <strong>fa</strong> de la clé sur la quatrième ligne, le <strong>do</strong> du deuxième interligne, et le <strong>do central</strong> sur sa petite ligne au-dessus de la portée.'
          ],
          fig: { type: 'staff', spec: { left: 'A2:1 C3 E3 G3', beatsPerBar: 4, bare: true, labels: 'names' } }
        },
        {
          title: 'Les notes très graves',
          body: [
            'Sous la portée, on continue à descendre avec des petites lignes : fa juste en dessous, mi sur la première petite ligne, ré, puis do sur la deuxième — le do situé deux octaves sous le do central.'
          ],
          fig: { type: 'staff', spec: { left: 'F2:1 E2 D2 C2', beatsPerBar: 4, bare: true, labels: 'names' } }
        },
        {
          title: 'Au-dessus du do central',
          body: [
            'La main gauche monte parfois plus haut que le do central : ré juste au-dessus de sa petite ligne, mi sur une deuxième petite ligne. Ce sont les mêmes touches que le ré et le mi du bas de la clé de sol.'
          ],
          fig: { type: 'staff', spec: { left: 'B3:1 C4 D4 E4', beatsPerBar: 4, bare: true, labels: 'names' } }
        }
      ]
    },
    {
      id: 'S9', title: 'Les croches', short: 'Deux notes par temps : compter « 1 et 2 et ».', minutes: 5,
      drills: ['du-4', 'ry-1'], piece: 'frere-jacques',
      pages: [
        {
          title: 'Couper le temps en deux',
          body: [
            'La <strong>croche</strong> dure un <strong>demi-temps</strong> : il en faut deux pour faire une noire. Seule, elle porte un petit crochet ; à plusieurs, on les relie par une barre, ce qui montre d\'un coup d\'œil où tombent les temps.'
          ],
          fig: { type: 'staff', spec: { right: 'G4:0.5 A4 B4 C5 D5:1 r:1', count: true } }
        },
        {
          title: 'Compter « 1 et 2 et »',
          body: [
            'Pour placer les croches, on dit « <strong>et</strong> » entre les temps : « 1 et 2 et 3 et 4 et ». Les notes sur les chiffres tombent avec le métronome ; les notes sur « et » tombent juste entre deux clics.'
          ],
          fig: { type: 'staff', spec: { right: 'C4:1 D4:0.5 E4 F4:1 G4:0.5 A4 | G4:0.5 F4 E4 D4 C4:2', count: true } }
        },
        {
          title: 'La noire pointée',
          body: [
            'Avec son point, la noire dure un temps et demi. Elle est presque toujours suivie d\'une croche, qui tombe sur le « et » du temps suivant.',
            'Tu connais déjà ce rythme : c\'est la fin de la première phrase de l\'Ode à la joie.'
          ],
          fig: { type: 'staff', spec: { right: 'C4:1 C4 D4 E4 | E4:1.5 D4:0.5 D4:2', count: true } }
        },
        {
          title: 'Le demi-soupir',
          body: [
            'Le silence de la croche s\'appelle le <strong>demi-soupir</strong>. Quand il tombe sur le temps et que la note arrive sur le « et », on joue à <strong>contretemps</strong> : le métronome clique dans le vide, et toi tu réponds juste après.'
          ],
          fig: { type: 'staff', spec: { right: 'r:0.5 E4:0.5 r:0.5 E4 r:0.5 G4 r:0.5 E4', count: true } }
        }
      ]
    },
    {
      id: 'S10', title: 'Les intervalles', short: 'Lire la distance entre deux notes plutôt que leur nom.', minutes: 5,
      drills: ['iv-1'], piece: 'tech-tierces',
      pages: [
        {
          title: 'La distance entre deux notes',
          body: [
            'Un <strong>intervalle</strong> est l\'écart entre deux notes. On le nomme en comptant les notes de la première à la dernière, <em>toutes les deux comprises</em> : de do à mi, do-ré-mi, trois notes — c\'est une <strong>tierce</strong>.'
          ],
          fig: {
            type: 'staffs', list: [
              { spec: { right: 'C4:2 D4:2', bare: true, gap: 10 }, caption: 'Seconde' },
              { spec: { right: 'C4:2 E4:2', bare: true, gap: 10 }, caption: 'Tierce' },
              { spec: { right: 'C4:2 F4:2', bare: true, gap: 10 }, caption: 'Quarte' },
              { spec: { right: 'C4:2 G4:2', bare: true, gap: 10 }, caption: 'Quinte' }
            ]
          }
        },
        {
          title: 'Les reconnaître d\'un coup d\'œil',
          body: [
            '<strong>Seconde</strong> : les deux notes se touchent, l\'une sur une ligne, l\'autre dans l\'interligne voisin. <strong>Tierce</strong> : de ligne à ligne voisine, ou d\'interligne à interligne. <strong>Quinte</strong> : de ligne à ligne en sautant une ligne.',
            'Les intervalles impairs (tierce, quinte, septième) relient toujours deux lignes ou deux interlignes ; les intervalles pairs (seconde, quarte, sixte, octave) relient une ligne et un interligne.'
          ],
          fig: { type: 'staff', spec: { right: 'E4:1 G4 B4 D5 | F4 A4 C5 E5', bare: true, beatsPerBar: 8 }, caption: 'Des tierces qui s\'enchaînent : de ligne en ligne, puis d\'interligne en interligne.' }
        },
        {
          title: 'Et sous les doigts',
          body: [
            'En position de cinq doigts, chaque intervalle a son geste. Seconde : deux doigts voisins. Tierce : on saute un doigt (1–3, 2–4, 3–5). Quarte : on en saute deux. Quinte : du pouce au petit doigt.',
            'Lire « une tierce qui monte », c\'est déjà savoir quel doigt va jouer — sans même nommer la note.'
          ],
          fig: { type: 'kb', caption: 'Do–mi : une tierce (doigts 1 et 3). Do–sol : une quinte (doigts 1 et 5).', o: { from: 57, to: 71, marks: [badge(60, 1), badge(64, 3), badge(67, 5)] } }
        }
      ]
    },
    {
      id: 'S11', title: 'Les accords', short: 'Trois notes ensemble : do, fa, sol.', minutes: 5,
      drills: ['ch-1'], piece: 'ex-accords',
      pages: [
        {
          title: 'Trois notes ensemble',
          body: [
            'Un <strong>accord</strong>, ce sont plusieurs notes jouées en même temps. Les plus courants ont trois notes empilées de tierce en tierce : sur la portée, trois lignes voisines ou trois interlignes voisins. <strong>Do – mi – sol</strong> : c\'est l\'accord de do majeur.'
          ],
          fig: [
            { type: 'staff', spec: { right: '[C4 E4 G4]:4', bare: true, gap: 13 } },
            { type: 'kb', o: { from: 57, to: 71, marks: named([60, 64, 67]) } }
          ]
        },
        {
          title: 'Do, fa, sol : trois accords à tout faire',
          body: [
            'Avec les accords de <strong>do</strong> (do-mi-sol), de <strong>fa</strong> (fa-la-do) et de <strong>sol</strong> (sol-si-ré), on accompagne un nombre énorme de chansons. Chacun porte le nom de sa note la plus grave.'
          ],
          fig: {
            type: 'staffs', list: [
              { spec: { right: '[C4 E4 G4]:4', bare: true, gap: 10 }, caption: 'Do majeur' },
              { spec: { right: '[F4 A4 C5]:4', bare: true, gap: 10 }, caption: 'Fa majeur' },
              { spec: { right: '[G4 B4 D5]:4', bare: true, gap: 10 }, caption: 'Sol majeur' }
            ]
          }
        },
        {
          title: 'Changer d\'accord sans déplacer la main',
          body: [
            'Les notes d\'un accord peuvent s\'empiler dans un autre ordre : c\'est un <strong>renversement</strong>. L\'intérêt est très concret : à la main gauche, on passe de do-mi-sol à <strong>do-fa-la</strong> (l\'accord de fa, renversé) en gardant le petit doigt sur do. La main ne se déplace pas.'
          ],
          fig: { type: 'staff', caption: 'Do, fa, puis sol septième : le petit doigt ne bouge que d\'une touche.', spec: { left: '[C3 E3 G3]:4@531 | [C3 F3 A3]:4@521 | [B2 F3 G3]:4@521', labels: 'fingers' } }
        },
        {
          title: 'Plaqué ou arpégé',
          body: [
            'Jouées ensemble, les notes forment un accord <strong>plaqué</strong>. Jouées l\'une après l\'autre, elles forment un <strong>arpège</strong> : le même accord, déroulé.',
            'La basse d\'Alberti (do-sol-mi-sol) est une façon classique de dérouler un accord à la main gauche : tu la retrouveras dans les exercices.'
          ],
          fig: { type: 'staff', spec: { left: 'C3:0.5@5 G3@1 E3@3 G3@1 C3@5 G3@1 E3@3 G3@1', labels: 'fingers' } }
        }
      ]
    },
    {
      id: 'S12', title: 'Tons, demi-tons et altérations', short: 'Dièse, bémol, bécarre : ce qu\'ils changent.', minutes: 5,
      drills: ['st-1'],
      pages: [
        {
          title: 'Le demi-ton',
          body: [
            'Le <strong>demi-ton</strong> est le plus petit écart du piano : d\'une touche à sa voisine immédiate, noires comprises. De do à do dièse : un demi-ton. Deux demi-tons font un <strong>ton</strong> : de do à ré.'
          ],
          fig: {
            type: 'kb', o: {
              from: 60, to: 72, names: 'white',
              marks: [{ midi: 60, tone: 'rh' }, { midi: 61, tone: 'rh' }, { midi: 65, tone: 'ok' }, { midi: 67, tone: 'ok' }],
              arcs: [{ from: 60, to: 61, text: '½ ton', tone: 'rh' }, { from: 65, to: 67, text: '1 ton', tone: 'ok' }]
            }
          }
        },
        {
          title: 'Mi–fa et si–do',
          body: [
            'Entre mi et fa, et entre si et do, il n\'y a <strong>pas de touche noire</strong> : ces touches blanches ne sont séparées que d\'un demi-ton. Partout ailleurs, deux touches blanches voisines sont séparées d\'un ton.'
          ],
          fig: {
            type: 'kb', o: {
              from: 60, to: 72, names: 'white',
              marks: [{ midi: 64, tone: 'rh' }, { midi: 65, tone: 'rh' }, { midi: 71, tone: 'ok' }, { midi: 72, tone: 'ok' }],
              arcs: [{ from: 64, to: 65, text: '½ ton', tone: 'rh' }, { from: 71, to: 72, text: '½ ton', tone: 'ok' }]
            }
          }
        },
        {
          title: 'Dièse, bémol, bécarre',
          body: [
            'Placé devant une note, le <strong>dièse</strong> (♯) la monte d\'un demi-ton ; le <strong>bémol</strong> (♭) la baisse d\'un demi-ton. Le <strong>bécarre</strong> (♮) annule l\'un ou l\'autre.',
            'Une altération vaut pour <strong>toute la mesure</strong> : si un fa est marqué dièse, les fa suivants de la même mesure le sont aussi. À la barre de mesure, tout est remis à zéro.'
          ],
          fig: [
            { type: 'staff', caption: 'Fa dièse, sol, encore fa dièse (le dièse tient toujours), puis fa bécarre.', spec: { right: 'F#4:1 G4 F#4 F4', labels: 'names' } },
            { type: 'staff', caption: 'Si, si bémol, la.', spec: { right: 'B4:1 Bb4 A4:2', flats: true, labels: 'names' } }
          ]
        },
        {
          title: 'À l\'oreille',
          body: [
            'Le demi-ton a une couleur bien à lui, tendue, qui appelle une suite. La Lettre à Élise commence par un va-et-vient entre mi et ré dièse : un simple demi-ton, et tout le monde reconnaît le morceau.'
          ],
          fig: { type: 'staff', spec: { right: 'r:2 E5:0.5 D#5 | E5 D#5 E5 B4 D5 C5 | A4:1 r:2', beatsPerBar: 3, beatUnit: 8 } }
        }
      ]
    },
    {
      id: 'S13', title: 'La gamme majeure et les armures', short: 'Pourquoi sol majeur a un fa dièse.', minutes: 5,
      drills: ['ks-1'], piece: 'tech-gamme-sol',
      pages: [
        {
          title: 'La recette de la gamme majeure',
          body: [
            'Joue les touches blanches de do à do : c\'est la <strong>gamme de do majeur</strong>. Son secret est l\'ordre des écarts : <strong>ton, ton, demi-ton, ton, ton, ton, demi-ton</strong>. Les deux demi-tons tombent entre mi et fa, et entre si et do.'
          ],
          fig: {
            type: 'kb', o: {
              from: 60, to: 72, names: 'white',
              arcs: [{ from: 64, to: 65, text: '½', tone: 'rh' }, { from: 71, to: 72, text: '½', tone: 'rh' }]
            }
          }
        },
        {
          title: 'La même recette en partant de sol',
          body: [
            'Applique la recette à partir de sol : tout va bien jusqu\'à la septième note. Pour qu\'il y ait un ton après le mi, le fa ne suffit pas : il faut <strong>fa dièse</strong>. La gamme de sol majeur a donc une touche noire.'
          ],
          fig: {
            type: 'kb', o: {
              from: 67, to: 79, names: 'white', marks: [{ midi: 78, tone: 'rh', text: 'Fa♯' }],
              arcs: [{ from: 71, to: 72, text: '½', tone: 'rh' }, { from: 78, to: 79, text: '½', tone: 'rh' }]
            }
          }
        },
        {
          title: 'L\'armure',
          body: [
            'Plutôt que d\'écrire un dièse devant chaque fa, on le note une fois pour toutes, juste après la clé : c\'est l\'<strong>armure</strong>. Elle vaut pour tout le morceau, et pour tous les fa, à toutes les octaves.',
            'Un dièse à la clé : sol majeur. Un bémol (le si bémol) : fa majeur. Rien du tout : do majeur.'
          ],
          fig: { type: 'staff', caption: 'La gamme de sol : aucun dièse devant le fa, c\'est l\'armure qui le dit.', spec: { right: 'G4:1 A4 B4 C5 | D5 E5 F#5 G5', fifths: 1, labels: 'names' } }
        },
        {
          title: 'Dans l\'app',
          body: [
            'La gamme de sol et le Menuet en sol ont un fa dièse à la clé. Sur la partition, rien ne le rappelle devant les notes : c\'est à toi d\'y penser.',
            'Sur le clavier de l\'app, en revanche, c\'est bien la touche noire qui s\'allume : sers-t\'en pour vérifier.'
          ]
        }
      ]
    },
    {
      id: 'S14', title: 'Doubles croches et mesures à la croche', short: 'Quatre notes par temps, et le 3/8 de la Lettre à Élise.', minutes: 5,
      drills: ['du-5'],
      pages: [
        {
          title: 'Couper le temps en quatre',
          body: [
            'La <strong>double croche</strong> dure un quart de temps : quatre par temps. Elle porte deux crochets, ou deux barres quand on en relie plusieurs.',
            'Pour les placer, garde une pulsation lente et régulière, et dis quatre syllabes égales par temps : « ta-ka-di-mi ».'
          ],
          fig: { type: 'staff', spec: { right: 'C4:0.25 D4 E4 F4 G4:0.5 E4 C4:2', count: true } }
        },
        {
          title: 'Quand la croche devient le temps',
          body: [
            'Dans un chiffrage, le 8 du bas signifie que l\'unité est la <strong>croche</strong>. En <strong>3/8</strong>, chaque mesure contient trois croches : on compte « 1, 2, 3 » sur les croches, et les doubles croches vont deux par deux.',
            'En <strong>6/8</strong>, six croches par mesure, en deux groupes de trois : on sent deux grands balancements.'
          ],
          fig: { type: 'staff', spec: { right: 'r:2 E5:0.5 D#5 | E5 D#5 E5 B4 D5 C5 | A4:1 r:2', beatsPerBar: 3, beatUnit: 8, count: true } }
        },
        {
          title: 'La Lettre à Élise',
          body: [
            'Le thème de la Lettre à Élise est écrit en 3/8, presque entièrement en doubles croches. L\'app affiche alors le tempo « à la croche ».',
            'Commence très lentement : à 50 %, chaque double croche a largement le temps d\'être préparée. Mieux vaut des doubles croches lentes et égales que rapides et bancales.'
          ]
        }
      ]
    },
    {
      id: 'S15', title: 'Nuances et phrasé', short: 'Fort, doux, lié, détaché : faire parler la musique.', minutes: 5,
      drills: ['dyn-1'],
      pages: [
        {
          title: 'Fort ou doucement',
          body: [
            'Les <strong>nuances</strong> indiquent le volume. Elles s\'écrivent en italien, en abrégé, entre les deux portées. On double la lettre pour aller plus loin.'
          ],
          fig: {
            type: 'chips', list: [
              { big: 'pp', small: 'très doucement' }, { big: 'p', small: 'doucement' }, { big: 'mf', small: 'moyennement fort' },
              { big: 'f', small: 'fort' }, { big: 'ff', small: 'très fort' }
            ]
          }
        },
        {
          title: 'Le toucher fait la nuance',
          body: [
            'Sur un piano, numérique comme acoustique, le volume dépend de la <strong>vitesse</strong> à laquelle la touche s\'enfonce, pas de la force avec laquelle tu appuies au fond. Pour jouer doucement, enfonce la touche lentement, en restant tout près ; pour jouer fort, laisse tomber le poids du bras.',
            'Le soufflet qui s\'ouvre (<em>crescendo</em>) demande de jouer de plus en plus fort ; celui qui se referme (<em>decrescendo</em>), de moins en moins fort.'
          ],
          fig: { type: 'hairpins' }
        },
        {
          title: 'Lier ou détacher',
          body: [
            'Une grande courbe au-dessus de plusieurs notes est une <strong>liaison de phrasé</strong> : on joue <em>legato</em>, sans trou entre les notes. Un point au-dessus ou en dessous d\'une note demande au contraire de la jouer <em>staccato</em> : brève, détachée.',
            'Ne confonds pas avec la petite liaison qui relie deux notes de <em>même hauteur</em> : celle-là additionne leurs durées — on ne rejoue pas la seconde.'
          ],
          fig: { type: 'staff', caption: 'Le sol est lié par-dessus la barre de mesure : on le joue une fois, il dure 3 temps.', spec: { right: 'C4:1 D4 E4 G4:3 E4:2', count: true } }
        },
        {
          title: 'La pédale',
          body: [
            'La pédale de droite laisse résonner les notes après que tu as levé les doigts. Elle lie les accords et donne de l\'ampleur, mais elle brouille tout si on la garde enfoncée : on la relève et on la renfonce à chaque changement d\'accord.',
            'Garde-la pour plus tard : apprends d\'abord à lier avec les doigts. Une pédale ne répare pas un legato qui n\'existe pas.'
          ]
        }
      ]
    }
  ];

  const GESTES = [
    {
      id: 'G1', title: 'S\'installer au piano', short: 'Hauteur, distance, dos : tout commence par là.', minutes: 3,
      tip: 'Avant-bras à l\'horizontale, épaules basses, assis sur la moitié avant du siège.',
      pages: [
        {
          title: 'La bonne hauteur',
          body: [
            'Assieds-toi et pose les mains sur le clavier. Tes <strong>avant-bras doivent être à l\'horizontale</strong>, coudes à la hauteur des touches ou à peine au-dessus. Trop bas, les poignets cassent ; trop haut, les épaules montent. Règle le siège, ou ajoute un coussin ferme.'
          ],
          fig: {
            type: 'posture', legend: [
              'Dos droit sans raideur, épaules basses',
              'Avant-bras à l\'horizontale, coudes un peu écartés du corps',
              'Assis sur la moitié avant du siège',
              'Pieds à plat sur le sol'
            ]
          }
        },
        {
          title: 'La bonne distance',
          body: [
            'Assieds-toi sur la <strong>moitié avant</strong> du siège, face au milieu du clavier, les pieds à plat.',
            'Recule jusqu\'à ce que tes coudes soient légèrement en avant du buste. Bras tendus : tu es trop loin. Coudes collés aux côtes : tu es trop près.'
          ]
        },
        {
          title: 'Relâché, pas avachi',
          body: [
            'Dos droit sans raideur, épaules basses. Avant de jouer, hausse les épaules puis laisse-les retomber : c\'est là qu\'elles doivent rester. Vitesse, sonorité, endurance : tout dépend de ce relâchement.',
            'Pose l\'écran sur le pupitre, à hauteur des yeux : tu dois pouvoir lire sans pencher la tête.'
          ]
        }
      ]
    },
    {
      id: 'G2', title: 'La forme de la main', short: 'Main arrondie, bout des doigts, poignet aligné.', minutes: 4,
      tip: 'Main arrondie comme autour d\'une balle : on joue du bout des doigts.',
      pages: [
        {
          title: 'Une main qui tient une balle',
          body: [
            'Laisse pendre ton bras le long du corps, complètement détendu, et regarde ta main : les doigts sont naturellement <strong>arrondis</strong>. Pose-la telle quelle sur le clavier, comme si elle tenait une petite balle. C\'est la forme de base.'
          ],
          fig: {
            type: 'shapes', list: [
              { kind: 'good', caption: 'Main arrondie, poignet dans le prolongement de l\'avant-bras' },
              { kind: 'flat', caption: 'Doigts à plat : lents et imprécis' },
              { kind: 'low', caption: 'Poignet cassé : la main s\'écrase et se fatigue' }
            ]
          }
        },
        {
          title: 'Où le doigt touche la touche',
          body: [
            'On joue avec le <strong>bout du doigt</strong>, la partie charnue juste avant l\'ongle — d\'où l\'intérêt d\'avoir les ongles courts. Le <strong>pouce</strong> est l\'exception : il joue sur le côté, près du coin de l\'ongle, sans se coucher sur la touche.',
            'La dernière phalange reste ferme : elle ne doit pas se creuser quand tu enfonces la touche.'
          ],
          fig: {
            type: 'shapes', list: [
              { kind: 'tip', caption: 'Le bout du doigt, dernière phalange ferme' },
              { kind: 'dent', caption: 'La phalange se creuse : le doigt perd sa force et sa précision' }
            ]
          }
        },
        {
          title: 'Le poignet',
          body: [
            'Le poignet prolonge l\'avant-bras : ni tombé sous le clavier, ni perché au-dessus. Il reste <strong>souple</strong> — c\'est l\'amortisseur de la main — mais il ne porte rien : le poids vient du bras.'
          ],
          fig: {
            type: 'shapes', list: [
              { kind: 'good', caption: 'Aligné et souple' },
              { kind: 'high', caption: 'Trop haut : les doigts poussent au lieu de tomber' },
              { kind: 'low', caption: 'Trop bas : les doigts doivent tout porter' }
            ]
          }
        },
        {
          title: 'Vérifie souvent',
          body: [
            'Les premières semaines, jette un œil à ta main à chaque début d\'exercice : arrondie ? poignet aligné ? épaules basses ?',
            'Les habitudes se prennent maintenant, et les bonnes ne coûtent pas plus cher que les mauvaises.'
          ]
        }
      ]
    },
    {
      id: 'G3', title: 'Les numéros des doigts', short: 'Du pouce (1) au petit doigt (5), aux deux mains.', minutes: 3,
      drills: ['fingers'],
      tip: 'Garde toujours le même doigté : c\'est la répétition du même geste qui l\'installe.',
      pages: [
        {
          title: 'Cinq doigts, cinq numéros',
          body: [
            'Les doigts sont numérotés de la même façon aux deux mains : <strong>1</strong> pour le pouce, <strong>2</strong> pour l\'index, <strong>3</strong> pour le majeur, <strong>4</strong> pour l\'annulaire, <strong>5</strong> pour le petit doigt.'
          ],
          fig: { type: 'hands', o: { which: 'both' } }
        },
        {
          title: 'En miroir',
          body: [
            'Comme les mains sont symétriques, les numéros vont en sens inverse sur le clavier : à la main droite, 1-2-3-4-5 monte vers l\'aigu ; à la main gauche, 1-2-3-4-5 descend vers le grave.'
          ],
          fig: { type: 'kb', o: { from: 48, to: 67, marks: LH5.concat(RH5) } }
        },
        {
          title: 'Pourquoi s\'en soucier',
          body: [
            'Le <strong>doigté</strong> — le choix du doigt pour chaque note — décide si un passage tombe sous la main ou s\'il te fait trébucher. Dans l\'app, il est écrit sur chaque note et sur les touches. Respecte-le, et surtout <strong>garde toujours le même</strong> : c\'est en répétant le même geste que la main apprend.',
            'Pour les morceaux que tu importes, l\'app calcule un doigté. C\'est une proposition raisonnable, pas une vérité : si un doigt te gêne vraiment, change-le — puis tiens-toi à ton choix.'
          ]
        }
      ]
    },
    {
      id: 'G4', title: 'La position de cinq doigts', short: 'Un doigt par touche : la main ne bouge pas.', minutes: 4,
      piece: 'ex-miroir',
      tip: 'Les doigts qui ne jouent pas restent posés sur leurs touches, détendus.',
      pages: [
        {
          title: 'Un doigt par touche',
          body: [
            'Pose le pouce droit sur le do central et laisse les autres doigts tomber sur les touches suivantes : ré, mi, fa, sol. Chaque doigt a <strong>sa</strong> touche. Tant que la mélodie reste sur ces cinq notes, la main ne bouge pas.'
          ],
          fig: { type: 'kb', o: { from: 57, to: 71, names: 'c', marks: RH5 } }
        },
        {
          title: 'À la main gauche',
          body: [
            'Même chose en miroir : le <strong>petit doigt</strong> gauche sur le do une octave sous le do central, puis ré, mi, fa, et le pouce sur sol.'
          ],
          fig: { type: 'kb', o: { from: 45, to: 60, names: 'c', marks: LH5 } }
        },
        {
          title: 'Jouer sans regarder ses mains',
          body: [
            'C\'est tout l\'intérêt de cette position : puisque chaque doigt connaît sa touche, tes yeux peuvent rester sur la partition. Si tu regardes sans cesse tes mains, tu perds ta place à l\'écran. Fais confiance à tes doigts, quitte à ralentir.',
            'Dans l\'app, la <strong>bande colorée</strong> sur le clavier montre où poser la main, doigt par doigt. Elle glisse quand la main doit changer de place.'
          ]
        },
        {
          title: 'Les doigts qui ne jouent pas',
          body: [
            'Ils restent <strong>posés sur leurs touches</strong>, détendus, sans se dresser en l\'air ni se recroqueviller. Le petit doigt et l\'annulaire adorent s\'envoler : ramène-les doucement, sans crisper.'
          ]
        }
      ]
    },
    {
      id: 'G5', title: 'Le toucher : poids et legato', short: 'Déposer le poids du bras, lier les notes.', minutes: 4,
      piece: 'ex-gauche-tient',
      tip: 'Dépose le poids du bras dans la touche, puis relâche : la note sonne toute seule.',
      pages: [
        {
          title: 'Le poids, pas la force',
          body: [
            'On ne frappe pas une touche, on y <strong>dépose du poids</strong>. Le doigt est le pied, le bras est le corps : laisse le poids du bras descendre dans la touche par un doigt ferme, puis relâche aussitôt la pression. La note continue de sonner sans que tu appuies.'
          ]
        },
        {
          title: 'Le legato',
          body: [
            '<em>Legato</em> veut dire lié : chaque note dure jusqu\'à la suivante, sans trou ni chevauchement. Pense à la marche : un pied ne quitte le sol que lorsque l\'autre s\'est posé.',
            'Le doigt qui a joué se relève <strong>au moment précis</strong> où le suivant enfonce sa touche.'
          ],
          fig: { type: 'staff', spec: { right: 'C4:1@1 D4@2 E4@3 F4@4 | G4:4@5', labels: 'fingers' } }
        },
        {
          title: 'Près des touches',
          body: [
            'Garde les doigts au contact des touches, ou juste au-dessus. Lever haut les doigts ne rend pas le jeu plus net : cela fait perdre du temps et de la précision, et crispe la main.'
          ]
        },
        {
          title: 'Écoute-toi',
          body: [
            'Deux tests simples. Joue cinq notes liées : entends-tu un trou entre deux notes, ou deux notes qui se mélangent ?',
            'Puis joue-les toutes à la même force : une note sort-elle plus fort que les autres ? C\'est souvent le pouce, plus lourd que ses voisins.'
          ]
        }
      ]
    },
    {
      id: 'G6', title: 'Le passage du pouce', short: 'Le geste qui permet de jouer une gamme entière.', minutes: 5,
      piece: 'tech-gamme-do',
      tip: 'Prépare le pouce sous la main dès que le deuxième doigt a joué.',
      pages: [
        {
          title: 'Plus de cinq notes',
          body: [
            'Une gamme a huit notes, la main n\'a que cinq doigts. La solution, à la main droite : on joue <strong>1-2-3</strong>, puis le pouce <strong>passe sous</strong> la main pour jouer la quatrième note, et on continue 1-2-3-4-5.'
          ],
          fig: {
            type: 'kb', o: {
              from: 60, to: 72,
              marks: [badge(60, 1), badge(62, 2), badge(64, 3), badge(65, 1, 'ok'), badge(67, 2), badge(69, 3), badge(71, 4), badge(72, 5)],
              arcs: [{ from: 64, to: 65, text: 'le pouce passe dessous', tone: 'ok' }]
            }
          }
        },
        {
          title: 'Préparer le pouce',
          body: [
            'Le secret est d\'<strong>anticiper</strong> : dès que le 2 a joué, le pouce commence à glisser sous la paume. Quand le 3 joue, il est déjà au-dessus de sa touche.',
            'La main avance d\'un mouvement continu et le coude l\'accompagne : pas de coup de poignet, pas de coude qui se lève.'
          ]
        },
        {
          title: 'En redescendant',
          body: [
            'Au retour, c\'est le contraire : 5-4-3-2-1, puis le <strong>3 enjambe</strong> le pouce pour continuer 3-2-1.'
          ],
          fig: {
            type: 'kb', o: {
              from: 60, to: 72,
              marks: [badge(72, 5), badge(71, 4), badge(69, 3), badge(67, 2), badge(65, 1), badge(64, 3, 'ok'), badge(62, 2), badge(60, 1)],
              arcs: [{ from: 65, to: 64, text: 'le 3 enjambe le pouce', tone: 'ok' }]
            }
          }
        },
        {
          title: 'À la main gauche',
          body: [
            'La main gauche fait le miroir : en montant, 5-4-3-2-1 puis le 3 enjambe le pouce (3-2-1) ; en redescendant, 1-2-3 puis le pouce passe dessous.'
          ],
          fig: {
            type: 'kb', o: {
              from: 48, to: 60,
              marks: [badge(48, 5, 'lh'), badge(50, 4, 'lh'), badge(52, 3, 'lh'), badge(53, 2, 'lh'), badge(55, 1, 'lh'), badge(57, 3, 'ok'), badge(59, 2, 'lh'), badge(60, 1, 'lh')],
              arcs: [{ from: 55, to: 57, text: 'le 3 enjambe le pouce', tone: 'ok' }]
            }
          }
        },
        {
          title: 'Dans l\'app',
          body: [
            'Quand un morceau demande ce geste, l\'app l\'annonce avant de démarrer (« passe le pouce dessous mesure 1 ») et un trait pointillé le marque parmi les notes.',
            'Travaille la gamme de do une main à la fois, très lentement : le passage doit devenir inaudible.'
          ]
        }
      ]
    },
    {
      id: 'G7', title: 'Jouer des accords', short: 'Faire sonner trois notes exactement ensemble.', minutes: 4,
      piece: 'ex-accords',
      tip: 'Pour un accord, prépare la forme sur les touches, puis descends d\'un bloc.',
      pages: [
        {
          title: 'Ensemble, exactement',
          body: [
            'Les notes d\'un accord doivent sonner <strong>au même instant</strong>. Prépare d\'abord la forme : les doigts au contact de leurs touches. Puis laisse descendre la main d\'un seul bloc, avec le poids du bras. Les doigts restent fermes, le poignet souple.'
          ],
          fig: { type: 'kb', caption: 'Do majeur à la main gauche : doigts 5, 3 et 1.', o: { from: 45, to: 60, names: 'c', marks: [badge(48, 5, 'lh'), badge(52, 3, 'lh'), badge(55, 1, 'lh')] } }
        },
        {
          title: 'Changer d\'accord',
          body: [
            'Cherche ce qui <strong>ne bouge pas</strong>. De do-mi-sol à do-fa-la, le petit doigt reste sur do : seuls deux doigts se déplacent.',
            'Regarde le prochain accord sur la partition avant d\'avoir fini celui que tu joues.'
          ],
          fig: { type: 'staff', spec: { left: '[C3 E3 G3]:4@531 | [C3 F3 A3]:4@521', labels: 'fingers' } }
        },
        {
          title: 'Relâche après l\'attaque',
          body: [
            'Une fois l\'accord posé, il suffit d\'un rien de poids pour garder les touches enfoncées. Vérifie que ton poignet, ton avant-bras et tes épaules sont redevenus souples : écraser le clavier ne fait pas durer le son.'
          ]
        }
      ]
    },
    {
      id: 'G8', title: 'Bien travailler', short: 'Lentement, par petits bouts, un peu chaque jour.', minutes: 3,
      tip: 'Choisis un tempo auquel tu joues juste dès la première fois : la vitesse viendra.',
      pages: [
        {
          title: 'Lentement, c\'est plus vite',
          body: [
            'Ce que tu répètes, tu l\'apprends — y compris les fausses notes. Choisis un tempo auquel tu joues <strong>juste dès la première fois</strong>, même s\'il te paraît ridiculement lent. La vitesse vient d\'elle-même quand le geste est sûr.'
          ]
        },
        {
          title: 'Petit à petit',
          body: [
            'Travaille par <strong>petites sections</strong> de deux à quatre mesures : une main, puis l\'autre, puis les deux. C\'est exactement le chemin que l\'app te propose pour chaque morceau.',
            'Ne passe à la suite que lorsqu\'une section sort trois fois de suite sans accroc.'
          ]
        },
        {
          title: 'Un peu chaque jour',
          body: [
            'Quinze à vingt minutes par jour valent bien mieux qu\'une longue séance le dimanche : c\'est entre les séances, et pendant le sommeil, que le cerveau range ce que les mains ont appris.',
            'La <strong>séance du jour</strong> de l\'app est construite pour ça.'
          ]
        },
        {
          title: 'Compte, écoute, respire',
          body: [
            'Compte les temps à voix haute. Garde le métronome. Arrête-toi dès que quelque chose se crispe : secoue les mains, hausse puis relâche les épaules, reprends plus lentement.',
            'Et finis toujours par quelque chose que tu aimes jouer.'
          ]
        }
      ]
    },
    {
      id: 'G9', title: 'Déplacer la main', short: 'Changer de position sans se crisper.', minutes: 4,
      piece: 'tech-arpege-do',
      tip: 'Regarde la touche d\'arrivée avant de déplacer la main.',
      pages: [
        {
          title: 'Quand cinq notes ne suffisent plus',
          body: [
            'Dès qu\'une mélodie sort de la position de cinq doigts, la main doit <strong>changer de place</strong>. On la déplace d\'un bloc, sans étirer les doigts à l\'extrême : c\'est le bras qui porte la main vers ses nouvelles touches.'
          ]
        },
        {
          title: 'Regarder avant de sauter',
          body: [
            'Repère la touche d\'arrivée <strong>avant</strong> de partir, puis déplace la main pendant une note longue ou un silence.',
            'Arrive en avance : la main se pose au-dessus de ses nouvelles touches, puis joue. Un déplacement réussi ne s\'entend pas.'
          ]
        },
        {
          title: 'Ouvrir la main',
          body: [
            'Parfois il suffit d\'<strong>écarter</strong> les doigts : du pouce au petit doigt, la main couvre sans peine six notes, puis une octave. Ouvre-la depuis la paume, sans raidir le poignet, et laisse-la se refermer dès que possible.'
          ],
          fig: { type: 'kb', caption: 'L\'arpège de do : la main s\'ouvre du pouce au petit doigt.', o: { from: 57, to: 74, marks: [badge(60, 1), badge(64, 2), badge(67, 3), badge(72, 5)] } }
        },
        {
          title: 'Dans l\'app',
          body: [
            'Avant chaque passage, l\'app t\'annonce les déplacements (« la main droite monte mesure 9 »), et la bande colorée du clavier glisse vers la nouvelle position un peu avant le moment de bouger.'
          ]
        }
      ]
    }
  ];

  SOLFEGE.forEach(l => { l.kind = 'solfege'; });
  GESTES.forEach(l => { l.kind = 'geste'; });
  DM.LESSONS = SOLFEGE.concat(GESTES);

  let turn = 0;
  DM.lessons = {
    all: () => DM.LESSONS,
    get: id => DM.LESSONS.find(l => l.id === id) || null,
    done: id => {
      const l = DM.store.lesson(id);
      return !!(l && l.done);
    },
    finish: id => {
      if (!DM.lessons.done(id)) DM.store.setLesson(id, { done: DM.dayKey() });
    },
    // Un rappel de bon geste, pris parmi les leçons déjà lues (à défaut, les deux premières).
    // Il change à chaque appel, sauf si on demande celui du jour (daily).
    reminder: daily => {
      let pool = GESTES.filter(l => DM.lessons.done(l.id));
      if (!pool.length) pool = GESTES.slice(0, 2);
      return pool[(DM.dayNum() + (daily ? 0 : turn++)) % pool.length].tip;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
