// Contact: the email address in thick cream letters, with a dome of gold glass gliding over it. The
// marble hops between the i of grizma and the j of gajurel, the way it does in the name.
import * as THREE from "../vendor/three.module.min.js";
import { Lens, glow } from "../gl/glass.js";
import { studio, sun, reach } from "../gl/light.js";
import { setLines, dotPlace } from "../gl/letters.js";
import { marble, hop } from "../gl/marble.js";
import { clamp, pop } from "../util.js";

const RED = new THREE.Color("#74101f"), GOLD = new THREE.Color("#ffae38");
const CREAM = new THREE.Color("#fff3ee"), INK = new THREE.Color("#17080a");
const R = 1.02;

export default function contact(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
  scene.background = RED.clone();
  scene.environment = studio(renderer, "#6d5c58", [["#fffaf6", 8, 6, 4, -7, 8, 8], ["#fff2ea", 3, 2, 9, 10, 2, 5], ["#ffffff", 4, 3, 1.6, 2, 9, 9]]);
  const ground = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.82 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), ground), key = sun(2.9, [-5, 7, 9], 6.4);
  wall.receiveShadow = true;
  const mat = new THREE.MeshPhysicalMaterial({ color: CREAM, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 });

  // the address on two lines of one width, and on three for tall screens
  const group = (lines, even) => {
    const l = setLines(lines, mat, { lead: 0.98, depth: 0.2 }), g = new THREE.Group();
    const second = Math.max(...l.filter((o) => o.row === 1).map((o) => o.x + o.w / 2));
    l.forEach((o) => {
      o.k = even && o.row ? l.width / second : 1;
      if (even && o.row) { o.x *= o.k; o.y = 0.27 * o.k - 1.36; }
      o.m.scale.setScalar(o.k);
      g.add(o.m);
    });
    const i = l.find((o) => o.ch === "ı"), j = l.find((o) => o.ch === "ȷ");
    return { l, g, width: l.width, meshes: l.map((o) => o.m), i: dotPlace(i, 0.24), j: dotPlace(j, 0.24) };
  };
  const wide = group(["gaȷurel.grızma", "@gmail.com"], true), narrow = group(["gaȷurel.", "grızma@", "gmail.com"], false);

  const lens = new Lens(renderer, { magnify: 1.22, edge: 0.45, tint: "#fff0d8", rim: "#b8620a" }), light = glow(R, "#e08a18", "#ffd98a", 0.6);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 80), lens.mat), dot = marble(0.105);
  dome.renderOrder = 5;
  scene.add(wall, key, key.target, wide.g, narrow.g, dot, dome, light);
  const inside = (on) => {
    ground.color.copy(on ? GOLD : RED);
    mat.color.copy(on ? INK : CREAM);
    light.visible = !on;
  };

  let far = 0, tall = false, at = wide, now = 0, pressed = -9;
  return {
    scene, cam, dot, ground: "#74101f",

    fit(t) {
      tall = t;
      at = tall ? narrow : wide;
      far = tall ? reach(cam, narrow.width * 1.12, 8.6) : reach(cam, wide.width * 1.09, 4.75);
      wide.g.visible = !tall;
      narrow.g.visible = tall;
    },

    update(t, dt, p, still) {
      now = t;
      const s = still ? 0 : 1, w = at.width, grown = clamp(still ? 1 : pop((t - 0.3) / 1.4), 0.01, 1.04);
      const x = w * (0.52 + 0.34 * Math.sin(still ? 0.9 : t * 0.34 + 0.6)), y = (tall ? -0.7 : -0.35) + 0.42 * Math.sin(still ? 1 : t * 0.52 + 1);
      dome.position.set(x, y, 0);
      dome.scale.set(grown, grown, Math.max(0.02, 0.62 * grown));
      light.position.set(x + 0.18, y - 0.22, 0.004);
      light.scale.setScalar(grown);
      for (const l of at.l) {
        const d = Math.hypot(x - l.x, y - l.y), born = still ? 1 : pop((t - 0.1 - (l.x / w) * 0.7 - l.row * 0.15) / 0.9);
        const near = Math.exp(-((p.wx - l.x) ** 2 + (p.wy - l.y) ** 2) * 2.4) * p.on, wave = (now - pressed) * 5 - l.x;   // a click runs along the line
        const jump = still || wave < 0 || wave > 1 ? 0 : Math.sin(Math.PI * wave) * 0.34;
        l.m.position.set(l.x, l.y, 0.02 + near * 0.16 + jump - Math.exp(-d * d * 1.6) * 0.05 + 0.014 * Math.sin(t * 1.4 - l.x * 1.1) * s - (1 - born) * 0.3);
        l.m.rotation.y = near * (p.wx - l.x) * 0.3;
      }
      hop(dot, at.j, at.i, t, { rise: tall ? 0.5 : 0.62, out: 0.5, beat: tall ? 1.35 : 1.6, still });

      const aim = [w / 2, tall ? -0.55 : -0.02, 0];
      cam.position.set(aim[0] + p.x * 2 + Math.sin(t * 0.25) * 0.7 * s, aim[1] + p.y - 0.3, far);
      cam.lookAt(...aim);
      lens.measure(cam, dome.position, R);
    },

    draw() { lens.draw(scene, cam, dome, inside); },

    over(ray) {
      if (ray.intersectObject(dot.target)[0]) return { kind: "dot" };
      return ray.intersectObjects(at.meshes, false)[0] ? { kind: "email" } : null;
    },
    press() { pressed = now; }
  };
}
