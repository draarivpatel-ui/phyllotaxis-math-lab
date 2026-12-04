import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('OpenSCAD companion exposes required parametric controls and assertions', () => {
  const source = readFileSync(new URL('../openscad/phyllotaxis_tile.scad', import.meta.url), 'utf8');
  for (const token of [
    'seed_count',
    'divergence_angle',
    'radial_scale',
    'dome_height',
    'wall_thickness',
    'sqrt(n)',
    'n * divergence_angle',
    'assert(wall_thickness >= 2.0',
    'assert(tile_radius * 2 <= 180',
  ]) {
    assert.ok(source.includes(token), `missing OpenSCAD token: ${token}`);
  }
});

test('studio entry uses local modular assets and no external CDN references', () => {
  const html = readFileSync(new URL('../studio/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<canvas id="studioCanvas"'));
  assert.ok(html.includes('<script type="module" src="./js/app.js"></script>'));
  assert.ok(html.includes('<link rel="stylesheet" href="./css/studio.css">'));
  assert.equal(/https?:\/\//.test(html), false);
  assert.equal(/cdnjs|unpkg|jsdelivr|cdn\./i.test(html), false);
});

test('package is zero-dependency and exposes local test/start/export scripts', () => {
  const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(packageJson.dependencies, undefined);
  assert.equal(packageJson.devDependencies, undefined);
  assert.equal(packageJson.scripts.test, 'node --test');
  assert.equal(packageJson.scripts.start, 'node scripts/serve.js');
  assert.equal(packageJson.scripts.export, 'node scripts/generate-stl.js --svg dist/phyllotaxis-pattern.svg');
});
