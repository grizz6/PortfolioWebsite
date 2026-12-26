// What moves by itself around the people on Projects: letters that fly off, the turning lamp, smoke and a fire, loose
// pages. Where everything is depends on the time alone, so the clock may jump. In metres, in the space of the act in
// js/gl/acts.js, whose furniture this belongs to.
import * as THREE from "../vendor/three.module.min.js";
import { indoors } from "./lamps.js";
import { RUG } from "./rooms.js";
import { clamp, hash, lerp, smooth } from "../util.js";

const INK = "#1d0f12", CREAM = "#f4e8e0", BLUSH = "#e7ab9b", GOLD = "#e59a34", WINE = "#6d0c1b", PRINT = "#a08d88";
const TAU = Math.PI * 2;
// a slow number between -1 and 1 that does not seem to repeat
const sway = (t, k) => (Math.sin(t + k * 2.1) + Math.sin(t * 1.618 + k * 4.7) * 0.6) / 1.6;

/* paper */

// Sheets of paper, all in one body and in the material of the furniture: that costs one draw call and no new program.
// `sheet(i)` gives the pieces of a sheet: [colour, side, corners], a corner is [x, y, on the flap: 0 or 1]. Many corners
// are at the same spot, and each spot is worked out once.
function papers(n, sheet) {
  const all = Array.from({ length: n }, (_, i) => sheet(i)), count = all[0].length * 4, spots = [], known = {}, use = [], sides = [], colour = [], order = [], c = new THREE.Color();
  all.forEach((pieces, i) => pieces.forEach(([col, side, corners], k) => {
    const a = (i * pieces.length + k) * 4;
    c.set(col);
    for (const p of corners) {
      colour.push(c.r, c.g, c.b);
      if (!i) { use.push(known[p] ?? (known[p] = (spots.push(p) - 1) * 6)); sides.push(side); }
    }
    order.push(...(side > 0 ? [a, a + 1, a + 2, a, a + 2, a + 3] : [a, a + 2, a + 1, a, a + 3, a + 2]));
  }));
  const place = new Float32Array(n * count * 3), normal = new Float32Array(n * count * 3), now = new Float32Array(spots.length * 6), g = new THREE.BufferGeometry(), m4 = new THREE.Matrix4(), turn = new THREE.Euler();
  g.setAttribute("position", new THREE.BufferAttribute(place, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(order);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 1.4, emissive: BLUSH, emissiveIntensity: 0.05 }));       // paper lets some light through
  indoors(m.material);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  // Puts sheet i at x, y, z. `bend` rolls it up along the way `along`, `wave` lets the ends go opposite ways, and `open`
  // is how far the flap stands off; `hinge` is where that begins.
  m.put = (i, x, y, z, a, b, c, size, bend = 0, wave = 0, along = 0, open = 0, hinge = 0) => {
    const e = m4.makeRotationFromEuler(turn.set(a, b, c, "YXZ")).elements, ca = Math.cos(along), sa = Math.sin(along), co = Math.cos(open), so = Math.sin(open);
    for (let k = 0, o = 0; k < spots.length; k++, o += 6) {
      const p = spots[k], X = p[0], high = p[1], flap = p[2], down = flap ? hinge - high : 0, Y = flap ? hinge - down * co : high;
      const d = X * ca + Y * sa, Z = bend * d * d + wave * d * d * d - down * so, s = 2 * bend * d + 3 * wave * d * d;
      let nx = -s * ca, ny = -s * sa - (flap ? so : 0), nz = flap ? co : 1;
      const l = 1 / Math.hypot(nx, ny, nz);
      nx *= l; ny *= l; nz *= l;
      now[o] = x + (e[0] * X + e[4] * Y + e[8] * Z) * size;
      now[o + 1] = y + (e[1] * X + e[5] * Y + e[9] * Z) * size;
      now[o + 2] = z + (e[2] * X + e[6] * Y + e[10] * Z) * size;
      now[o + 3] = e[0] * nx + e[4] * ny + e[8] * nz;
      now[o + 4] = e[1] * nx + e[5] * ny + e[9] * nz;
      now[o + 5] = e[2] * nx + e[6] * ny + e[10] * nz;
    }
    for (let k = 0, o = i * count * 3; k < count; k++, o += 3) {
      const at = use[k], side = sides[k];
      for (let q = 0; q < 3; q++) { place[o + q] = now[at + q]; normal[o + q] = now[at + 3 + q] * side; }
    }
  };
  m.done = () => { g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
  return m;
}
// the pieces between these lines across and up, given in parts of the width and height
const grid = (w, h, xs, ys, side, colour) => ys.slice(1).flatMap((y, j) => xs.slice(1).map((x, i) => [colour(i, j), side, [[xs[i] * w, ys[j] * h, 0], [x * w, ys[j] * h, 0], [x * w, y * h, 0], [xs[i] * w, y * h, 0]]]));

const LETTER = [0.29, 0.19], PAGE = [0.225, 0.305];
// an address and a stamp on the one side, a flap with a seal on the other
function envelope(i) {
  const [w, h] = LETTER, base = i % 4 === 1 ? BLUSH : CREAM, line = i % 4 === 1 ? "#c07f70" : PRINT, tip = h * -0.14;
  const flap = [[-w / 2, h / 2, 1], [0, tip, 1], [0, tip, 1], [w / 2, h / 2, 1]], seal = [[-0.017, tip - 0.013, 1], [0, tip - 0.03, 1], [0.017, tip - 0.013, 1], [0, tip + 0.001, 1]];
  return [
    ...grid(w, h, [-0.5, -0.14, 0.16, 0.27, 0.44, 0.5], [-0.5, -0.26, -0.18, -0.06, 0.02, 0.1, 0.4, 0.5], 1, (x, y) => (x === 3 && y === 5 ? WINE : (y === 1 && x === 1) || (y === 3 && (x === 1 || x === 2)) ? line : base)),
    ...grid(w, h, [-0.5, -0.17, 0.17, 0.5], [-0.5, 0.5], -1, () => (i % 4 === 1 ? "#d39181" : "#dfcbc0")),
    [base, -1, flap], [i % 4 === 1 ? CREAM : BLUSH, 1, flap], [WINE, -1, seal], [WINE, 1, seal]
  ];
}
// it is a little darker than the walls it passes
function page(i) {
  const [w, h] = PAGE, gold = 4 + i % 3 * 2, white = "#f1dccf";
  return [1, -1].flatMap((side) => grid(w, h, [-0.5, -0.36, 0.08, 0.24, 0.36, 0.5], [-0.5, -0.38, -0.34, -0.25, -0.21, -0.12, -0.08, 0.01, 0.05, 0.14, 0.18, 0.28, 0.36, 0.5], side, (x, y) => {
    if (x < 1 || x > 3 || y % 2 === 0) return white;
    if (y === 11) return x === 1 ? WINE : white;
    return y === gold - 1 && side > 0 ? GOLD : hash(y, i + side) * 3 + 0.6 > x ? PRINT : white;
  }));
}

/* light and smoke */

// Soft shapes, n of them in one draw call: a glow, a pane, a beam, a puff of smoke and rings. They are laid over the picture
// like a film of colour, because light that is only added cannot be seen on a bright floor. With `on` they show only on what stands in
// front of them: light that falls on people. The number of a kind may have a part after the point, up to 0.95: which puff it
// is, or how softly a beam begins.
const GLOW = 0, PANE = 1, BEAM = 2, SMOKE = 3, RINGS = 4;
function soft(n, on) {
  const g = new THREE.BufferGeometry(), place = new Float32Array(n * 12), own = new Float32Array(n * 16), tint = new Float32Array(n * 16), order = [], uT = { value: 0 }, c = new THREE.Color();
  for (let i = 0; i < n; i++) order.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  g.setAttribute("position", new THREE.BufferAttribute(place, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("own", new THREE.BufferAttribute(own, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("tint", new THREE.BufferAttribute(tint, 4).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(order);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthFunc: on ? THREE.GreaterDepth : THREE.LessEqualDepth, side: THREE.DoubleSide, uniforms: { uT },
    vertexShader: `attribute vec4 own,tint; varying vec4 vTint,vOwn;
      void main(){
        vTint=tint; vOwn=own;
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        vec4 near=projectionMatrix*vec4(v.xyz*(1.-(own.z>3.&&own.z<4.?0.:own.w)/length(v.xyz)),1.);       // a little nearer, so that the ground does not cut it
        gl_Position.z=near.z/near.w*gl_Position.w;
      }`,
    fragmentShader: `uniform float uT; varying vec4 vTint,vOwn;
      float dice(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(dice(i),dice(i+vec3(1,0,0)),f.x),mix(dice(i+vec3(0,1,0)),dice(i+vec3(1,1,0)),f.x),f.y),mix(mix(dice(i+vec3(0,0,1)),dice(i+vec3(1,0,1)),f.x),mix(dice(i+vec3(0,1,1)),dice(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float fb(vec3 p){return vn(p)*.55+vn(p*2.03+7.1)*.29+vn(p*4.1+3.7)*.16;}
      void main(){
        vec2 q=vOwn.xy; float kind=floor(vOwn.z),own=fract(vOwn.z),seed=own*40.,r=length(q),a=vTint.a; vec3 c=vTint.rgb;
        if(kind<.5){ a*=pow(max(1.-r*r,0.),2.); }
        else if(kind>3.5){                                                           // three rings: a thin line, and a little colour behind it
          float f=0.,px=fwidth(r);
          for(int i=0;i<3;i++){ float at=fract(uT*.12+seed+float(i)/3.); f+=(1.-smoothstep(.4,1.4,abs(r-at)/px)+.22*smoothstep(at-.2,at,r)*step(r,at))*pow(1.-at,1.3)*smoothstep(.06,.35,at); }
          a*=f;
        }
        else if(kind>2.5){
          vec3 p=vec3(q*1.25+seed,uT*.22+seed);
          float n=fb(p),up=fb(p+vec3(-.34,.4,.2)),d=1.-r-(n-.36)*mix(.5,1.6,vOwn.w);
          a*=smoothstep(0.,.55,d);
          c*=.86+.34*clamp(.5+(n-up)*1.9+dot(q,vec2(-.34,.4)),0.,1.);              // brighter to the left and above, where the sun is
        }
        else if(kind>1.5){ float s=q.y*.5+.5,w=mix(.1,1.,s); a*=exp(-3.5*q.x*q.x/(w*w))*pow(1.-s,1.4)*smoothstep(0.,own,s); }
        gl_FragColor=vec4(c,a);
      }`
  }));
  m.frustumCulled = false;
  m.renderOrder = 2;
  // Shape i: from the middle x, y, z it reaches ax, ay, az to its right and bx, by, bz to its top; `lift` brings it nearer to you.
  const corner = (i, k, u, v, w, lift, x, y, z) => {
    place[i * 12 + k * 3] = x; place[i * 12 + k * 3 + 1] = y; place[i * 12 + k * 3 + 2] = z;
    own[i * 16 + k * 4] = u; own[i * 16 + k * 4 + 1] = v; own[i * 16 + k * 4 + 2] = w + 0.02; own[i * 16 + k * 4 + 3] = lift;
  };
  m.put = (i, kind, x, y, z, ax, ay, az, bx, by, bz, lift = 0) => {
    corner(i, 0, -1, -1, kind, lift, x - ax - bx, y - ay - by, z - az - bz);
    corner(i, 1, 1, -1, kind, lift, x + ax - bx, y + ay - by, z + az - bz);
    corner(i, 2, 1, 1, kind, lift, x + ax + bx, y + ay + by, z + az + bz);
    corner(i, 3, -1, 1, kind, lift, x - ax + bx, y - ay + by, z - az + bz);
  };
  // turned to you, who look down a little
  m.face = (i, kind, x, y, z, w, h, lift = 0) => m.put(i, kind, x, y, z, w, 0, 0, 0, h * 0.94, h * -0.34, lift);
  m.dye = (i, k, r, g, b, a) => { const o = i * 16 + k * 4; tint[o] = r; tint[o + 1] = g; tint[o + 2] = b; tint[o + 3] = a; };
  m.tint = (i, col, a = 0) => { c.set(col).convertLinearToSRGB(); for (let k = 0; k < 4; k++) m.dye(i, k, c.r, c.g, c.b, a); };
  m.fade = (i, a) => { for (let k = 0; k < 4; k++) tint[i * 16 + k * 4 + 3] = a; };
  m.done = (t) => { uT.value = t; g.attributes.position.needsUpdate = g.attributes.own.needsUpdate = g.attributes.tint.needsUpdate = true; };
  return m;
}

/* what each act has */

// a place on a smooth line through the points of `way`, u from 0 to 1
function along(way, u, k) {
  const n = way.length - 1, at = clamp(u) * n, i = Math.min(n - 1, Math.floor(at)), f = at - i, p = way[Math.max(0, i - 1)][k], a = way[i][k], b = way[i + 1][k], q = way[Math.min(n, i + 2)][k];
  return a + 0.5 * f * (b - p + f * (2 * p - 5 * a + 4 * b - q + f * (3 * (a - b) + q - p)));
}

const ALIVE = {
  // what they say goes out over the rug in rings
  callers() {
    const m = soft(1);
    m.tint(0, WINE, 0.6);
    m.put(0, RINGS, 0.05, 0.022, RUG, 0.8, 0, 0, 0, 0, -0.8, 0.05);
    return { parts: [m], step: m.done };
  },
  // letters come out of the crate one after the other, turn over and go off with the wind
  mail() {
    const N = 8, LIFE = 8.4, m = papers(N, envelope), c = Math.cos(0.15), s = Math.sin(0.15);
    const way = [[0, 0.1, 0], [0.09, 0.56, 0.08], [0.26, 1.06, 0.12], [0.34, 1.6, 0.02], [0.4, 2.08, -0.35], [0.4, 2.45, -1.05], [0.35, 2.72, -2.1], [0.2, 2.95, -3.4]];       // past the one who stands behind it
    return { parts: [m], step(t, wind) {
      for (let i = 0; i < N; i++) {
        const at = t / LIFE + i / N, n = Math.floor(at), id = i + n * N, a = Math.max(0, (at - n) * LIFE - hash(id) * 0.5), u = clamp(a / (LIFE - 0.5)), row = (hash(id, 1) - 0.5) * 0.18, free = smooth((a - 0.5) / 1.6), off = smooth((u - 0.45) / 0.55);
        const over = (hash(id, 2) > 0.5 ? 1 : -1) * TAU * (0.8 + hash(id, 3) * 0.5) * smooth((u - 0.07) / 0.9), wide = hash(id, 4) - 0.5;
        const x = 0.9 + row * -s + along(way, u, 0) + free * 0.05 * sway(a * 1.7, id) + off * (wide * 0.7 + wind * 0.25), y = along(way, u, 1) + free * 0.03 * sway(a * 2.1, id + 3) + off * (hash(id, 5) - 0.5) * 0.7, z = 0.26 + row * c + along(way, u, 2);
        m.put(i, x, y, z, free * (over + 0.25 * sway(a * 1.9, id + 1)), 0.25 * (free - 1) + free * (0.5 * sway(a * 0.9, id + 2) + over * 0.2), free * (wide * 0.9 + 0.3 * sway(a * 1.4, id + 4)), smooth(u / 0.04) * (1 - 0.35 * off) * (1 - smooth((u - 0.78) / 0.22)), free * 0.5 * sway(a * 2, id), 0, 0, 0.16 + free * (0.3 + 0.25 * sway(a * 2.3, id + 5)), LETTER[1] / 2);
      }
      m.done();
    } };
  },

  // loose pages leave the tall pile: they flutter down to the floor, or go off over the wall
  readers() {
    const N = 5, MORE = 3, EACH = 2.8, LIFE = N * EACH, m = papers(N + MORE, page), X = -0.05 + (hash(14, 3) - 0.5) * 0.03, Z = 0.12 + (hash(14, 4) - 0.5) * 0.03, YAW = (hash(14, 2) - 0.5) * 0.5, UP = -Math.PI / 2;
    const HIGH = 0.022 + Array.from({ length: 15 }, (_, i) => 0.036 + hash(i, 1) * 0.035).reduce((a, b) => a + b);
    const way = [[0, 0, 0], [0.04, 0.3, 0.1], [0.1, 0.72, 0.14], [0.2, 1.14, 0], [0.42, 1.5, -0.4], [0.8, 1.72, -1.05], [1.35, 1.8, -1.9], [2.1, 1.9, -3]], land = [[0.24, 0.46], [0.66, 0.42], [-0.34, 0.47]];
    const lucky = Array(MORE).fill(0), was = Array(MORE).fill(NaN), self = { parts: [m], floor: () => 0, step(t, wind) {
      const rest = 0.4 + wind;
      for (let i = 0; i < N + MORE; i++) {
        const k = i - N, long = k < 0 ? LIFE : 9, at = t / long + (k < 0 ? i / N : k / MORE), n = Math.floor(at), id = i + n * 11, a = (at - n) * long - (k < 0 ? EACH : 0);
        // more of them when it blows: the wind at the moment they would leave decides
        if (k >= 0 && was[k] !== n) { was[k] = n; lucky[k] = wind; }
        if (k >= 0 && lucky[k] < 0.35) { m.put(i, 0, 0, 0, 0, 0, 0, 0); continue; }
        // it lies on the pile and wants to go
        const ready = smooth(a / EACH + 1), roll = rest * ready * (1.2 + 0.8 * sway(a * 7, id)), wave = rest * ready * 5 * sway(a * 9, id + 1);
        if (a < 0) m.put(i, X, HIGH - 0.012 * (1 - ready), Z, UP, YAW, 0, 1, roll, wave, 0.7);
        else if (k >= 0 || id % 2) {                           // away
          const u = clamp(a / 8.5), free = smooth(a / 1.2), over = TAU * (1.6 + hash(id, 1)) * smooth(u * 1.02), out = smooth((u - 0.2) / 0.8), wide = hash(id, 2) - 0.5;
          m.put(i, X + along(way, u, 0) + out * wind * 0.2, HIGH + along(way, u, 1) + free * 0.05 * sway(a * 3, id) + out * wide * 0.4, Z + along(way, u, 2) + out * wide * 0.6,
            UP - over, YAW + free * (1.1 * smooth(u * 2) + 0.4 * sway(a * 1.3, id + 1)), free * 0.6 * sway(a * 1.7, id + 2), 1 - smooth((u - 0.62) / 0.38), lerp(roll, rest * (1.2 + 1.6 * sway(a * 5, id)), free), lerp(wave, 6 * sway(a * 6, id + 3), free), 0.7);
        } else {                                               // down: it slides from side to side, lies there, and is gone
          const u = clamp(a / 4.6), to = land[Math.floor(hash(id, 3) * 3)], lx = to[0], lz = to[1], x = X + (lx - X) * smooth(u), z = Z + (lz - Z) * smooth(u * 1.3), low = self.floor(lx, lz) + 0.018, side = 1.3 + hash(id, 4) * 0.5;
          const start = smooth(a / 0.8), free = start * (1 - smooth((u - 0.82) / 0.18)), s = Math.sin(u * TAU * 1.75) * free, lift = 1 - smooth((u - 0.88) / 0.12), gone = smooth((a - 8.8) / 1.8);
          m.put(i, x - Math.sin(side) * 0.17 * s, HIGH + 1.3 * u - (1.3 + HIGH - low) * u ** 1.8 + 0.07 * s * s - gone * 0.07, z - Math.cos(side) * 0.17 * s,
            UP + 0.8 * s + gone * 0.12, lerp(YAW, side, smooth(u * 3)), 0.5 * free * sway(a, id), 1 - smooth((a - 10.5) / 0.6),
            lerp(roll, (1.1 + lift) * rest * (1 + 0.7 * sway(a * 5, id)), start), lerp(wave, lift * 6 * sway(a * 6, id + 3) + (1 - lift) * wind * 3 * sway(a * 4, id), start), 0.7);
        }
      }
      m.done();
    } };
    return self;
  },

  // the red lamp turns, and the screen shines on the one who sits at it
  dispatch() {
    const m = soft(5), on = soft(4, true), X = -0.87, Y = 0.85, Z = 0.36, RED = "#e0202c", HER = 2.53;      // where the light meets her
    m.tint(0, RED, 0.3); m.tint(1, RED, 0.3); m.tint(2, "#f4453f", 0.42); m.tint(3, "#ffd9c4", 0.95); m.tint(4, RED, 0.34);
    m.face(4, GLOW, X, Y, Z, 0.26, 0.26, 0.05);
    on.tint(0, RED); on.tint(1, "#ffcf96", 0.42); on.tint(2, "#ffcf96", 0.3); on.tint(3, "#ff4a42", 0.55);
    on.face(1, GLOW, -0.28, 1.12, -0.7, 0.3, 0.36);
    on.face(2, GLOW, -0.2, 0.82, -0.3, 0.3, 0.16);
    // a strip along the light, as wide as it can be for you; it goes down a little
    const beam = (i, x, z, far, w) => {
      const dy = -0.22, sx = dy * 0.29 - z * 0.96, sy = -x * 0.29, sz = x * 0.96, l = w / Math.hypot(sx, sy, sz), h = far / 2;
      m.put(i, BEAM, X + x * h, Y + dy * h, Z + z * h, sx * l, sy * l, sz * l, x * h, dy * h, z * h);
    };
    return { parts: [m, on], step(t) {
      const turn = t * TAU / 3.7, x = Math.sin(turn), z = Math.cos(turn), near = Math.max(0, Math.cos(turn - HER));
      m.put(0, BEAM + 0.3, X + x * 0.58, 0.03, Z + z * 0.58, z * 0.56, 0, -x * 0.56, x * 0.58, 0, z * 0.58, 0.3);          // on the floor
      beam(1, x, z, 0.95, 0.42);
      beam(2, x, z, 0.6, 0.13);
      m.face(3, GLOW, X + x * 0.052, Y - 0.005, Z + z * 0.052, 0.05, 0.05);
      on.put(3, BEAM, X + x * 0.6, 0.71, Z + z * 0.6, z * 0.5, 0, -x * 0.5, x * 0.6, 0, z * 0.6);       // on the desk: it lies just under its top
      on.fade(0, 0.32 * near ** 5);
      on.face(0, GLOW, -0.62 - 0.3 * Math.sin(turn - HER), 1, -0.7, 0.24, 0.45);
      m.done(t); on.done(t);
    } };
  },

  // smoke from the chimney, and a fire behind the windows
  home() {
    const PUFFS = 14, LIFE = 6.5, m = soft(12 + PUFFS), c = Math.cos(-0.12), s = Math.sin(-0.12), at = (a, y, b) => [0.25 + a * c + b * s, y, -a * s + b * c];
    m.put(0, GLOW, ...at(-0.12, 0.03, 0.5), 0.5 * c, 0, -0.5 * s, 0.4 * s, 0, 0.4 * c, 0.2);         // on the grass in front of it
    [[-0.14, 0.25, 0.17], [0, 0.56, 0.12]].forEach(([a, y, w], i) => {
      m.put(1 + i, GLOW, ...at(a, y, 0.262), w * 1.25 * c, 0, w * -1.25 * s, 0, w * 1.25, 0);
      for (let k = 0; k < 4; k++) {
        const q = w / 4 + 0.001, h = w / 4 - 0.005;
        m.put(3 + i * 4 + k, PANE, ...at(a + (k % 2 ? q : -q), y + (k < 2 ? -q : q), 0.272), h * c, 0, -h * s, 0, h, 0);
      }
    });
    m.put(11, GLOW, ...at(-0.17, 0.885, -0.08), 0.05, 0, 0, 0, 0, 0.05, 0.02);
    m.tint(0, "#f0a848"); m.tint(1, "#f6ae4c"); m.tint(2, "#f6ae4c"); m.tint(11, INK, 0.85);
    for (let i = 0; i < PUFFS; i++) m.tint(12 + i, "#96827d");
    const [x, , z] = at(-0.17, 0, -0.08);
    return { parts: [m], step(t, wind) {
      const fire = 0.8 + 0.2 * sway(t * 0.9, 1);
      m.fade(0, 0.4 * fire); m.fade(1, 0.6 * fire); m.fade(2, 0.55 * fire);
      for (let i = 0; i < 32; i++) {                                        // hotter below and in the middle, and it moves
        const n = i >> 2, k = i & 3, u = (n % 2 ? 1 : -1) + (k === 1 || k === 2 ? 1 : -1), v = (n % 4 < 2 ? -1 : 1) + (k > 1 ? 1 : -1), hot = clamp(0.62 - v * 0.16 - Math.abs(u) * 0.12 + 0.3 * sway(t * 1.1 + v * 0.6, u + (n > 3 ? 5 : 2)));
        m.dye(3 + n, k, 1, lerp(0.56, 0.92, hot), lerp(0.13, 0.66, hot * hot), 1);
      }
      for (let i = 0; i < PUFFS; i++) {
        const at = t / LIFE + i / PUFFS, n = Math.floor(at), id = i + n * PUFFS, u = at - n, size = 0.045 + 0.2 * u ** 0.8, lean = (0.18 + 0.4 * wind) * u ** 1.6;
        m.face(12 + i, SMOKE + hash(id) * 0.95, x + lean + 0.05 * u * sway(t * 0.8 - u * 4, 2) + (hash(id, 1) - 0.5) * 0.1 * u, 0.885 + 1.13 * u ** 0.85 * (1 - 0.18 * wind), z - lean * 0.3, size, size, smooth(u * 4));
        m.fade(12 + i, 0.75 * smooth(u / 0.04) * (1 - u) ** 1.2);
      }
      m.done(t);
    } };
  }
};

// Returns alive(name): { g, step(t, wind, still) } or null. `g` belongs next to the act and as high as its furniture; `wind`
// is how strong it blows, from 0 to 1. `floor`, which may be set, is the height of the ground at x, z, for the pages.
export function alive() {
  return (name) => {
    if (!ALIVE[name]) return null;
    const it = ALIVE[name]();
    it.g = new THREE.Group();
    it.g.add(...it.parts);
    return it;
  };
}
