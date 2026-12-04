import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { generateReliefMesh } from '../src/geometry.js';
import { createBinarySTL, parseBinarySTL, validateBinarySTL } from '../src/stl.js';
import { generateSVGPattern } from '../src/svg.js';

const options = { seedCount: 64, radialSegments: 7, angularSegments: 28 };

test('binary STL has correct deterministic length, triangle count, and finite coordinates', () => {
  const mesh = generateReliefMesh(options);
  const stl = createBinarySTL(mesh, 'test-relief');
  assert.equal(stl.byteLength, 84 + mesh.triangles.length * 50);
  const parsed = parseBinarySTL(stl);
  assert.equal(parsed.triangleCount, mesh.triangles.length);
  assert.equal(parsed.triangles.length, mesh.triangles.length);
  assert.equal(parsed.byteLength, stl.byteLength);
  for (const triangle of parsed.triangles.slice(0, 25)) {
    assert.equal(triangle.attributeByteCount, 0);
    for (const value of [...triangle.normal, ...triangle.vertices.flat()]) {
      assert.ok(Number.isFinite(value));
    }
  }
  const validation = validateBinarySTL(stl, mesh.triangles.length);
  assert.equal(validation.valid, true);
  assert.equal(validation.weldedVertexCount, mesh.vertices.length);
  assert.equal(validation.topology.manifold, true);
  assert.equal(validation.topology.watertight, true);
  assert.equal(validation.topology.positiveVolume, true);
  assert.equal(validation.topology.eulerCharacteristic, 2);
});

test('binary STL bytes are deterministic', () => {
  const first = createBinarySTL(generateReliefMesh(options), 'deterministic');
  const second = createBinarySTL(generateReliefMesh(options), 'deterministic');
  const digest = (buffer) => createHash('sha256').update(Buffer.from(buffer)).digest('hex');
  assert.equal(digest(first), digest(second));
});

test('binary STL validator rejects truncated files', () => {
  const mesh = generateReliefMesh({ ...options, angularSegments: 12, radialSegments: 4 });
  const stl = createBinarySTL(mesh);
  const truncated = stl.slice(0, stl.byteLength - 1);
  const validation = validateBinarySTL(truncated);
  assert.equal(validation.valid, false);
  assert.match(validation.error, /length mismatch|shorter/);
});

test('SVG export is deterministic and contains all seed centers plus spiral layers', () => {
  const first = generateSVGPattern({ seedCount: 64, divergenceAngleDeg: 137.50776405003785 });
  const second = generateSVGPattern({ seedCount: 64, divergenceAngleDeg: 137.50776405003785 });
  assert.equal(first, second);
  assert.ok(first.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(first.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(first.includes('divergence=137.508'));
  assert.equal((first.match(/<circle cx=/g) || []).length, 65);
  assert.ok((first.match(/<path d=/g) || []).length > 10);
  assert.match(first, /id="parastichy-\d+"/);
});

test('binary STL writer rejects nonfinite or non-float32-representable coordinates', () => {
  const mesh = generateReliefMesh({ seedCount: 20, radialSegments: 4, angularSegments: 12 });
  mesh.vertices[0][2] = 1e39;
  assert.throws(() => createBinarySTL(mesh, 'overflow'), /finite float32/);
  mesh.vertices[0][2] = Infinity;
  assert.throws(() => createBinarySTL(mesh, 'infinite'), /finite float32/);
});
