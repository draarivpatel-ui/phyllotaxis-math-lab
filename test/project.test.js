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

test('studio keeps the title standalone and gives controls and canvas accessible names', () => {
  const html = readFileSync(new URL('../studio/index.html', import.meta.url), 'utf8');
  assert.equal(/class="eyebrow"|class="lede"/.test(html), false);
  assert.match(html, /<label for="seedCount">/);
  assert.match(html, /<label for="radialScale">/);
  assert.match(html, /role="img"/);
  assert.match(html, /numerical parastichy, packing, and continued-fraction readouts/);
});

test('local server redirects to the real studio path, rejects hostile paths, and stays alive', async () => {
  const { spawn } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const port = 19700 + Math.floor(Math.random() * 400);
  const child = spawn(process.execPath, [fileURLToPath(new URL('../scripts/serve.js', import.meta.url))], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 5000;
  let started = false;
  try {
    while (Date.now() < deadline && !started) {
      try {
        const response = await fetch(`${base}/`, { redirect: 'manual' });
        started = response.status === 302;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    assert.equal(started, true);
    const rootResponse = await fetch(`${base}/`, { redirect: 'manual' });
    assert.equal(rootResponse.status, 302);
    assert.equal(rootResponse.headers.get('location'), '/studio/index.html');
    assert.equal((await fetch(`${base}/studio/css/studio.css`)).status, 200);
    assert.equal((await fetch(`${base}/studio/js/app.js`)).status, 200);
    assert.equal((await fetch(`${base}/..%2f..%2f..%2fetc%2fpasswd`)).status, 404);
    assert.equal((await fetch(`${base}/.git/config`)).status, 404);
    assert.equal((await fetch(`${base}/%00`)).status, 404);
    assert.equal((await fetch(`${base}/%`)).status, 404);
    assert.equal(child.exitCode, null);
  } finally {
    child.kill();
  }
});
