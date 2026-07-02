// Ігровий рушій: стан, цикл, канвас-рендер астероїдів і станції.
// DOM не чіпає — усе через hooks (підключає main.js/ui.js).
const Game = (function () {
  'use strict';

  // ---------- Збереження ----------
  const Store = {
    KEY: 'primeDefender.v1',
    data: {
      settings: { maxNumber: 100, speed: 'normal', sound: true },
      bestScore: 0,
      collection: [],
      mistakes: {}
    },
    load: function () {
      try {
        const raw = localStorage.getItem(this.KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.data.settings = Object.assign(this.data.settings, parsed.settings || {});
          this.data.bestScore = parsed.bestScore || 0;
          this.data.collection = parsed.collection || [];
          this.data.mistakes = parsed.mistakes || {};
        }
      } catch (e) { /* зіпсоване сховище — граємо з нуля */ }
    },
    save: function () {
      try {
        localStorage.setItem(this.KEY, JSON.stringify(this.data));
      } catch (e) { /* приватний режим — не зберігаємо */ }
    },
    reset: function () {
      this.data = {
        settings: { maxNumber: 100, speed: 'normal', sound: true },
        bestScore: 0,
        collection: [],
        mistakes: {}
      };
      this.save();
    }
  };

  const NEED_CORRECT = 15;      // правильних відповідей на сектор
  const SPAWN_DELAY = 0.55;     // пауза між астероїдами, с
  const MIN_FALL_TIME = 3.2;    // швидше не буває, с

  let canvas, ctx, W = 0, H = 0, dpr = 1;
  let hooks = {};
  let state = 'idle'; // idle | playing | paused | lesson | sectorClear | gameOver
  let safeTop = 70, safeBottom = 130;

  let score = 0, combo = 0, comboMult = 1, shields = 3;
  let bounds = [], sectorIdx = 0, correctInSector = 0, endless = false;
  let sectorStats = { correct: 0, wrong: 0, bestCombo: 0 };
  let fallTime = 9.5;
  let asteroid = null;
  let beams = [];
  let pendingSpawn = -1; // секунди до наступного спавну; -1 = не заплановано
  let lastNumber = 0;
  let lastTime = 0;
  let rafId = 0;

  function baseFallTime() {
    const s = Store.data.settings.speed;
    if (s === 'slow') return 12;
    if (s === 'fast') return 7;
    return 9.5;
  }

  function stationY() {
    return H - safeBottom - 26;
  }

  // ---------- Розмір ----------
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Particles.resize(W, H);
  }

  // ---------- Астероїд ----------
  function makeShape() {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      pts.push(0.82 + Math.random() * 0.3);
    }
    return pts;
  }

  function topMistakes() {
    const max = bounds[sectorIdx];
    return Object.keys(Store.data.mistakes)
      .map(Number)
      .filter(function (n) { return n >= 2 && n <= max; })
      .sort(function (a, b) { return Store.data.mistakes[b] - Store.data.mistakes[a]; })
      .slice(0, 10);
  }

  function spawnAsteroid() {
    const max = bounds[sectorIdx];
    const n = Primes.pickNumber({
      max: max,
      recentMistakes: topMistakes(),
      exclude: [lastNumber]
    });
    lastNumber = n;
    const r = Math.min(46, Math.max(30, W * 0.07));
    asteroid = {
      n: n,
      r: r,
      x: r + 16 + Math.random() * (W - 2 * r - 32),
      y: -r,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.4),
      speed: (stationY() + r) / fallTime,
      shape: makeShape()
    };
  }

  // ---------- Відповіді ----------
  function answer(action) {
    if (state !== 'playing' || !asteroid) return;
    const n = asteroid.n;
    const prime = Primes.isPrime(n);
    const correct = (action === 'smash' && !prime) || (action === 'catch' && prime);
    if (correct) {
      handleCorrect(action, n, prime);
    } else {
      handleWrong(n, 'answer');
    }
  }

  function handleCorrect(action, n, prime) {
    combo++;
    comboMult = Math.min(5, 1 + Math.floor(combo / 3));
    if (combo > sectorStats.bestCombo) sectorStats.bestCombo = combo;
    sectorStats.correct++;
    const base = prime ? 15 : 10;
    const gained = base * comboMult;
    score += gained;

    const ax = asteroid.x, ay = asteroid.y;
    if (prime) {
      beams.push({ type: 'tractor', x: ax, y: ay, t: 0, dur: 0.28 });
      Particles.spawnSparks(ax, ay, '#3df2cf');
      GameAudio.crystal(combo);
      if (Store.data.collection.indexOf(n) === -1) {
        Store.data.collection.push(n);
        Store.data.collection.sort(function (a, b) { return a - b; });
        GameAudio.newCrystal();
        if (hooks.onNewCrystal) hooks.onNewCrystal(n);
      }
    } else {
      const pair = Primes.bestFactorPair(n);
      beams.push({ type: 'laser', x: ax, y: ay, t: 0, dur: 0.16 });
      Particles.spawnExplosion(ax, ay, '#ff8fae');
      Particles.spawnFactorShards(ax, ay, pair[0], pair[1]);
      GameAudio.laser();
      GameAudio.explode();
    }
    Particles.spawnScore(ax, ay - asteroid.r, '+' + gained, prime ? '#3df2cf' : '#ffd24f');

    // число вивчене — прибираємо з черги помилок
    if (Store.data.mistakes[n]) {
      Store.data.mistakes[n]--;
      if (Store.data.mistakes[n] <= 0) delete Store.data.mistakes[n];
    }

    asteroid = null;
    fallTime = Math.max(MIN_FALL_TIME, fallTime - 0.12);
    correctInSector++;

    if (hooks.onScore) hooks.onScore(score);
    if (hooks.onCombo) hooks.onCombo(combo, comboMult);
    if (hooks.onProgress) hooks.onProgress(Math.min(correctInSector, NEED_CORRECT), NEED_CORRECT);

    if (correctInSector >= NEED_CORRECT) {
      finishSector();
    } else {
      pendingSpawn = SPAWN_DELAY;
    }
    Store.save();
  }

  function handleWrong(n, reason) {
    combo = 0;
    comboMult = 1;
    shields--;
    sectorStats.wrong++;
    Store.data.mistakes[n] = (Store.data.mistakes[n] || 0) + 1;
    Store.save();

    const ax = asteroid.x, ay = asteroid.y;
    Particles.spawnExplosion(ax, ay, '#8f96b8', 16);
    GameAudio.hurt();
    asteroid = null;

    if (hooks.onCombo) hooks.onCombo(0, 1);
    if (hooks.onShields) hooks.onShields(shields);
    if (hooks.onShake) hooks.onShake();

    // помилка = мікроурок: картка з поясненням (навіть якщо це кінець гри)
    state = 'lesson';
    if (hooks.onLesson) hooks.onLesson(Primes.explain(n), reason);
  }

  function resumeAfterLesson() {
    if (state !== 'lesson') return;
    if (shields <= 0) {
      doGameOver();
      return;
    }
    state = 'playing';
    pendingSpawn = 0.4;
    lastTime = 0;
  }

  function finishSector() {
    const finishedLast = sectorIdx >= bounds.length - 1;
    if (finishedLast && !endless) {
      endless = true;
      state = 'sectorClear';
      GameAudio.levelup();
      if (hooks.onSectorClear) {
        hooks.onSectorClear({
          endless: true,
          sectorLabel: 'до ' + bounds[sectorIdx],
          stats: sectorStats
        });
      }
    } else if (endless) {
      // нескінченний політ: без екранів, лише прискорення й бонус
      correctInSector = 0;
      score += 50;
      if (hooks.onScore) hooks.onScore(score);
      if (hooks.onEndlessLap) hooks.onEndlessLap();
      pendingSpawn = SPAWN_DELAY;
    } else {
      state = 'sectorClear';
      GameAudio.levelup();
      if (hooks.onSectorClear) {
        hooks.onSectorClear({
          endless: false,
          sectorLabel: 'до ' + bounds[sectorIdx + 1],
          stats: sectorStats
        });
      }
    }
    Store.save();
  }

  function nextSector() {
    if (state !== 'sectorClear') return;
    if (!endless) sectorIdx++;
    correctInSector = 0;
    sectorStats = { correct: 0, wrong: 0, bestCombo: 0 };
    fallTime = Math.max(MIN_FALL_TIME, baseFallTime() - 0.3 * sectorIdx);
    state = 'playing';
    pendingSpawn = 0.6;
    lastTime = 0;
    emitSector();
    if (hooks.onProgress) hooks.onProgress(0, NEED_CORRECT);
  }

  function doGameOver() {
    state = 'gameOver';
    GameAudio.gameover();
    const isRecord = score > Store.data.bestScore;
    if (isRecord) Store.data.bestScore = score;
    Store.save();
    if (hooks.onGameOver) {
      hooks.onGameOver({
        score: score,
        best: Store.data.bestScore,
        isRecord: isRecord,
        collected: Store.data.collection.length,
        totalPrimes: Primes.primesUpTo(Store.data.settings.maxNumber).length
      });
    }
  }

  function emitSector() {
    if (hooks.onSector) {
      hooks.onSector({
        index: sectorIdx,
        max: bounds[sectorIdx],
        endless: endless
      });
    }
  }

  // ---------- Життєвий цикл ----------
  function startGame() {
    Store.load();
    bounds = Primes.sectorBounds(Store.data.settings.maxNumber);
    score = 0; combo = 0; comboMult = 1; shields = 3;
    sectorIdx = 0; correctInSector = 0; endless = false;
    sectorStats = { correct: 0, wrong: 0, bestCombo: 0 };
    fallTime = baseFallTime();
    asteroid = null;
    beams = [];
    Particles.reset();
    lastNumber = 0;
    state = 'playing';
    pendingSpawn = 0.8;
    lastTime = 0;
    emitSector();
    if (hooks.onScore) hooks.onScore(0);
    if (hooks.onCombo) hooks.onCombo(0, 1);
    if (hooks.onShields) hooks.onShields(shields);
    if (hooks.onProgress) hooks.onProgress(0, NEED_CORRECT);
  }

  function pause() {
    if (state === 'playing') state = 'paused';
  }
  function resume() {
    if (state === 'paused') {
      state = 'playing';
      lastTime = 0;
    }
  }
  function backToMenu() {
    state = 'idle';
    asteroid = null;
    beams = [];
    Particles.reset();
  }

  // ---------- Цикл ----------
  function tick(ts) {
    rafId = requestAnimationFrame(tick);
    if (!lastTime) { lastTime = ts; return; }
    let dt = (ts - lastTime) / 1000;
    lastTime = ts;
    if (dt > 0.05) dt = 0.05;

    Particles.update(dt);

    if (state === 'playing') {
      if (!asteroid && pendingSpawn >= 0) {
        pendingSpawn -= dt;
        if (pendingSpawn <= 0) {
          pendingSpawn = -1;
          spawnAsteroid();
        }
      }
      if (asteroid) {
        asteroid.y += asteroid.speed * dt;
        asteroid.rot += asteroid.vrot * dt;
        if (asteroid.y >= stationY()) {
          handleWrong(asteroid.n, 'miss');
        }
      }
    }

    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].t += dt;
      if (beams[i].t >= beams[i].dur) beams.splice(i, 1);
    }

    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    Particles.draw(ctx);
    drawStation();
    drawBeams();
    if (asteroid && state !== 'idle') drawAsteroid(asteroid);
  }

  function drawStation() {
    if (state === 'idle') return;
    const sy = stationY();
    const cx = W / 2;
    ctx.save();
    // купол
    const grad = ctx.createLinearGradient(0, sy - 26, 0, sy + 18);
    grad.addColorStop(0, '#2a3765');
    grad.addColorStop(1, '#141a3a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, sy + 14, 44, Math.PI, 0);
    ctx.fill();
    // кристал усередині купола
    ctx.fillStyle = '#3df2cf';
    ctx.shadowColor = '#3df2cf';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(cx, sy - 16);
    ctx.lineTo(cx + 9, sy);
    ctx.lineTo(cx, sy + 12);
    ctx.lineTo(cx - 9, sy);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // платформа на всю ширину
    ctx.fillStyle = '#10163a';
    ctx.fillRect(0, sy + 14, W, 6);
    ctx.fillStyle = 'rgba(61, 242, 207, 0.5)';
    ctx.fillRect(0, sy + 14, W, 2);
    ctx.restore();
  }

  function drawBeams() {
    const sy = stationY();
    const cx = W / 2;
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i];
      const k = 1 - b.t / b.dur;
      ctx.save();
      if (b.type === 'laser') {
        ctx.strokeStyle = 'rgba(255, 79, 123, ' + (0.9 * k) + ')';
        ctx.lineWidth = 4 * k + 1;
        ctx.shadowColor = '#ff4f7b';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(cx, sy - 16);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else {
        // тяговий промінь-конус до кристала
        const gradT = ctx.createLinearGradient(b.x, b.y, cx, sy);
        gradT.addColorStop(0, 'rgba(61, 242, 207, ' + (0.55 * k) + ')');
        gradT.addColorStop(1, 'rgba(61, 242, 207, 0)');
        ctx.fillStyle = gradT;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(cx - 26, sy + 10);
        ctx.lineTo(cx + 26, sy + 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawAsteroid(a) {
    const progress = (a.y + a.r) / (stationY() + a.r);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    // тіло: нерівний багатокутник (прості й складені виглядають ОДНАКОВО)
    ctx.beginPath();
    for (let i = 0; i < a.shape.length; i++) {
      const ang = (i / a.shape.length) * Math.PI * 2;
      const rr = a.r * a.shape[i];
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const grad = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, a.r * 0.2, 0, 0, a.r * 1.1);
    grad.addColorStop(0, '#7d84ad');
    grad.addColorStop(1, '#3c4067');
    ctx.fillStyle = grad;
    ctx.fill();
    // попередження, коли близько до станції
    if (progress > 0.66 && state === 'playing') {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 110);
      ctx.strokeStyle = 'rgba(255, 82, 82, ' + (0.35 + 0.55 * pulse) + ')';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ff5252';
      ctx.shadowBlur = 16;
    } else {
      ctx.strokeStyle = 'rgba(160, 170, 220, 0.55)';
      ctx.lineWidth = 2;
    }
    ctx.stroke();
    // кратери
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(20, 24, 52, 0.45)';
    ctx.beginPath();
    ctx.arc(a.r * 0.35, a.r * 0.2, a.r * 0.16, 0, Math.PI * 2);
    ctx.arc(-a.r * 0.4, a.r * 0.35, a.r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // число — рівно, без обертання
    const digits = String(a.n).length;
    const fs = a.r * (digits <= 2 ? 0.82 : digits === 3 ? 0.62 : 0.5);
    ctx.save();
    ctx.font = '700 ' + fs + 'px Unbounded, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, fs * 0.16);
    ctx.strokeStyle = 'rgba(8, 10, 26, 0.9)';
    ctx.strokeText(a.n, a.x, a.y);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(a.n, a.x, a.y);
    ctx.restore();
  }

  // ---------- Ініціалізація ----------
  function init(opts) {
    canvas = opts.canvas;
    ctx = canvas.getContext('2d');
    hooks = opts.hooks || {};
    Store.load();
    GameAudio.setEnabled(Store.data.settings.sound);
    resize();
    window.addEventListener('resize', function () {
      resize();
    });
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  return {
    init: init,
    resize: resize,
    startGame: startGame,
    answer: answer,
    pause: pause,
    resume: resume,
    resumeAfterLesson: resumeAfterLesson,
    nextSector: nextSector,
    backToMenu: backToMenu,
    setSafeArea: function (top, bottom) { safeTop = top; safeBottom = bottom; },
    getState: function () { return state; },
    store: Store,
    NEED_CORRECT: NEED_CORRECT
  };
})();
