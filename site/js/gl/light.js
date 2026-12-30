// Light and the camera: a studio of glowing panels that everything reflects, a sun with soft shadows,
// and how far back to stand.
import * as THREE from "../vendor/three.module.min.js";
import { touchUI } from "../state.js";

// Shadows as the sun makes them: sharp where a thing touches what its shadow falls on, and softer the further it is away. First
// it looks around for what stands in the light and how far away that is, which says how soft the edge is here, then it looks again
// that far around. The looks lie on a spiral, turned by another angle at every pixel, so that few of them are enough.
// shadowRadius is how many points of the shadow map wider the edge gets on the way through all the depth it has, see soft().
const LOOKS = touchUI ? 6 : 9, FIRST = touchUI ? 5 : 6, WIDEST = "20.";
const chunk = THREE.ShaderChunk, SPOT = `
  float grainy( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
  vec2 spiral( float i, float n, float turn ) { float a = i * 2.39996323 + turn; return sqrt( ( i + 0.5 ) / n ) * vec2( cos( a ), sin( a ) ); }`;
chunk.shadowmap_pars_fragment = chunk.shadowmap_pars_fragment.replace("float getShadow( sampler2D shadowMap, vec2", `${SPOT}
  vec3 glowing( float s ) { return vec3( s + 0.34 * s * ( 1.0 - s ), s, s - 0.16 * s * ( 1.0 - s ) ); }
  float getShadow( sampler2D shadowMap, vec2`).replace(/#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/, `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texel = 1.0 / shadowMapSize;
      #ifdef FEW       // leaves and grass are too small for an edge of their own
        shadow = ( texture2DCompare( shadowMap, shadowCoord.xy + texel * vec2( - 0.9, - 0.4 ), shadowCoord.z ) + texture2DCompare( shadowMap, shadowCoord.xy + texel * vec2( 0.9, - 0.5 ), shadowCoord.z ) + texture2DCompare( shadowMap, shadowCoord.xy + texel * vec2( 0.1, 1.0 ), shadowCoord.z ) ) / 3.0;
      #else
      float turn = grainy( gl_FragCoord.xy ) * 6.2831853, found = 0.0, sum = 0.0, lean = 0.05 / shadowRadius;       // lean: what is further from the middle may be nearer to the light
      for ( float i = 0.0; i < ${FIRST}.0; i ++ ) {
        vec2 o = spiral( i, ${FIRST}.0, turn ); o *= length( o ) * ${WIDEST};       // most looks are near, so that thin shadows are not missed
        float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o * texel ) );
        if ( d < shadowCoord.z - length( o ) * lean ) { found ++; sum += d; }
      }
      if ( found > ${FIRST}.0 - 0.5 ) shadow = 0.0;
      else if ( found > 0.5 ) {
        float wide = clamp( ( shadowCoord.z - sum / found ) * shadowRadius, 1.3, ${WIDEST} );
        shadow = 0.0;
        for ( float i = 0.0; i < ${LOOKS}.0; i ++ ) {
          vec2 o = spiral( i, ${LOOKS}.0, turn ) * wide;
          shadow += texture2DCompare( shadowMap, shadowCoord.xy + o * texel, shadowCoord.z - length( o ) * lean );
        }
        shadow /= ${LOOKS}.0;
      }
      #endif
    #elif defined( SHADOWMAP_TYPE_VSM )`);

// what faces away from the light is dark anyway
chunk.lights_fragment_begin = chunk.lights_fragment_begin.replace("directionalLightShadow = directionalLightShadows[ i ];\n\t\tdirectLight.color *= ( directLight.visible && receiveShadow )", "directionalLightShadow = directionalLightShadows[ i ];\n\t\tdirectLight.color *= ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 )")
  // where a shadow ends some light still comes through, and what does is warmer
  .replace("? getShadow( directionalShadowMap[ i ]", "? glowing( getShadow( directionalShadowMap[ i ]").replace("vDirectionalShadowCoord[ i ] ) : 1.0", "vDirectionalShadowCoord[ i ] ) ) : vec3( 1.0 )");

// how large the light is: `size` is how much wider the edge of a shadow gets for every unit it falls. Call it when the area has changed.
export function soft(l, size = l.userData.size) {
  l.userData.size = size;
  const { camera: c, mapSize } = l.shadow;
  l.shadow.radius = size * (c.far - c.near) / ((c.top - c.bottom) / mapSize.y);
}

// Eight bits are not enough for a soft wall of light: it would show as steps. A little grain, less than one step, hides them.
chunk.dithering_pars_fragment = "float grit( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }";
chunk.dithering_fragment = "gl_FragColor.rgb += ( grit( gl_FragCoord.xy ) + grit( gl_FragCoord.xy + 47.0 ) - 1.0 ) / 255.0;";

// A panel is a softbox: cloth with a lamp behind it, brighter in the middle and soft at its edges. The room below it is a little
// darker than above, and takes some of the colour of the floor.
const cloth = (c, k) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(c).multiplyScalar(k) } }, transparent: true,
  vertexShader: "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: "uniform vec3 c;varying vec2 v;void main(){vec2 e=smoothstep(vec2(1.),vec2(.86),abs(v));gl_FragColor=vec4(c*(1.42-.62*dot(v,v)),e.x*e.y);}"
});
const room = (base) => new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { c: { value: new THREE.Color(base) } },
  vertexShader: "varying float y;void main(){y=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: "uniform vec3 c;varying float y;void main(){gl_FragColor=vec4(c*mix(vec3(.74,.68,.67),vec3(1.16),smoothstep(-.7,.7,y)),1.);}"
});

// panels: [colour, power, width, height, x, y, z]
export function studio(renderer, base, panels) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), room(base)));
  for (const [c, k, w, h, x, y, z] of panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cloth(c, k));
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
  ["#fffaf6", 9, 6, 4, -7, 8, 8], ["#fff2ea", 3.4, 2, 9, 10, 2, 5], ["#ffffff", 5, 3, 1.6, 2, 9, 9], ["#ff9f86", 1.2, 8, 2, 0, -9, 5],
  ["#ffeade", 0.55, 15, 5, 3, 10, 13], ["#ffd9c6", 6, 1.1, 12, 13, 3, 1], ["#fff4ec", 4, 14, 1, -2, 12, 2]
]);

// Light is strongest near the lamp: a wall gets less of it the further away from `at` a place is, and what is left is warmer.
// `near` and `far` are where that begins and ends, and `less`, a { value }, what is left there.
export function falloff(m, { at, near, far, less }) {
  const has = m.onBeforeCompile, key = [at, near, far].join(), v = (n) => Number(n).toFixed(3);
  m.onBeforeCompile = (s, r) => {
    has.call(m, s, r);
    s.uniforms.uLess = less;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vWide;").replace("#include <project_vertex>", `#include <project_vertex>\nvWide=(modelMatrix*vec4(transformed,1.)).${at.length > 2 ? "xz" : "xy"};`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vWide; uniform float uLess;")
      .replace("#include <opaque_fragment>", `float gone=smoothstep(${v(near)},${v(far)},distance(vWide,vec2(${v(at[0])},${v(at[1])}))); outgoingLight*=mix(vec3(1.03,1.02,1.),vec3(min(1.,uLess*1.05),uLess,uLess*.97),gone);\n#include <opaque_fragment>`);
  };
  const was = m.customProgramCacheKey;
  m.customProgramCacheKey = () => was.call(m) + "falloff" + key;
  return m;
}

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
