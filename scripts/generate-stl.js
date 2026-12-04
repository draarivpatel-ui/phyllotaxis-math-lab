#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { generateReliefMesh, validateDesign } from '../src/geometry.js';
import { createBinarySTL, validateBinarySTL } from '../src/stl.js';
import { generateSVGPattern } from '../src/svg.js';

function readArgs(argv) {
  const options = {
    seeds: 320,
    angle: 137.50776405003785,
    scale: 4.35,
    out: 'dist/phyllotaxis-relief.stl',
    svg: null,
    radialSegments: 26,
    angularSegments: 128,
    tileRadius: 84,
    baseThickness: 3,
    domeHeight: 1.8,
    reliefHeight: 3.2,
    seedBumpRadius: 5.4,
    wallThickness: 2.4,
    rimHeight: 1.2,
    bedWidth: 180,
  };
  const numericArgs = new Map([
    ['--seeds', 'seeds'],
    ['--angle', 'angle'],
    ['--scale', 'scale'],
    ['--radial-segments', 'radialSegments'],
    ['--angular-segments', 'angularSegments'],
    ['--tile-radius', 'tileRadius'],
    ['--base-thickness', 'baseThickness'],
    ['--dome-height', 'domeHeight'],
    ['--relief-height', 'reliefHeight'],
    ['--seed-bump-radius', 'seedBumpRadius'],
    ['--wall-thickness', 'wallThickness'],
    ['--rim-height', 'rimHeight'],
    ['--bed-width', 'bedWidth'],
  ]);
  const stringArgs = new Map([
    ['--out', 'out'],
    ['--svg', 'svg'],
  ]);
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const value = argv[i + 1];
    if (key === '--help') {
      console.log('Usage: node scripts/generate-stl.js [--seeds 320] [--angle 137.507764] [--scale 4.35] [--dome-height 1.8] [--wall-thickness 2.4] [--out dist/phyllotaxis-relief.stl] [--svg dist/pattern.svg]');
      process.exit(0);
    }
    if (value === undefined) throw new Error(`Missing value for ${key}`);
    if (numericArgs.has(key)) {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue)) throw new Error(`Expected finite numeric value for ${key}`);
      options[numericArgs.get(key)] = numericValue;
    }
    else if (stringArgs.has(key)) options[stringArgs.get(key)] = value;
    else throw new Error(`Unknown argument: ${key}`);
    i += 1;
  }
  return options;
}

const options = readArgs(process.argv.slice(2));
const geometryOptions = {
  seedCount: options.seeds,
  divergenceAngleDeg: options.angle,
  radialScaleMm: options.scale,
  radialSegments: options.radialSegments,
  angularSegments: options.angularSegments,
  tileRadiusMm: options.tileRadius,
  baseThicknessMm: options.baseThickness,
  domeHeightMm: options.domeHeight,
  reliefHeightMm: options.reliefHeight,
  seedBumpRadiusMm: options.seedBumpRadius,
  wallThicknessMm: options.wallThickness,
  rimHeightMm: options.rimHeight,
  maxBedWidthMm: options.bedWidth,
};

const mesh = generateReliefMesh(geometryOptions);
const validation = validateDesign(geometryOptions);
if (!validation.passes) {
  console.error(JSON.stringify({ error: 'geometry self-check failed', analysis: validation.analysis }, null, 2));
  process.exitCode = 1;
} else {
  const stl = createBinarySTL(mesh, 'golden-angle-phyllotaxis-relief');
  const stlValidation = validateBinarySTL(stl, mesh.triangles.length);
  const stlTopologyPasses = stlValidation.valid
    && stlValidation.topology?.manifold
    && stlValidation.topology?.positiveVolume
    && stlValidation.topology?.eulerCharacteristic === 2;
  if (!stlTopologyPasses) {
    console.error(JSON.stringify({ error: 'binary STL validation failed', detail: stlValidation.error || stlValidation.topology }, null, 2));
    process.exitCode = 1;
  } else {
    const outputPath = resolve(options.out);
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, Buffer.from(stl));

    let svgPath = null;
    if (options.svg) {
      svgPath = resolve(options.svg);
      mkdirSync(dirname(svgPath), { recursive: true });
      writeFileSync(svgPath, generateSVGPattern(geometryOptions), 'utf8');
    }

    console.log(JSON.stringify({
      stl: outputPath,
      svg: svgPath,
      triangles: mesh.triangles.length,
      bytes: stl.byteLength,
      checks: {
        watertight: validation.analysis.watertight,
        manifold: validation.analysis.manifold,
        eulerCharacteristic: validation.analysis.eulerCharacteristic,
        serializedStlTopologyValid: stlTopologyPasses,
        positiveVolume: validation.analysis.positiveVolume,
        volumeMm3: validation.analysis.signedVolumeMm3,
        overhangPasses: validation.analysis.overhangSelfCheck.passes,
        maxUpwardSlopeDeg: validation.analysis.overhangSelfCheck.maxUpwardSlopeDeg,
        bedWidthMm: validation.analysis.boundsMm.width,
        bedDepthMm: validation.analysis.boundsMm.depth,
        wallThicknessMm: mesh.config.wallThicknessMm,
      },
    }, null, 2));
  }
}
