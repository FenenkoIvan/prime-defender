// Тесты математического ядра. Запуск: node tests/test-primes.js
const Primes = require('../js/primes.js');

let passed = 0, failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (e) {
    failed++;
    console.error(`FAIL  ${name}\n      ${e.message}`);
  }
}
function eq(actual, expected, msg = '') {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg} expected ${b}, got ${a}`);
}
function ok(cond, msg = 'condition false') {
  if (!cond) throw new Error(msg);
}

// Детерминированный ГПСЧ для тестов генератора (LCG)
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const PRIMES_TO_100 = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47,
  53, 59, 61, 67, 71, 73, 79, 83, 89, 97];

// --- isPrime ---
test('isPrime: базовые случаи', () => {
  eq(Primes.isPrime(2), true, '2');
  eq(Primes.isPrime(3), true, '3');
  eq(Primes.isPrime(4), false, '4');
  eq(Primes.isPrime(97), true, '97');
  eq(Primes.isPrime(91), false, '91 = 7×13');
});
test('isPrime: 1, 0 и отрицательные — не простые', () => {
  eq(Primes.isPrime(1), false, '1');
  eq(Primes.isPrime(0), false, '0');
  eq(Primes.isPrime(-7), false, '-7');
});
test('isPrime: совпадает с эталоном для 2..100', () => {
  for (let n = 2; n <= 100; n++) {
    eq(Primes.isPrime(n), PRIMES_TO_100.includes(n), `n=${n}`);
  }
});

// --- smallestFactor ---
test('smallestFactor: наименьший простой делитель', () => {
  eq(Primes.smallestFactor(12), 2);
  eq(Primes.smallestFactor(15), 3);
  eq(Primes.smallestFactor(49), 7);
  eq(Primes.smallestFactor(91), 7);
  eq(Primes.smallestFactor(13), 13, 'для простого — само число');
});

// --- bestFactorPair ---
test('bestFactorPair: самая сбалансированная пара', () => {
  eq(Primes.bestFactorPair(12), [3, 4]);
  eq(Primes.bestFactorPair(36), [6, 6]);
  eq(Primes.bestFactorPair(15), [3, 5]);
  eq(Primes.bestFactorPair(51), [3, 17]);
  eq(Primes.bestFactorPair(100), [10, 10]);
});

// --- primesUpTo ---
test('primesUpTo: список простых', () => {
  eq(Primes.primesUpTo(100), PRIMES_TO_100);
  eq(Primes.primesUpTo(20), [2, 3, 5, 7, 11, 13, 17, 19]);
  eq(Primes.primesUpTo(2), [2]);
});

// --- explain ---
test('explain: составное с признаком чётности', () => {
  const e = Primes.explain(20);
  eq(e.isPrime, false);
  eq(e.smallest, 2);
  eq(e.pair, [4, 5]);
  ok(e.hintText.includes('парне'), `hint: ${e.hintText}`);
});
test('explain: составное с признаком суммы цифр (на 3)', () => {
  const e = Primes.explain(51);
  eq(e.smallest, 3);
  eq(e.pair, [3, 17]);
  ok(e.hintText.includes('5 + 1 = 6'), `hint: ${e.hintText}`);
});
test('explain: составное с признаком «заканчивается на 5»', () => {
  const e = Primes.explain(35);
  eq(e.smallest, 5);
  ok(e.hintText.includes('5'), `hint: ${e.hintText}`);
});
test('explain: составное без простого признака (на 7)', () => {
  const e = Primes.explain(91);
  eq(e.smallest, 7);
  eq(e.pair, [7, 13]);
  ok(e.hintText.includes('7'), `hint: ${e.hintText}`);
});
test('explain: простое — перечислены проверенные делители', () => {
  const e13 = Primes.explain(13);
  eq(e13.isPrime, true);
  eq(e13.checked, [2, 3], '√13≈3.6');
  const e97 = Primes.explain(97);
  eq(e97.checked, [2, 3, 5, 7], '√97≈9.8');
});
test('explain: простые 2 и 3 — нечего проверять', () => {
  eq(Primes.explain(2).checked, []);
  eq(Primes.explain(3).checked, []);
});

// --- sectorBounds ---
test('sectorBounds: стандартные пороги, обрезка по максимуму', () => {
  eq(Primes.sectorBounds(100), [20, 50, 100]);
  eq(Primes.sectorBounds(50), [20, 50]);
  eq(Primes.sectorBounds(200), [20, 50, 100, 200]);
  eq(Primes.sectorBounds(1000), [20, 50, 100, 200, 500, 1000]);
});
test('sectorBounds: нестандартный максимум становится последним порогом', () => {
  eq(Primes.sectorBounds(30), [20, 30]);
  eq(Primes.sectorBounds(120), [20, 50, 100, 120]);
  eq(Primes.sectorBounds(15), [15]);
});

// --- pickNumber ---
test('pickNumber: всегда в диапазоне [2, max], никогда 0 и 1', () => {
  const rng = makeRng(42);
  for (let i = 0; i < 500; i++) {
    const n = Primes.pickNumber({ max: 100, rng });
    ok(n >= 2 && n <= 100, `вне диапазона: ${n}`);
  }
  const rng2 = makeRng(7);
  for (let i = 0; i < 200; i++) {
    const n = Primes.pickNumber({ max: 20, rng: rng2 });
    ok(n >= 2 && n <= 20, `вне диапазона (max=20): ${n}`);
  }
});
test('pickNumber: сбалансированная доля простых (30–60%)', () => {
  const rng = makeRng(123);
  let primes = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    if (Primes.isPrime(Primes.pickNumber({ max: 100, rng }))) primes++;
  }
  const share = primes / N;
  ok(share > 0.3 && share < 0.6, `доля простых ${share}`);
});
test('pickNumber: числа с ошибками выпадают чаще', () => {
  const rng = makeRng(555);
  const target = 91;
  let hits = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    if (Primes.pickNumber({ max: 100, recentMistakes: [target], rng }) === target) hits++;
  }
  // без повторов 91 выпадало бы ~1/99 ≈ 1% раз; с очередью ошибок — на порядок чаще
  ok(hits / N > 0.1, `доля повторов ошибки: ${hits / N}`);
});
test('pickNumber: не повторяет исключённое число', () => {
  const rng = makeRng(9);
  for (let i = 0; i < 300; i++) {
    const n = Primes.pickNumber({ max: 20, exclude: [19], rng });
    ok(n !== 19, 'выпало исключённое 19');
  }
});
test('pickNumber: работает при крошечном диапазоне', () => {
  const rng = makeRng(1);
  for (let i = 0; i < 50; i++) {
    const n = Primes.pickNumber({ max: 3, rng });
    ok(n === 2 || n === 3, `n=${n}`);
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
