// What the five objects on Projects are made with. Each one is a function that returns
//   g             the group to put on its stand
//   show(choice, picked)   what its project page asks it to show; no arguments: play by itself
//   tick(t, dt, still, up) one frame; `up` runs to 1 as its stand comes to the front
//   top           optional: { mesh, high }, the level thing the others are mirrored in, if it is not the stand; its material is made with
//                 polish() and the `mirror` that is handed over
//   parts, value(hit)      optional: the pieces that can be picked one by one, and which one was hit
import * as THREE from "../vendor/three.module.min.js";

export { THREE };
export { polish } from "../gl/sheen.js";
export const std = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.2, ...o });
export const gold = () => new THREE.MeshStandardMaterial({ color: "#ffb84a", metalness: 1, roughness: 0.25 });
export const solid = (geometry, material) => { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; return m; };
export const many = (geometry, material, n) => {
  const m = new THREE.InstancedMesh(geometry, material, n);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 4);   // they move, so it is not worked out from where they start
  return m;
};
