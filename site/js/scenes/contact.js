// Contact: on the left a cat tree without an end, that turns round and round. The cats on it look at the pointer, and one that
// you click says meow. Every few seconds, or when you click anywhere else, ribbons of ink wind over the page and leave the next colours behind. The dot of the i bounces
// above the heading, and leads home.
import * as THREE from "../vendor/three.module.min.js";
import { daylight, sun, lacquer, paper, soft } from "../gl/light.js";
import { forge, setLines } from "../gl/letters.js";
import { beats, bounce, marble } from "../gl/marble.js";
import { groom } from "../gl/cats.js";
import { WIDE, cattree } from "../gl/cattree.js";
import { SPIN, Whirl } from "../gl/whirl.js";
import { edges, foot } from "../edges.js";
import { aim, layout, lighten, tint, untint, wear } from "../tint.js";
import { root, touchUI } from "../state.js";
import { clamp, ease, lerp, mod, pop, smooth } from "../util.js";

// The four pages: `far` is how the wall looks when it is lit, and `type` the words on it: "Come", the ball and the address,
// the sides of the letters, everything else, and "say hi". One of the two colours is quiet and one loud, both warm; large
// words stand out from the page by at least 3 to 1, small ones by 4.5.
const WORLDS = [
  { wall: "#efe8e4", far: "#eee1d9", type: ["#3a0512", "#1f0209", "#3a0512", "#cf2f5b"], light: false },
  { wall: "#b51d33", far: "#bd1129", type: ["#ffe3da", "#d98d80", "#ffe9e2", "#1a0308"], light: true },
  { wall: "#f2b8a8", far: "#efae9c", type: ["#4a0a1c", "#26040d", "#4a0a1c", "#b51d33"], light: false },
  { wall: "#74101f", far: "#7b0a18", type: ["#f2b8a8", "#b5655c", "#ffd9ce", "#ff7f9b"], light: true }
];
const REST = 3.4;                        // seconds you can look at the tree before the next whirl
const AGAIN = 0.7;                       // the share of a whirl after which a click may start the next one
const LEAD = 0.87, INDENT = 0.62, TRACK = -0.043;         // how the heading is set
const NEVER = -99, FOV = 24, WALL = -0.5, HIGH = 7;      // the page is HIGH units high, whatever its size
const FAR = HIGH / 2 / Math.tan(FOV * Math.PI / 360);
const LIGHT = [-5, 7, 11];
const seg = (t, a, b) => clamp((t - a) / (b - a)), four = (n) => ((n % 4) + 4) % 4;

export default function* contact(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80), front = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  scene.environment = daylight(renderer);
  front.position.z = FAR;
  const plaster = paper("#ffffff"), wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), plaster), key = sun(2.7, LIGHT, 8);
  wall.position.z = WALL;
  wall.receiveShadow = true;
  key.shadow.intensity = 0.5;

  yield* groom();
  yield;
  const tree = cattree({ shells: touchUI ? 8 : 12, fine: !touchUI });
  /* it comes out of the colour of the wall at the top, and goes back into it at the bottom.
     Not `transparent`, for then it would be drawn last, and hide the heading */
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, uniforms: { c: { value: new THREE.Color() }, a: { value: new THREE.Vector4() } },
    vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform vec3 c;uniform vec4 a;varying vec2 v;void main(){gl_FragColor=vec4(c,max(1.-smoothstep(a.x,a.y,v.y),smoothstep(a.z,a.w,v.y)));\n#include <colorspace_fragment>\n}"
  }));
  mist.renderOrder = 0.5;
  mist.frustumCulled = false;
  yield;

  /* what the cats say: a small word beside the head, in the colours of the page */
  const says = new THREE.Group(), WORD = 2.7;                // how much wider than high it is
  const saying = WORLDS.map(({ far, type }) => {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = 256; c.height = Math.round(256 / WORD);
    x.font = '900 82px "Inter Tight"'; x.textAlign = "center"; x.lineJoin = "round"; x.lineWidth = 11;
    if ("letterSpacing" in x) x.letterSpacing = "-4px";
    x.strokeStyle = far; x.fillStyle = type[0];
    x.strokeText("meow", 126, 66); x.fillText("meow", 126, 66);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  for (const p of tree.cats) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: saying[0], depthTest: false, depthWrite: false, toneMapped: false }));
    m.visible = false;
    m.cat = p;
    says.add(m);
  }
  yield;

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
  scene.add(wall, tree.group, mist, says, words, key, key.target);

  // In a picture the letters only throw their shadow and wear nothing. On the page they lie on top of the rest.
  const none = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), letters = [...l.map((o) => o.m), dot];
  let worn = glass;                      // js/flight.js may have taken the glass off the ball
  const inked = (on) => { l.forEach((o) => { o.m.material = on ? (o.row ? loud : type) : none; }); if (!on) worn = dot.material; dot.material = on ? worn : none; };
  const show = (on) => { wall.visible = tree.group.visible = mist.visible = says.visible = on; };
  letters.forEach((m, j) => { m.renderOrder = j ? 2 : 1; m.frustumCulled = false; });
  letters[0].onBeforeRender = (r, sc, c, g, m) => { if (m === face) { r.state.buffers.depth.setMask(true); r.clearDepth(); } };
  inked(true);

  const px2 = new THREE.Vector2(), clear = new THREE.Color(), spot = new THREE.Vector3();
  let W = 1, H = 1, unit = 1, k = 1, middle = [0, 0], box = [0, 0, 0, 0], room = [0, 0], tall = false;
  // `who` is the page to be, `shown` the one that is drawn: the old one goes on moving until the new one can be
  // seen, and only then becomes a picture
  let who = 0, shown = 0, first = true, spun = NEVER, came = 0, asked = 0, busy = NEVER, drawn = NEVER, blank = true, now = 0;
  let trial = false;
  const eye = new THREE.Vector3(3, 0, 9), goal = new THREE.Vector3();
  const world = () => WORLDS[four(who)], before = () => (first ? world() : WORLDS[four(who - 1)]);
  // paints everything in the colours of the page that is drawn
  const dress = () => {
    const w = WORLDS[four(shown)];
    plaster.color.set(w.wall);
    mist.material.uniforms.c.value.set(w.far);
    tree.dress(four(shown));
    says.children.forEach((m) => { m.material.map = saying[four(shown)]; });
    const old = before().type, now = world().type;
    from.set(old[0]);
    to.set(now[0]);
    side0.set(old[1]);
    side1.set(now[1]);
    say0.set(old[3]);
    say1.set(now[3]);
  };
  // where the whirl is; it comes out of the middle of the tree
  const turn = (still) => {
    whirl.at(still ? SPIN : now - spun, now, W / 2 + middle[0] / unit, H / 2 + middle[1] / unit);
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

  // the words rise beside the cats that speak on this side of the tree, and stay in the part of the page where the tree is clear to see
  const speak = () => says.children.forEach((m) => {
    const p = m.cat, q = p.mouth, f = (FAR - q.z) / FAR, up = q.y + k * (1.1 + p.since * 0.35), y = H / 2 - up / f / unit, on = !p.far && p.act === "meow" && q.z > tree.group.position.z && y > room[0] && y < room[1];
    if (on && !m.visible) m.side = Math.abs(p.right) > 0.2 ? Math.sign(p.right) : q.x / f < middle[0] ? -1 : 1;      // on the side it faces
    m.visible = on;
    if (!on) return;
    const h = Math.max(24, Math.min(H * 0.052, 46)) * unit * f, half = h * WORD / 2, edge = (W / 2 - 8) * unit * f - half;
    m.scale.set(h * WORD, h, 1);
    m.position.set(clamp(q.x + m.side * (half * 0.8 + k * 0.4), -edge, edge), up, Math.max(q.z, 1));
    m.material.opacity = p.say;
  });

  // The pictures are as large as the page can ever be drawn, so that they are made once; what is drawn in them is as fine as
  // the page is just then.
  const fitPictures = () => whirl.size(px2.set(W, H).multiplyScalar(Math.min(2, window.devicePixelRatio || 1)), touchUI ? 1.6e6 : 3.2e6);
  const fine = () => (trial ? 64 / whirl.fresh.width : Math.min(1, renderer.getDrawingBufferSize(px2).x / whirl.fresh.width));
  // Draws everything but the letters into a picture. In the thick of a whirl a coarser one will do, which gets finer as it calms
  // down, and only as much of it as can be seen.
  const brew = (share, part) => {
    whirl.room(part ? share * lerp(0.62, 1, seg(whirl.now.along, 0.45, 0.9)) : share, part);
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
    if (now - drawn > 0.1) { fitPictures(); brew(fine(), false); }
    whirl.keep();
    renderer.setRenderTarget(null);
  };

  const s = {
    scene, cam, ball: dot, whole: true, slow: true,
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
      /* the tree fills the left of the page, or the room between the heading and the links */
      const c = at(tall ? W / 2 : W * 0.265, tall ? box[1] + box[3] / 2 : H / 2), k0 = Math.min((tall ? W * 0.94 : W * 0.44) * unit / WIDE, tall ? box[3] * unit * 1.5 / 10 : 0.62), z = WALL + k0 * WIDE * 0.55 + 0.5, f = (FAR - z) / FAR;
      middle = c;
      k = k0 * f;
      tree.group.position.set(c[0] * f, c[1] * f, z);
      tree.group.scale.setScalar(k);
      tree.reach = (tall ? (box[3] / 2 + 80) * unit : HIGH / 2) / k0 + 2.8;
      const mz = 3.4, mf = (FAR - mz) / FAR, top = tall ? box[1] - 34 : 0, under = tall ? box[1] + box[3] + 66 : H;
      room = tall ? [top + 60, under - 70] : [Math.max(80, H * 0.12), H * 0.92];
      mist.position.set(0, 0, mz);
      mist.scale.set(W * unit * mf * 1.3, HIGH * mf, 1);
      mist.material.uniforms.a.value.set(...(tall ? [1 - under / H, 1 - (under - 90) / H, 1 - (top + 80) / H, 1 - (top + 6) / H] : [0.0, 0.12, 0.84, 0.97]));
      const wide = d.size * unit, o = at(d.x + d.w - l.width * d.size, d.y);
      l.forEach((v) => v.m.position.set(v.x + (tall && v.row ? join : 0), (v.home = v.y + (tall && v.row ? LEAD : 0)), 0));
      words.scale.setScalar(wide);
      words.position.set(tall ? at(d.x, 0)[0] : o[0], o[1] - 0.8 * wide, WALL + 0.21 * wide);
      const wx = Math.max(3.6 * W / H, 2.6) + 0.8, sc = key.shadow.camera;
      Object.assign(sc, { left: -wx, right: wx, top: 4.4, bottom: -4.4 });
      sc.updateProjectionMatrix();
      /* the same grain both ways, and no finer than the shadow needs */
      const grain = (v) => Math.min(2048, Math.ceil(v * 2 / 0.007 / 256) * 256), map = key.shadow.mapSize;
      if (map.x !== grain(wx) || map.y !== grain(4.4)) {
        map.set(grain(wx), grain(4.4));
        if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
      }
      soft(key);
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

      /* time for the next colours? It waits while you are on a link */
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

      /* those that sit look at the link you point at, or at the pointer, or just around */
      const on = !still && !away && (aim.on || p.over > 0.5);
      if (aim.on) goal.set(W * 0.22 * unit, aim.y * HIGH / 2, 6); else goal.set(p.tx * W / 2 * unit, p.ty * HIGH / 2, 6);
      eye.lerp(goal, ease(dt, 6, still));
      tree.tick(still ? 0 : dt, on ? eye : null);
      speak();

      if (whirl.now.go && !away) {
        tint(whirl, before().type, world().type);
        edges((whirl.reach(W / 2, H) < 0 ? world() : before()).far);
      } else {
        untint();
        if (!away) edges(s.edge);
      }

      const beat = beats(t, 1.35), j = still ? { up: 0, flat: 0 } : bounce(beat, 1.35), hit = mod(beat, 1.35);
      l.forEach((o, m) => {
        const a = still ? 1 : seg(t, 0.1 + m * 0.045, 0.7 + m * 0.045);
        o.m.scale.setScalar(Math.max(0.001, pop(a)));
        o.m.position.z = (1 - smooth(a)) * 0.8;
        /* the letters near the ball give way a little when it lands on them */
        const off = Math.hypot(o.m.position.x - i.m.position.x, o.home - i.home), after = hit - off * 0.12;
        o.m.position.y = o.home - (still || a < 1 || after < 0 ? 0 : 0.05 * Math.exp(-off * 1.3 - after * 6) * Math.sin(after * 13));
      });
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
        tree.group.visible = false;
        renderer.setRenderTarget(whirl.old);
        renderer.render(scene, front);
        inked(true);
        show(true);
      }
      if (!go) { renderer.setRenderTarget(target); renderer.render(scene, cam); return; }
      fitPictures();
      if (shown !== who) brew(fine(), false);
      else if (rad > -6) brew(fine(), true);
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

    over(ray) {
      if (ray.intersectObject(dot.target)[0]) return { kind: "gate" };
      const i = tree.hit(ray.ray);
      return i < 0 ? { kind: "ink", quiet: true } : { kind: "cat", i };
    },
    press(hit) { if (hit.kind === "cat") tree.call(hit.i); else if (!first || now > SPIN * 0.8) asked = Math.min(3, asked + 1); },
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
