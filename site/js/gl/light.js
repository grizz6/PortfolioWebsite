// Light and the camera: a studio of glowing panels that everything reflects, a sun with soft shadows,
// and how far back to stand.
import * as THREE from "../vendor/three.module.min.js";
import { touchUI } from "../state.js";

// Shadows as the sun makes them: sharp where a thing touches what its shadow falls on, and softer the further it is away. First
// it looks around for what stands in the light and how far away that is, which says how soft the edge is here, then it looks again
// that far around. The looks lie on a spiral, turned by another angle at every pixel, so that few of them are enough.
// shadowRadius is how many points of the shadow map wider the edge gets on the way through all the depth it has, see soft().
const LOOKS = touchUI ? 10 : 14, WIDEST = "20.";
const chunk = THREE.ShaderChunk, SPOT = `
  float grainy( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
  vec2 spiral( float i, float n, float turn ) { float a = i * 2.39996323 + turn; return sqrt( ( i + 0.5 ) / n ) * vec2( cos( a ), sin( a ) ); }`;
chunk.shadowmap_pars_fragment = chunk.shadowmap_pars_fragment.replace("float getShadow( sampler2D shadowMap, vec2", `${SPOT}
  float getShadow( sampler2D shadowMap, vec2`).replace(/#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/, `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texel = 1.0 / shadowMapSize;
      float turn = grainy( gl_FragCoord.xy ) * 6.2831853, found = 0.0, sum = 0.0, lean = 0.05 / shadowRadius;       // lean: what is further from the middle may be nearer to the light
      for ( float i = 0.0; i < 8.0; i ++ ) {
        vec2 o = spiral( i, 8.0, turn ) * ${WIDEST};
        float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o * texel ) );
        if ( d < shadowCoord.z - length( o ) * lean ) { found ++; sum += d; }
      }
      if ( found > 7.5 ) shadow = 0.0;
      else if ( found > 0.5 ) {
        float wide = clamp( ( shadowCoord.z - sum / found ) * shadowRadius, 1.3, ${WIDEST} );
        shadow = 0.0;
        for ( float i = 0.0; i < ${LOOKS}.0; i ++ ) {
          vec2 o = spiral( i, ${LOOKS}.0, turn ) * wide;
          shadow += texture2DCompare( shadowMap, shadowCoord.xy + o * texel, shadowCoord.z - length( o ) * lean );
        }
        shadow /= ${LOOKS}.0;
      }
    #elif defined( SHADOWMAP_TYPE_VSM )`);

// how large the light is: `size` is how much wider the edge of a shadow gets for every unit it falls. Call it when the area has changed.
export function soft(l, size = l.userData.size) {
  l.userData.size = size;
  const { camera: c, mapSize } = l.shadow;
  l.shadow.radius = size * (c.far - c.near) / ((c.top - c.bottom) / mapSize.y);
}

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
  l.shadow.bias = -0.0004;
  l.shadow.normalBias = 0.02;
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 60 });
  soft(l, 0.12);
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
