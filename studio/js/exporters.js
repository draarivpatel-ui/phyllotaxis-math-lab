import { analyzeMesh, generateReliefMesh } from '../../src/geometry.js';
import { createBinarySTL } from '../../src/stl.js';
import { generateSVGPattern } from '../../src/svg.js';

function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSvg(state) {
  const svg = generateSVGPattern({
    seedCount: state.seedCount,
    divergenceAngleDeg: state.angle,
    radialScaleMm: state.radialScale,
  });
  download(`phyllotaxis-${state.seedCount}-seeds.svg`, new Blob([svg], { type: 'image/svg+xml' }));
}

export function exportStl(state) {
  const mesh = generateReliefMesh({
    seedCount: state.seedCount,
    divergenceAngleDeg: state.angle,
    radialScaleMm: state.radialScale,
    radialSegments: 24,
    angularSegments: 112,
  });
  const analysis = analyzeMesh(mesh);
  const passes = analysis.manifold
    && analysis.eulerCharacteristic === 2
    && analysis.positiveVolume
    && analysis.degenerateTriangles === 0
    && analysis.overhangSelfCheck.passes
    && analysis.boundsMm.width <= mesh.config.maxBedWidthMm
    && analysis.boundsMm.depth <= mesh.config.maxBedWidthMm
    && mesh.config.wallThicknessMm >= 2
    && mesh.config.baseThicknessMm >= 2;
  if (!passes) {
    window.alert('STL self-check failed; export cancelled. Inspect console for details.');
    console.error(analysis);
    return;
  }
  const buffer = createBinarySTL(mesh, 'golden-angle-phyllotaxis-relief');
  download(`phyllotaxis-relief-${state.seedCount}-seeds.stl`, new Blob([buffer], { type: 'model/stl' }));
}
