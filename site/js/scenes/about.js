// About: four stamps as deep little boxes, each with a building standing out of it, in front of the
// engraved skyline. Click one and it comes to the front.
import * as THREE from "../vendor/three.module.min.js";
import { daylight, sun, reach } from "../gl/light.js";
import { marble, bounce } from "../gl/marble.js";
import { ease, lerp, pop } from "../util.js";

// the four pictures: the colours of the box, and the piece of the skyline that stands in it
const PICTURES = [
  { sky: "#e9a090", ink: "#17090b", crop: [0, 257, 484, 645] },        // the bridge
  { sky: "#74101f", ink: "#f8f1ee", crop: [752, 108, 596, 794] },      // the dome
  { sky: "#f6c69a", ink: "#17090b", crop: [1285, 50, 640, 852] },      // the arch
  { sky: "#c23a36", ink: "#f8f1ee", crop: [1764, 250, 502, 652] }      // the library
];
const WIDE = [[-1.93, -0.28, 0.5], [-0.1, 0.1, -0.2], [1.74, -0.12, 0.35], [3.6, 0.14, -0.35]];
const TALL = [[-0.86, 1.18, 0.1], [0.86, 0.92, 0.4], [-0.86, -1.66, 0.5], [0.86, -1.92, 0.2]];
const W = 1.5, H = 2.72, IW = W - 0.2, IH = H - 0.2;   // a stamp, and the window in it

const picture = (src) => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => no(new Error("could not load " + src));
  i.src = src;
});
export async function prepare() {
  const small = Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1) < 2800 && window.innerWidth < window.innerHeight;
  const [colour, line] = await Promise.all([picture("photos/skyline-color.webp"), picture(small ? "photos/skyline-engraved-small.webp" : "photos/skyline-engraved.webp")]);
  return { colour, line };
}

function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// the paper frame: a whole number of round bites out of each side, and a window in the middle
function frame() {
  const nx = 13, step = W / nx, ny = Math.round(H / step), r = step * 0.3, s = new THREE.Shape();
  s.moveTo(-W / 2, -H / 2);
  for (let i = 0; i < nx; i++) s.absarc(-W / 2 + (i + 0.5) * step, -H / 2, r, Math.PI, 0, true);
  s.lineTo(W / 2, -H / 2);
  for (let i = 0; i < ny; i++) s.absarc(W / 2, -H / 2 + (i + 0.5) * H / ny, r, -Math.PI / 2, Math.PI / 2, true);
  s.lineTo(W / 2, H / 2);
  for (let i = nx - 1; i >= 0; i--) s.absarc(-W / 2 + (i + 0.5) * step, H / 2, r, 0, Math.PI, true);
  s.lineTo(-W / 2, H / 2);
  for (let i = ny - 1; i >= 0; i--) s.absarc(-W / 2, -H / 2 + (i + 0.5) * H / ny, r, Math.PI / 2, -Math.PI / 2, true);
  s.closePath();
  const w = new THREE.Path();
  w.moveTo(-IW / 2, -IH / 2); w.lineTo(-IW / 2, IH / 2); w.lineTo(IW / 2, IH / 2); w.lineTo(IW / 2, -IH / 2); w.closePath();
  s.holes.push(w);
  return new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelSize: 0.008, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 7 });
}

function words(stamp, look) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 780; c.height = Math.round(780 * IH / IW);
  x.fillStyle = look.sky;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = look.ink;
  x.font = '900 124px "Inter Tight"';
  if ("letterSpacing" in x) x.letterSpacing = "-6px";
  stamp.lines.forEach((l, k) => x.fillText(l, 72, 160 + k * 112));
  x.font = '400 50px "Inter Tight"';
  if ("letterSpacing" in x) x.letterSpacing = "-0.5px";
  x.fillText(stamp.text, 74, 126 + stamp.lines.length * 112, 640);
  return texture(c);
}

export default function about(renderer, pics, stamps) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
  scene.background = new THREE.Color("#efe8e4");
  scene.environment = daylight(renderer);

  /* the engraving, bent round the back like a stage set */
  const set = new THREE.Mesh(new THREE.PlaneGeometry(17, 17 * 902 / 3784, 80, 1), new THREE.MeshBasicMaterial({ map: texture(pics.line), side: THREE.DoubleSide, toneMapped: false }));
  const bend = set.geometry.attributes.position;
  for (let i = 0; i < bend.count; i++) bend.setZ(i, bend.getX(i) ** 2 * 0.022);
  set.position.z = -2.6;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: "#efe8e4", toneMapped: false }));
  sky.position.z = -3.2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#7a1022", roughness: 0.42 }));
  floor.position.y = -2;
  floor.receiveShadow = true;
  const key = sun(2.9, [-5, 7, 8], 6);
  scene.add(set, sky, floor, key, key.target);

  const rim = frame(), white = new THREE.MeshPhysicalMaterial({ color: "#fbf4f0", roughness: 0.6 });
  const cards = stamps.map((stamp, i) => {
    const look = PICTURES[i], g = new THREE.Group(), edge = new THREE.Mesh(rim, white);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(IW, IH), new THREE.MeshStandardMaterial({ map: words(stamp, look), roughness: 0.85, envMapIntensity: 1.1 }));
    wall.position.z = 0.02;
    const [x, y, w, h] = look.crop, c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(pics.colour, x, y, w, h, 0, 0, w, h);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(IW, IW * h / w), new THREE.MeshStandardMaterial({ map: texture(c), alphaTest: 0.5, roughness: 0.8, envMapIntensity: 1.35 }));
    pic.position.y = (IW * h / w - IH) / 2;
    edge.castShadow = edge.receiveShadow = wall.receiveShadow = pic.castShadow = pic.receiveShadow = true;
    const box = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.3).translate(0, 0, 0.12), new THREE.MeshBasicMaterial({ visible: false }));
    box.userData.i = i;
    g.add(edge, wall, pic, box);
    scene.add(g);
    return { g, pic, box, up: 0 };
  });
  const boxes = cards.map((c) => c.box), dot = marble(0.15);
  scene.add(dot);

  let far = 0, tall = false, front = -1;
  return {
    scene, cam, dot, ground: "#efe8e4",

    fit(t) {
      tall = t;
      far = tall ? reach(cam, 4.3, 9.9) : reach(cam, 9.6, 5.2);
      floor.visible = dot.visible = !tall;
      set.position.y = tall ? -3 : -0.02;
    },

    enter() { front = -1; },

    update(t, dt, p, still) {
      const s = still ? 0 : 1, aimY = tall ? 0.45 : 0.34;
      cards.forEach((c, i) => {
        const [x, y, z] = (tall ? TALL : WIDE)[i], born = still ? 1 : pop((t - 0.2 - i * 0.16) / 1.2);
        c.up += ((front === i ? 1 : 0) - c.up) * ease(dt, 5, still);
        const near = tall ? 0 : Math.exp(-((p.x * 4.4 + 0.62 - x) ** 2) * 0.9) * p.on * (1 - c.up), calm = 1 - c.up;
        c.g.position.set(
          lerp(x, tall ? 0 : x * 0.72 + 0.3, c.up),
          lerp(y + Math.sin(t * 0.8 + i * 1.6) * 0.055 * s, tall ? -0.4 : 0.1, c.up),
          lerp(z + near * 0.75, far * (tall ? 0.4 : 0.32), c.up) - (1 - born) * 5);
        c.g.rotation.set(
          (-0.03 - p.y * 0.1) * s * calm + (1 - born) * 0.6,
          Math.sin(t * 0.5 + i * 1.3) * 0.16 * s * calm + p.x * 0.22 * (1 - 0.4 * c.up) + (1 - born) * -2.4,
          Math.sin(t * 0.6 + i) * 0.012 * s * calm);
        c.pic.position.z = 0.2 + near * 0.16 + c.up * 0.1;
      });

      const q = still ? { up: 0, flat: 0 } : bounce(t, 1.4);
      dot.position.set(-4, -1.85 + q.up * 0.8, 1.6);
      dot.scale.set(1 + q.flat * 0.6, 1 - q.flat, 1);
      set.position.x = Math.sin(t * 0.1) * 0.35 * s;
      cam.position.set(p.x * 1.5 + Math.sin(t * 0.24) * 0.6 * s, aimY + 0.15 + p.y * 0.4, far);
      cam.lookAt(0, aimY, 0);
    },

    over(ray) {
      if (dot.visible && ray.intersectObject(dot.target)[0]) return { kind: "dot" };
      const b = ray.intersectObjects(boxes, false)[0];
      return b ? { kind: "stamp", i: b.object.userData.i } : null;
    },
    press(hit) { front = hit.kind === "stamp" && hit.i !== front ? hit.i : -1; },
    miss() { front = -1; }
  };
}
