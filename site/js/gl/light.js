// Light and the camera: a studio of glowing panels that everything reflects, a sun with soft shadows,
// and how far back to stand.
import * as THREE from "../vendor/three.module.min.js";

// Soft shadows look sixteen times at every pixel. In full light and in full shade five looks are enough: the
// other eleven only matter along the edge.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace("uv -= f * texelSize;", `uv -= f * texelSize;
  float five = texture2DCompare( shadowMap, uv + 0.5 * texelSize, shadowCoord.z );
  for ( int i = 0; i < 4; i ++ ) five += texture2DCompare( shadowMap, uv + ( vec2( i % 2, i / 2 ) * 3.0 - 1.0 ) * texelSize, shadowCoord.z );
  if ( five < 0.5 || five > 4.5 ) shadow = five * 0.2; else`);

// panels: [colour, power, width, height, x, y, z]
export function studio(renderer, base, panels) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: base, side: THREE.BackSide })));
  for (const [c, k, w, h, x, y, z] of panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture;
  p.dispose();
  s.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
  return t;
}

export const daylight = (renderer) => studio(renderer, "#8d8480", [
  ["#fffaf6", 9, 6, 4, -7, 8, 8], ["#fff2ea", 3.4, 2, 9, 10, 2, 5], ["#ffffff", 5, 3, 1.6, 2, 9, 9], ["#ff9f86", 1.2, 8, 2, 0, -9, 5]
]);

// `size` is half the width of the area that gets shadows
export function sun(power, pos, size, target = [0, 0, 0]) {
  const l = new THREE.DirectionalLight("#fffaf5", power);
  l.position.set(...pos);
  l.target.position.set(...target);
  l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048);
  l.shadow.radius = 5;
  l.shadow.bias = -0.0004;
  l.shadow.normalBias = 0.02;
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 60 });
  return l;
}

// Left alone, everything in all scenes throws its shadow with one material, whose program is then looked up again for every
// other thing. So each kind of thing in a scene gets one of its own.
export function shades(scene) {
  const kinds = scene.userData.shades = scene.userData.shades || new Map();
  scene.traverse((o) => {
    if (!o.isMesh || !o.castShadow || o.customDepthMaterial || Array.isArray(o.material) && o.material.some((m) => m.alphaTest)) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material, kind = [!!o.isInstancedMesh, !!o.isSkinnedMesh, !!o.geometry.morphAttributes.position, m.shadowSide, m.side, m.alphaTest > 0 && m.uuid].join();
    if (!kinds.has(kind)) kinds.set(kind, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    o.customDepthMaterial = kinds.get(kind);
  });
}

// how far back a camera must stand to see w by h
export function reach(cam, w, h) {
  const t = Math.tan(cam.fov * Math.PI / 360);
  return Math.max(h / 2 / t, w / 2 / (t * cam.aspect));
}

export const paper = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, envMapIntensity: 0.75 });
export const lacquer = (o = {}) => new THREE.MeshPhysicalMaterial({ color: "#1a090c", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, ...o });
