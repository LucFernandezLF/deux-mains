/* Deux Mains — démarrage : le son des touches de l'écran, le déverrouillage du son, puis l'accueil. */
(function () {
  'use strict';
  const DM = window.DM;
  const input = DM.input;
  const audio = DM.audio;

  // Les touches de l'écran et du clavier d'ordinateur sonnent ; le vrai piano, lui, sonne tout seul.
  input.on((type, midi, vel, src) => {
    if (src === 'midi') return;
    if (type === 'off') {
      audio.liveOff(midi);
      return;
    }
    audio.unlock();
    audio.liveOn(midi, vel);
  });

  // Le son ne démarre qu'après un geste. Au doigt, Safari ne compte que le moment où le doigt se lève :
  // on écoute donc aussi la fin du toucher, pas seulement l'appui.
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(type => {
    document.addEventListener(type, () => audio.unlock(), { passive: true, capture: true });
  });

  DM.home.show();
  input.initMIDI();

  DM.app = { home: DM.home, player: DM.player };
})();
