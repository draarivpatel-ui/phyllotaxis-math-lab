// Parametric Golden-Angle Phyllotaxis Relief Tile
// OpenSCAD Customizer-friendly parameters. Dimensions are millimetres; angles are degrees.

seed_count = 320; // [20:1:900]
divergence_angle = 137.50776405003785; // [0:0.000001:360]
radial_scale = 4.35; // [1:0.05:8]
tile_radius = 84; // [30:1:89]
base_thickness = 3.0; // [2:0.1:8]
dome_height = 1.8; // [0:0.1:5]
seed_height = 3.2; // [0.5:0.1:8]
seed_length = 4.8; // [2:0.1:10]
seed_width = 2.8; // [1:0.1:8]
wall_thickness = 2.4; // [2:0.1:8]
rim_height = 1.2; // [0:0.1:5]
facet_count = 16; // [8:1:48]
outline_facets = 160; // [48:4:240]
dome_steps = 24; // [4:1:96]

max_index = max(1, seed_count - 1);
usable_radius = max(1, tile_radius - wall_thickness - seed_length);
effective_radial_scale = min(radial_scale, usable_radius / sqrt(max_index));

function seed_x(n) = effective_radial_scale * sqrt(n) * cos(n * divergence_angle);
function seed_y(n) = effective_radial_scale * sqrt(n) * sin(n * divergence_angle);
function seed_r(n) = effective_radial_scale * sqrt(n);
function dome_z(n) = base_thickness + dome_height * (1 - pow(min(1, seed_r(n) / tile_radius), 2));

module seed_pod(n) {
  r_ratio = min(1, seed_r(n) / tile_radius);
  flatten = 0.78 + 0.22 * r_ratio;
  translate([seed_x(n), seed_y(n), dome_z(n)])
    rotate([0, 0, n * divergence_angle])
      scale([seed_length / 2, seed_width / 2 * flatten, seed_height / 2])
        sphere(r = 1, $fn = facet_count);
}

module base_disk() {
  rotate_extrude($fn = outline_facets)
    polygon(points = concat(
      [[0, 0], [tile_radius, 0]],
      [for (j = [0:dome_steps])
        [
          tile_radius * (dome_steps - j) / dome_steps,
          base_thickness + dome_height * (1 - pow((dome_steps - j) / dome_steps, 2))
        ]
      ]
    ));
}

module perimeter_wall() {
  if (rim_height > 0) {
    difference() {
      cylinder(h = base_thickness + rim_height, r = tile_radius, $fn = outline_facets);
      translate([0, 0, base_thickness])
        cylinder(h = rim_height + 0.2, r = tile_radius - wall_thickness, $fn = outline_facets);
    }
  }
}

module phyllotaxis_tile() {
  union() {
    base_disk();
    perimeter_wall();
    for (n = [0:seed_count - 1]) seed_pod(n);
  }
}

assert(wall_thickness >= 2.0, "wall_thickness must be at least 2.0 mm");
assert(base_thickness >= 2.0, "base_thickness must be at least 2.0 mm");
assert(tile_radius * 2 <= 180, "tile diameter must fit a 180 x 180 mm bed");

phyllotaxis_tile();
