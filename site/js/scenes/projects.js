// Projects: the first snow, and out in it a few people for each project, busy with what it is about. Click them to open
// it. There can be any number of projects: they are spread evenly over the screen first, all of the same size, and then
// put where the snow lies behind those places.
import * as THREE from "../vendor/three.module.min.js";
import { studio, sun } from "../gl/light.js";
import { acts } from "../gl/acts.js";
import { alive } from "../gl/alive.js";
import { plates, setLines } from "../gl/letters.js";
import { gulp, within } from "../gl/marble.js";
import { crowd } from "../gl/people.js";
import { field, flakes, level, prints } from "../gl/snow.js";
import { breath, wind } from "../gl/weather.js";
import { SETTLED } from "../state.js";
import { ease, mod, pop, smooth } from "../util.js";

const SKY = ["#ebe2de", "#f7f0ed"], FOV = 22;
const WIDE = 2.3, HIGH = 1.86, DEEP = 0.4;    // the room a project has, in metres
const DRIFT = 0.45;                      // how high the snow lies, next to how it does elsewhere: people stand on it, and a table
// How it is seen on a screen that is wide and on one that is tall. In widths of a project: it reaches `over` its middle,
// and its name stands `under` that. Every second one stands `jog` of a row lower.
const LOOK = { wide: { pitch: 0.29, over: 0.44, under: 0.47, jog: 0.16 }, tall: { pitch: 0.42, over: 0.44, under: 0.47, jog: 0.5 } }, FILL = 0.97;

// the corners of that room
const RIM = [-1, 1].flatMap((x) => [0, HIGH].flatMap((y) => [-1, 1].map((z) => new THREE.Vector3(x * WIDE / 2, y, z * DEEP))));

// Even places for n projects in a box, in pixels: as large as they can be, in rows or in a zigzag, with room for the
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

// `people` is what prepare() in js/gl/people.js brings, or nothing: then they come later, with arrive()
export default function projects(renderer, list, people) {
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
  const key = sun(2.5, [-5, 6.5, 9], 14), ground = field(), snow = flakes();
  scene.add(ground, snow, key, key.target);

  /* the heading, and the ball that comes out of its o */
  const title = new THREE.Group(), word = setLines(["Projects"], new THREE.MeshPhysicalMaterial({ color: "#5e0917", roughness: 0.75, clearcoat: 0.12, clearcoatRoughness: 0.5, specularIntensity: 0.3, fog: false }), { depth: 0.14, track: -0.045 });
  const dot = within(word, 0.1), pads = plates(word, { group: title });
  word.forEach((l) => { title.add(l.m); l.m.castShadow = false; });
  scene.add(title);

  const unseen = new THREE.MeshBasicMaterial({ visible: false }), reach = new THREE.BoxGeometry(WIDE * 0.92, HIGH, DEEP * 2).translate(0, HIGH / 2, 0);
  const all = list.map((p, i) => {
    const g = new THREE.Group(), box = new THREE.Mesh(reach, unseen);
    box.userData.i = i;
    g.add(box);
    scene.add(g);
    return { g, box, act: null, live: null, up: 0, seen: 0, run: i * 1.9, pace: 1, at: new THREE.Vector3(), size: 1 };
  });

  const page = document.getElementById("projects"), heading = page.querySelector("h2"), names = [...page.querySelectorAll("button")];
  const eye = new THREE.Vector3(), ray = new THREE.Vector3(), spot = new THREE.Vector3(), front = new THREE.Vector3();
  let far = 40, pitch = 0.3, over = -1, now = 0, since = 0, came = Infinity, k = 1, air = null, marks = null;

  // the camera goes round the middle of the page
  function look(yaw, up) {
    cam.position.set(Math.sin(yaw) * Math.cos(up) * far, 1 + Math.sin(up) * far, Math.cos(yaw) * Math.cos(up) * far);
    cam.lookAt(0, 1, 0);
  }

  // everyone stands on the snow, wherever it is just there
  const ground0 = (x, z) => level(x / k, z / k) * k * DRIFT;
  function stand() {
    all.forEach((a) => {
      const { g, act, live, at, size } = a;
      if (!act) return;
      const s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y), high = a.high = (x, z) => (ground0(at.x + (x * c + z * s) * size, at.z + (z * c - x * s) * size) - at.y) / size;
      act.who.forEach(({ m }) => { m.position.y = high(m.position.x, m.position.z); });
      const low = Math.min(...[-0.9, 0, 0.9].flatMap((x) => [-0.3, 0.4].map((z) => high(x, z))));       // of what stands around, no leg hangs in the air
      if (act.things) act.things.position.y = low;
      if (live) { live.g.position.y = act.things ? low : 0; live.floor = (x, z) => high(x, z) - live.g.position.y; }
    });
  }
  function bring(data) {
    const make = acts(crowd(data)), stir = alive();
    all.forEach((a, i) => {
      a.g.add((a.act = make(list[i].act)).g);
      if ((a.live = stir(list[i].act))) a.g.add(a.live.g);
    });
    const who = all.flatMap((a) => a.act.who);
    air = breath(who.length);
    marks = prints(who.reduce((n, { m }) => n + m.steps.length * 2, 0));
    scene.add(air, marks);
    // which foot it is: the one on that side of the body
    for (const p of who) p.right = p.m.steps.map(([x, z, turn, t]) => { p.m.step(t); return (x - p.m.position.x) * -Math.cos(turn) + (z - p.m.position.z) * Math.sin(turn) > 0 ? 1 : 0; });
  }
  // What a group leaves in the air and on the snow: breath, and the marks of those who walk, which the snow fills again.
  // `n` and `f` are the places of its first person among all the people, and of its first mark among all the marks.
  function traces({ g, act, run }, n, f, still, born) {
    const s = g.scale.x, sin = Math.sin(g.rotation.y), cos = Math.cos(g.rotation.y);
    for (const { m, right } of act.who) {
      g.updateMatrix();
      air.put(n++, spot.copy(m.mouth).applyMatrix4(g.matrix), front.copy(m.front).applyEuler(g.rotation), g.visible ? s : 0);
      m.steps.forEach(([x, z, turn, t], i) => {
        const age = mod((still ? 6 : run) - t, m.long), X = g.position.x + (x * cos + z * sin) * s, Z = g.position.z + (z * cos - x * sin) * s;
        marks.put((f + i) * 2 + right[i], X, ground0(X, Z), Z, turn + g.rotation.y, s, g.visible ? Math.min(1, born) ** 4 * (1 - smooth((age - 2) / (m.long - 3))) : 0);
      });
      f += m.steps.length;
    }
    return [n, f];
  }
  if (people) bring(people);

  return {
    scene, cam, ball: dot,
    // the people have come: they turn up one after the other
    arrive(data) { bring(data); stand(); since = now; },
    get edge() { return pitch === LOOK.tall.pitch ? "#f1e7e3" : SKY[0]; },       // the colour at the top of the screen: snow, or the sky

    fit(tall) {
      const W = window.innerWidth, H = window.innerHeight, tan = Math.tan(FOV * Math.PI / 360), o = tall ? LOOK.tall : LOOK.wide, hidden = page.hidden, css = getComputedStyle(heading);
      page.hidden = false;               // to measure its words
      const px = parseFloat(css.fontSize), line = parseFloat(css.lineHeight), left = heading.offsetLeft, top = heading.offsetTop, name = names[0].offsetHeight, long = Math.max(...names.map((b) => b.offsetWidth)), foot = parseFloat(getComputedStyle(page).getPropertyValue("--foot-room"));
      const { d, at } = spread(list.length, { left: left / 2, right: W - left / 2, top: top + line + (tall ? 6 : 20), bottom: H - foot }, o, name, long);
      names.forEach((b, i) => { b.style.left = at[i][0].toFixed(1) + "px"; b.style.top = (at[i][1] + d * o.under).toFixed(1) + "px"; b.style.setProperty("--wide", d.toFixed(1) + "px"); });
      page.hidden = hidden;

      /* in the middle they have their own size; nearer ones are made smaller, and those farther away larger */
      pitch = o.pitch;
      far = 2 * WIDE / d * H / (2 * tan);
      k = far / 38;                // the ground is as wide as what you see of it
      ground.scale.set(k, k * DRIFT, k);
      scene.fog.density = 0.26 / far;
      look(0, pitch);
      snow.fit(cam, far);
      ground.fit(far);
      eye.copy(cam.position);
      cam.updateMatrixWorld();
      let wide = 0;
      all.forEach((a, i) => {
        let [x, y] = at[i], size = 1;
        for (let n = 0, s = far; n < 24; n++) {      // the way along the ray at which it stands on the snow
          ray.set((x * 2 - W) / H * tan, (1 - y * 2 / H) * tan, -1).applyQuaternion(cam.quaternion);
          a.size = s / far * size;
          a.at.copy(eye).addScaledVector(ray, s);
          a.at.y -= HIGH / 2 * a.size;
          s += (a.at.y - ground0(a.at.x, a.at.z)) / -ray.y * 0.9;
          if (n % 8 !== 7) continue;
          a.g.rotation.y = Math.atan2(eye.x - a.at.x, eye.z - a.at.z);
          let l = 1e9, r = -1e9, t = 1e9, b = -1e9;  // what you see of it is a little off: put that right
          for (const q of RIM) {
            spot.copy(q).applyEuler(a.g.rotation).multiplyScalar(a.size).add(a.at).applyMatrix4(cam.matrixWorldInverse);
            const u = W / 2 - spot.x / spot.z / tan * H / 2, v = H / 2 + spot.y / spot.z / tan * H / 2;
            l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v);
          }
          x += at[i][0] - (l + r) / 2;
          y += at[i][1] - (t + b) / 2;
          size *= d / (r - l);
        }
        a.g.position.copy(a.at);
        wide = Math.max(wide, Math.abs(a.at.x), Math.abs(a.at.z) * 0.9);
      });
      stand();
      wide += 2.5;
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
      dot.sink();
      since = 0;
      all.forEach((a) => { a.up = a.seen = 0; });
      this.hover(null);
    },
    // where the ink comes from when you leave: out of the people of the project you open, or out of a letter
    pour(project, letter) { if (project >= 0) dot.from(all[project].g, 0, 0.9, 0.5, 0.13); else dot.pick(letter); },
    // the people you point at come a little closer and the others take their time; the question comes up below the name
    hover(hit) {
      const i = hit && hit.kind === "project" ? hit.i : -1;
      if (i === over) return;
      over = i;
      names.forEach((b, k) => b.classList.toggle("on", k === i));
    },

    update(t, dt, p, still) {
      const T = still ? 6 : t, blow = wind(T);
      now = t;
      let n = 0, f = 0;
      all.forEach((a, i) => {
        const born = still ? 1 : pop((t - since - 0.08 - i * 0.08) / 0.95), pace = over < 0 || i === over ? 1 : 0.2;
        a.g.visible = born > 0;
        a.up += ((i === over ? 1 : 0) - a.up) * ease(dt, 8, still);
        a.seen += ((i === over ? 1 : 0) - a.seen) * ease(dt, 4, still);
        a.pace += (pace - a.pace) * ease(dt, 5, still);
        a.run += dt * a.pace;
        a.g.scale.setScalar(a.size * (1 + a.up * 0.07) * Math.max(0.001, born));
        a.box.scale.setScalar(1 / (1 + a.up * 0.05));      // what you point at stays about where it was, or it would slip away and come back
        if (!a.act) return;
        if (a.g.visible) {
          a.act.step(still ? 6 : a.run, a.seen);          // they look up at you when you point at them
          for (const { m } of a.act.who) if (m.steps.length) m.position.y = a.high(m.position.x, m.position.z);
          if (a.live) a.live.step(still ? 6 : a.run, blow, still);
        }
        [n, f] = traces(a, n, f, still, born);
      });
      if (air) air.tick(T);
      word.forEach((l, i) => {
        const born = still ? 1 : pop((t - 0.05 - i * 0.07) / 0.9);
        const wide = still || l !== dot.landed ? 0 : gulp(t - came);
        l.m.position.set(l.x, l.y, (1 - born) * -0.4);
        l.m.scale.set(1 + wide, 1 - wide * 0.8, 1);
      });
      ground.tick(T);
      snow.tick(T);
      snow.air(p.wx, p.wy, 0, p.on);
      look(p.x * 0.018, pitch + p.y * 0.015);
    },

    over(ray) {
      const hit = ray.intersectObjects(all.map((a) => a.box), false)[0];
      if (hit) return { kind: "project", i: hit.object.userData.i };
      const l = ray.intersectObjects(pads, false)[0];
      return l && dot.has(word[l.object.userData.i]) ? { kind: "gate", i: l.object.userData.i } : null;
    }
  };
}
