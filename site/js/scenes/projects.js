// Projects: the first snow, and a paper umbrella standing in it for each project. Click one to open it. There can be
// any number of them: they are spread evenly over the screen first, all of the same size, and then planted where the
// snow lies behind those places.
import * as THREE from "../vendor/three.module.min.js";
import { studio, sun } from "../gl/light.js";
import { hole, plates, setLines } from "../gl/letters.js";
import { gulp, within } from "../gl/marble.js";
import { field, flakes, heap, level } from "../gl/snow.js";
import { WIDE, umbrellas } from "../gl/umbrella.js";
import { SETTLED } from "../state.js";
import { ease, pop } from "../util.js";

const SKY = ["#ebe2de", "#f7f0ed"], FOV = 22;
const LEAN = 0.3, SIDE = [0.14, -0.14];  // towards you, and to either side in turn
const UP = 1.85;                         // the edge of the paper is this far above the snow
// How it is seen on a screen that is wide and on one that is tall. In widths of an umbrella: it reaches `over` its middle,
// and its name stands `under` that. Every second one stands `jog` of a row lower.
const LOOK = { wide: { pitch: 0.3, over: 0.33, under: 0.48, jog: 0.2 }, tall: { pitch: 0.62, over: 0.55, under: 0.47, jog: 0.5 } }, FILL = 0.86;

// the outline of one: the edge of its paper, and its tip
const RIM = Array.from({ length: 32 }, (_, i) => new THREE.Vector3(Math.sin(i / 16 * Math.PI) * WIDE, UP, Math.cos(i / 16 * Math.PI) * WIDE)).concat(new THREE.Vector3(0, UP + 1.3, 0));

// Even places for n umbrellas in a box, in pixels: as large as they can be, in rows or in a zigzag, with room for the
// names, which are `name` high and `long` wide at most, and some air below each, so that it is nearest to its own. The last
// row is in the middle.
function spread(n, { left, right, top, bottom }, { over, under, jog }, name, long) {
  let best = { score: -1e9 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), rest = n - cols * (rows - 1), odd = cols > 2 && rest < cols, wide = (right - left) / cols;
    const at = Array.from({ length: n }, (_, i) => {
      const r = Math.floor(i / cols), c = i - r * cols, last = odd && r === rows - 1;
      return [last ? c - (rest - 1) / 2 : c - (cols - 1) / 2, r + (last ? jog : (c % 2) * jog)];
    });
    const deep = Math.max(...at.map((p) => p[1])), high = bottom - top, d = Math.max(20, Math.min(wide * FILL, (high / (deep + 1) - name) / (over + under + 0.12), cols > 1 ? 2 * wide - long : 1e4));
    const score = d * (cols === 2 && jog > 0.4 ? 1.25 : 1) - Math.max(0, cols > 2 ? long - wide * 2 + d : 0);       // a zigzag of two, unless others can be a lot larger
    if (score > best.score) best = { score, d, at, deep, high, wide: Math.min(wide, Math.max(d * 1.7, long + 8)) };
  }
  const { d, at, deep, high, wide } = best, item = d * (over + under) + name, row = deep ? Math.min((high - item) / deep, item * 1.25) : 0, from = top + (high - item - row * deep) / 2;
  return { d, at: at.map(([c, r]) => [(left + right) / 2 + c * wide, from + d * over + r * row]) };
}

export default function projects(renderer, list) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 260);
  const c = document.createElement("canvas"), x = c.getContext("2d"), sky = x.createLinearGradient(0, 0, 0, 90);
  c.width = 4;
  c.height = 256;
  SKY.forEach((s, i) => sky.addColorStop(i, s));
  x.fillStyle = sky;
  x.fillRect(0, 0, 4, 256);
  scene.background = new THREE.CanvasTexture(c);
  scene.background.colorSpace = THREE.SRGBColorSpace;
  scene.fog = new THREE.FogExp2(SKY[1], 0.006);
  scene.environment = studio(renderer, "#ab8b89", [["#fff6f0", 2.4, 9, 6, -6, 9, 6], ["#fffaf8", 0.9, 12, 12, 0, 12, 0]]);
  const key = sun(2.3, [-9, 8, 5], 14), ground = field(), snow = flakes(420, [34, 14, 26], 0.16);
  key.shadow.mapSize.set(1024, 1024);
  snow.position.set(0, 6, 1);
  scene.add(ground, snow, key, key.target);

  /* the heading, and the ball that comes out of its o */
  const title = new THREE.Group(), word = setLines(["Projects"], new THREE.MeshPhysicalMaterial({ color: "#6d0c1b", roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, fog: false }), { depth: 0.14, track: -0.045 });
  const o = word.find((l) => l.ch === "o"), dot = within(hole("o"), 0.1), pad = plates([o], { group: title })[0];
  word.forEach((l) => { title.add(l.m); l.m.castShadow = false; });
  o.m.add(dot);
  scene.add(title);

  const make = umbrellas(), mound = heap(0.95, 0.15), unseen = new THREE.MeshBasicMaterial({ visible: false }), reach = new THREE.CylinderGeometry(0.5, WIDE, 1.1, 20).translate(0, 0.45, 0);
  const all = list.map((p, i) => {
    const g = new THREE.Group(), u = make(p.umbrella, i * 3.7 + 5), box = new THREE.Mesh(reach, unseen);
    u.position.y = UP;
    box.userData.i = i;
    u.add(box);
    g.add(u);
    const foot = mound.clone();
    scene.add(g, foot);
    return { g, u, box, foot, up: 0, lean: SIDE[i % 2], glow: u.paper.material.uniforms.uGlow, at: new THREE.Vector3() };
  });

  const page = document.getElementById("projects"), heading = page.querySelector("h2"), names = [...page.querySelectorAll("button")];
  const eye = new THREE.Vector3(), ray = new THREE.Vector3(), spot = new THREE.Vector3(), turn = new THREE.Euler();
  let far = 40, pitch = 0.3, over = -1, now = 0, slow = 0, run = 0, came = Infinity;

  // the camera goes round the middle of the page
  function look(yaw, up) {
    cam.position.set(Math.sin(yaw) * Math.cos(up) * far, 1 + Math.sin(up) * far, Math.cos(yaw) * Math.cos(up) * far);
    cam.lookAt(0, 1, 0);
  }

  return {
    scene, cam, ball: dot,
    get edge() { return pitch === LOOK.tall.pitch ? "#f1e7e3" : SKY[0]; },       // the colour at the top of the screen: snow, or the sky

    fit(tall) {
      const W = window.innerWidth, H = window.innerHeight, tan = Math.tan(FOV * Math.PI / 360), o = tall ? LOOK.tall : LOOK.wide, hidden = page.hidden, css = getComputedStyle(heading);
      page.hidden = false;               // to measure its words
      const px = parseFloat(css.fontSize), line = parseFloat(css.lineHeight), left = heading.offsetLeft, top = heading.offsetTop, name = names[0].offsetHeight, long = Math.max(...names.map((b) => b.offsetWidth)), foot = parseFloat(getComputedStyle(page).getPropertyValue("--foot-room"));
      const { d, at } = spread(list.length, { left: left / 2, right: W - left / 2, top: top + line + (tall ? 6 : 20), bottom: H - foot }, o, name, long);
      names.forEach((b, i) => { b.style.left = at[i][0].toFixed(1) + "px"; b.style.top = (at[i][1] + d * o.under).toFixed(1) + "px"; b.style.setProperty("--wide", d.toFixed(1) + "px"); });
      page.hidden = hidden;

      /* in the middle an umbrella has its own size; nearer ones are made smaller, and those farther away larger */
      pitch = o.pitch;
      far = 2 * WIDE / d * H / (2 * tan);
      const k = far / 38;                // the ground is as wide as what you see of it
      ground.scale.set(k, 1, k);
      scene.fog.density = 0.26 / far;
      look(0, pitch);
      eye.copy(cam.position);
      cam.updateMatrixWorld();
      let wide = 0;
      all.forEach((a, i) => {
        let [x, y] = at[i], size = 1;
        turn.set(LEAN, 0, a.lean);
        for (let n = 0, s = far; n < 24; n++) {      // the way along the ray at which it stands on the snow
          ray.set((x * 2 - W) / H * tan, (1 - y * 2 / H) * tan, -1).applyQuaternion(cam.quaternion);
          a.size = s / far * size;
          a.at.copy(eye).addScaledVector(ray, s).sub(spot.set(0, UP, 0).applyEuler(turn).multiplyScalar(a.size));
          s += (a.at.y - level(a.at.x / k, a.at.z / k)) / -ray.y * 0.9;
          if (n % 8 !== 7) continue;
          let l = 1e9, r = -1e9, t = 1e9, b = -1e9;  // what you see of it is a little off: put that right
          for (const q of RIM) {
            spot.copy(q).applyEuler(turn).multiplyScalar(a.size).add(a.at).applyMatrix4(cam.matrixWorldInverse);
            const u = W / 2 - spot.x / spot.z / tan * H / 2, v = H / 2 + spot.y / spot.z / tan * H / 2;
            l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v);
          }
          x += at[i][0] - (l + r) / 2;
          y += at[i][1] - (t + b) / 2;
          size *= d / (r - l);
        }
        a.foot.position.copy(a.at);
        a.foot.scale.setScalar(a.size);
        wide = Math.max(wide, Math.abs(a.at.x), Math.abs(a.at.z) * 0.9);
      });
      wide += 3.5;
      Object.assign(key.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: -40 });
      key.shadow.camera.updateProjectionMatrix();

      /* the heading faces you where the page has it */
      const deep = far * 0.8, unit = 2 * deep * tan / H;
      title.scale.setScalar(px * unit);
      title.quaternion.copy(cam.quaternion);
      title.position.set((left - W / 2) * unit, (H / 2 - top - line / 2 - px * 0.363) * unit, -deep).applyQuaternion(cam.quaternion).add(eye);
    },

    enter(i, settled) {
      came = settled ? SETTLED : Infinity;
      all.forEach((a) => { a.up = 0; });
      this.hover(null);
    },
    // an umbrella rises under the pointer, and its question comes up below its name
    hover(hit) {
      const i = hit && hit.kind === "project" ? hit.i : -1;
      if (i === over) return;
      over = i;
      names.forEach((b, k) => b.classList.toggle("on", k === i));
    },

    update(t, dt, p, still) {
      now = t;
      slow += ((over >= 0 ? 1 : 0) - slow) * ease(dt, 6, still);
      run = still ? 6 : run + dt * (1 - slow * 0.8);
      all.forEach((a, i) => {
        const born = still ? 1 : pop((t - 0.08 - i * 0.08) / 0.95), wide = Math.max(0.001, born);
        a.g.visible = born > 0;
        a.up += ((i === over ? 1 : 0) - a.up) * ease(dt, 8, still);
        a.g.position.copy(a.at).setY(a.at.y + a.up * 0.22 * a.size);
        a.g.scale.setScalar(a.size * (1 + a.up * 0.03));
        a.g.rotation.set(LEAN + Math.sin(run * 0.5 + i * 1.7) * 0.02, 0, a.lean + Math.sin(run * 0.4 + i) * 0.025);
        a.u.rotation.y = Math.sin(run * 0.2 + i) * 0.35 + i;
        a.u.scale.set(wide, 1, wide);
        a.glow.value = a.up;
        a.box.position.y = a.up * -0.3;      // what you point at stays where it was, and a little larger, or it would slip away and come back
        a.box.scale.setScalar(1 + a.up * 0.08);
      });
      word.forEach((l, i) => {
        const born = still ? 1 : pop((t - 0.05 - i * 0.07) / 0.9);
        l.m.position.set(l.x, l.y, (1 - born) * -0.4);
      });
      const wide = still ? 0 : gulp(t - came);
      o.m.scale.set(1 + wide, 1 - wide * 0.8, 1);
      snow.tick(still ? 6 : t);
      look(p.x * 0.018, pitch + p.y * 0.015);
    },

    over(ray) {
      const hit = ray.intersectObjects(all.map((a) => a.box), false)[0];
      if (hit) return { kind: "project", i: hit.object.userData.i };
      return ray.intersectObject(pad, false)[0] ? { kind: "gate" } : null;
    }
  };
}
