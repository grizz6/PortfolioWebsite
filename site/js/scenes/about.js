// About: four stamps cut into an engraved skyline. Each one's colour picture lies exactly over the
// engraving behind it, so the buildings run on through its frame. Click one and it comes to the front.
// The way on is through the hole of the o in the heading.
import * as THREE from "../vendor/three.module.min.js";
import { daylight, sun, reach, lacquer } from "../gl/light.js";
import { gate } from "../gl/gate.js";
import { setLines, hole, plates } from "../gl/letters.js";
import { clamp, ease, lerp, pop, smooth } from "../util.js";
import { root } from "../state.js";

// Measured in U: the skyline is 172 wide and 41 high, and the colour picture starts at 0, 36 from its left
const U = 0.1, HIGH = 41, FROM = -50, LINE = 172, COLOUR = 103;
const BITE = 0.83;                       // from one perforation to the next
const SPOTS = [
  { x: 2.5, y: 4.5, w: 19, h: 30, tx: -20.2, ty: 32, sky: "#e9a08f", ink: "#2a0610" },      // the bridge
  { x: 37, y: 9, w: 19.5, h: 37, tx: 0.4, ty: 32, sky: "#74101f", ink: "#ffe9e0" },         // the dome
  { x: 58.5, y: 19, w: 16, h: 33, tx: 1.6, ty: 0, tw: 18, ny: 9, sky: "#f6c79f", ink: "#2a0610" }, // the arch
  { x: 76.5, y: 4.5, w: 21, h: 34, tx: -20.6, ty: 0, sky: "#c03b38", ink: "#fff1ea" }       // the library
];
const TH = 31, DROP = 6.5;               // on tall screens: how high a stamp is, and how much further down its picture hangs
const NEVER = -99;

// decoded away from the page, so that nothing stops while it happens
async function load(src) {
  const got = await fetch(src);
  if (!got.ok) throw new Error("could not load " + src);
  const file = await got.blob();
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "flipY", premultiplyAlpha: "none" });
    return { picture, flipped: true };
  } catch (err) {
    const picture = new Image();
    picture.src = URL.createObjectURL(file);
    await picture.decode();
    return { picture, flipped: false };
  }
}
export async function prepare() {
  const small = Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1) < 2800 && window.innerWidth < window.innerHeight;
  const [colour, line] = await Promise.all([load("photos/skyline-color.webp"), load(small ? "photos/skyline-engraved-small.webp" : "photos/skyline-engraved.webp")]);
  return { colour, line };
}
function texture(source) {
  const t = new THREE.Texture(source.picture || source);
  if (source.flipped) t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  t.needsUpdate = true;
  return t;
}

// the paper frame: a whole number of round bites out of each side, and a window in the middle
function frame(W, H, nx, ny) {
  const r = BITE * U * 0.32, s = new THREE.Shape(), sx = W / nx, sy = H / ny;
  s.moveTo(-W / 2, -H / 2);
  for (let i = 0; i < nx; i++) s.absarc(-W / 2 + (i + 0.5) * sx, -H / 2, r, Math.PI, 0, true);
  s.lineTo(W / 2, -H / 2);
  for (let i = 0; i < ny; i++) s.absarc(W / 2, -H / 2 + (i + 0.5) * sy, r, -Math.PI / 2, Math.PI / 2, true);
  s.lineTo(W / 2, H / 2);
  for (let i = nx - 1; i >= 0; i--) s.absarc(-W / 2 + (i + 0.5) * sx, H / 2, r, 0, Math.PI, true);
  s.lineTo(-W / 2, H / 2);
  for (let i = ny - 1; i >= 0; i--) s.absarc(-W / 2, -H / 2 + (i + 0.5) * sy, r, Math.PI / 2, -Math.PI / 2, true);
  s.closePath();
  const a = W / 2 - BITE * U, b = H / 2 - BITE * U, w = new THREE.Path();
  w.moveTo(-a, -b); w.lineTo(-a, b); w.lineTo(a, b); w.lineTo(a, -b); w.closePath();
  s.holes.push(w);
  return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 6 });
}

// the sky of a stamp with its words, printed before the buildings
function words(stamp, look, w, h, tall) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), k = 760 / w, big = (tall ? 2.35 : 2.2) * k, text = (tall ? 1.42 : 1.12) * k;
  c.width = 760; c.height = Math.round(h * k);
  x.fillStyle = look.sky;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = look.ink;
  x.font = `900 ${big}px "Inter Tight"`;
  if ("letterSpacing" in x) x.letterSpacing = big * -0.05 + "px";
  stamp.lines.forEach((l, i) => x.fillText(l, k, k * 0.9 + big * (0.78 + i * 0.92)));
  x.font = `400 ${text}px "Inter Tight"`;
  if ("letterSpacing" in x) x.letterSpacing = "0px";
  const full = x.measureText(stamp.text).width, room = 760 - k * 1.8;
  if (full > room && full < room * 1.2) x.font = `400 ${text * room / full}px "Inter Tight"`;     // rather a little smaller than one word on a second line
  const rows = [""];
  for (const word of stamp.text.split(" ")) {
    const r = rows[rows.length - 1], next = r ? r + " " + word : word;
    if (r && x.measureText(next).width > room + 1) rows.push(word); else rows[rows.length - 1] = next;
  }
  rows.forEach((r, i) => x.fillText(r, k, k * 1.3 + big * (0.78 + (stamp.lines.length - 1) * 0.92) + text * (1.05 + i * 1.2)));
  return texture(c);
}

// a print that floods in from a point a little below its middle
function flood(map, high, cut) {
  const m = new THREE.MeshBasicMaterial({ map, toneMapped: false, alphaTest: cut ? 0.5 : 0, transparent: false });
  m.userData.on = { value: 1 };
  m.userData.high = { value: high };
  m.onBeforeCompile = (s) => {
    s.uniforms.uOn = m.userData.on;
    s.uniforms.uHigh = m.userData.high;
    s.vertexShader = "varying vec2 vIn;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvIn=position.xy;");
    s.fragmentShader = "varying vec2 vIn;uniform float uOn,uHigh;\n" + s.fragmentShader.replace("#include <map_fragment>", "if(length(vIn+vec2(0.,uHigh*.22))>uOn*uHigh) discard;\n#include <map_fragment>");
  };
  m.customProgramCacheKey = () => "flood";
  return m;
}

export default function about(renderer, pics, stamps) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
  scene.background = new THREE.Color("#f1ebe8");
  scene.environment = daylight(renderer);

  /* the print on the wall: flat colour, exactly as it is, with a layer over it that only takes shadows */
  const flat = (o) => new THREE.MeshBasicMaterial({ toneMapped: false, ...o });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), flat({ color: "#f1ebe8" }));
  const set = new THREE.Mesh(new THREE.PlaneGeometry(LINE * U, HIGH * U).translate(0, HIGH * U / 2, 0), flat({ map: texture(pics.line) }));
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ color: "#2a0610", opacity: 0.42 }));
  sky.position.z = -0.02;
  shade.position.z = 0.006;
  shade.receiveShadow = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 12).rotateX(-Math.PI / 2).translate(0, 0, 6), new THREE.MeshStandardMaterial({ color: "#7a1022", roughness: 0.42 }));
  floor.receiveShadow = true;
  const key = sun(2.7, [-5, 7, 10], 6.4);
  scene.add(sky, set, shade, floor, key, key.target);

  /* the heading, and the hole in its o */
  const ink = lacquer({ color: "#7d1022", roughness: 0.25 }), title = new THREE.Group(), word = setLines(["About"], ink, { depth: 0.12, fine: false, track: 0.004 });
  word.forEach((l) => { l.spun = NEVER; title.add(l.m); });
  const o = word.find((l) => l.ch === "o"), h = hole("o"), pads = plates(word, { group: title });
  const way = gate(new THREE.Mesh(new THREE.ShapeGeometry(h.shape, 20), flat({ color: "#17090b" })), { rx: h.rx, ry: h.ry });
  way.position.set(o.x + h.x, o.y + h.y, 0.08);
  title.add(way);
  scene.add(title);

  const white = new THREE.MeshPhysicalMaterial({ color: "#fdf8f4", roughness: 0.6 }), colour = texture(pics.colour), dim = new THREE.ShadowMaterial({ color: "#1a0408", opacity: 0.4 });
  const sets = {};
  function sheet(tall) {
    return stamps.map((stamp, i) => {
      const look = SPOTS[i], w0 = tall ? look.tw || look.w : look.w, h0 = tall ? TH : look.h, nx = Math.round(w0 / BITE), ny = Math.round(h0 / BITE), w = nx * BITE, hh = ny * BITE;
      const iw = w - BITE * 2, ih = hh - BITE * 2, g = new THREE.Group(), edge = new THREE.Mesh(frame(w * U, hh * U, nx, ny), white);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(iw * U, ih * U), flood(words(stamp, look, iw, ih, tall), hh * U));
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(iw * U, ih * U), flood(colour, hh * U, true)), veil = new THREE.Mesh(back.geometry, dim);
      /* the piece of the colour picture that belongs exactly here */
      const x = look.x + BITE, y = (tall ? (look.ny || look.y) + DROP : look.y) + BITE, uv = pic.geometry.attributes.uv;
      for (let k = 0; k < 4; k++) uv.setXY(k, (x + uv.getX(k) * iw) / COLOUR, (y + uv.getY(k) * ih) / HIGH);
      back.position.z = 0.012;
      edge.position.z = 0.045;                 // the frame stands off the wall and throws a shadow on both
      edge.castShadow = edge.receiveShadow = veil.receiveShadow = true;
      const box = new THREE.Mesh(new THREE.PlaneGeometry(w * U, hh * U), new THREE.MeshBasicMaterial({ visible: false }));
      box.position.z = 0.08;
      box.userData.i = i;
      g.add(edge, back, pic, veil, box);
      scene.add(g);
      return { g, back, pic, veil, box, up: 0, near: 0, w: w * U, h: hh * U, look };
    });
  }

  let far = 0, tall = false, front = -1, over = -1, cards = [], base = 0, aim = 0, view = 6, now = 0;
  const page = document.getElementById("about"), heading = page.querySelector("h2"), lead = page.querySelector(".lead");
  // bring a stamp to the front; the words make room for it
  const bring = (i) => { front = i; root.classList.toggle("front", i >= 0); };
  return {
    scene, cam, gate: way,

    fit(t) {
      tall = t;
      sets[tall] = sets[tall] || sheet(tall);
      Object.values(sets).forEach((list) => list.forEach((c) => { c.g.visible = list === sets[tall]; }));
      cards = sets[tall];
      const tan = Math.tan(cam.fov * Math.PI / 360), W = window.innerWidth, H = window.innerHeight, hidden = page.hidden, css = getComputedStyle(heading);
      page.hidden = false;             // to measure its words
      const px = parseFloat(css.fontSize), line = parseFloat(css.lineHeight), x = heading.offsetLeft, top = heading.offsetTop, under = lead.offsetTop + lead.offsetHeight;
      page.hidden = hidden;
      if (tall) {                      // one U is `u` pixels, as large as the screen allows
        const u = Math.min(W * 0.0225, (H - 58 - under - 12) / (TH + 32.5));
        view = H / u * U;
        far = view / 2 / tan;
        base = -view / 2;
        aim = 0;
        cards.forEach((c) => { c.x = c.look.tx * U + c.w / 2; c.y = base + 58 / u * U + c.look.ty * U + c.h / 2; });
        const k = W * 3.25 / u * U / (LINE * U);
        set.scale.set(k, k, 1);
        set.position.y = base;
        set.material.color.set("#ffffff");
        set.material.opacity = 0.42;
      } else {
        far = reach(cam, 10.05, H < 480 ? 6.6 : 6.0);
        view = 2 * far * tan;
        aim = 0;
        base = -view / 2 + Math.min(46, H * 0.09) / H * view;
        cards.forEach((c) => { c.x = (FROM + c.look.x) * U + c.w / 2; c.y = base + c.look.y * U + c.h / 2; });
        set.scale.set(1, 1, 1);
        set.position.y = base;
        set.material.opacity = 1;
      }
      set.material.transparent = tall;
      set.material.needsUpdate = true;
      floor.visible = !tall;
      floor.position.y = base;

      /* the heading stands where the page has it, letter for letter */
      const unit = view / H;
      title.scale.setScalar(px * unit);
      title.position.set((x - W / 2) * unit, view / 2 - (top + line / 2 + px * 0.363) * unit, 0.02);
    },

    enter() {
      bring(over = -1);
      word.forEach((l) => { l.spun = NEVER; });
      cards.forEach((c) => { c.up = c.near = 0; });
    },
    hover(hit) { over = hit && hit.kind === "stamp" ? hit.i : -1; },

    update(t, dt, p, still) {
      now = t;
      const s = still ? 0 : 1;
      cards.forEach((c, i) => {
        const born = still ? 1 : smooth((t - 0.15 - i * 0.13) / 0.8), wet = still ? 1 : smooth((t - 0.75 - i * 0.14) / 1.1);
        c.up += ((front === i ? 1 : 0) - c.up) * ease(dt, 5, still);
        c.near += ((over === i && front !== i ? 1 : 0) - c.near) * ease(dt, 8, still);
        const off = 1 - born, k = c.up, lift = c.near * 0.22, big = far * (tall ? 0.5 : 0.36);
        c.g.position.set(lerp(c.x, tall ? 0 : c.x * 0.62, k), lerp(c.y, tall ? -0.2 : 0, k) + off * 0.6, 0.004 + off * 4 + lift + big * k);
        c.g.rotation.set(off * 0.5 + (-p.y * 0.16 + Math.sin(t * 0.9) * 0.03 * s) * k + c.near * -p.y * 0.12, off * -0.9 + (p.x * 0.4 + Math.sin(t * 0.7) * 0.06 * s) * k + c.near * p.x * 0.1, off * 0.14 * (i % 2 ? 1 : -1));
        c.pic.position.z = 0.016 + c.near * 0.05 + k * 0.1;        // flush with the engraving, until it is lifted
        c.veil.position.z = c.pic.position.z + 0.004;
        c.back.material.userData.on.value = c.pic.material.userData.on.value = wet * 0.95;
      });
      word.forEach((l, i) => {
        const born = still ? 1 : pop((t - 0.05 - i * 0.07) / 0.9), turn = still ? 1 : clamp((t - l.spun) / 1.1);
        l.m.position.set(l.x, l.y, 0.02 - (1 - born) * 0.4 + Math.sin(Math.PI * turn) * 0.4);
        l.m.rotation.x = -smooth(turn) * Math.PI * 2;
      });
      const grown = still ? 1 : pop((t - 0.5) / 0.8);
      way.scale.setScalar(clamp(grown, 0.01, 1.06));

      /* The camera slides sideways but the wall stays exactly where it is, level and in line with the words;
         only what stands off it moves. */
      const x = p.x * 0.8 + Math.sin(t * 0.24) * 0.3 * s, y = p.y * 0.35, k = window.innerHeight / view;
      cam.position.set(x, aim + y, far);
      cam.quaternion.identity();
      cam.setViewOffset(window.innerWidth, window.innerHeight, -x * k, y * k, window.innerWidth, window.innerHeight);
    },

    over(ray) {
      const b = ray.intersectObjects(cards.map((c) => c.box), false)[0];
      if (front >= 0) return b ? { kind: "stamp", i: b.object.userData.i } : null;
      const l = ray.intersectObjects(pads, false)[0];
      if (l && word[l.object.userData.i] === o) return { kind: "gate" };       // all of the o, so it is easy to hit
      if (l) return { kind: "letter", i: l.object.userData.i };
      return b ? { kind: "stamp", i: b.object.userData.i } : null;
    },
    press(hit) {
      if (hit.kind === "letter") { if (now - word[hit.i].spun > 1.1) word[hit.i].spun = now; } else bring(hit.i !== front ? hit.i : -1);
    },
    miss() { bring(-1); }
  };
}
