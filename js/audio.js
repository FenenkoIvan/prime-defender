// Синтезатор звуків на Web Audio API — без аудіофайлів.
// Контекст створюється ліниво після першого дотику (autoplay policy).
const GameAudio = (function () {
  'use strict';

  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(opts) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + (opts.when || 0);
    const dur = opts.dur || 0.15;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq || 440, t0);
    if (opts.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(opts.vol || 0.18, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(opts) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + (opts.when || 0);
    const dur = opts.dur || 0.3;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = opts.cutoff || 900;
    const gain = c.createGain();
    gain.gain.value = opts.vol || 0.25;
    src.connect(filt);
    filt.connect(gain);
    gain.connect(c.destination);
    src.start(t0);
  }

  return {
    unlock: function () { ensure(); },
    setEnabled: function (v) { enabled = v; },
    isEnabled: function () { return enabled; },

    click: function () {
      tone({ freq: 700, dur: 0.05, type: 'triangle', vol: 0.12 });
    },
    // лазер: різкий свист униз
    laser: function () {
      tone({ freq: 880, freqEnd: 110, dur: 0.18, type: 'square', vol: 0.12 });
    },
    // вибух складеного: шум + низький удар
    explode: function () {
      noise({ dur: 0.35, vol: 0.3, cutoff: 800 });
      tone({ freq: 95, freqEnd: 38, dur: 0.4, type: 'sine', vol: 0.32 });
    },
    // кристал: висхідне арпеджіо; сходинка росте разом із серією
    crystal: function (combo) {
      const base = 520 + Math.min(combo || 0, 12) * 45;
      tone({ freq: base, dur: 0.1, type: 'sine', vol: 0.16 });
      tone({ freq: base * 1.5, dur: 0.12, type: 'sine', vol: 0.14, when: 0.06 });
      tone({ freq: base * 2, dur: 0.18, type: 'sine', vol: 0.12, when: 0.12 });
    },
    // такий самий «плюс» за правильно розбите
    smashGood: function (combo) {
      const base = 320 + Math.min(combo || 0, 12) * 30;
      tone({ freq: base, freqEnd: base * 1.4, dur: 0.14, type: 'triangle', vol: 0.16 });
    },
    // новий кристал у колекції: дзвіночки
    newCrystal: function () {
      [880, 1174, 1568, 2093].forEach(function (f, i) {
        tone({ freq: f, dur: 0.35, type: 'sine', vol: 0.12, when: i * 0.09 });
      });
    },
    hurt: function () {
      tone({ freq: 200, freqEnd: 55, dur: 0.38, type: 'sawtooth', vol: 0.22 });
      noise({ dur: 0.2, vol: 0.18, cutoff: 500 });
    },
    levelup: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.16, when: i * 0.11 });
      });
    },
    gameover: function () {
      [392, 330, 262, 196].forEach(function (f, i) {
        tone({ freq: f, dur: 0.4, type: 'triangle', vol: 0.18, when: i * 0.22 });
      });
    }
  };
})();
