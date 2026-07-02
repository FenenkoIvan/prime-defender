// Точка входу: зв'язує Game ↔ UI, кнопки, клавіатуру.
(function () {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const hud = document.getElementById('hud');
  const controls = document.getElementById('controls');

  function updateSafeArea() {
    requestAnimationFrame(function () {
      const top = hud.classList.contains('hidden') ? 60 : hud.offsetHeight;
      const bottom = controls.classList.contains('hidden') ? 120 : controls.offsetHeight + 10;
      Game.setSafeArea(top, bottom);
    });
  }

  Game.init({
    canvas: canvas,
    hooks: {
      onScore: UI.setScore,
      onCombo: UI.setCombo,
      onShields: UI.setShields,
      onSector: UI.setSector,
      onProgress: UI.setProgress,
      onLesson: UI.showLesson,
      onShake: UI.shake,
      onNewCrystal: function (n) { UI.showToast('💎 Новий кристал: ' + n + '!'); },
      onEndlessLap: function () { UI.showToast('⚡ +50 бонус! Швидкість зростає'); },
      onSectorClear: function (data) {
        UI.fillSectorClear(data);
        UI.showScreen('sectorClear');
      },
      onGameOver: function (data) {
        UI.fillGameOver(data);
        UI.showScreen('gameover');
      }
    }
  });

  // прогріваємо шрифт для canvas, щоб числа одразу малювалися Unbounded
  if (document.fonts && document.fonts.load) {
    document.fonts.load('700 32px Unbounded');
  }

  UI.bindSettings();
  UI.refreshMenu();
  UI.setShields(3);

  function startPlay() {
    GameAudio.unlock();
    GameAudio.click();
    UI.hideLesson();
    UI.showScreen(null);
    updateSafeArea();
    Game.startGame();
  }

  function goMenu() {
    GameAudio.click();
    Game.backToMenu();
    UI.hideLesson();
    UI.refreshMenu();
    UI.showScreen('menu');
  }

  // ---------- Меню ----------
  document.getElementById('btn-play').addEventListener('click', startPlay);
  document.getElementById('btn-retry').addEventListener('click', startPlay);
  document.getElementById('btn-collection').addEventListener('click', function () {
    GameAudio.click();
    UI.renderCollection();
    UI.showScreen('collection');
  });
  document.getElementById('btn-settings').addEventListener('click', function () {
    GameAudio.click();
    UI.renderSettings();
    UI.showScreen('settings');
  });
  document.querySelectorAll('.btn-back').forEach(function (b) {
    b.addEventListener('click', goMenu);
  });

  // ---------- Гра ----------
  function press(btnId, action) {
    const btn = document.getElementById(btnId);
    btn.classList.add('pressed');
    setTimeout(function () { btn.classList.remove('pressed'); }, 120);
    Game.answer(action);
  }

  document.getElementById('btn-smash').addEventListener('pointerdown', function (e) {
    e.preventDefault();
    press('btn-smash', 'smash');
  });
  document.getElementById('btn-catch').addEventListener('pointerdown', function (e) {
    e.preventDefault();
    press('btn-catch', 'catch');
  });

  document.getElementById('btn-pause').addEventListener('click', function () {
    if (Game.getState() === 'playing') {
      GameAudio.click();
      Game.pause();
      UI.showScreen('pause');
    }
  });
  document.getElementById('btn-resume').addEventListener('click', function () {
    GameAudio.click();
    UI.showScreen(null);
    Game.resume();
  });
  document.getElementById('btn-next-sector').addEventListener('click', function () {
    GameAudio.click();
    UI.showScreen(null);
    updateSafeArea();
    Game.nextSector();
  });
  document.getElementById('btn-lesson-ok').addEventListener('click', function () {
    GameAudio.click();
    UI.hideLesson();
    Game.resumeAfterLesson();
  });

  // ---------- Клавіатура ----------
  document.addEventListener('keydown', function (e) {
    const state = Game.getState();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (state === 'playing') { e.preventDefault(); press('btn-smash', 'smash'); }
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (state === 'playing') { e.preventDefault(); press('btn-catch', 'catch'); }
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state === 'playing') {
        Game.pause();
        UI.showScreen('pause');
      } else if (state === 'paused') {
        UI.showScreen(null);
        Game.resume();
      }
    } else if (e.code === 'Enter' || e.code === 'Space') {
      if (UI.isLessonOpen()) {
        e.preventDefault();
        UI.hideLesson();
        Game.resumeAfterLesson();
      } else if (state === 'sectorClear') {
        e.preventDefault();
        UI.showScreen(null);
        updateSafeArea();
        Game.nextSector();
      } else if (state === 'gameOver' || state === 'idle') {
        e.preventDefault();
        startPlay();
      }
    }
  });

  // авто-пауза, коли вкладку згорнули
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && Game.getState() === 'playing') {
      Game.pause();
      UI.showScreen('pause');
    }
  });

  window.addEventListener('resize', updateSafeArea);
  updateSafeArea();
})();
