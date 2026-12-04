import { GOLDEN_ANGLE_DEG, vogelPoints } from './math.js';

export const DEFAULT_GEOMETRY_CONFIG = Object.freeze({
  seedCount: 320,
  divergenceAngleDeg: GOLDEN_ANGLE_DEG,
  radialScaleMm: 4.35,
  tileRadiusMm: 84,
  baseThicknessMm: 3,
  domeHeightMm: 1.8,
  reliefHeightMm: 3.2,
  seedBumpRadiusMm: 5.4,
  wallThicknessMm: 2.4,
  rimHeightMm: 1.2,
  radialSegments: 26,
  angularSegments: 128,
  maxBedWidthMm: 180,
});

export function normalizeGeometryConfig(overrides = {}) {
  const config = { ...DEFAULT_GEOMETRY_CONFIG, ...overrides };
  for (const key of ['seedCount', 'radialSegments', 'angularSegments', 'divergenceAngleDeg', 'radialScaleMm', 'tileRadiusMm', 'baseThicknessMm', 'domeHeightMm', 'reliefHeightMm', 'seedBumpRadiusMm', 'wallThicknessMm', 'rimHeightMm', 'maxBedWidthMm']) {
    if (!Number.isFinite(config[key])) throw new Error(`${key} must be finite`);
  }
  config.seedCount = Math.floor(config.seedCount);
  config.radialSegments = Math.floor(config.radialSegments);
  config.angularSegments = Math.floor(config.angularSegments);
  if (config.seedCount < 20 || config.seedCount > 900) throw new Error('seedCount must be between 20 and 900');
  if (config.radialSegments < 4 || config.radialSegments > 128) throw new Error('radialSegments must be between 4 and 128');
  if (config.angularSegments < 12 || config.angularSegments > 512) throw new Error('angularSegments must be between 12 and 512');
  for (const key of ['radialScaleMm', 'tileRadiusMm', 'reliefHeightMm', 'seedBumpRadiusMm', 'maxBedWidthMm']) {
    if (config[key] <= 0) throw new Error(`${key} must be positive`);
  }
  if (config.domeHeightMm < 0) throw new Error('domeHeightMm must be nonnegative');
  if (config.rimHeightMm < 0) throw new Error('rimHeightMm must be nonnegative');
  if (config.wallThicknessMm < 2) throw new Error('wallThicknessMm must be at least 2.0 mm');
  if (config.baseThicknessMm < 2) throw new Error('baseThicknessMm must be at least 2.0 mm');
  config.maxBedWidthMm = Math.min(config.maxBedWidthMm, 180);
  if (config.tileRadiusMm * 2 > config.maxBedWidthMm + 1e-9 || config.tileRadiusMm * 2 > 180 + 1e-9) {
    throw new Error(`tile diameter exceeds ${config.maxBedWidthMm} mm bed-fit limit`);
  }
  const maxSeedIndex = Math.max(1, config.seedCount - 1);
  const usableRadius = Math.max(1, config.tileRadiusMm - config.wallThicknessMm - config.seedBumpRadiusMm);
  const fitScale = usableRadius / Math.sqrt(maxSeedIndex);
  config.effectiveRadialScaleMm = Math.min(config.radialScaleMm, fitScale);
  return config;
}

function bumpInfluence(distance, radius) {
  if (distance >= radius) return 0;
  const phase = Math.PI * distance / radius;
  return 0.5 + 0.5 * Math.cos(phase);
}

export function createSeedLayout(overrides = {}) {
  const config = normalizeGeometryConfig(overrides);
  const points = vogelPoints(config.seedCount, config.effectiveRadialScaleMm, config.divergenceAngleDeg);
  return { config, points };
}

export function surfaceHeightAt(x, y, config, seedPoints) {
  const radial = Math.hypot(x, y);
  const radiusRatio = Math.min(1, radial / config.tileRadiusMm);
  let z = config.baseThicknessMm + config.domeHeightMm * (1 - radiusRatio * radiusRatio);
  const rimStart = config.tileRadiusMm - config.wallThicknessMm;
  if (radial > rimStart) {
    const t = Math.min(1, (radial - rimStart) / config.wallThicknessMm);
    z += config.rimHeightMm * t * t * (3 - 2 * t);
  }
  for (const seed of seedPoints) {
    const distance = Math.hypot(x - seed.x, y - seed.y);
    z += config.reliefHeightMm * bumpInfluence(distance, config.seedBumpRadiusMm);
  }
  return z;
}

export function generateReliefMesh(overrides = {}) {
  const { config, points } = createSeedLayout(overrides);
  const vertices = [];
  const triangles = [];
  const ringCount = config.radialSegments;
  const segmentCount = config.angularSegments;

  const pushVertex = (x, y, z) => {
    vertices.push([x, y, z]);
    return vertices.length - 1;
  };

  const topCenter = pushVertex(0, 0, surfaceHeightAt(0, 0, config, points));
  const bottomCenter = pushVertex(0, 0, 0);
  const topRings = [];
  const bottomRings = [];

  for (let ring = 1; ring <= ringCount; ring += 1) {
    const radius = config.tileRadiusMm * ring / ringCount;
    const topRing = [];
    const bottomRing = [];
    for (let segment = 0; segment < segmentCount; segment += 1) {
      const theta = 2 * Math.PI * segment / segmentCount;
      const x = radius * Math.cos(theta);
      const y = radius * Math.sin(theta);
      topRing.push(pushVertex(x, y, surfaceHeightAt(x, y, config, points)));
      bottomRing.push(pushVertex(x, y, 0));
    }
    topRings.push(topRing);
    bottomRings.push(bottomRing);
  }

  const addTriangle = (a, b, c) => triangles.push([a, b, c]);
  const firstRing = topRings[0];
  const firstBottomRing = bottomRings[0];
  for (let segment = 0; segment < segmentCount; segment += 1) {
    const next = (segment + 1) % segmentCount;
    addTriangle(topCenter, firstRing[segment], firstRing[next]);
    addTriangle(bottomCenter, firstBottomRing[next], firstBottomRing[segment]);
  }

  for (let ring = 1; ring < ringCount; ring += 1) {
    const inner = topRings[ring - 1];
    const outer = topRings[ring];
    const innerBottom = bottomRings[ring - 1];
    const outerBottom = bottomRings[ring];
    for (let segment = 0; segment < segmentCount; segment += 1) {
      const next = (segment + 1) % segmentCount;
      addTriangle(inner[segment], outer[segment], outer[next]);
      addTriangle(inner[segment], outer[next], inner[next]);
      addTriangle(innerBottom[segment], outerBottom[next], outerBottom[segment]);
      addTriangle(innerBottom[segment], innerBottom[next], outerBottom[next]);
    }
  }

  const outerTop = topRings[ringCount - 1];
  const outerBottom = bottomRings[ringCount - 1];
  for (let segment = 0; segment < segmentCount; segment += 1) {
    const next = (segment + 1) % segmentCount;
    addTriangle(outerTop[segment], outerBottom[segment], outerTop[next]);
    addTriangle(outerTop[next], outerBottom[segment], outerBottom[next]);
  }

  return { vertices, triangles, config, seedPoints: points };
}

function subtract(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function length(a) {
  return Math.hypot(a[0], a[1], a[2]);
}

export function triangleNormal(a, b, c) {
  const normal = cross(subtract(b, a), subtract(c, a));
  const size = length(normal);
  return size === 0 ? [0, 0, 0] : normal.map((value) => value / size);
}

export function analyzeMesh(mesh) {
  const edgeMap = new Map();
  let signedVolumeTimes6 = 0;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let maxUpwardSlopeDeg = 0;
  let downwardNonBaseTriangles = 0;
  let degenerateTriangles = 0;
  let nonFiniteVertexCount = 0;

  for (const vertex of mesh.vertices) {
    for (const coordinate of vertex) {
      if (!Number.isFinite(coordinate)) nonFiniteVertexCount += 1;
    }
    minX = Math.min(minX, vertex[0]);
    maxX = Math.max(maxX, vertex[0]);
    minY = Math.min(minY, vertex[1]);
    maxY = Math.max(maxY, vertex[1]);
    minZ = Math.min(minZ, vertex[2]);
    maxZ = Math.max(maxZ, vertex[2]);
  }

  for (const triangle of mesh.triangles) {
    const [ia, ib, ic] = triangle;
    const a = mesh.vertices[ia];
    const b = mesh.vertices[ib];
    const c = mesh.vertices[ic];
    const ab = subtract(b, a);
    const ac = subtract(c, a);
    const doubledArea = length(cross(ab, ac));
    if (doubledArea < 1e-9) degenerateTriangles += 1;
    signedVolumeTimes6 += dot(a, cross(b, c));
    const normal = triangleNormal(a, b, c);
    const allOnBase = a[2] === 0 && b[2] === 0 && c[2] === 0;
    if (!allOnBase && normal[2] < -1e-8) downwardNonBaseTriangles += 1;
    if (normal[2] > 1e-8) {
      maxUpwardSlopeDeg = Math.max(maxUpwardSlopeDeg, 180 * Math.acos(Math.min(1, normal[2])) / Math.PI);
    } else if (!allOnBase && Math.abs(normal[2]) <= 1e-8) {
      maxUpwardSlopeDeg = Math.max(maxUpwardSlopeDeg, 90);
    }

    for (let edge = 0; edge < 3; edge += 1) {
      const from = triangle[edge];
      const to = triangle[(edge + 1) % 3];
      const key = from < to ? `${from}:${to}` : `${to}:${from}`;
      if (!edgeMap.has(key)) edgeMap.set(key, []);
      edgeMap.get(key).push([from, to]);
    }
  }

  const boundaryEdges = [];
  const nonManifoldEdges = [];
  let incorrectlyOrientedEdges = 0;
  for (const [key, directedEdges] of edgeMap) {
    if (directedEdges.length === 1) boundaryEdges.push(key);
    if (directedEdges.length !== 2) nonManifoldEdges.push(key);
    if (directedEdges.length === 2) {
      const [first, second] = directedEdges;
      if (!(first[0] === second[1] && first[1] === second[0])) incorrectlyOrientedEdges += 1;
    }
  }

  return {
    vertexCount: mesh.vertices.length,
    triangleCount: mesh.triangles.length,
    edgeCount: edgeMap.size,
    eulerCharacteristic: mesh.vertices.length - edgeMap.size + mesh.triangles.length,
    signedVolumeMm3: signedVolumeTimes6 / 6,
    positiveVolume: signedVolumeTimes6 > 0,
    watertight: boundaryEdges.length === 0 && nonManifoldEdges.length === 0,
    manifold: boundaryEdges.length === 0 && nonManifoldEdges.length === 0 && incorrectlyOrientedEdges === 0,
    boundaryEdgeCount: boundaryEdges.length,
    nonManifoldEdgeCount: nonManifoldEdges.length,
    incorrectlyOrientedEdgeCount: incorrectlyOrientedEdges,
    degenerateTriangles,
    nonFiniteVertexCount,
    downwardNonBaseTriangles,
    overhangSelfCheck: {
      passes: downwardNonBaseTriangles === 0,
      maxUpwardSlopeDeg,
      note: 'Heightfield relief has no non-base downward-facing surfaces; vertical walls measure 90 degrees by construction.',
    },
    boundsMm: {
      x: [minX, maxX],
      y: [minY, maxY],
      z: [minZ, maxZ],
      width: maxX - minX,
      depth: maxY - minY,
      height: maxZ - minZ,
    },
  };
}

export function validateDesign(overrides = {}) {
  const mesh = generateReliefMesh(overrides);
  const analysis = analyzeMesh(mesh);
  const config = mesh.config;
  return {
    mesh,
    analysis,
    config,
    passes: analysis.manifold
      && analysis.eulerCharacteristic === 2
      && analysis.positiveVolume
      && analysis.degenerateTriangles === 0
      && analysis.nonFiniteVertexCount === 0
      && analysis.overhangSelfCheck.passes
      && analysis.boundsMm.width <= config.maxBedWidthMm + 1e-9
      && analysis.boundsMm.depth <= config.maxBedWidthMm + 1e-9
      && config.wallThicknessMm >= 2
      && config.baseThicknessMm >= 2,
  };
}
