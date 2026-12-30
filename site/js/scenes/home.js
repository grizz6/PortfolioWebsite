// The name: black letters on paper under a dome of oxblood glass. One marble is the dot of both the i in
// Grishma and the j in Gajurel, and hops between them for as long as you stay.
import * as THREE from "../vendor/three.module.min.js";
import { Lens, glow } from "../gl/glass.js";
import { daylight, falloff, sun, reach, paper, lacquer } from "../gl/light.js";
import { forge, setLines, dotPlace, plates } from "../gl/letters.js";
import { marble, hop } from "../gl/marble.js";
import { clamp, ease, pop, smooth } from "../util.js";

const NEVER = -99;
const PAPER = new THREE.Color("#efe8e4"), RED = new THREE.Color("#7a1020");
const INK = new THREE.Color("#1a090c"), CREAM = new THREE.Color("#fff4ef");
const R = 1.8, MIDDLE = new THREE.Vector3(4.2, 0.95, 0);   // the dome
const SPIN = 1.1;                                          // seconds a clicked letter takes to turn over

export default function* home(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
  scene.background = PAPER.clone();
  scene.environment = daylight(renderer);

  const ground = falloff(paper(PAPER), { at: [0.6, 1.6], near: 1.2, far: 6.2, less: { value: 0.83 } }), ink = lacquer(), key = sun(2.7, [-5, 7, 9], 5, [1.8, 0, 0]);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), ground);
  wall.receiveShadow = true;
  wall.renderOrder = 1;                  // after the letters, which hide a part of it

  yield* forge(["Grıshma", "Gaȷurel"]);
  const letters = setLines(["Grıshma", "Gaȷurel"], ink, { indent: 0.62 }), meshes = letters.map((l) => l.m);
  letters.forEach((l) => { l.lift = 0; l.spun = NEVER; });
  const i = dotPlace(letters.find((l) => l.ch === "ı"), 0.2), j = dotPlace(letters.find((l) => l.ch === "ȷ"), 0.2);
  const dot = marble(0.1), at = (n) => (n % 2 ? j : i);

  const lens = new Lens(renderer, { magnify: 1.14, edge: 0.32 }), light = glow(R, "#b01c2c", "#ff6a4a", 0.5);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 80), lens.mat);
  dome.renderOrder = 5;
  dome.position.copy(MIDDLE);
  light.position.set(MIDDLE.x + 0.2, MIDDLE.y - 0.24, 0.004);
  const pads = plates(letters);
  scene.add(wall, key, key.target, dome, light, dot, ...meshes, ...pads);

  const inside = (on) => {
    ground.color.copy(on ? RED : PAPER);
    ink.color.copy(on ? CREAM : INK);
    light.visible = !on;
  };

  // whether a ray meets the dome, which is a ball that was pressed flat
  const flat = new THREE.Matrix4(), look = new THREE.Ray(), ball = new THREE.Sphere(new THREE.Vector3(), 1);
  const onDome = (r) => look.copy(r).applyMatrix4(flat.copy(dome.matrixWorld).invert()).intersectsSphere(ball);

  let now = 0, landed = NEVER, beat = -1, pressed = NEVER, far = 0, aim = [0, 0, 0];
  return {
    scene, cam, ball: dot,

    // the clock starts again on every visit, so nothing may be left over from the last one
    enter() { landed = pressed = NEVER; beat = -1; letters.forEach((l) => { l.lift = 0; l.spun = NEVER; }); },

    fit(tall) {
      far = tall ? reach(cam, 4.5, 8.4) : reach(cam, 5.5, 3.45);
      const h = 2 * far * Math.tan(cam.fov * Math.PI / 360);
      aim = tall ? [2.1, 0.35, 0] : [5.3 - h * cam.aspect / 2, 2.06 - h / 2, 0];   // the dome fills the top right corner, under the menu
    },

    update(t, dt, p, still) {
      now = t;
      const q = hop(dot, at, t, { rise: 0.62, out: 0.5, still }), place = at(q.n);
      if (q.n !== beat) { beat = q.n; landed = t; }

      for (const l of letters) {
        const near = Math.exp(-((p.wx - l.x) ** 2 + (p.wy - l.y) ** 2) * 4) * p.on;
        const away = Math.hypot(l.x - place.x, l.y + 0.4 - place.y), since = t - landed - away * 0.16;
        const give = since > 0 && !still ? -0.05 * Math.exp(-away * 0.9 - since * 4) * Math.sin(since * 11) : 0;   // the landing runs through the letters
        const born = still ? 1 : pop((t - 0.25 - l.n * 0.055) / 0.95), turn = still ? 1 : clamp((t - l.spun) / SPIN);
        l.lift += (near * 0.14 - l.lift) * ease(dt, 8, still);
        l.m.position.set(l.x, l.y, 0.02 + l.lift + give + (still ? 0 : 0.012 * Math.sin(t * 1.1 + l.n)) - (1 - born) * 0.24 + Math.sin(Math.PI * turn) * 0.5);
        l.m.rotation.set(-(p.wy - l.y) * near * 0.35 - smooth(turn) * Math.PI * 2, (p.wx - l.x) * near * 0.35, 0);
      }

      const grown = still ? 1 : pop((t - 0.1) / 1.5), since = t - pressed;
      const shake = still ? 0 : Math.sin(t * 0.8) * 0.012 + (since >= 0 && since < 3 ? Math.sin(since * 13) * Math.exp(-since * 3) * 0.09 : 0);
      const wide = R * (0.7 + 0.3 * clamp(grown, 0, 1.03)) * (1 - shake * 0.25);
      dome.scale.set(wide, wide, R * Math.max(0.03, 0.42 * grown + shake));
      light.scale.setScalar(clamp(grown, 0.5, 1.02));

      const s = still ? 0 : 1;
      cam.position.set(aim[0] + p.x * 1.2 + Math.sin(t * 0.33) * 0.4 * s, aim[1] + p.y + Math.cos(t * 0.27) * 0.35 * s, far);
      cam.lookAt(...aim);
      lens.measure(cam, MIDDLE, R);
    },

    draw(target) { lens.draw(scene, cam, dome, inside, target); },

    // what is under the pointer
    over(ray) {
      if (ray.intersectObject(dot.target)[0]) return { kind: "gate" };
      const l = ray.intersectObjects(pads, false)[0], d = onDome(ray.ray);
      if (d) return { kind: "dome" };
      return l ? { kind: "letter", i: l.object.userData.i } : null;
    },
    press(hit) {
      if (hit.kind === "dome") pressed = now;
      else if (hit.kind === "letter" && now - letters[hit.i].spun > SPIN) letters[hit.i].spun = now;
    }
  };
}
