export const GOLDEN_ANGLE_DEG = 137.50776405003785;
export const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

export function degToRad(degrees) {
  return degrees * Math.PI / 180;
}

export function radToDeg(radians) {
  return radians * 180 / Math.PI;
}

export function fractionalPart(value) {
  return value - Math.floor(value);
}

export function signedFractionalTurns(turns) {
  const f = fractionalPart(turns);
  return f > 0.5 ? f - 1 : f;
}

export function vogelPoint(n, radialScale, divergenceAngleDeg = GOLDEN_ANGLE_DEG) {
  const r = radialScale * Math.sqrt(n);
  const theta = degToRad(n * divergenceAngleDeg);
  return {
    n,
    r,
    theta,
    x: r * Math.cos(theta),
    y: r * Math.sin(theta),
  };
}

export function vogelPoints(count, radialScale, divergenceAngleDeg = GOLDEN_ANGLE_DEG) {
  if (!Number.isFinite(count) || count < 0) throw new Error('count must be a finite nonnegative number');
  if (!Number.isFinite(radialScale) || !Number.isFinite(divergenceAngleDeg)) throw new Error('radialScale and divergenceAngleDeg must be finite');
  const points = [];
  for (let n = 0; n < Math.floor(count); n += 1) points.push(vogelPoint(n, radialScale, divergenceAngleDeg));
  return points;
}

export function continuedFraction(value, terms = 12) {
  if (!Number.isFinite(value)) throw new Error('continued-fraction value must be finite');
  if (!Number.isFinite(terms) || terms < 1) throw new Error('continued-fraction terms must be a finite positive number');
  const result = [];
  let x = Math.abs(value);
  for (let i = 0; i < terms; i += 1) {
    const a = Math.floor(x + 1e-12);
    result.push(a);
    const remainder = x - a;
    if (remainder < 1e-12) break;
    x = 1 / remainder;
    if (!Number.isFinite(x)) break;
  }
  return result;
}

export function convergents(coefficients) {
  const out = [];
  let pm2 = 0n;
  let pm1 = 1n;
  let qm2 = 1n;
  let qm1 = 0n;
  for (const coefficient of coefficients) {
    const a = BigInt(coefficient);
    const p = a * pm1 + pm2;
    const q = a * qm1 + qm2;
    out.push({ numerator: Number(p), denominator: Number(q), value: Number(p) / Number(q) });
    pm2 = pm1;
    pm1 = p;
    qm2 = qm1;
    qm1 = q;
  }
  return out;
}

export function fibonacciSequence(limit) {
  if (!Number.isFinite(limit)) throw new Error('Fibonacci limit must be finite');
  const sequence = [1, 1];
  while (sequence[sequence.length - 1] <= limit) {
    sequence.push(sequence[sequence.length - 1] + sequence[sequence.length - 2]);
  }
  return sequence.filter((value) => value <= limit);
}

export function isFibonacciPair(a, b) {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  const fibs = fibonacciSequence(high + 1);
  return fibs.some((value, index) => value === low && fibs[index + 1] === high);
}

export function divergenceConvergents(divergenceAngleDeg = GOLDEN_ANGLE_DEG, terms = 16) {
  const turns = fractionalPart(divergenceAngleDeg / 360);
  return convergents(continuedFraction(turns, terms));
}

export function angularStepForFamily(familySize, divergenceAngleDeg = GOLDEN_ANGLE_DEG) {
  return signedFractionalTurns(familySize * divergenceAngleDeg / 360) * 360;
}

export function nearestNeighborIndexHistogram(points) {
  const histogram = new Map();
  for (let i = 0; i < points.length; i += 1) {
    let bestDistance = Infinity;
    let bestIndex = i;
    for (let j = 0; j < points.length; j += 1) {
      if (i === j) continue;
      const distance = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = j;
      }
    }
    const difference = Math.abs(points[i].n - points[bestIndex].n);
    histogram.set(difference, (histogram.get(difference) || 0) + 1);
  }
  return histogram;
}

export function detectParastichies(divergenceAngleDeg = GOLDEN_ANGLE_DEG, seedCount = 233) {
  if (!Number.isFinite(divergenceAngleDeg) || !Number.isFinite(seedCount)) throw new Error('divergenceAngleDeg and seedCount must be finite');
  const limit = Math.max(2, Math.floor(seedCount));
  const fractions = divergenceConvergents(divergenceAngleDeg, 18)
    .filter((entry, index, entries) => entry.denominator <= limit
      && entries.findIndex((candidate) => candidate.denominator === entry.denominator) === index);

  let first = 1;
  let second = 2;
  let bestScore = -1;
  if (fractions.length >= 2) {
    const layout = vogelPoints(limit, 1, divergenceAngleDeg).filter((point) => point.n > 0);
    const histogram = nearestNeighborIndexHistogram(layout);
    for (let index = 0; index < fractions.length - 1; index += 1) {
      const left = fractions[index].denominator;
      const right = fractions[index + 1].denominator;
      const score = (histogram.get(left) || 0) + (histogram.get(right) || 0);
      if (score > bestScore) {
        bestScore = score;
        first = left;
        second = right;
      }
    }
  } else if (fractions.length === 1) {
    first = 1;
    second = fractions[0].denominator;
  }

  const firstStep = angularStepForFamily(first, divergenceAngleDeg);
  const secondStep = angularStepForFamily(second, divergenceAngleDeg);
  const clockwise = firstStep < 0 ? first : secondStep < 0 ? second : first;
  const counterclockwise = clockwise === first ? second : first;
  const pair = [Math.min(first, second), Math.max(first, second)];

  return {
    pair,
    clockwise,
    counterclockwise,
    isFibonacci: isFibonacciPair(pair[0], pair[1]),
    detectionMethod: 'nearest-neighbor index differences scored over continued-fraction convergent denominators',
    nearestNeighborScore: bestScore,
    stepsDeg: {
      [first]: firstStep,
      [second]: secondStep,
    },
    convergents: fractions.map((entry) => ({ ...entry })),
  };
}

export function nearestNeighborStats(points) {
  if (points.length < 2) return { mean: 0, min: 0, max: 0, standardDeviation: 0, coefficientOfVariation: 0 };
  const distances = [];
  for (let i = 1; i < points.length; i += 1) {
    let best = Infinity;
    for (let j = 1; j < points.length; j += 1) {
      if (i === j) continue;
      const distance = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
      if (distance < best) best = distance;
    }
    distances.push(best);
  }
  const mean = distances.reduce((sum, value) => sum + value, 0) / distances.length;
  const variance = distances.reduce((sum, value) => sum + (value - mean) ** 2, 0) / distances.length;
  const standardDeviation = Math.sqrt(variance);
  return {
    mean,
    min: Math.min(...distances),
    max: Math.max(...distances),
    standardDeviation,
    coefficientOfVariation: mean === 0 ? 0 : standardDeviation / mean,
  };
}

export function compareDivergenceAngles(count, radialScale, anglesDeg) {
  return anglesDeg.map((angle) => {
    const points = vogelPoints(count, radialScale, angle).filter((point) => point.n > 0);
    return {
      angleDeg: angle,
      nearestNeighbor: nearestNeighborStats(points),
      parastichies: detectParastichies(angle, count),
    };
  });
}
