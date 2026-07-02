// Математичне ядро: прості числа, розклад, пояснення, генератор потоку.
// Працює і в браузері (window.Primes), і в Node (тести).
(function (root) {
  'use strict';

  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n < 4) return true;
    if (n % 2 === 0) return false;
    for (let d = 3; d * d <= n; d += 2) {
      if (n % d === 0) return false;
    }
    return true;
  }

  function smallestFactor(n) {
    if (n % 2 === 0) return 2;
    for (let d = 3; d * d <= n; d += 2) {
      if (n % d === 0) return d;
    }
    return n;
  }

  // Найзбалансованіша пара множників: [d, n/d], d — найбільший дільник ≤ √n
  function bestFactorPair(n) {
    for (let d = Math.floor(Math.sqrt(n)); d >= 1; d--) {
      if (n % d === 0) return [d, n / d];
    }
    return [1, n];
  }

  function primesUpTo(m) {
    const res = [];
    for (let n = 2; n <= m; n++) {
      if (isPrime(n)) res.push(n);
    }
    return res;
  }

  function digitSum(n) {
    return String(n).split('').reduce((s, c) => s + Number(c), 0);
  }

  // Пояснення для картки-уроку. Складене: найменший дільник + ознака подільності
  // людською мовою + пара множників. Просте: які дільники перевірено (прості ≤ √n).
  function explain(n) {
    if (isPrime(n)) {
      return { isPrime: true, n, checked: primesUpTo(Math.floor(Math.sqrt(n))) };
    }
    const smallest = smallestFactor(n);
    const pair = bestFactorPair(n);
    let hintText;
    if (smallest === 2) {
      hintText = n + ' — парне число, отже ділиться на 2';
    } else if (smallest === 3) {
      const digits = String(n).split('').join(' + ');
      const sum = digitSum(n);
      hintText = 'сума цифр: ' + digits + ' = ' + sum + ', а ' + sum + ' ділиться на 3';
    } else if (smallest === 5) {
      hintText = n + ' закінчується на 5, отже ділиться на 5';
    } else {
      hintText = n + ' ділиться на ' + smallest;
    }
    return { isPrime: false, n, smallest, pair, hintText };
  }

  const SECTOR_STEPS = [20, 50, 100, 200, 500, 1000];

  function sectorBounds(maxN) {
    const bounds = SECTOR_STEPS.filter(function (s) { return s < maxN; });
    bounds.push(maxN);
    return bounds;
  }

  function pickFrom(arr, rng) {
    return arr[Math.floor(rng() * arr.length)];
  }

  // Генератор потоку чисел: ~45% простих, серед складених підвищена вага
  // «обманок» (непарні, не кратні 5), помилки повертаються частіше.
  function pickNumber(opts) {
    const max = opts.max;
    const rng = opts.rng || Math.random;
    const exclude = opts.exclude || [];
    const mistakes = (opts.recentMistakes || []).filter(function (n) {
      return n >= 2 && n <= max && exclude.indexOf(n) === -1;
    });

    if (mistakes.length && rng() < 0.25) {
      return pickFrom(mistakes, rng);
    }

    const primes = primesUpTo(max).filter(function (n) { return exclude.indexOf(n) === -1; });
    const composites = [];
    for (let n = 4; n <= max; n++) {
      if (!isPrime(n) && exclude.indexOf(n) === -1) composites.push(n);
    }
    const tricky = composites.filter(function (n) { return n % 2 !== 0 && n % 5 !== 0; });

    if (primes.length && (rng() < 0.45 || !composites.length)) {
      return pickFrom(primes, rng);
    }
    if (tricky.length && rng() < 0.4) {
      return pickFrom(tricky, rng);
    }
    return pickFrom(composites, rng);
  }

  const Primes = {
    isPrime: isPrime,
    smallestFactor: smallestFactor,
    bestFactorPair: bestFactorPair,
    primesUpTo: primesUpTo,
    explain: explain,
    sectorBounds: sectorBounds,
    pickNumber: pickNumber
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Primes;
  } else {
    root.Primes = Primes;
  }
})(typeof window !== 'undefined' ? window : this);
