// Projects: a neighbourhood, and in it a room for each project, open at the front, with people busy with what it is about. It
// has the time of day, the season and the weather of Washington DC, as js/sky.js finds them. Click them to open it. There can be any number of projects: they are spread evenly over the screen first,
// all of the same size, and then put where the ground lies behind those places.
import * as THREE from "../vendor/three.module.min.js";
import { studio, sun, soft } from "../gl/light.js";
import { acts, room } from "../gl/acts.js";
import { alive } from "../gl/alive.js";
import { forge, plates, setLines } from "../gl/letters.js";
import { gulp, within } from "../gl/marble.js";
import { crowd } from "../gl/people.js";
import { ROOM } from "../gl/rooms.js";
import { town } from "../gl/town.js";
import { lamps } from "../gl/lamps.js";
import { drift, feel, mood } from "../gl/mood.js";
import { look, outside } from "../sky.js";
import { wind } from "../gl/weather.js";
import { SETTLED, root } from "../state.js";
import { ease, pop } from "../util.js";

const FOV = 22, WINE = new THREE.Color("#5e0917"), CREAM = new THREE.Color("#ffeadb");
const WIDE = 2.9, HIGH = 2.05, STEP = 0.104;       // about how much room a room takes, in metres, and how high its floor is
const TURN = 0.24;                       // you look at every room a little from the right
// How it is seen on a screen that is wide and on one that is tall. In widths of a project: it reaches `over` its middle,
// and its name stands `under` that. Every second one stands `jog` of a row lower.
const LOOK = { wide: { pitch: 0.36, over: 0.44, under: 0.475, jog: 0.24 }, tall: { pitch: 0.42, over: 0.45, under: 0.485, jog: 0.5 } }, FILL = 0.95;

// the corners of a room: of its floor, and the upper ends of its walls
const { left, right, back, front, high } = ROOM;
const L = left - 0.08, R = right + 0.04, F = front + 0.04, RIM = [[L, -STEP, back], [R, -STEP, back], [L, -STEP, F], [R, -STEP, F], [L, high, back], [R, high, back], [L, high, F]].map((p) => new THREE.Vector3(...p));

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
export default function* projects(renderer, list, people) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  let sky = outside(), looked = -1e9, was = "", reaches = [50, 100];         // when it last looked out of the window, and how far one can see
  const air = feel(mood(), sky), next = feel(mood(), sky), haze = new THREE.Color();
  scene.background = haze;
  scene.fog = new THREE.Fog("#ffffff", 50, 100);
  scene.environment = studio(renderer, "#ab8b89", [["#fff6f0", 2.4, 9, 6, 6, 9, 6], ["#fffaf8", 0.9, 12, 12, 0, 12, 0]]);
  yield;
  const key = sun(2.5, [4.5, 7.5, 8], 14), around = yield* town(sky), glow = new THREE.HemisphereLight("#ffffff", "#3a2c30", 0);
  scene.add(around, key, key.target, glow);

  /* the heading, and the ball that comes out of one of its letters */
  yield* forge(["Projects"], { depth: 0.14 });
  const title = new THREE.Group(), print = new THREE.MeshPhysicalMaterial({ color: WINE, roughness: 0.75, clearcoat: 0.12, clearcoatRoughness: 0.5, specularIntensity: 0.3, fog: false }), word = setLines(["Projects"], print, { depth: 0.14, track: -0.045 });
  const dot = within(word, 0.1), pads = plates(word, { group: title });
  word.forEach((l) => { title.add(l.m); l.m.castShadow = false; });
  scene.add(title);

  const unseen = new THREE.MeshBasicMaterial({ visible: false }), reach = new THREE.BoxGeometry(right - left, high, front - back).translate((left + right) / 2, high / 2, (front + back) / 2);
  const all = [];
  for (const [i, p] of list.entries()) {
    yield;
    const g = new THREE.Group(), box = new THREE.Mesh(reach, unseen);
    box.userData.i = i;
    g.add(box, room(p.act));
    scene.add(g);
    all.push({ g, box, act: null, live: null, up: 0, seen: 0, run: i * 1.9, pace: 1, size: 1 });
  }

  const page = document.getElementById("projects"), bar = [...document.querySelectorAll("header .brand, header .links")], heading = page.querySelector("h2"), names = [...page.querySelectorAll("button")];
  const up = new THREE.Vector3(0, 1, 0), eye = new THREE.Vector3(), ray = new THREE.Vector3(), spot = new THREE.Vector3();
  let far = 40, pitch = 0.3, shown = sky.dark ? 1 : 0, over = -1, now = 0, since = 0, came = Infinity;

  // the camera goes round the middle of the page
  function turn(yaw, up) {
    cam.position.set(Math.sin(yaw) * Math.cos(up) * far, 1 + Math.sin(up) * far, Math.cos(yaw) * Math.cos(up) * far);
    cam.lookAt(0, 1, 0);
  }

  // k, 0 to 1: how much of the way it goes from the sky you see to the one there is
  function shine(k) {
    drift(air, next, k);
    haze.copy(air.haze);
    scene.fog.color.copy(haze);
    scene.fog.near = reaches[0] * (1 - 0.24 * air.thick);
    scene.fog.far = reaches[1] * (1 - 0.1 * air.thick);
    key.color.copy(air.sun);
    key.intensity = air.power;
    key.position.copy(air.way);
    key.shadow.intensity = air.hard;
    glow.color.copy(air.sky);
    glow.intensity = air.glow;
    scene.environmentIntensity = air.panels;
    lamps.value = air.lamps;
    around.weather(sky, air, k);
    shown += ((sky.dark ? 1 : 0) - shown) * k;
    print.color.copy(WINE).lerp(CREAM, shown);
    print.emissive.copy(CREAM);
    print.emissiveIntensity = 0.74 * shown;
  }
  // The clock goes on while you are here, and the weather changes. The words and the bar of the browser follow, see js/pages.js.
  function see(k) {
    const t = performance.now();
    if (k === 1 || t - looked > 3000) {
      looked = t;
      look();
      feel(next, (sky = outside()));
    }
    shine(k);
    const is = haze.getHexString() + sky.dark;
    if (is !== was) { was = is; root.dispatchEvent(new Event("sky")); }
  }

  function* bring(data) {
    const make = acts(crowd(data)), stir = alive();
    for (const [i, a] of all.entries()) {
      yield;
      const act = yield* make(list[i].act);
      if ((a.live = stir(list[i].act))) a.g.add(a.live.g);
      a.g.add(act.g);
      a.act = act;
    }
  }
  if (people) yield* bring(people);
  yield;

  return {
    scene, cam, ball: dot, slow: true, full: !!people,
    // the people have come: they turn up in their rooms, one after the other
    * arrive(data) { yield* bring(data); since = now; },
    get edge() { return "#" + haze.getHexString(); },         // the colour at the top of the screen
    get light() { return sky.dark; },    // whether words on it have to be light

    * fit(tall) {
      const W = window.innerWidth, H = window.innerHeight, tan = Math.tan(FOV * Math.PI / 360), o = tall ? LOOK.tall : LOOK.wide, hidden = page.hidden, css = getComputedStyle(heading);
      page.hidden = false;               // to measure its words
      const px = parseFloat(css.fontSize), line = parseFloat(css.lineHeight), start = heading.offsetLeft, top = heading.offsetTop, name = names[0].offsetHeight, widths = names.map((b) => b.offsetWidth), long = Math.max(...widths), foot = parseFloat(getComputedStyle(page).getPropertyValue("--foot-room"));
      const { d, at } = spread(list.length, { left: start / 2, right: W - start / 2, top: top + line + (tall ? 14 : 20), bottom: H - foot }, o, name, long);
      names.forEach((b, i) => { b.style.left = at[i][0].toFixed(1) + "px"; b.style.top = (at[i][1] + d * o.under).toFixed(1) + "px"; b.style.setProperty("--wide", d.toFixed(1) + "px"); });
      page.hidden = hidden;

      /* in the middle they have their own size; nearer ones are made smaller, and those farther away larger */
      pitch = o.pitch;
      far = 2 * WIDE / d * H / (2 * tan);
      turn(0, pitch);
      eye.copy(cam.position);
      cam.updateMatrixWorld();
      // what is seen at a pixel, and the pixel at which something is seen
      const through = (x, y) => ray.set((x * 2 - W) / H * tan, (1 - y * 2 / H) * tan, -1).applyQuaternion(cam.quaternion);
      const seen = (p) => { spot.copy(p).applyMatrix4(cam.matrixWorldInverse); return [W / 2 - spot.x / spot.z / tan * H / 2, H / 2 + spot.y / spot.z / tan * H / 2]; };
      const on = (x, y) => { through(x, y); return new THREE.Vector3().copy(eye).addScaledVector(ray, eye.y / -Math.min(ray.y, -0.03)); };      // the ground there
      let wide = 0, deepest = far;
      const rooms = all.map((a, i) => {
        let [x, y] = at[i], size = 1, box;
        for (let n = 0, s = far; n < 24; n++) {      // the way along the ray at which it stands on the ground
          through(x, y);
          a.size = s / far * size;
          a.g.position.copy(eye).addScaledVector(ray, s);
          a.g.position.y -= HIGH / 2 * a.size;
          s += (a.g.position.y - STEP * a.size) / -ray.y * 0.9;
          if (n % 8 !== 7) continue;
          a.g.rotation.y = Math.atan2(eye.x - a.g.position.x, eye.z - a.g.position.z) - TURN;
          const pts = RIM.map((q) => seen(spot.copy(q).applyEuler(a.g.rotation).multiplyScalar(a.size).add(a.g.position)));       // what you see of it is a little off: put that right
          const l = Math.min(...pts.map((p) => p[0])), r = Math.max(...pts.map((p) => p[0])), t = Math.min(...pts.map((p) => p[1])), b = Math.max(...pts.map((p) => p[1]));
          x += at[i][0] - (l + r) / 2;
          y += at[i][1] - (t + b) / 2;
          size *= d / (r - l);
          box = [l, t, r, b, list[i].act === "home" ? -1e9 : Math.min(pts[0][1], pts[1][1])];
        }
        deepest = Math.max(deepest, eye.distanceTo(a.g.position));
        wide = Math.max(wide, Math.abs(a.g.position.x), Math.abs(a.g.position.z) * 0.9);
        return box;
      });
      wide += 5;
      Object.assign(key.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: -60, far: 90 });
      key.shadow.camera.updateProjectionMatrix();
      soft(key, 0.05);

      /* the neighbourhood fills what is left: nothing stands in front of a room, or behind words */
      const air = 7, menu = [[0, 0, W, 16], ...bar.map((e) => e.getBoundingClientRect()).map((r) => [r.left - 12, 0, r.right + 12, r.bottom])], words = [
        [start - 10, top, start + px * 5 + 10, top + line],
        ...(tall ? [[0, 0, W, top]] : menu), [0, H - foot - 6, start + 110, H],
        ...at.map(([x, y], i) => [x - widths[i] / 2, y + d * o.under, x + widths[i] / 2, y + d * o.under + name * 1.9])
      ];
      const high = Math.min(...rooms.map((r) => r[1]));
      yield;
      yield* around.fit({
        W, H, tall, top: tall ? top + line : Math.max(70, high * 0.36), size: 2, road: tall ? 0 : high - H * 0.045, path: H - (tall ? 26 : foot * 0.95),
        on, rooms: all.map((a) => ({ p: a.g.position, k: a.size, turn: a.g.rotation.y })),
        px: (p) => { spot.copy(p).applyMatrix4(cam.matrixWorldInverse); return H / 2 / tan / -spot.z; },
        clear: (p, r) => all.every((a) => {
          spot.copy(p).sub(a.g.position).applyAxisAngle(up, -a.g.rotation.y).divideScalar(a.size);
          const m = r / a.size;
          return spot.x < left - m || spot.x > right + m || spot.z < back - m || spot.z > front + m;
        }),
        free: (x, y, w, h, base) => words.every(([l, t, r, b]) => x + w < l - air || x > r + air || y + h < t - air || y > b + air) && rooms.every(([l, t, r, b, behind]) => base < behind - 4 || x + w < l - air || x > r + air || y > b + air || y + h < t)
      });
      reaches = [deepest * 1.02, Math.min(deepest + far * (tall ? 0.75 : 1), on(W / 2, H * 0.03).distanceTo(eye))];       // the top of the screen is all haze
      see(1);

      /* the heading faces you where the page has it */
      const deep = far * 0.8, unit = 2 * deep * tan / H;
      title.scale.setScalar(px * unit);
      title.quaternion.copy(cam.quaternion);
      title.position.set((start - W / 2) * unit, (H / 2 - top - line / 2 - px * 0.363) * unit, -deep).applyQuaternion(cam.quaternion).add(eye);
    },

    enter(i, settled) {
      came = settled ? SETTLED : Infinity;
      since = 0;
      dot.sink();
      all.forEach((a) => { a.up = a.seen = 0; });
      this.hover(null);
      see(1);
    },
    // where the ink comes from when you leave: out of the room you open, or out of a letter
    pour(project, letter) { if (project >= 0) dot.from(all[project].g, 0.05, 0.95, 0.3, 0.13); else dot.pick(letter); },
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
      all.forEach((a, i) => {
        const turn = 0.08 + i * 0.08, born = still ? 1 : pop((t - turn) / 0.95), late = still || !since ? 1 : pop((t - since - turn) / 0.95), pace = over < 0 || i === over ? 1 : 0.2;
        a.g.visible = born > 0;
        a.up += ((i === over ? 1 : 0) - a.up) * ease(dt, 8, still);
        a.seen += ((i === over ? 1 : 0) - a.seen) * ease(dt, 4, still);
        a.pace += (pace - a.pace) * ease(dt, 5, still);
        a.run += dt * a.pace;
        a.g.scale.setScalar(a.size * (1 + a.up * 0.05) * Math.max(0.001, born));
        a.box.scale.setScalar(1 / (1 + a.up * 0.05));      // what you point at stays about where it was, or it would slip away and come back
        if (!a.act || !a.g.visible) return;
        a.act.g.visible = late > 0;
        a.act.g.scale.setScalar(Math.max(0.001, late));
        if (a.live) a.live.g.visible = late > 0.9;
        a.act.step(still ? 6 : a.run, a.seen);             // they look up at you when you point at them
        if (a.live) a.live.step(still ? 6 : a.run, blow, still);
      });
      word.forEach((l, i) => {
        const born = still ? 1 : pop((t - 0.05 - i * 0.07) / 0.9), wide = still || l !== dot.landed ? 0 : gulp(t - came);
        l.m.position.set(l.x, l.y, (1 - born) * -0.4);
        l.m.scale.set(1 + wide, 1 - wide * 0.8, 1);
      });
      around.tick(T, blow * (0.3 + 1.1 * sky.wind) + 0.25 * sky.wind, still);
      see(still ? 1 : ease(dt, 0.9));
      turn(p.x * 0.018, pitch + p.y * 0.015);
    },

    over(ray) {
      const hit = ray.intersectObjects(all.map((a) => a.box), false)[0];
      if (hit) return { kind: "project", i: hit.object.userData.i };
      const l = ray.intersectObjects(pads, false)[0];
      return l && dot.has(word[l.object.userData.i]) ? { kind: "gate", i: l.object.userData.i } : null;
    }
  };
}
