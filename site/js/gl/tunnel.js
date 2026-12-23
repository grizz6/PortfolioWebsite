// The way from one page to the next: a tunnel of silk with dew on it, hung with words from the page you
// are heading for. That page waits at the far end, small and round, and comes up until it is the screen.
import * as THREE from "../vendor/three.module.min.js";
import { studio } from "./light.js";
import { silk, sag } from "./web.js";
import { clamp, hash, mod, smooth } from "../util.js";

const SPOKES = 14, RINGS = 26, GAP = 0.95;      // threads along the tunnel, rings of the web, and how far apart they are
const BANDS = 10, EVERY = 1.7;                  // words in sight, and how far apart they hang
const ROWS = 8;                                 // words on one sheet

const STYLES = [["#efe8e4", "#17090b"], ["#17090b", "#f8f1ee"], ["#f2b8a8", "#17090b"], ["#17090b", "#f7a328"]];

// all the words for one page on one sheet, a row each
function sheet(words) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), wide = [];
  c.width = 1024; c.height = 1024;
  words.slice(0, ROWS).forEach((word, i) => {
    const [ground, ink] = STYLES[i % STYLES.length];
    x.fillStyle = ground;
    x.fillRect(0, i * 128, 1024, 128);
    x.fillStyle = ink;
    x.font = '900 104px "Inter Tight"';
    if ("letterSpacing" in x) x.letterSpacing = "-5px";
    const w = Math.min(960, x.measureText(word).width);
    x.fillText(word, 28, i * 128 + 100, 960);
    wide.push((w + 52) / 1024);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { t, wide, n: wide.length };
}

export function tunnel(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, 0.05, 60), deep = new THREE.Color("#4d0a15");
  scene.background = deep;
  scene.fog = new THREE.Fog(deep, 5, 25);
  scene.environment = studio(renderer, "#5d2a2c", [["#fff4ee", 9, 5, 5, 0, 3, 9], ["#ffcf8a", 6, 7, 7, 0, 0, -12]]);

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 60, 48, 1, true).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying float d;void main(){vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}",
    fragmentShader: `varying float d;void main(){float k=smoothstep(1.,11.,d);
      gl_FragColor=vec4(mix(vec3(.010,.002,.003),mix(vec3(.19,.008,.018),vec3(.42,.03,.035),smoothstep(9.,30.,d)),k),1.);
      #include <colorspace_fragment>
      }`
  }));
  const thread = new THREE.MeshStandardMaterial({ color: "#fff0e8", roughness: 0.45, emissive: "#f6d8cb", emissiveIntensity: 0.42 });
  const spokes = Array.from({ length: SPOKES }, (_, i) => { const a = i / SPOKES * Math.PI * 2; return [2, -8, -20, -45].map((z) => new THREE.Vector3(Math.cos(a), Math.sin(a), z)); });
  const node = (i) => new THREE.Vector3(Math.cos(i / SPOKES * Math.PI * 2), Math.sin(i / SPOKES * Math.PI * 2), 0), middle = new THREE.Vector3();
  const ring = Array.from({ length: SPOKES }, (_, i) => sag(node(i), node(i + 1), middle, 0.13));
  const rings = new THREE.InstancedMesh(silk(ring, 0.0075), thread, RINGS);
  const dew = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ color: "#ffe6dc", roughness: 0.05, metalness: 0.25, clearcoat: 1 }), RINGS * SPOKES);
  rings.frustumCulled = dew.frustumCulled = false;
  const long = new THREE.Mesh(silk(spokes, 0.0075), thread), lamp = new THREE.PointLight("#ffe2cf", 7, 9, 1.4);
  const web = new THREE.Group();
  web.add(long, rings, dew);
  scene.add(wall, web, lamp);

  const bands = Array.from({ length: BANDS }, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.125), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }));
    m.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(8, 2));
    web.add(m);
    return m;
  });

  /* the page at the end: its picture, cut round, with a bright glass edge */
  const u = {
    uPic: { value: null }, uColour: { value: new THREE.Color() }, uShow: { value: 0 }, uAt: { value: new THREE.Vector2() }, uS: { value: 1 },
    uTurn: { value: 0 }, uRes: { value: new THREE.Vector2() }, uHalf: { value: new THREE.Vector2() }, uRound: { value: 1 }, uGlass: { value: 1 }
  };
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform sampler2D uPic;uniform vec3 uColour;uniform float uShow,uS,uTurn,uRound,uGlass;uniform vec2 uAt,uRes,uHalf;
      void main(){
        vec2 p=(gl_FragCoord.xy-uAt)/uS, b=uHalf-uRound; vec2 w=abs(p)-b;
        float d=length(max(w,0.))+min(max(w.x,w.y),0.)-uRound, m=min(uHalf.x,uHalf.y), aa=.9/uS;
        float inside=1.-smoothstep(-aa,aa,d), edge=exp(min(d,0.)/(m*.07))*uGlass;
        vec2 q=p*(1.-edge*.22); float c=cos(uTurn),s=sin(uTurn); q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);
        vec3 col=mix(uColour,texture2D(uPic,q/uRes+.5).rgb,uShow);
        col+=edge*edge*vec3(1.,.72,.55)*.75;
        float halo=exp(-max(d,0.)/(m*.3))*uGlass*.75;
        gl_FragColor=vec4(mix(vec3(1.,.5,.3),col,inside),max(inside,halo*halo));
      }`
  }));
  mouth.frustumCulled = false;
  mouth.renderOrder = 20;
  scene.add(mouth);

  const o = new THREE.Object3D(), sheets = {}, size = new THREE.Vector2();
  const get = (key, words) => (sheets[key] = sheets[key] || sheet(words));

  return {
    scene, cam, get,

    // `travel` is how far down the tunnel you are and `roll` how it is turned. `end` is the page waiting
    // there: { picture, colour, shown, scale, turn, open }, with open running to 1 as its round edge goes.
    set(travel, roll, words, end, pointer, aspect) {
      cam.aspect = aspect;
      cam.fov = aspect < 1 ? 84 : 66;
      cam.updateProjectionMatrix();
      const px = pointer.x * 0.2 * (1 - end.open), py = pointer.y * 0.2 * (1 - end.open);
      cam.position.set(px, py, 0);
      web.rotation.z = roll;
      const first = Math.floor(travel / GAP);
      for (let k = 0; k < RINGS; k++) {
        const n = first + k, z = -(n * GAP - travel) + 0.6, s = 1 + (hash(n, 2) - 0.5) * 0.1;
        o.position.set(0, 0, z);
        o.rotation.set(0, 0, 0);
        o.scale.set(s, s, 1);
        o.updateMatrix();
        rings.setMatrixAt(k, o.matrix);
        for (let i = 0; i < SPOKES; i++) {
          const a = i / SPOKES * Math.PI * 2;
          o.position.set(Math.cos(a) * s, Math.sin(a) * s, z);
          o.scale.setScalar(0.012 + 0.026 * hash(n * SPOKES + i, 3) ** 3);
          o.updateMatrix();
          dew.setMatrixAt(k * SPOKES + i, o.matrix);
        }
      }
      rings.instanceMatrix.needsUpdate = dew.instanceMatrix.needsUpdate = true;
      const j0 = Math.ceil(travel / EVERY);
      bands.forEach((m, k) => {
        const j = j0 + k, depth = j * EVERY - travel, row = mod(j, words.n), side = Math.floor(hash(j, 1) * 4), w = words.wide[row] * 1.75;
        const uv = m.geometry.attributes.uv, top = 1 - row / ROWS, low = 1 - (row + 1) / ROWS, end1 = words.wide[row];
        uv.setXY(0, 0, top); uv.setXY(1, end1, top); uv.setXY(2, 0, low); uv.setXY(3, end1, low);
        uv.needsUpdate = true;
        m.scale.set(w, 1.75, 1);
        const a = [Math.PI / 2, -Math.PI / 2, Math.PI, 0][side], r = 0.8;
        m.position.set(Math.cos(a) * r + (side < 2 ? (hash(j, 4) - 0.5) * 0.5 : 0), Math.sin(a) * r + (side > 1 ? (hash(j, 4) - 0.5) * 0.5 : 0), -depth);
        m.rotation.set(side === 0 ? 0.5 : side === 1 ? -0.5 : 0, 0, side === 2 ? Math.PI / 2 : side === 3 ? -Math.PI / 2 : 0);
        if (m.material.map !== words.t) { m.material.map = words.t; m.material.needsUpdate = true; }
        m.material.opacity = smooth((depth - 0.35) / 0.7) * clamp((BANDS * EVERY - depth) / 5);
      });
      lamp.position.set(px, py, -1.2);

      const r = renderer.getDrawingBufferSize(size), low = Math.min(r.x, r.y) / 2 * 0.96, open = smooth(end.open);
      const f = r.y / 2 / Math.tan(cam.fov * Math.PI / 360) / 26;   // the far end drifts a little with the pointer
      u.uRes.value.copy(r);
      u.uAt.value.set(r.x / 2 - px * f, r.y / 2 - py * f);
      u.uS.value = end.scale;
      u.uTurn.value = end.turn;
      u.uHalf.value.set(low + (r.x / 2 + 1 - low) * open, low + (r.y / 2 + 1 - low) * open);
      u.uRound.value = Math.max(low * (1 - open), low * 0.12 * Math.min(1, (1 - end.open) * 7));
      u.uGlass.value = 1 - smooth((end.open - 0.6) / 0.4);
      u.uPic.value = end.picture;
      u.uShow.value = end.shown;
      u.uColour.value.setStyle(end.colour, THREE.LinearSRGBColorSpace);   // as it is, like the picture
    }
  };
}
