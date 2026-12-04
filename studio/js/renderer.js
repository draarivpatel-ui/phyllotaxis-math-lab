import { detectParastichies } from '../../src/math.js';
import { createSeedLayout } from '../../src/geometry.js';

function transform(point, center, scale) {
  return [center + point.x * scale, center - point.y * scale];
}

function drawSeeds(context, points, center, scale, color, dotRadius) {
  context.fillStyle = color;
  for (const point of points) {
    const [x, y] = transform(point, center, scale);
    context.beginPath();
    context.arc(x, y, dotRadius, 0, Math.PI * 2);
    context.fill();
  }
}

function drawFamily(context, points, familySize, center, scale, color) {
  const families = new Map();
  for (const point of points) {
    if (point.n === 0) continue;
    const key = point.n % familySize;
    if (!families.has(key)) families.set(key, []);
    families.get(key).push(point);
  }
  context.strokeStyle = color;
  context.lineWidth = Math.max(1, scale * 0.14);
  context.globalAlpha = 0.58;
  for (const family of families.values()) {
    context.beginPath();
    family.forEach((point, index) => {
      const [x, y] = transform(point, center, scale);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
  }
  context.globalAlpha = 1;
}

export function renderStudio(canvas, state) {
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const center = width / 2;
  const scale = width * 0.43 / 84;
  context.clearRect(0, 0, width, width);

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, width);
  context.strokeStyle = '#14213d';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(center, center, width * 0.455, 0, Math.PI * 2);
  context.stroke();

  const primary = createSeedLayout({
    seedCount: state.seedCount,
    radialScaleMm: state.radialScale,
    divergenceAngleDeg: state.angle,
  }).points;
  if (state.showParastichies) {
    const detected = detectParastichies(state.angle, state.seedCount);
    drawFamily(context, primary, detected.pair[0], center, scale, '#c47f00');
    drawFamily(context, primary, detected.pair[1], center, scale, '#1666ba');
  }
  drawSeeds(context, primary, center, scale, '#14213d', Math.max(1.6, scale * state.radialScale * 0.28));

  if (state.compareEnabled) {
    const comparison = createSeedLayout({
      seedCount: state.seedCount,
      radialScaleMm: state.radialScale,
      divergenceAngleDeg: state.compareAngle,
    }).points;
    drawSeeds(context, comparison, center, scale, 'rgba(220, 38, 38, .46)', Math.max(1.1, scale * state.radialScale * 0.18));
  }

  context.fillStyle = '#64748b';
  context.font = `${Math.round(width * 0.018)}px system-ui, sans-serif`;
  context.fillText(`α = ${Number(state.angle).toFixed(6)}°`, width * 0.035, width * 0.055);
  context.fillText(`n = ${state.seedCount}`, width * 0.035, width * 0.09);
}
