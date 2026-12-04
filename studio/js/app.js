import {
  compareDivergenceAngles,
  continuedFraction,
  detectParastichies,
  fractionalPart,
} from '../../src/math.js';
import { renderStudio } from './renderer.js';
import { exportStl, exportSvg } from './exporters.js';

const elements = {
  canvas: document.querySelector('#studioCanvas'),
  seedCount: document.querySelector('#seedCount'),
  seedCountOut: document.querySelector('#seedCountOut'),
  radialScale: document.querySelector('#radialScale'),
  radialScaleOut: document.querySelector('#radialScaleOut'),
  angle: document.querySelector('#angle'),
  compareEnabled: document.querySelector('#compareEnabled'),
  compareAngle: document.querySelector('#compareAngle'),
  showParastichies: document.querySelector('#showParastichies'),
  parastichyReadout: document.querySelector('#parastichyReadout'),
  fibonacciReadout: document.querySelector('#fibonacciReadout'),
  packingReadout: document.querySelector('#packingReadout'),
  fractionReadout: document.querySelector('#fractionReadout'),
  exportSvg: document.querySelector('#exportSvg'),
  exportStl: document.querySelector('#exportStl'),
};

const state = {
  seedCount: Number(elements.seedCount.value),
  radialScale: Number(elements.radialScale.value),
  angle: Number(elements.angle.value),
  compareEnabled: elements.compareEnabled.checked,
  compareAngle: Number(elements.compareAngle.value),
  showParastichies: elements.showParastichies.checked,
};

function updateReadouts() {
  const detected = detectParastichies(state.angle, state.seedCount);
  elements.parastichyReadout.textContent = `(${detected.pair[0]}, ${detected.pair[1]})`;
  elements.fibonacciReadout.textContent = detected.isFibonacci
    ? 'Consecutive Fibonacci pair detected at this finite seed count.'
    : 'Not a consecutive Fibonacci pair; inspect the continued fraction.';

  const comparison = compareDivergenceAngles(140, state.radialScale, [state.angle])[0];
  const cv = comparison.nearestNeighbor.coefficientOfVariation;
  elements.packingReadout.textContent = `${(cv * 100).toFixed(2)}%`;
  const turns = fractionalPart(state.angle / 360);
  elements.fractionReadout.textContent = `[${continuedFraction(turns, 9).join('; ')}] for α/360 = ${turns.toFixed(8)}`;
}

function render() {
  elements.seedCountOut.value = state.seedCount;
  elements.radialScaleOut.value = Number(state.radialScale).toFixed(2);
  renderStudio(elements.canvas, state);
  updateReadouts();
}

function syncFromControls() {
  state.seedCount = Number(elements.seedCount.value);
  state.radialScale = Number(elements.radialScale.value);
  state.angle = Number(elements.angle.value);
  state.compareEnabled = elements.compareEnabled.checked;
  state.compareAngle = Number(elements.compareAngle.value);
  state.showParastichies = elements.showParastichies.checked;
  render();
}

for (const element of [
  elements.seedCount,
  elements.radialScale,
  elements.angle,
  elements.compareEnabled,
  elements.compareAngle,
  elements.showParastichies,
]) {
  element.addEventListener('input', syncFromControls);
}

for (const button of document.querySelectorAll('[data-angle]')) {
  button.addEventListener('click', () => {
    elements.angle.value = button.dataset.angle;
    syncFromControls();
  });
}

elements.exportSvg.addEventListener('click', () => exportSvg(state));
elements.exportStl.addEventListener('click', () => exportStl(state));

render();
