// DOM-шар: екрани, HUD, картка-урок, колекція, налаштування, тости.
const UI = (function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  const app = $('app');
  const hud = $('hud');
  const controls = $('controls');
  const screens = {
    menu: $('screen-menu'),
    collection: $('screen-collection'),
    settings: $('screen-settings'),
    sectorClear: $('screen-sector-clear'),
    gameover: $('screen-gameover'),
    pause: $('screen-pause')
  };

  // ---------- Екрани ----------
  // name = null → ігровий режим (HUD + кнопки видно, екрани сховано)
  function showScreen(name) {
    Object.keys(screens).forEach(function (key) {
      screens[key].classList.toggle('active', key === name);
    });
    const inGame = name === null || name === 'pause';
    hud.classList.toggle('hidden', !inGame);
    controls.classList.toggle('hidden', !inGame);
  }

  // ---------- HUD ----------
  function setScore(v) {
    $('hud-score').textContent = v;
  }

  function setCombo(combo, mult) {
    const el = $('hud-combo');
    if (combo >= 2) {
      el.textContent = 'СЕРІЯ ' + combo + (mult > 1 ? ' · ×' + mult : '');
      el.classList.remove('hidden');
      el.style.animation = 'none';
      void el.offsetWidth; // перезапуск анімації
      el.style.animation = '';
    } else {
      el.classList.add('hidden');
    }
  }

  function setShields(n) {
    const wrap = $('hud-shields');
    wrap.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('span');
      s.className = 'shield' + (i < n ? '' : ' lost');
      wrap.appendChild(s);
    }
  }

  function setSector(info) {
    $('hud-sector').textContent = info.endless
      ? '∞ політ · до ' + info.max
      : 'Сектор ' + (info.index + 1) + ' · до ' + info.max;
  }

  function setProgress(cur, need) {
    $('hud-progress-fill').style.width = Math.round(100 * cur / need) + '%';
  }

  // ---------- Картка-урок ----------
  function showLesson(explain, reason) {
    const card = $('lesson-card');
    const n = explain.n;
    $('lesson-number').textContent = n;
    card.classList.toggle('is-prime', explain.isPrime);
    card.classList.toggle('is-composite', !explain.isPrime);
    $('lesson-verdict').textContent = explain.isPrime ? 'ПРОСТЕ ЧИСЛО' : 'СКЛАДЕНЕ ЧИСЛО';

    const ex = $('lesson-explain');
    const missNote = reason === 'miss'
      ? '<span class="muted">Астероїд долетів до станції!</span><br>' : '';
    if (explain.isPrime) {
      const checked = explain.checked.length
        ? 'Не ділиться на ' + explain.checked.join(', ') + ' — отже, <b>просте</b>.'
        : 'Ділиться лише на 1 і на себе.';
      ex.innerHTML = missNote + checked +
        '<span class="factor-line">' + n + ' = 1 × ' + n + '</span>' +
        '<span class="muted">Це кристал — його не можна розбити, лише зловити!</span>';
    } else {
      ex.innerHTML = missNote + 'Це число можна розкласти: ' + explain.hintText + '.' +
        '<span class="factor-line">' + n + ' = ' + explain.pair[0] + ' × ' + explain.pair[1] + '</span>';
    }

    renderDots(explain);
    card.classList.remove('hidden');
  }

  // сітка a×b крапок — «побачити» розклад на множники
  function renderDots(explain) {
    const dots = $('lesson-dots');
    dots.innerHTML = '';
    if (explain.isPrime) return;
    const a = explain.pair[0], b = explain.pair[1];
    if (a < 2 || b > 20) return; // задовгий рядок не намалюєш
    dots.style.gridTemplateColumns = 'repeat(' + b + ', 1fr)';
    dots.style.width = 'min(' + (b * 16) + 'px, 84vw)';
    for (let i = 0; i < a * b; i++) {
      const d = document.createElement('span');
      d.className = 'dot';
      d.style.animationDelay = (i * 8) + 'ms';
      dots.appendChild(d);
    }
  }

  function hideLesson() {
    $('lesson-card').classList.add('hidden');
  }

  function isLessonOpen() {
    return !$('lesson-card').classList.contains('hidden');
  }

  // ---------- Екрани результатів ----------
  function fillSectorClear(data) {
    const title = screens.sectorClear.querySelector('.screen-title');
    title.textContent = data.endless ? 'УСІ СЕКТОРИ ПРОЙДЕНО!' : 'СЕКТОР ПРОЙДЕНО!';
    $('sector-stats').innerHTML =
      '<div class="stat-teal">Правильно: <b>' + data.stats.correct + '</b></div>' +
      '<div>Помилок: <b>' + data.stats.wrong + '</b></div>' +
      '<div class="stat-gold">Найкраща серія: <b>' + data.stats.bestCombo + '</b></div>';
    $('btn-next-sector').textContent = data.endless
      ? 'НЕСКІНЧЕННИЙ ПОЛІТ →'
      : 'ДАЛІ: числа ' + data.sectorLabel + ' →';
  }

  function fillGameOver(data) {
    $('gameover-stats').innerHTML =
      '<div class="stat-gold">Очки: <b>' + data.score + '</b>' +
      (data.isRecord ? ' 🏆 НОВИЙ РЕКОРД!' : '') + '</div>' +
      (data.isRecord ? '' : '<div>Рекорд: <b>' + data.best + '</b></div>') +
      '<div class="stat-teal">Кристалів зібрано: <b>' + data.collected + ' / ' + data.totalPrimes + '</b></div>';
  }

  function refreshMenu() {
    const best = Game.store.data.bestScore;
    const el = $('menu-best');
    el.classList.toggle('hidden', best <= 0);
    el.querySelector('b').textContent = best;
  }

  // ---------- Колекція ----------
  function renderCollection() {
    const maxN = Game.store.data.settings.maxNumber;
    const all = Primes.primesUpTo(maxN);
    const got = Game.store.data.collection;
    $('collection-progress').textContent =
      got.filter(function (n) { return n <= maxN; }).length + ' / ' + all.length;
    const grid = $('collection-grid');
    grid.innerHTML = '';
    all.forEach(function (p, i) {
      const tile = document.createElement('div');
      const owned = got.indexOf(p) !== -1;
      tile.className = 'crystal-tile' + (owned ? '' : ' locked');
      tile.textContent = owned ? p : '?';
      tile.style.animationDelay = Math.min(i * 25, 800) + 'ms';
      if (owned) {
        tile.style.setProperty('--crystal-color', 'hsl(' + Math.round(i * 137.5 % 360) + ', 85%, 62%)');
        tile.title = p + ' — ділиться лише на 1 і ' + p;
      }
      grid.appendChild(tile);
    });
  }

  // ---------- Налаштування ----------
  function renderSettings() {
    const s = Game.store.data.settings;
    document.querySelectorAll('#max-presets .preset-btn').forEach(function (b) {
      b.classList.toggle('selected', Number(b.dataset.max) === s.maxNumber);
    });
    $('input-max').value = s.maxNumber;
    document.querySelectorAll('#speed-row .preset-btn').forEach(function (b) {
      b.classList.toggle('selected', b.dataset.speed === s.speed);
    });
    $('btn-sound').textContent = s.sound ? '🔊 Звук: увімкнено' : '🔇 Звук: вимкнено';
  }

  function bindSettings() {
    document.querySelectorAll('#max-presets .preset-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        Game.store.data.settings.maxNumber = Number(b.dataset.max);
        Game.store.save();
        GameAudio.click();
        renderSettings();
      });
    });
    $('input-max').addEventListener('change', function () {
      let v = Math.round(Number($('input-max').value) || 100);
      v = Math.max(10, Math.min(1000, v));
      Game.store.data.settings.maxNumber = v;
      Game.store.save();
      renderSettings();
    });
    document.querySelectorAll('#speed-row .preset-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        Game.store.data.settings.speed = b.dataset.speed;
        Game.store.save();
        GameAudio.click();
        renderSettings();
      });
    });
    $('btn-sound').addEventListener('click', function () {
      const s = Game.store.data.settings;
      s.sound = !s.sound;
      GameAudio.setEnabled(s.sound);
      Game.store.save();
      GameAudio.click();
      renderSettings();
    });
    $('btn-reset').addEventListener('click', function () {
      if (window.confirm('Точно скинути весь прогрес: рекорд, колекцію, статистику?')) {
        Game.store.reset();
        GameAudio.setEnabled(Game.store.data.settings.sound);
        renderSettings();
        refreshMenu();
      }
    });
  }

  // ---------- Тост ----------
  let toastTimer = 0;
  function showToast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.remove('hidden');
    t.style.animation = 'none';
    void t.offsetWidth;
    t.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2300);
  }

  function shake() {
    app.classList.remove('shake');
    void app.offsetWidth;
    app.classList.add('shake');
  }

  return {
    showScreen: showScreen,
    setScore: setScore,
    setCombo: setCombo,
    setShields: setShields,
    setSector: setSector,
    setProgress: setProgress,
    showLesson: showLesson,
    hideLesson: hideLesson,
    isLessonOpen: isLessonOpen,
    fillSectorClear: fillSectorClear,
    fillGameOver: fillGameOver,
    refreshMenu: refreshMenu,
    renderCollection: renderCollection,
    renderSettings: renderSettings,
    bindSettings: bindSettings,
    showToast: showToast,
    shake: shake
  };
})();
