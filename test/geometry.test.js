import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  analyzeMesh,
  createSeedLayout,
  generateReliefMesh,
  normalizeGeometryConfig,
  validateDesign,
} from '../src/geometry.js';

function meshDigest(mesh) {
  const hash = createHash('sha256');
  hash.update(JSON.stringify({ vertices: mesh.vertices, triangles: mesh.triangles }));
  return hash.digest('hex');
}

test('default relief design is watertight, manifold, positive-volume, and bed-fitting', () => {
  const result = validateDesign();
  assert.equal(result.passes, true);
  assert.equal(result.analysis.watertight, true);
  assert.equal(result.analysis.manifold, true);
  assert.equal(result.analysis.positiveVolume, true);
  assert.equal(result.analysis.degenerateTriangles, 0);
  assert.ok(result.analysis.signedVolumeMm3 > 0);
  assert.ok(result.analysis.boundsMm.width <= 180);
  assert.ok(result.analysis.boundsMm.depth <= 180);
  assert.ok(result.config.wallThicknessMm >= 2);
  assert.ok(result.config.baseThicknessMm >= 2);
});

test('heightfield overhang self-check has no non-base downward surfaces', () => {
  const result = validateDesign({ seedCount: 120, radialSegments: 10, angularSegments: 48 });
  assert.equal(result.analysis.overhangSelfCheck.passes, true);
  assert.equal(result.analysis.downwardNonBaseTriangles, 0);
  assert.ok(result.analysis.overhangSelfCheck.maxUpwardSlopeDeg <= 90);
});

test('seed layout remains inside the perimeter clearance envelope', () => {
  const { config, points } = createSeedLayout({ seedCount: 900, radialScaleMm: 20 });
  const centerLimit = config.tileRadiusMm - config.wallThicknessMm - config.seedBumpRadiusMm;
  const bumpLimit = config.tileRadiusMm - config.wallThicknessMm;
  for (const point of points) {
    assert.ok(point.r <= centerLimit + 1e-9, `point ${point.n} at radius ${point.r} exceeds ${centerLimit}`);
    assert.ok(point.r + config.seedBumpRadiusMm <= bumpLimit + 1e-9, `point ${point.n} bump crosses perimeter clearance`);
  }
  assert.ok(config.effectiveRadialScaleMm < 20);
});

test('mesh generation is deterministic for identical parameters', () => {
  const options = { seedCount: 80, radialSegments: 8, angularSegments: 32 };
  const first = generateReliefMesh(options);
  const second = generateReliefMesh(options);
  assert.equal(meshDigest(first), meshDigest(second));
  assert.deepEqual(first.triangles, second.triangles);
});

test('invalid wall thickness and excessive bed size are rejected', () => {
  assert.throws(() => normalizeGeometryConfig({ wallThicknessMm: 1.99 }), /at least 2\.0 mm/);
  assert.throws(() => normalizeGeometryConfig({ baseThicknessMm: 1.5 }), /at least 2\.0 mm/);
  assert.throws(() => normalizeGeometryConfig({ tileRadiusMm: 91 }), /bed-fit/);
  assert.throws(() => normalizeGeometryConfig({ tileRadiusMm: 100, maxBedWidthMm: 300 }), /bed-fit/);
});

test('mesh topology has closed Euler-consistent edge incidence', () => {
  const mesh = generateReliefMesh({ seedCount: 40, radialSegments: 6, angularSegments: 24 });
  const analysis = analyzeMesh(mesh);
  assert.equal(analysis.boundaryEdgeCount, 0);
  assert.equal(analysis.nonManifoldEdgeCount, 0);
  assert.equal(analysis.incorrectlyOrientedEdgeCount, 0);
  assert.equal(analysis.eulerCharacteristic, 2);
  assert.equal(mesh.triangles.length, 2 * 24 + 2 * (6 - 1) * 24 * 2 + 2 * 24);
});

test('nonfinite, out-of-range, and unbounded geometry inputs are rejected', () => {
  for (const input of [
    { seedCount: NaN }, { seedCount: Infinity }, { seedCount: 19 }, { seedCount: 901 },
    { radialSegments: NaN }, { radialSegments: Infinity }, { radialSegments: 3 }, { radialSegments: 129 },
    { angularSegments: NaN }, { angularSegments: Infinity }, { angularSegments: 11 }, { angularSegments: 513 },
    { wallThicknessMm: NaN }, { baseThicknessMm: NaN }, { domeHeightMm: NaN }, { rimHeightMm: NaN },
    { domeHeightMm: -0.1 }, { rimHeightMm: -0.1 },
  ]) {
    assert.throws(() => normalizeGeometryConfig(input), undefined, JSON.stringify(input));
  }
});

test('mesh analysis reports nonfinite vertex coordinates explicitly', () => {
  const mesh = generateReliefMesh({ seedCount: 20, radialSegments: 4, angularSegments: 12 });
  mesh.vertices[0][2] = Infinity;
  const analysis = analyzeMesh(mesh);
  assert.equal(analysis.nonFiniteVertexCount, 1);
});
