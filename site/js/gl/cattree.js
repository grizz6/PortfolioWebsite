// A cat tree without an end: posts of rope with round seats, and here and there a little house. It is a screw: after LONG
// upwards it is the same again, so it can turn for ever. Every cat on it is of another kind, and two of them jump from seat
// to seat. Measured in units of its own, with the axis upright in the middle.
import * as THREE from "../vendor/three.module.min.js";
import { painted } from "./surface.js";
import { clowder } from "./cats.js";
const { sin, cos, PI, floor, abs } = Math, ROUND = PI * 2, clamp = (v) => Math.min(1, Math.max(0, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const mod = (a, n) => ((a % n) + n) % n;

const RISE = 1.95, STEP = ROUND / 5;     // from one seat to the next: how far up and how far round
const FAR = 2.15;                        // from the axis to the middle of a seat
const LOOK = 10, SEATS = 20;             // the wood is the same after this many seats, the cats after twice as many
const LONG = SEATS * RISE, SPIN = 0.17;  // how fast it turns
const LEAN = 0.27;                       // how far it leans towards you
export const WIDE = 8.4;                 // across, with its posts
const house = (i) => mod(i, 5) === 3;
// on each of the four walls of the page: the seats, the rope, the piping
const LOOKS = [["#c4203a", "#e6c094", "#f0a02c"], ["#f3cdbd", "#e6c094", "#f0a02c"], ["#8c1426", "#e6c094", "#f0a02c"], ["#f3cdbd", "#e6c094", "#b51d33"]];

// who is where: the seat, the kind, what it does and how large it is
const HOME = [
  [0, "ginger", "lounge", 0.57], [2, "siamese", "perch", 0.53], [3, "british", "lie", 0.5], [9, "persian", "lounge", 0.55],
  [11, "tuxedo", "perch", 0.55], [12, "calico", "lounge", 0.54], [18, "sphynx", "lie", 0.52], [19, "coon", "lounge", 0.6]
];
// these two have a few seats to themselves, up and down again
const JUMPERS = [["black", 4, 3, 0.53], ["russian", 14, 3, 0.53]];
const WAIT = 2.6, FLY = 0.75, EDGE = 0.75;

const seat = (i) => { const a = mod(i, 5) * STEP; return [sin(a) * FAR, i * RISE, cos(a) * FAR, a]; };

// shapes put together into one
function pile() {
  const all = [], M = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  return {
    add(g, x, y, z, rx = 0, ry = 0) { all.push([g, M.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, 0)), one).clone()]); },
    geo() {
      const place = [], normal = [], order = [], v = new THREE.Vector3(), r = new THREE.Matrix3();
      for (const [g, m] of all) {
        const from = place.length / 3, p = g.attributes.position, n = g.attributes.normal;
        r.getNormalMatrix(m);
        for (let i = 0; i < p.count; i++) {
          place.push(...v.fromBufferAttribute(p, i).applyMatrix4(m));
          normal.push(...v.fromBufferAttribute(n, i).applyMatrix3(r).normalize());
        }
        for (const i of g.index.array) order.push(from + i);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
      g.setIndex(order);
      return g;
    }
  };
}
// a cushion with a round edge
function cushion(r, h) {
  const p = [new THREE.Vector2(0, -h / 2)];
  for (let i = 0; i <= 10; i++) { const a = (i / 10 - 0.5) * PI; p.push(new THREE.Vector2(r - h / 2 + cos(a) * h / 2, sin(a) * h / 2)); }
  p.push(new THREE.Vector2(0, h / 2));
  return new THREE.LatheGeometry(p, 56);
}
const post = (r, h) => new THREE.CylinderGeometry(r, r, h, 40, 1, true);

function wood() {
  const plush = pile(), rope = pile(), piping = pile(), hole = pile(), long = LOOK * RISE;
  rope.add(post(0.62, long), 0, long / 2, 0);
  for (let i = 0; i < LOOK; i++) {
    const [x, y, z, a] = seat(i), out = (r) => [x + sin(a) * r, z + cos(a) * r];
    if (house(i)) {
      plush.add(new THREE.CylinderGeometry(1.42, 1.42, 1.9, 48, 1, true), x, y + 0.95, z);
      plush.add(cushion(1.5, 0.3), x, y + 1.95, z);
      plush.add(cushion(1.5, 0.26), x, y, z);
      const [hx, hz] = out(1.44), [px, pz] = out(1.43);
      hole.add(new THREE.CircleGeometry(0.86, 40), hx, y + 0.98, hz, 0, a);
      piping.add(new THREE.TorusGeometry(0.88, 0.09, 12, 48), px, y + 0.98, pz, 0, a);
    } else {
      plush.add(cushion(1.62, 0.42), x, y - 0.2, z);
      piping.add(new THREE.TorusGeometry(1.56, 0.05, 8, 56), x, y - 0.2, z, PI / 2);
    }
    if (i % 2 === 0) rope.add(post(0.17, RISE * 5 - 0.3), sin(a + 0.52) * (FAR + 0.95), y - RISE * 2.5, cos(a + 0.52) * (FAR + 0.95));
  }
  const paint = [
    painted("#ffffff", { roughness: 1, paint: "float s=vn(p*31.),t=vn(p*7.);h=s*.006+t*.02;c*=.94+.1*t+.03*s;" }),
    painted("#ffffff", { roughness: 0.95, paint: "float s=abs(sin(p.y*34.+vn(p*4.)*.6));h=s*.03;c*=.7+.32*s+(vn(p*31.)-.5)*.2;" }),
    new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: "#2a0a12", roughness: 1 })
  ];
  const group = new THREE.Group();
  [plush, rope, piping, hole].forEach((p, k) => {
    const g = p.geo();
    for (let f = 0; f < 3; f++) {
      const m = new THREE.Mesh(g, paint[k]);
      m.position.y = (f - 1) * long;
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
  });
  return { group, paint, long };
}

export function cattree({ shells, fine }) {
  const cats = clowder({ shells, fine }), tree = wood(), group = new THREE.Group(), turn = new THREE.Group(), sitting = [], jumping = [];
  for (const [i, kind, clip, size] of HOME) {
    const [x, y, z, a] = seat(i), inside = house(i), side = clip === "lounge", out = inside ? 0.72 : side ? 0 : 0.55;
    /* a round one sinks into its cushion less than its bones do */
    const p = cats.add({ kind, clip, size, x: x + sin(a) * out, z: z + cos(a) * out, turn: side ? a + (i % 2 ? PI : 0) : a - PI / 2, t: i * 1.3, high: y + (inside ? 0.12 : 0) + ({ ginger: 0.13, persian: 0.08, british: 0.06 }[kind] || 0) });
    sitting.push(p);
  }
  JUMPERS.forEach(([kind, from, steps, size], n) => jumping.push(cats.add({ kind, size, from, steps, late: n * 1.7, turn: 0 })));
  cats.build();
  turn.add(tree.group, cats);
  group.add(turn);

  const spot = (i) => { const s = seat(i), on = house(i) ? 2.1 : 0, r = FAR + EDGE * (on ? 0.3 : 1); return [r, s[1] + on, i * STEP]; };
  const jump = (p, time) => {
    const beat = WAIT + FLY, u = (time + p.late) / beat, n = floor(u), v = (u - n) * beat, at = (k) => { const m = mod(k, p.steps * 2); return p.from + (m > p.steps ? p.steps * 2 - m : m); };
    const a = spot(at(n)), b = spot(at(n + 1)), k = clamp((v - WAIT) / FLY), way = Math.sign(b[2] - a[2]), angle = a[2] + (b[2] - a[2]) * k, r = a[0] + (b[0] - a[0]) * k;
    p.x = sin(angle) * r;
    p.z = cos(angle) * r;
    p.high = a[1] + (b[1] - a[1]) * k + sin(PI * k) * (way > 0 ? 0.8 : 0.45);
    /* it looks out over the edge, and turns to where it will jump just before it does */
    const want = v > WAIT - 0.7 ? angle + (way > 0 ? 0 : PI) : angle - PI / 2, d = mod(want - p.turn + PI, ROUND) - PI;
    p.turn += d * (v > WAIT - 0.7 ? 0.2 : 0.08);
    p.play(v >= WAIT ? "leap" : "sit", v >= WAIT ? 0.12 : 0.3);
  };

  const see = new THREE.Vector3();
  let spin = 0, time = 0;
  return {
    group,
    reach: 9,                            // how far up and down you can see
    // the colours for one of the four walls
    dress(i) { LOOKS[i].forEach((c, k) => tree.paint[k].color.set(c)); },
    // look: a point of the scene that the cats look at, or null
    tick(dt, look) {
      spin += dt * SPIN;
      time += dt;
      const down = spin * RISE / STEP;
      group.rotation.x = LEAN;
      turn.rotation.y = -spin;
      tree.group.position.y = -mod(down, tree.long);
      group.updateMatrixWorld(true);
      if (look) turn.worldToLocal(see.copy(look));
      const e = 1 - Math.exp(-dt * 4);
      for (const p of jumping) jump(p, time);
      for (const p of cats.cats) {
        p.y = mod(p.high - down + LONG / 2, LONG) - LONG / 2;
        p.far = abs(p.y) > this.reach;
        if (p.far) continue;
        if (look && p.clip !== "leap") cats.aim(p, see.x, see.y, see.z, e, 0.85);
        else { p.yaw += (0.5 * sin(p.t * 0.4 + p.x) - p.yaw) * e; p.nod += (0.12 * sin(p.t * 0.3) - p.nod) * e; }
      }
      cats.tick(dt);
    }
  };
}
