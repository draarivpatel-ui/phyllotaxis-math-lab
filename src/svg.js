import { detectParastichies } from './math.js';
import { createSeedLayout } from './geometry.js';

function fixed(value) {
  return Number(value).toFixed(3).replace(/\.000$/, '').replace(/(\.\d*?)0+$/, '$1');
}

function spiralPaths(points, familySize, radius) {
  const families = new Map();
  for (const point of points) {
    if (point.n === 0) continue;
    const key = point.n % familySize;
    if (!families.has(key)) families.set(key, []);
    families.get(key).push(point);
  }
  const paths = [];
  for (const family of families.values()) {
    const d = family.map((point, index) => {
      const x = radius + point.x;
      const y = radius - point.y;
      return `${index === 0 ? 'M' : 'L'}${fixed(x)},${fixed(y)}`;
    }).join(' ');
    paths.push(d);
  }
  return paths;
}

export function generateSVGPattern(overrides = {}) {
  const { config, points } = createSeedLayout(overrides);
  const radius = config.tileRadiusMm;
  const size = radius * 2;
  const parastichies = detectParastichies(config.divergenceAngleDeg, config.seedCount);
  const primaryFamily = parastichies.pair[0];
  const secondaryFamily = parastichies.pair[1];
  const dotRadius = Math.max(0.35, config.effectiveRadialScaleMm * 0.16);

  const circleMarkup = points.map((point) => {
    const x = radius + point.x;
    const y = radius - point.y;
    return `    <circle cx="${fixed(x)}" cy="${fixed(y)}" r="${fixed(dotRadius)}"/>`;
  }).join('\n');

  const primaryPaths = spiralPaths(points, primaryFamily, radius)
    .map((d) => `    <path d="${d}"/>`).join('\n');
  const secondaryPaths = spiralPaths(points, secondaryFamily, radius)
    .map((d) => `    <path d="${d}"/>`).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${fixed(size)}mm" height="${fixed(size)}mm" viewBox="0 0 ${fixed(size)} ${fixed(size)}">
  <metadata>Parametric golden-angle phyllotaxis pattern; divergence=${fixed(config.divergenceAngleDeg)} degrees; seeds=${config.seedCount}</metadata>
  <rect x="0" y="0" width="${fixed(size)}" height="${fixed(size)}" fill="white"/>
  <circle cx="${fixed(radius)}" cy="${fixed(radius)}" r="${fixed(radius - 0.5)}" fill="none" stroke="#111" stroke-width="0.35"/>
  <g id="seed-centers" fill="#111">
${circleMarkup}
  </g>
  <g id="parastichy-${primaryFamily}" fill="none" stroke="#c47f00" stroke-width="0.18" opacity="0.72">
${primaryPaths}
  </g>
  <g id="parastichy-${secondaryFamily}" fill="none" stroke="#1666ba" stroke-width="0.18" opacity="0.72">
${secondaryPaths}
  </g>
</svg>
`;
}
