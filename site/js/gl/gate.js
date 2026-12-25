// A gate is what you go through on the way to the next page: the marble, or the hole in a letter. The ring of
// js/gl/brush.js is painted around it. `r` is how far it reaches from its middle.
export function gate(mesh, r) {
  mesh.gate = { r };
  return mesh;
}
