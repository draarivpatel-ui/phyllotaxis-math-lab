# Parametric Golden-Angle Phyllotaxis & Fibonacci Spiral Lab

A zero-dependency, local-only mathematics and geometry laboratory for exploring phyllotaxis: the seed packing seen in sunflowers and related plant forms. The project combines:

- Vogel's parametric model, `r = c√n` and `θ = nα`
- golden-angle comparison against rational approximations and other irrational angles
- continued-fraction analysis and Fibonacci parastichy detection
- an offline HTML5 Canvas studio
- a deterministic binary STL generator for a relief tile
- SVG seed-center and spiral-family export for plotting or laser workflows
- a parametric OpenSCAD model
- a deterministic Node test suite

No npm packages, CDN assets, network calls, accounts, telemetry, or external JavaScript libraries are required.

## Repository layout

```text
src/
  math.js       Vogel packing, continued fractions, Fibonacci/parastichy analysis
  geometry.js   deterministic heightfield relief mesh and design self-checks
  stl.js        binary STL writer, parser, and validator
  svg.js        SVG pattern exporter
studio/
  index.html    offline interactive studio entry point
  css/          studio styles
  js/           canvas rendering and browser export modules
openscad/
  phyllotaxis_tile.scad
scripts/
  serve.js         local static server using only Node core modules
  generate-stl.js  command-line STL/SVG exporter with validation report
test/
  math.test.js
  geometry.test.js
  export.test.js
INSTRUCTABLES_GUIDE.md
```

## Requirements

- Node.js 18 or newer for tests and command-line export
- A modern browser for the studio
- OpenSCAD only if you want to inspect or render the optional `.scad` model

There are no package dependencies to install.

## Run the offline studio

```sh
npm start
```

Then open the printed local address, normally `http://127.0.0.1:4173/`.

The server binds only to loopback (`127.0.0.1`) and serves files from this project directory. It does not use the network beyond local browser access.

## Run tests

```sh
npm test
```

The suite uses only `node --test` and validates:

- Vogel radius/angle equations
- continued-fraction coefficients and convergents
- consecutive Fibonacci parastichy detection
- deterministic packing statistics
- seed-boundary clearance
- watertight/manifold edge incidence
- positive signed volume
- bed-fit bounds at or below 180 × 180 mm
- minimum 2.0 mm wall/base thickness constraints
- binary STL size, structure, determinism, welded topology, and truncation detection
- deterministic SVG structure and seed count

## Export STL and SVG

```sh
npm run export
```

Or control parameters explicitly:

```sh
node scripts/generate-stl.js \
  --seeds 320 \
  --angle 137.50776405003785 \
  --scale 4.35 \
  --out dist/phyllotaxis-relief.stl \
  --svg dist/phyllotaxis-pattern.svg
```

The command prints a JSON report containing triangle count, byte count, watertight/manifold status, signed volume, overhang self-check status, dimensions, and configured wall thickness.

### Geometry approach

The JavaScript STL generator intentionally uses a continuous heightfield relief surface rather than disconnected decorative solids. Seed placement follows Vogel's model; the raised seed-head texture is generated as overlapping smooth bumps in the surface height function. The meshed solid includes:

- a bottom plane
- a continuous triangulated top relief
- a closed outer side wall

This construction is deterministic and is checked for closed edge incidence, consistently oriented neighboring triangles, positive signed volume, nondegenerate triangles, and absence of non-base downward-facing surfaces. The self-checks are design validations, not a substitute for slicer-specific manufacturing validation.

### Design constraints

Defaults:

- tile diameter: 168 mm, within a 180 × 180 mm bed envelope
- base thickness: 3.0 mm
- perimeter wall thickness: 2.4 mm
- raised rim height: 1.2 mm
- seed count: 320
- divergence angle: 137.50776405003785°

Validation rejects configurations below 2.0 mm wall/base thickness or above the configured bed envelope. If a requested radial scale would place seed bumps inside the perimeter clearance zone, the generator deterministically clamps to a smaller effective radial scale and reports it through the configuration object.

## OpenSCAD

Open `openscad/phyllotaxis_tile.scad` in OpenSCAD. The Customizer parameters include seed count, divergence angle, radial scale, tile radius, dome height, seed proportions, wall thickness, and facet counts. Assertions enforce the 2.0 mm minimum thickness and 180 mm bed-fit constraints.

The OpenSCAD version uses overlapping volumes joined with `union`; the JavaScript version uses a continuous heightfield mesh. They are parametric companions, not byte-identical mesh implementations.

## Fabrication honesty

This repository contains mathematics, CAD geometry, export tooling, and validation checks. It does not contain evidence of a completed physical print. Any publication or derivative write-up should label OpenSCAD/browser screenshots as CAD renders or software visualizations unless an actual print has been made and photographed. See `INSTRUCTABLES_GUIDE.md` for a strict draft structure.

## License

Content and code are marked CC-BY-4.0 in `package.json` for draft contest purposes. Replace or supplement that designation if your target publication requires a different license.
