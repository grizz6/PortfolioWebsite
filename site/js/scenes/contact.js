// Contact: a cat drawn with threads of wet ink. It looks at the pointer. Two seconds after it is finished,
// or when you click, ribbons of ink wind over the page and leave the next cat behind. Its shadow is always
// the cat to come. The dot of the i bounces above the heading, and leads home.
import * as THREE from "../vendor/three.module.min.js";
import { daylight, sun, lacquer, paper } from "../gl/light.js";
import { forge, setLines } from "../gl/letters.js";
import { beats, bounce, marble } from "../gl/marble.js";
import { TINT, art, loom, onFace } from "../gl/cat.js";
import { threads } from "../gl/threads.js";
import { SPIN, Whirl } from "../gl/whirl.js";
import { edges, foot } from "../edges.js";
import { aim, layout, lighten, tint, untint, wear } from "../tint.js";
import { root, touchUI } from "../state.js";
import { clamp, ease, pop, smooth } from "../util.js";

// The paint of each disc is the wall of the next page. `disc` is where it is, and its radius, in the units
// the cats are drawn in; `ink` the four colours of the threads; `far` how the wall looks when it is lit, and
// `type` the words on it: "Come", the ball and the address, the sides of the letters, everything else, and
// "say hi". One of the two colours is quiet and one loud, both warm; large words stand out from the page by
// at least 3 to 1, small ones by 4.5.
const WORLDS = [
  { wall: "#efe8e4", far: "#eee1d9", ink: ["#1a090c", "#c4203a", "#f7a328", "#f2b8a8"], type: ["#3a0512", "#1f0209", "#3a0512", "#cf2f5b"], light: false, disc: [410, 252, 130] },
  { wall: "#b51d33", far: "#bd1129", ink: ["#1a090c", "#d8334c", "#f7a328", "#f2b8a8"], type: ["#ffe3da", "#d98d80", "#ffe9e2", "#1a0308"], light: true, disc: [318, 300, 196] },
  { wall: "#f2b8a8", far: "#efae9c", ink: ["#1a090c", "#c4203a", "#f7a328", "#fff3ee"], type: ["#4a0a1c", "#26040d", "#4a0a1c", "#b51d33"], light: false, disc: [330, 250, 150] },
  { wall: "#74101f", far: "#7b0a18", ink: ["#1a090c", "#c4203a", "#f7a328", "#f2b8a8"], type: ["#f2b8a8", "#b5655c", "#ffd9ce", "#ff7f9b"], light: true, disc: [300, 366, 268] }
];
const START = [290, 350];                // the first whirl opens from here
const REST = 0.5;                        // seconds a finished cat stands before the next whirl
const AGAIN = 0.7;                       // the share of a whirl after which a click may start the next one
const LEAD = 0.87, INDENT = 0.62, TRACK = -0.043;         // how the heading is set
const NEVER = -99, FOV = 24, WALL = -0.5, HIGH = 7;      // the page is HIGH units high, whatever its size
const FAR = HIGH / 2 / Math.tan(FOV * Math.PI / 360);
const LIGHT = [-5, 7, 11];
// where the next cat stands next to this one, so that its shadow can be seen
const SIDE = [[1.6, -0.5], [1.6, -0.5], [1.5, -0.4], [2.55, -0.5]], BELOW = [[0.55, -0.75], [0.55, -0.75], [0.6, -0.7], [0.95, -1.55]];
const seg = (t, a, b) => clamp((t - a) / (b - a)), four = (n) => ((n % 4) + 4) % 4;

const extrude = (points, mat, depth, bevel) => new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: Math.max(0.001, depth - 2 * bevel), bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 6, curveSegments: 1 }).translate(0, 0, bevel), mat);
const EYE = [[-0.21, 0], [-0.1, 0.12], [0.03, 0.15], [0.15, 0.09], [0.21, 0], [0.1, -0.1], [-0.03, -0.12], [-0.14, -0.08]];
const almond = (way) => new THREE.CatmullRomCurve3(EYE.map(([x, y]) => new THREE.Vector3(x * way, y, 0)), true, "catmullrom", 0.5).getPoints(112).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y));
const slit = () => {
  const side = Array.from({ length: 21 }, (_, i) => new THREE.Vector2(0.01 + 0.035 * Math.sin(Math.PI * i / 20) ** 0.8, -0.1 + 0.011 * i));
  return [...side, ...side.map((p) => new THREE.Vector2(-p.x, p.y)).reverse()];
};

export default function* contact(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80), front = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  scene.environment = daylight(renderer);
  front.position.z = FAR;
  const plaster = paper("#ffffff"), wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), plaster), key = sun(2.7, LIGHT, 8);
  wall.position.z = WALL;
  wall.receiveShadow = true;
  key.shadow.intensity = 0.5;

  yield;
  const n = touchUI ? 72 : 96, weave = loom(n);
  yield;
  const cat = threads(TINT, n, touchUI ? 6 : 8), next = new Float32Array(cat.at.length);
  const gold = new THREE.MeshPhysicalMaterial({ color: "#f7a328", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }), black = lacquer();
  const eyes = [[257, 220, -1], [340, 220, 1]].map(([x, y, way]) => {
    const g = new THREE.Group(), lid = new THREE.Group(), pupil = extrude(slit(), black, 0.03, 0.01);
    pupil.position.z = 0.05;
    lid.rotation.z = way * 0.12;
    lid.add(extrude(way > 0 ? almond(1) : almond(-1).reverse(), gold, 0.05, 0.02), pupil);
    g.add(lid);
    cat.mesh.add(g);
    return { g, lid, pupil, x, y, open: 0, want: 0 };
  });
  yield;
  const rim = Array.from({ length: 9 }, (_, i) => new THREE.Vector2(0.94 + Math.cos(i / 16 * Math.PI) * 0.06, 0.16 + Math.sin(i / 16 * Math.PI) * 0.08));
  const paint = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  const disc = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), ...rim, new THREE.Vector2(0, 0.24)], 160).rotateX(Math.PI / 2), paint);
  disc.geometry.computeVertexNormals();
  disc.castShadow = disc.receiveShadow = true;

  const whirl = new Whirl(renderer), from = new THREE.Color(), to = new THREE.Color();
  const [side0, side1, say0, say1] = Array.from({ length: 4 }, () => new THREE.Color()), dye = (a, b) => whirl.lacquer(lacquer({ color: "#ffffff" }), a, b);
  const face = dye(from, to), side = dye(side0, side1), glass = dye(from, to), type = [face, side], loud = [dye(say0, say1), side];
  glass.userData.kind = "ink";
  yield* forge(["Come", "say hı"]);
  const words = new THREE.Group(), l = setLines(["Come", "say hı"], type, { lead: LEAD, depth: 0.17, indent: INDENT, track: TRACK }), dot = marble(0.112, glass), i = l.find((o) => o.ch === "ı");
  l.forEach((o) => words.add(o.m));
  // on a tall screen the two lines stand next to each other
  const ends = (row) => Math.max(...l.filter((o) => o.row === row).map((o) => o.x + o.w / 2)), join = ends(0) + TRACK * 2 + 0.176 - INDENT;
  words.add(dot);
  scene.add(wall, disc, cat.mesh, words, key, key.target);

  // In a picture the letters only throw their shadow and wear nothing. On the page they lie on top of the rest.
  const none = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), letters = [...l.map((o) => o.m), dot];
  let worn = glass;                      // js/flight.js may have taken the glass off the ball
  const inked = (on) => { l.forEach((o) => { o.m.material = on ? (o.row ? loud : type) : none; }); if (!on) worn = dot.material; dot.material = on ? worn : none; };
  const show = (on) => { wall.visible = cat.mesh.visible = disc.visible = on; };
  letters.forEach((m, j) => { m.renderOrder = j ? 2 : 1; m.frustumCulled = false; });
  letters[0].onBeforeRender = (r, sc, c, g, m) => { if (m === face) r.clearDepth(); };

  const px2 = new THREE.Vector2(), clear = new THREE.Color(), spot = new THREE.Vector3();
  let W = 1, H = 1, unit = 1, k = 1, size = 1, middle = [0, 0], drop = SIDE, box = [0, 0, 0, 0], tall = false;
  // `who` is the cat to be, `shown` the one that is drawn: a cat that is carried off goes on moving until the
  // new one can be seen, and only then becomes a picture
  let who = 0, shown = 0, first = true, spun = NEVER, came = 0, asked = 0, busy = NEVER, drawn = NEVER, blank = true, now = 0;
  let pose = null, lean = 0, look = 0, nod = 0, near = 0, lure = 0, trial = false;
  const flat = { x: 0, y: 0, z: 1e4 };
  const world = () => WORLDS[four(who)], before = () => (first ? world() : WORLDS[four(who - 1)]);
  // paints everything in the colours of the cat that is drawn
  const dress = () => {
    const w = WORLDS[four(shown)], [x, y] = art(w.disc[0], w.disc[1]), g = (FAR - WALL) / FAR, r = w.disc[2] / 100 * k * g;
    plaster.color.set(w.wall);
    cat.dye(w.ink);
    paint.color.set(WORLDS[four(shown + 1)].wall);
    disc.position.set((middle[0] + x * k) * g, (middle[1] + y * k) * g, WALL);
    disc.scale.set(r, r, 1);
    const old = before().type, now = world().type;
    from.set(old[0]);
    to.set(now[0]);
    side0.set(old[1]);
    side1.set(now[1]);
    say0.set(old[3]);
    say1.set(now[3]);
  };
  // where the whirl is; it comes out of the disc of the last cat
  const turn = (still) => {
    const [x, y] = art(...(first ? START : WORLDS[four(who - 1)].disc));
    whirl.at(still ? SPIN : now - spun, now, W / 2 + (middle[0] + x * k) / unit, H / 2 + (middle[1] + y * k) / unit);
  };

  // the shadow is the next cat: its threads lie just off the wall, moved back along the light so that the
  // shadow lands where it should
  const cast = () => {
    const h = 0.34, z = (WALL + h - cat.mesh.position.z) / size, grow = (FAR - WALL) / FAR * 1.04, [dx, dy] = drop[four(shown)], g = k * grow / size;
    const x0 = ((middle[0] + dx * k) * grow + LIGHT[0] / LIGHT[2] * h - cat.mesh.position.x) / size, y0 = ((middle[1] + dy * k) * grow + LIGHT[1] / LIGHT[2] * h - cat.mesh.position.y) / size;
    for (let j = 0; j < next.length; j += 4) {
      cat.shade[j] = x0 + next[j] * g;
      cat.shade[j + 1] = y0 + next[j + 1] * g;
      cat.shade[j + 2] = z + next[j + 2] * 0.02;
      cat.shade[j + 3] = next[j + 3] * 1.15 * g;
    }
  };

  // the view may have moved: this takes a point of the screen back to where it was
  const A = new THREE.Matrix3(), B = new THREE.Matrix3(), P = new THREE.Matrix4();
  const onWall = (c, m) => {
    const e = P.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements;
    return m.set(e[0], e[4], e[8] * WALL + e[12], e[1], e[5], e[9] * WALL + e[13], e[3], e[7], e[11] * WALL + e[15]);
  };
  const seeAgain = () => {
    const v = whirl.u.uView.value;
    v.set(W / 2, 0, W / 2, 0, H / 2, H / 2, 0, 0, 1).multiply(onWall(front, A)).multiply(onWall(cam, B).invert()).multiply(A.set(2 / W, 0, -1, 0, 2 / H, -1, 0, 0, 1));
  };

  const fitPictures = () => whirl.size(trial ? px2.set(64, 48) : renderer.getDrawingBufferSize(px2), touchUI ? 2.6e6 : 4e6);
  // Draws everything but the letters into a picture. In the thick of a whirl a coarser one will do, and only as
  // much of it as can be seen.
  const brew = (share, part) => {
    fitPictures();
    whirl.room(part && whirl.now.along < 0.6 ? share * 0.75 : share, part);
    renderer.getClearColor(clear);
    renderer.setClearColor(WORLDS[four(shown)].wall);
    inked(false);
    renderer.setRenderTarget(whirl.fresh);
    renderer.render(scene, front);
    inked(true);
    renderer.setClearColor(clear, renderer.getClearAlpha());
    drawn = now;
  };
  // what is on the page now becomes the picture that is carried off
  const keep = () => {
    if (now - drawn > 0.1) brew(1, false);
    whirl.keep();
    renderer.setRenderTarget(null);
  };

  const s = {
    scene, cam, ball: dot, whole: true,
    get light() { return world().light; },
    get edge() { return world().far; },

    fit(t) {
      const d = layout(), high = window.innerHeight + foot(), turned = Math.abs(Math.log(window.innerWidth / high / (W / H))) > 0.25;
      if (turned && whirl.now.go) { spun = NEVER; came = now; shown = who; }     // the old picture does not fit a screen that was turned
      tall = t;
      W = window.innerWidth;
      H = high;
      unit = HIGH / H;
      const at = (x, y) => [(x - W / 2) * unit, (H / 2 - y) * unit];
      box = d.cat;
      k = Math.min(box[2] / 620, box[3] / 700) * (tall ? 90 : 84) * unit;
      const c = at(box[0] + box[2] / 2, box[1] + box[3] / 2), z = WALL + 2.3 * k, f = (FAR - z) / FAR;
      middle = [c[0] - (tall ? 0.1 : 0.3) * k, c[1] + 0.35 * k];
      cat.mesh.position.set(middle[0] * f, middle[1] * f, z);
      size = k * f;
      cat.mesh.scale.setScalar(size);
      cat.eye.set(-middle[0] * f / size, -middle[1] * f / size, (FAR - z) / size);
      drop = tall ? BELOW : SIDE;
      const wide = d.size * unit, o = at(d.x + d.w - l.width * d.size, d.y);
      l.forEach((v) => v.m.position.set(v.x + (tall && v.row ? join : 0), v.y + (tall && v.row ? LEAD : 0), 0));
      words.scale.setScalar(wide);
      words.position.set(tall ? at(d.x, 0)[0] : o[0], o[1] - 0.8 * wide, WALL + 0.21 * wide);
      const wx = Math.max(3.6 * W / H, 2.6) + 0.8, sc = key.shadow.camera;
      Object.assign(sc, { left: -wx, right: wx, top: 4.4, bottom: -4.4 });
      sc.updateProjectionMatrix();
      /* the same grain both ways, and no finer than the shadow needs */
      const grain = (v) => Math.min(2048, Math.ceil(v * 2 / 0.0043 / 256) * 256), map = key.shadow.mapSize;
      if (map.x !== grain(wx) || map.y !== grain(4.4)) {
        map.set(grain(wx), grain(4.4));
        if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
      }
      front.aspect = W / H;
      front.updateProjectionMatrix();
      front.updateMatrixWorld();
      whirl.fit(W, H, W / 2 + middle[0] / unit, H / 2 + middle[1] / unit, tall ? Math.min(H * 0.4, W * 0.98) : Math.min(H * 0.86, W * 0.52), Math.max(9, H * (tall ? 0.017 : 0.025)));
      cam.position.copy(front.position);
      drawn = NEVER;
      dress();
    },

    enter(_, settled) {
      who = shown = asked = 0;
      busy = drawn = NEVER;
      first = blank = !settled;
      spun = settled ? NEVER : 0.15;
      came = settled ? 13 : spun + SPIN;
      aim.on = aim.hold = trial = false;
      untint();
      wear(world().type);
      dress();
    },

    update(t, dt, p, still) {
      const away = root.dataset.page !== "contact", since = t - spun;
      now = t;
      cam.position.copy(front.position);
      cam.quaternion.identity();
      cam.updateMatrixWorld();

      /* time for the next cat? It waits while you are on a link */
      if (aim.hold && !away) busy = t;
      if (!still && !away && !asked && t - came >= REST && t - busy >= 1) asked = 1;
      if (asked && (still || since > SPIN * AGAIN)) {
        const rest = since >= SPIN;
        asked--;
        if (!still && !rest) { turn(); keep(); }
        first = false;
        if (still || !rest) shown = who + 1;
        who++;
        spun = still ? NEVER : t;
        came = still ? t : t + SPIN;
        dress();
        lighten(world().light);
        wear(world().type);
      }
      turn(still);
      if (shown !== who && whirl.now.rad > -6) {
        whirl.own.uGo.value = 0;
        keep();
        whirl.own.uGo.value = 1;
        shown = who;
        dress();
      }

      /* the cat looks at the link you point at, or at the pointer, or just around */
      const e = ease(dt, 4.5, still), px = (p.tx + 1) / 2 * W, py = (1 - p.ty) / 2 * window.innerHeight, over = !away && p.over && px > box[0] && px < box[0] + box[2] && py > box[1] && py < box[1] + box[3];
      look += ((still ? 0 : aim.on ? 1 : p.over ? p.tx : Math.sin(t * 0.5) * 0.3) - look) * e;
      nod += ((still ? 0 : -(aim.on ? aim.y : p.over ? p.ty : 0)) - nod) * e;
      near += ((over ? 1 : 0) - near) * ease(dt, 7, still);
      lure += ((aim.on ? 1 : 0) - lure) * ease(dt, 8, still);
      const i4 = four(shown), here = t - came, up = Math.max(near, lure);
      if (shown === who) {
        const hello = i4 || still ? 0 : smooth(seg(here, -0.5, -0.1)) * (1 - smooth(seg(here, 3, 3.3)));
        eyes.forEach((o, m) => { o.want = !still && here < -0.6 ? 0 : i4 === 1 ? 1 : still ? 0 : i4 === 3 ? (m ? lure : up) : Math.max(up, hello); });
      }
      eyes.forEach((o) => { o.open += (o.want - o.open) * ease(dt, 14, still); });
      lean = still ? 0 : look * 0.07 + Math.sin(t * 0.55) * 0.016;
      const time = still ? 20 : t;
      pose = weave(cat.at, i4, time, cat.eye, lean, { x: look, y: nod, shut: i4 === 3 ? 1 : 1 - smooth(seg(Math.max(eyes[0].open, eyes[1].open), 0.05, 0.35)) });
      weave(next, four(i4 + 1), time, flat, 0, {});
      cast();
      cat.moved();

      if (whirl.now.go && !away) {
        tint(whirl, before().type, world().type);
        edges((whirl.reach(W / 2, H) < 0 ? world() : before()).far);
      } else {
        untint();
        if (!away) edges(s.edge);
      }

      eyes.forEach((o) => {
        const wink = t % 4.7, blink = wink < 0.24 && !still ? 1 - (1 - Math.abs(wink / 0.12 - 1)) * seg(o.open, 0.6, 0.95) : 1;
        o.g.visible = o.open > 0.04;
        if (!o.g.visible) return;
        const h = pose.h, [ax, ay] = art(...onFace(h, o.x, o.y)), z = 0.55, q = (cat.eye.z - z) / cat.eye.z;
        const ex = cat.eye.x + (ax - cat.eye.x) * q, ey = cat.eye.y + (ay - cat.eye.y) * q, cl = Math.cos(lean), sl = Math.sin(lean);
        o.g.position.set(ex * cl + z * sl, ey, z * cl - ex * sl);
        o.g.scale.setScalar(q * h.s);
        o.g.rotation.z = -h.r;
        o.lid.scale.set(0.95, 0.95 * Math.max(0.04, o.open * blink), 1);
        o.pupil.position.set(clamp(look, -1, 1) * 0.075, -clamp(nod, -1, 1) * 0.02, 0.05);
      });
      l.forEach((o, m) => {
        const a = still ? 1 : seg(t, 0.1 + m * 0.045, 0.7 + m * 0.045);
        o.m.scale.setScalar(Math.max(0.001, pop(a)));
        o.m.position.z = (1 - smooth(a)) * 0.8;
      });
      const j = still ? { up: 0, flat: 0 } : bounce(beats(t, 1.35), 1.35);
      dot.position.set(i.m.position.x, i.m.position.y + 0.39 + j.up * (tall ? 0.2 : 0.62), 0.085);
      dot.scale.set(1 + j.flat * 0.6, 1 - j.flat, 1).multiplyScalar(Math.max(0.001, still ? 1 : pop(seg(t, 0.8, 1.2))));
    },

    // At rest this is one plain drawing. While a whirl goes round, everything but the letters is drawn into a
    // picture first, and poured onto the page from there.
    draw(target) {
      const { go, rad } = whirl.now;
      if (blank && go) {
        /* the very first whirl starts from the empty wall; the plain drawing before it gets everything ready */
        blank = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, cam);
        fitPictures();
        whirl.old.setSize(whirl.fresh.width, whirl.fresh.height);
        inked(false);
        cat.mesh.visible = disc.visible = false;
        renderer.setRenderTarget(whirl.old);
        renderer.render(scene, front);
        inked(true);
        show(true);
      }
      if (!go) { renderer.setRenderTarget(target); renderer.render(scene, cam); return; }
      if (shown !== who) brew(1, false);
      else if (rad > -6) brew(target ? target.viewport.z / target.width : 1, true);
      seeAgain();
      whirl.pour(target, shown === who ? whirl.old : whirl.fresh);
      const plain = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
      renderer.autoClear = renderer.shadowMap.autoUpdate = false;
      show(false);
      renderer.render(scene, cam);
      show(true);
      renderer.autoClear = plain;
      renderer.shadowMap.autoUpdate = shadows;
    },

    over(ray) { return ray.intersectObject(dot.target)[0] ? { kind: "gate" } : { kind: "ink", quiet: true }; },
    press() { if (!first || now > SPIN * 0.8) asked = Math.min(3, asked + 1); },
    // the ball is about to be drawn by itself, in the middle of a picture: it keeps the one colour it has in its place
    alone() {
      const p = dot.getWorldPosition(spot).project(cam);
      whirl.u.uView.value.set(0, 0, (p.x + 1) / 2 * W, 0, 0, (p.y + 1) / 2 * H, 0, 0, 1);
    },
    // one small drawing in the middle of a whirl, so that the first real one does not wait for the graphics card
    rehearse() { s.enter(0, false); trial = true; s.update(SPIN / 2, 0, { x: 0, y: 0, tx: 0, ty: 0, over: 0 }, false); }
  };
  return s;
}
