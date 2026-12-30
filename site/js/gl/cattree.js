// A cat tree without an end: posts of rope with round seats, and here and there a little house. It is a screw: after LONG
// upwards it is the same again, so it can turn for ever. Every cat on it is of another kind and does as it likes: it sleeps,
// sits, stretches, meows, or jumps to a seat nearby. Measured in units of its own, with the axis upright in the middle.
import * as THREE from "../vendor/three.module.min.js";
import { painted } from "./surface.js";
import { LOW, clowder } from "./cats.js";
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

// who starts where: the seat, the kind and how large it is. The houses, seats 3, 8, 13 and 18, part the others in groups of
// four, and nobody jumps past a house; those that live in one only look out
const HOME = [
  [0, "ginger", 0.57], [2, "siamese", 0.53], [3, "british", 0.5], [4, "black", 0.53], [6, "coon", 0.6],
  [9, "persian", 0.55], [12, "calico", 0.54], [14, "russian", 0.53], [17, "tuxedo", 0.55], [18, "sphynx", 0.52]
];
const SINKS = { ginger: 0.13, persian: 0.08, british: 0.06 };       // a round one sinks into its cushion less than its bones do
const FLY = 0.75, EDGE = 0.75, SAY = 1.5;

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

// how much light gets to a place on the rope: less close to a cushion, of which only the nearest three count
const BESIDE = `float k=floor(p.y/${RISE.toFixed(2)}+.5); for(float j=-1.;j<2.;j++){ float a=mod(k+j,5.)*${STEP.toFixed(5)}; vec2 d=vec2(length(p.xz-${FAR.toFixed(2)}*vec2(sin(a),cos(a)))-1.6,abs(p.y-(k+j)*${RISE.toFixed(2)}+.2)-.2); near*=1.-.6*exp(-length(max(d,0.))/.24); }`;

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
    painted("#ffffff", { roughness: 1, paint: `float s=vn(p*31.),t=vn(p*7.);h=s*.006+t*.02;c*=.94+.1*t+.03*s;
      /* its fine hairs catch the light at the edges, and it is darker close to the trunk */
      float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition))); c=mix(c,c*1.3+.05,rim*rim*rim); near=1.-.55*exp(-max(0.,length(p.xz)-.62)/.34);` }),
    painted("#ffffff", { roughness: 0.95, paint: "/* seen from too far for its turns it is smooth */ float s=mix(abs(sin(p.y*34.+vn(p*4.)*.6)),.64,smoothstep(.16,.42,fwidth(p.y)*10.8));h=s*.03;c*=.7+.32*s+(vn(p*31.)-.5)*.2;" + BESIDE }),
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

const some = (a, b) => a + Math.random() * (b - a), one = (list) => list[Math.floor(Math.random() * list.length)];
// how each of them lies or sits on a round seat: how far from the middle, and whether it looks outward or along
const WAYS = { perch: [0.55, true], doze: [0.45, true], lounge: [0, false], curl: [0, false], stretch: [0, false], crouch: [EDGE, false], lie: [0.72, true] };

export function cattree({ shells, fine }) {
  const cats = clowder({ shells, fine }), tree = wood(), group = new THREE.Group(), turn = new THREE.Group(), taken = new Set();
  // what it does next, and for how long
  const start = (p, act, long) => Object.assign(p, { act, since: 0, long });
  const rest = (p) => { p.play(p.inside ? "lie" : one(["perch", "lounge"]), 0.6); start(p, "rest", some(1.6, 5)); };
  const sleep = (p) => { p.play(p.inside ? "doze" : one(["curl", "curl", "doze"]), 0.9); start(p, "sleep", some(7, 15)); };
  const meow = (p) => { start(p, "meow", SAY); };
  const stretch = (p) => { p.play("stretch", 0.5); start(p, "stretch", 3.3); };
  // to a seat next to its own, if there is one and nobody is on it
  const leave = (p) => {
    const to = [1, -1].map((d) => p.seat + d).filter((i) => !house(i) && !taken.has(mod(i, SEATS)));
    if (!to.length) return false;
    p.next = one(to);
    taken.add(mod(p.next, SEATS));
    p.play("crouch", 0.35);
    start(p, "ready", 0.75);
    return true;
  };
  const think = (p) => {
    const u = Math.random();
    if (p.act === "sleep" && !p.inside) stretch(p);
    else if (!p.inside && u < 0.36 && leave(p)) return;
    else if (u < 0.6) meow(p);
    else if (u < 0.8) sleep(p);
    else rest(p);
  };
  HOME.forEach(([i, kind, size], n) => {
    const inside = house(i), clip = inside ? "lie" : n % 2 ? "perch" : "lounge", p = cats.add({ kind, clip, size, t: n * 1.3, seat: i, inside, mouth: new THREE.Vector3() }), a = i * STEP;
    taken.add(i);
    p.way = Math.random() < 0.5 ? 1 : -1;
    p.r = FAR + WAYS[clip][0];
    p.turn = a - (WAYS[clip][1] ? PI / 2 : p.way < 0 ? PI : 0);
    start(p, "rest", some(0.4, 4));
    if (n % 3 === 0) { p.play(inside ? "doze" : "curl"); p.mix = 0; p.shut = 1; start(p, "sleep", some(3, 10)); }
  });
  cats.build();
  turn.add(tree.group, cats);
  group.add(turn);

  const live = (p, dt) => {
    p.since += dt;
    if (p.act === "ready" && p.since >= p.long) { p.play("leap", 0.12); start(p, "jump", FLY); }
    else if (p.act === "jump" && p.since >= FLY) {
      taken.delete(mod(p.seat, SEATS));
      p.seat = p.next;
      p.r = FAR + EDGE;
      p.play("lounge", 0.35);
      start(p, "rest", some(1.2, 3.5));
    } else if (p.since >= p.long) think(p);

    const jumps = p.act === "ready" || p.act === "jump", up = jumps && p.next > p.seat;
    if (jumps) p.way = up ? 1 : -1;
    const [out, outward] = WAYS[p.clip] || WAYS.crouch, k = p.act === "jump" ? clamp(p.since / FLY) : 0, a = (p.seat + (jumps ? (p.next - p.seat) * k : 0)) * STEP;
    if (p.act !== "jump") p.r += (FAR + out - p.r) * (1 - Math.exp(-dt * 5));
    p.x = sin(a) * p.r;
    p.z = cos(a) * p.r;
    p.high = p.seat * RISE + (p.inside ? 0.12 : 0) + (SINKS[p.kind] || 0) + (jumps ? (p.next - p.seat) * RISE * k + sin(PI * k) * (up ? 0.8 : 0.45) : 0);
    /* one that sleeps in a ring shows its face, the others lie the way they came; before a jump it wriggles */
    const want = p.clip === "curl" ? a + 0.4 : outward ? a - PI / 2 : p.way > 0 ? a : a + PI, d = mod(want - p.turn + PI, ROUND) - PI;
    p.turn += d * (1 - Math.exp(-dt * (jumps ? 9 : 4))) + (p.act === "ready" && p.since > 0.3 ? dt * 3 * sin(p.since * 34) : 0);
    p.shut += ((p.act === "sleep" ? 1 : p.act === "stretch" ? 0.85 : p.say * 0.45) - p.shut) * (1 - Math.exp(-dt * 5));
    p.say = p.act === "meow" ? smooth(p.since / 0.22) * smooth((SAY - 0.25 - p.since) / 0.4) : 0;
  };

  const see = new THREE.Vector3(), at = new THREE.Vector3();
  let spin = 0;
  return {
    group, cats: cats.cats,
    reach: 9,                            // how far up and down you can see
    // the colours for one of the four walls
    dress(i) { LOOKS[i].forEach((c, k) => tree.paint[k].color.set(c)); },
    // wakes one of them, and it answers
    call(i) { const p = cats.cats[i]; if (p.act !== "jump" && p.act !== "ready") { if (p.act === "sleep") p.play(p.inside ? "lie" : "lounge", 0.6); meow(p); } },
    // the nearest cat on this side of the tree that a ray meets, or -1
    hit(ray) {
      let best = -1, near = Infinity;
      const scale = turn.getWorldScale(see).x, axis = group.position.z;
      cats.cats.forEach((p, i) => {
        if (p.far) return;
        turn.localToWorld(at.set(p.x, p.y + 1.25 * p.size, p.z));
        const far = at.distanceTo(ray.origin);
        if (at.z > axis && far < near && ray.distanceToPoint(at) < 1.7 * p.size * scale) { best = i; near = far; }
      });
      return best;
    },
    // look: a point of the scene that the cats look at, or null
    tick(dt, look) {
      spin += dt * SPIN;
      const down = spin * RISE / STEP;
      group.rotation.x = LEAN;
      turn.rotation.y = -spin;
      tree.group.position.y = -mod(down, tree.long);
      group.updateMatrixWorld(true);
      if (look) turn.worldToLocal(see.copy(look));
      const e = 1 - Math.exp(-dt * 4);
      for (const p of cats.cats) {
        live(p, dt);
        p.y = mod(p.high - down + LONG / 2, LONG) - LONG / 2;
        p.far = abs(p.y) > this.reach;
        if (p.far) continue;
        if (p.shut > 0.5) { p.yaw -= p.yaw * e; p.nod -= p.nod * e; }
        else if (look && p.act !== "jump") cats.aim(p, see.x, see.y, see.z, e, 0.85);
        else { p.yaw += (0.5 * sin(p.t * 0.4 + p.x) - p.yaw) * e; p.nod += (0.12 * sin(p.t * 0.3) - p.nod) * e; }
        if (p.say) p.nod += (0.42 - p.nod) * e * 2 * p.say;
        /* where its head is, in the scene, and how far to the right it faces */
        p.right = cos(p.turn - spin);
        const low = LOW.has(p.clip), f = (low ? 1.5 : 0.5) * p.size;
        p.mouth.copy(turn.localToWorld(at.set(p.x + cos(p.turn) * f, p.y + (low ? 1.7 : 2.9) * p.size, p.z - sin(p.turn) * f)));
      }
      cats.tick(dt);
    }
  };
}
