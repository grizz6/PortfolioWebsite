// A gate is the dot you go through on the way to the next page. js/gl/brush.js begins there. `r` is how far it
// reaches from its middle, and `color` what it is painted with.
import * as THREE from "../vendor/three.module.min.js";

export function gate(mesh, r, color = new THREE.Color("#1a090c")) {
  mesh.gate = { r, color };
  return mesh;
}
