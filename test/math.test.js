import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOLDEN_ANGLE_DEG,
  angularStepForFamily,
  compareDivergenceAngles,
  continuedFraction,
  convergents,
  detectParastichies,
  divergenceConvergents,
  fibonacciSequence,
  isFibonacciPair,
  nearestNeighborStats,
  vogelPoint,
  vogelPoints,
} from '../src/math.js';

test('Vogel model implements r=c*sqrt(n), theta=n*alpha', () => {
  const point = vogelPoint(9, 2.5, GOLDEN_ANGLE_DEG);
  assert.equal(point.r, 7.5);
  assert.equal(point.theta, 9 * GOLDEN_ANGLE_DEG * Math.PI / 180);
  assert.ok(Math.abs(point.x - point.r * Math.cos(point.theta)) < 1e-12);
  assert.ok(Math.abs(point.y - point.r * Math.sin(point.theta)) < 1e-12);
  const center = vogelPoint(0, 2.5, GOLDEN_ANGLE_DEG);
  assert.equal(center.x, 0);
  assert.equal(center.y, 0);
  assert.equal(vogelPoints(12, 2, GOLDEN_ANGLE_DEG).length, 12);
});

test('golden-angle continued fraction has the expected all-one tail', () => {
  const coefficients = continuedFraction((GOLDEN_ANGLE_DEG / 360) % 1, 10);
  assert.deepEqual(coefficients.slice(0, 5), [0, 2, 1, 1, 1]);
  assert.deepEqual(coefficients.slice(2), new Array(coefficients.length - 2).fill(1));
});

test('continued-fraction convergents reproduce Fibonacci denominators', () => {
  const entries = divergenceConvergents(GOLDEN_ANGLE_DEG, 10);
  const denominators = entries.map((entry) => entry.denominator);
  for (const expected of [2, 3, 5, 8, 13, 21, 34]) assert.ok(denominators.includes(expected));
  const direct = convergents([0, 2, 1, 1]);
  assert.deepEqual(direct.map((entry) => [entry.numerator, entry.denominator]), [[0, 1], [1, 2], [1, 3], [2, 5]]);
});

test('Fibonacci helpers identify consecutive pairs', () => {
  assert.deepEqual(fibonacciSequence(20), [1, 1, 2, 3, 5, 8, 13]);
  assert.equal(isFibonacciPair(13, 21), true);
  assert.equal(isFibonacciPair(21, 13), true);
  assert.equal(isFibonacciPair(13, 34), false);
  assert.equal(isFibonacciPair(10, 15), false);
});

test('golden-angle parastichy detector returns a consecutive Fibonacci pair', () => {
  const detected = detectParastichies(GOLDEN_ANGLE_DEG, 320);
  assert.deepEqual(detected.pair, [21, 34]);
  assert.equal(detected.isFibonacci, true);
  assert.ok(detected.pair[0] < detected.pair[1]);
  assert.ok(detected.pair[1] <= 320);
  assert.equal(detected.clockwise + detected.counterclockwise, detected.pair[0] + detected.pair[1]);
  assert.equal(angularStepForFamily(1, 0), 0);
});

test('a finite rational approximation has a finite continued fraction even when locally spiral-like', () => {
  const coefficients = continuedFraction(137.5 / 360, 20);
  assert.ok(coefficients.length < 20);
  const detected = detectParastichies(137.5, 320);
  assert.deepEqual(detected.pair, [21, 34]);
  assert.equal(detected.detectionMethod.includes('nearest-neighbor'), true);
});

test('golden angle packs more uniformly than a strongly resonant comparison angle', () => {
  const [golden, resonant] = compareDivergenceAngles(140, 4.35, [GOLDEN_ANGLE_DEG, 149.11688245431426]);
  assert.ok(golden.nearestNeighbor.coefficientOfVariation < 0.05);
  assert.ok(resonant.nearestNeighbor.coefficientOfVariation > golden.nearestNeighbor.coefficientOfVariation);
});

test('nearest-neighbor statistics are deterministic', () => {
  const points = vogelPoints(40, 3, GOLDEN_ANGLE_DEG).filter((point) => point.n > 0);
  const first = nearestNeighborStats(points);
  const second = nearestNeighborStats(points);
  assert.deepEqual(first, second);
  assert.ok(first.min <= first.mean && first.mean <= first.max);
});

test('nonfinite math inputs are rejected instead of silently looping or producing empty results', () => {
  assert.throws(() => vogelPoints(Infinity, 2), /finite nonnegative/);
  assert.throws(() => vogelPoints(NaN, 2), /finite nonnegative/);
  assert.throws(() => continuedFraction(NaN), /finite/);
  assert.throws(() => fibonacciSequence(Infinity), /finite/);
  assert.throws(() => detectParastichies(GOLDEN_ANGLE_DEG, Infinity), /finite/);
});
