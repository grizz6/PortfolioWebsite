// Contact: the email address in thick cream letters over a web of silk. The marble has turned to smoked
// glass here, and leaps from one dot to another, never knowing which is next: the j of gajurel, the i of
// grizma, the i of gmail. The web shivers where it lands.
import * as THREE from "../vendor/three.module.min.js";
import { Lens } from "../gl/glass.js";
import { webPicture } from "../gl/gate.js";
import { studio, sun, reach } from "../gl/light.js";
import { setLines, dotPlace, plates } from "../gl/letters.js";
import { marble, hop } from "../gl/marble.js";
import { silk, sag } from "../gl/web.js";
import { clamp, hash, pop } from "../util.js";

const RED = "#74101f", BALL = 0.178, NEVER = -99;
const SPOKES = 22, RINGS = 11;
const WAVE = 3.4;                        // how fast a shiver runs, in units a second

// how far the web moves at x, y, `since` seconds after something touched it at hx, hy
const shiver = (d, since) => (since < 0 || since > 4 ? 0 : Math.exp(-((d - since * WAVE) ** 2) * 2.2) * Math.exp(-since * 0.9));

export default function contact(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
  scene.background = new THREE.Color(RED);
  scene.environment = studio(renderer, "#6d5c58", [["#fffaf6", 8, 6, 4, -7, 8, 8], ["#fff2ea", 3, 2, 9, 10, 2, 5], ["#ffffff", 4, 3, 1.6, 2, 9, 9]]);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), new THREE.MeshStandardMaterial({ color: RED, roughness: 0.82 })), key = sun(3, [-5, 7, 11], 6.6);
  wall.position.z = -0.42;
  wall.receiveShadow = true;
  const mat = new THREE.MeshPhysicalMaterial({ color: "#fff3ee", roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.1 });

  // the address on two lines of one width, and on three for tall screens
  const group = (lines, even) => {
    const l = setLines(lines, mat, { lead: 0.98, depth: 0.2 }), g = new THREE.Group(), pads = plates(l, { group: g });
    const second = Math.max(...l.filter((o) => o.row === 1).map((o) => o.x + o.w / 2));
    l.forEach((o, i) => {
      o.k = even && o.row ? l.width / second : 1;
      if (even && o.row) { o.x *= o.k; o.y = 0.27 * o.k - 1.36; }
      o.m.scale.setScalar(o.k);
      pads[i].position.set(o.x, o.y, 0.2);
      pads[i].scale.setScalar(o.k);
      g.add(o.m);
    });
    /* one plate over the whole address as well, so that no gap between two letters is dead */
    const x0 = -0.05, x1 = l.width + 0.05, y1 = 0.85, y0 = Math.min(...l.map((o) => o.y)) - 0.6;
    const all = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0.02), new THREE.MeshBasicMaterial({ visible: false }));
    g.add(all);
    const dots = l.filter((o) => o.ch === "ı" || o.ch === "ȷ").map((o) => dotPlace(o, 0.26).setY(o.y + 0.4 * o.k + BALL * 0.35));
    return { l, g, width: l.width, pads, all, dots, y: (y0 + y1) / 2 };
  };
  const wide = group(["gaȷurel.grızma", "@gmaıl.com"], true), narrow = group(["gaȷurel.", "grızma@", "gmaıl.com"], false);

  /* the web: spokes from a point behind the address, and threads that sag between them, with dew where they meet */
  const middle = new THREE.Vector3(0, 0, 0), node = (i, r) => {
    const a = (i + 0.35 * (hash(i, 1) - 0.5)) / SPOKES * Math.PI * 2, far = 0.34 + r * 0.42 + r * r * 0.062 + 0.09 * (hash(i, r) - 0.5);
    return new THREE.Vector3(Math.cos(a) * far * 1.12, Math.sin(a) * far, 0);
  };
  const lines = [];
  for (let i = 0; i < SPOKES; i++) {
    const end = node(i, RINGS + 9), spoke = [middle];
    for (let k = 1; k <= 30; k++) spoke.push(end.clone().multiplyScalar(k / 30));
    lines.push(spoke);
    for (let r = 0; r < RINGS + 6; r++) lines.push(sag(node(i, r), node((i + 1) % SPOKES, r), middle, 0.1, 7));
  }
  const u = { uT: { value: 0 }, uHits: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 0, NEVER)) }, uHand: { value: new THREE.Vector3(99, 99, 0) }, uBorn: { value: 1 } };
  const threads = new THREE.Mesh(silk(lines, 0.0052, 4), new THREE.ShaderMaterial({
    uniforms: u, transparent: true,
    vertexShader: `uniform float uT;uniform vec3 uHits[3];uniform vec3 uHand;varying float vHot,vR,vN;
      void main(){ vec3 p=position; vR=length(p.xy); vHot=0.; float push=0.;
        for(int i=0;i<3;i++){ float s=uT-uHits[i].z; if(s>=0.&&s<4.){ float d=distance(p.xy,uHits[i].xy); float w=exp(-pow(d-s*${WAVE.toFixed(1)},2.)*2.2)*exp(-s*.9); push+=w*.3*sin((d-s*${WAVE.toFixed(1)})*5.+1.5); vHot+=w; } }
        float h=exp(-dot(p.xy-uHand.xy,p.xy-uHand.xy)*1.7)*uHand.z; push+=h*.22; vHot+=h*.75;
        push+=sin(uT*.7+p.x*1.3)*cos(uT*.5+p.y*1.7)*.03;
        p.z+=push; vN=normal.y*.5+.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uBorn;varying float vHot,vR,vN;
      void main(){ float born=smoothstep(0.,1.,uBorn*9.-vR); vec3 c=mix(vec3(.80,.30,.26)*(.55+vN*.45),vec3(1.5,.86,.26),clamp(vHot,0.,1.));
        gl_FragColor=vec4(c,born*(.62+.38*clamp(vHot,0.,1.)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const beads = [];
  for (let r = 0; r < RINGS + 6; r++) for (let i = 0; i < SPOKES; i++) if (hash(i, r + 20) > 0.42) beads.push({ p: node(i, r), size: 0.011 + 0.026 * hash(i, r + 40) ** 2.4 });
  const dew = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshPhysicalMaterial({ color: "#ffd9cc", roughness: 0.04, metalness: 0.35, clearcoat: 1, envMapIntensity: 1.5 }), beads.length);
  dew.frustumCulled = threads.frustumCulled = false;
  const web = new THREE.Group();
  web.add(threads, dew);
  web.position.z = -0.16;

  const lens = new Lens(renderer, { magnify: 1.5, edge: 0.75, tint: "#cdb9b4", rim: "#3a1013", web: webPicture() });
  const dot = marble(BALL, lens.mat);
  dot.renderOrder = 5;
  scene.add(wall, key, key.target, web, wide.g, narrow.g, dot);

  let far = 0, down = 0, tall = false, at = wide, now = 0, pressed = null, beat = -1, seed = 0, line = [0], turn = 0;
  const o = new THREE.Object3D(), spot = new THREE.Vector3();
  // which dot comes after n bounces: any but the one it is on
  const which = (n) => {
    while (line.length <= n) line.push((line[line.length - 1] + 1 + Math.floor(hash(line.length, seed) * 2)) % 3);
    return line[n];
  };
  const place = (n) => at.dots[which(n)];
  const touch = (x, y, t) => { u.uHits.value[turn++ % 3].set(x - web.position.x, y - web.position.y, t); };

  return {
    scene, cam, gate: dot,

    fit(t) {
      tall = t;
      at = tall ? narrow : wide;
      far = tall ? reach(cam, narrow.width * 1.12, 8.6) : reach(cam, wide.width * 1.09, 4.75);
      down = tall ? 0 : clamp((600 - window.innerHeight) / 200) * 0.36;   // on a short screen the links need the room below
      wide.g.visible = !tall;
      narrow.g.visible = tall;
      web.position.set(at.width * (tall ? 0.6 : 0.66), at.y + (tall ? 0.2 : 0.1), web.position.z);
    },

    enter() {
      pressed = null;
      beat = -1;
      seed = Math.floor(Math.random() * 1000);
      line = [Math.floor(Math.random() * 3)];
      u.uHits.value.forEach((v) => v.set(0, 0, NEVER));
    },

    update(t, dt, p, still) {
      now = t;
      const s = still ? 0 : 1, w = at.width;
      const q = hop(dot, place, t - 0.9, { rise: 0.42, far: 0.13, out: 0.55, beat: 1.3, still });
      if (!still && t > 0.9 && q.n !== beat) { beat = q.n; spot.copy(place(q.n)); touch(spot.x, spot.y, t); }
      if (!still) { const come = pop((t - 0.2) / 0.7); dot.scale.multiplyScalar(Math.max(0.01, come)); }

      for (const l of at.l) {
        const born = still ? 1 : pop((t - 0.1 - (l.x / w) * 0.6 - l.row * 0.12) / 0.9), near = Math.exp(-((p.wx - l.x) ** 2 + (p.wy - l.y) ** 2) * 2.4) * p.on;
        let jump = 0;
        if (pressed && !still) {                   // a click runs outwards from the letter you hit
          const k = (t - pressed.t) * 6 - Math.hypot(l.x - pressed.x, l.y - pressed.y) * 1.2;
          if (k > 0 && k < 2) jump = Math.sin(Math.PI * k / 2) * 0.4;
        }
        const land = shiver(Math.hypot(l.x - spot.x, l.y + 0.4 - spot.y), t - 0.9 - beat * 1.3) * s;
        l.m.position.set(l.x, l.y, 0.02 + near * 0.18 + jump - land * 0.06 + 0.014 * Math.sin(t * 1.4 - l.x * 1.1) * s - (1 - born) * 0.4);
        l.m.rotation.set(-near * (p.wy - l.y) * 0.25, near * (p.wx - l.x) * 0.3, 0);
      }

      u.uT.value = still ? 0 : t;
      u.uBorn.value = still ? 1 : Math.min(1, t / 1.8);
      u.uHand.value.set(p.wx - web.position.x, p.wy - web.position.y, p.on);
      beads.forEach((b, i) => {
        let z = Math.sin(t * 0.7 + b.p.x * 1.3) * Math.cos(t * 0.5 + b.p.y * 1.7) * 0.03 * s;
        for (const v of u.uHits.value) { const d = Math.hypot(b.p.x - v.x, b.p.y - v.y), since = t - v.z; z += shiver(d, since) * 0.3 * Math.sin((d - since * WAVE) * 5 + 1.5); }
        z += Math.exp(-((b.p.x - u.uHand.value.x) ** 2 + (b.p.y - u.uHand.value.y) ** 2) * 1.7) * p.on * 0.22;
        o.position.set(b.p.x, b.p.y - b.size * 0.5, z);
        o.scale.setScalar(b.size * (still ? 1 : Math.max(0.001, Math.min(1, t * 5 - b.p.length() * 0.9))));
        o.updateMatrix();
        dew.setMatrixAt(i, o.matrix);
      });
      dew.instanceMatrix.needsUpdate = true;

      const ax = w / 2, ay = (tall ? -0.55 : -0.02) - down;
      cam.position.set(ax + p.x * 2 + Math.sin(t * 0.25) * 0.7 * s, ay + p.y - 0.3, far);
      cam.lookAt(ax, ay, 0);
      lens.measure(cam, dot.position, BALL);
    },

    draw(target) { lens.draw(scene, cam, dot, () => {}, target); },

    over(ray) {
      if (ray.intersectObject(dot.target)[0]) return { kind: "gate" };
      const l = ray.intersectObjects(at.pads, false)[0];
      if (l) return { kind: "email", i: l.object.userData.i };
      const a = ray.intersectObject(at.all, false)[0];
      if (a) return { kind: "email", x: a.point.x, y: a.point.y };
      const b = ray.intersectObject(wall)[0];
      return b ? { kind: "web", x: b.point.x, y: b.point.y, quiet: true } : null;
    },
    press(hit) {
      const l = hit.i === undefined ? hit : at.l[hit.i];
      if (hit.kind === "email") pressed = { x: l.x, y: l.y, t: now };
      touch(l.x, l.y, now);
    }
  };
}
