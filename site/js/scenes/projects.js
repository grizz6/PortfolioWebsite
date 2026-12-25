// Projects: five blocks, one for each project, going down like a flight of steps in front of the word itself.
// The marble hops down them and up again. Click a block and the marble jumps to it and takes you in.
import * as THREE from "../vendor/three.module.min.js";
import { studio, sun, reach } from "../gl/light.js";
import { setLines } from "../gl/letters.js";
import { marble, bounce } from "../gl/marble.js";
import { OBJECTS } from "../objects/all.js";
import { ease, pop, smooth } from "../util.js";

const RED = "#74101f", BACK = -2.5, BEAT = 1.15, CALL = 0.62;   // CALL: seconds the marble takes to come when it is called

// what is printed on the front of a block, w by h
function print(c, p, w, h, { row, small }) {
  const x = c.getContext("2d"), [ground, ink, hot] = p.block, k = 1000 / w;
  c.width = 1000; c.height = Math.round(h * k);
  x.fillStyle = ground;
  x.fillRect(0, 0, c.width, c.height);
  const put = (text, size, weight, colour, at, y, wide = 1000 - at * 2, tight = -0.045) => {
    x.fillStyle = colour;
    if ("letterSpacing" in x) x.letterSpacing = size * tight + "px";
    x.font = `${weight} ${size}px "Inter Tight"`;
    const m = x.measureText(text).width;
    if (m > wide) x.font = `${weight} ${size * wide / m}px "Inter Tight"`;
    x.fillText(text, at, y);
    return Math.min(m, wide);
  };
  const wrap = (text, size, wide) => {
    x.font = `800 ${size}px "Inter Tight"`;
    if ("letterSpacing" in x) x.letterSpacing = size * -0.035 + "px";
    const rows = [""];
    for (const word of text.split(" ")) {
      const r = rows[rows.length - 1], next = r ? r + " " + word : word;
      if (r && x.measureText(next).width > wide) rows.push(word); else rows[rows.length - 1] = next;
    }
    return rows;
  };
  if (row) {                                   // a low, wide block: one line for the name and one for the question
    const H = c.height;
    put(p.lines.join(" "), H * 0.42, 900, ink, 48, H * 0.47);
    put(p.ask, H * 0.24, 800, hot, 50, H * 0.8, 900, -0.03);
    return;
  }
  const name = small ? 178 : 158, ask = small ? 92 : 76;
  let y = 60 + name * 0.8;
  for (const l of p.lines) { put(l, name, 900, ink, 72, y, 880, -0.055); y += name * 0.88; }
  y += ask * 0.4;
  for (const r of wrap(p.ask, ask, 850)) { if (y > c.height - 30) break; put(r, ask, 800, hot, 74, y, 870, -0.035); y += ask * 1.02; }
  const left = c.height - y;
  if (left > 330) {
    y = c.height - (small ? 80 : 150);
    put(p.figure, small ? 190 : 176, 900, ink, 70, y, 870, -0.055);
    if (!small) put(p.caption, 58, 400, ink, 74, y + 82, 860, -0.01);
  }
}

export default function row(renderer, projects) {
  const N = projects.length, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 90);
  scene.background = new THREE.Color(RED);
  scene.environment = studio(renderer, "#64504c", [["#fffaf6", 8, 6, 4, -6, 9, 7], ["#ffe6da", 3.4, 3, 8, 10, 2, 5], ["#ffffff", 3, 6, 1.4, 0, 9, -6]]);
  scene.environmentIntensity = 0.85;
  const red = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.8 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), red), floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40).rotateX(-Math.PI / 2), red);
  wall.position.z = BACK;
  wall.receiveShadow = floor.receiveShadow = true;
  const key = sun(3.2, [-6, 9, 11], 8.6), dot = marble(0.2);
  scene.add(wall, floor, key, key.target, dot);

  const gloss = new THREE.MeshPhysicalMaterial({ color: "#b51d33", roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1 });
  const title = new THREE.Group(), word = setLines(["Projects"], gloss, { depth: 0.12, track: -0.05 });
  word.forEach((l) => title.add(l.m));
  scene.add(title);

  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0), unseen = new THREE.MeshBasicMaterial({ visible: false });
  const blocks = projects.map((p, i) => {
    const look = OBJECTS[p.view], o = look.make(), g = new THREE.Group(), c = document.createElement("canvas"), map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const side = new THREE.MeshPhysicalMaterial({ color: p.block[0], roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const front = new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const body = new THREE.Mesh(unit, [side, side, side, side, front, side]), box = new THREE.Mesh(unit, unseen);
    body.castShadow = body.receiveShadow = true;
    box.userData.i = i;
    g.add(body, o.g, box);
    scene.add(g);
    o.show();
    return { ...o, look, block: g, body, box, c, map, front, up: 0, hit: -99, x: 0, top: 0, spot: new THREE.Vector3(), land: new THREE.Vector3() };
  });

  /* where the marble lands: down the steps and up again, starting from any of them */
  const ROW = [...projects.keys()], TRIP = ROW.concat(ROW.slice(1, -1).reverse());
  let from = 0;
  const at = (n) => TRIP[(from + n) % TRIP.length];

  let far = 0, tall = false, now = 0, own = 0, beat = -1, over = -1, call = null, aim = 0, lean = 0.2, small = null;
  const hold = new THREE.Vector3();

  function place(W, H, D, tops, xs, gap = 0) {
    blocks.forEach((b, i) => {
      const size = tall ? Math.min(0.42, W / 9, gap * 1.1 / b.look.high) : 0.68;
      b.x = xs[i];
      b.top = tops[i];
      b.body.scale.set(W, H[i], D);
      b.box.scale.set(W, H[i] + (tall ? 0.5 : 1.1), D);
      b.box.position.y = tall ? 0.5 : 1.1;
      b.size = size;
      b.spot.set(tall ? (i % 2 ? -1 : 1) * W * 0.24 : 0, 0.005, tall ? 0 : -0.12);
      b.land.set(tall ? (i % 2 ? 1 : -1) * W * 0.3 : W * 0.33, 0, tall ? D * 0.2 : D * 0.4);
      print(b.c, projects[i], W, H[i], { row: gap > 0, small });
      b.map.dispose();
      b.map.needsUpdate = true;
    });
  }

  return {
    scene, cam, gate: dot,

    // `settled`: the marble stands on block i and everything is in place
    enter(i, settled) {
      from = i;
      own = settled ? 0 : -1.5;
      beat = -1;
      call = null;
      blocks.forEach((b) => { b.up = 0; b.hit = -99; });
      if (over >= 0) over = -1;
    },
    // a block stays up while the marble passes in front of the pointer
    hover(hit) { over = hit ? hit.i : -1; },
    // the marble jumps to block i; resolves once it is there
    call(i) {
      return new Promise((ok) => {
        call = { i, from: dot.position.clone(), k: 0, ok };
        setTimeout(ok, 2500);
      });
    },

    fit(t) {
      tall = t;
      const tan = Math.tan(cam.fov * Math.PI / 360), px = window.innerHeight;
      far = tall ? reach(cam, 4.5, 7.4) : reach(cam, 14.5, 7.7);
      const h = 2 * far * tan, w = h * cam.aspect, unitPx = h / px;
      small = w > 0 && 2.5 / unitPx < 215;
      if (tall) {
        lean = 0.12;
        aim = 0;
        const W = Math.min(3.9, w - 0.62), top = h / 2 - 66 * unitPx, em = Math.min((w - 28 * unitPx) * 0.95 / word.width, h * 0.2), first = top - em * 0.82;
        const room = first + h / 2 - 62 * unitPx, each = room / N, H = each * 0.52, x = Math.min(0.16, (w - W) / 2 - 0.1);
        title.scale.setScalar(em);
        title.position.set(-w / 2 + 14 * unitPx, first + em * 0.06, -0.9);
        place(W, blocks.map(() => H), Math.min(1.3, W * 0.34), ROW.map((i) => first - each * (i + 1) + H), ROW.map((i) => (i % 2 ? x : -x)), each - H);
        wall.position.z = -1.1;
        floor.visible = false;
      } else {
        lean = 0.17;
        aim = 0;
        const ground = -h / 2 + 78 * unitPx, W = 2.5, top = 0.42, down = 0.36;
        const em = Math.min(w * 0.99 / word.width, h * 0.72), line = h / 2 - 74 * unitPx - em * 0.74;
        title.scale.setScalar(em);
        title.position.set(-em * word.width / 2 - em * 0.03, line, BACK + 0.02);
        place(W, ROW.map((i) => top - down * i - ground), 2.3, ROW.map((i) => top - down * i), ROW.map((i) => (i - 2) * 2.62));
        wall.position.z = BACK;
        floor.visible = true;
        floor.position.y = ground;
      }
      dot.userData.r = tall ? 0.13 / 0.2 : 1;
    },

    update(t, dt, p, still) {
      now = t;
      const s = still ? 0 : 1, r = 0.2 * dot.userData.r, d = tall ? 0.09 : 0.14;
      blocks.forEach((b, i) => {
        const born = still ? 1 : pop((t - 0.1 - i * 0.1) / 1.05), since = t - b.hit;
        b.up += ((i === over || (call && call.i === i) ? 1 : 0) - b.up) * ease(dt, 9, still);
        const give = still || since < 0 || since > 2 ? 0 : -(tall ? 0.03 : 0.07) * Math.exp(-since * 6) * Math.cos(since * 17);   // it gives under the marble
        b.block.position.set(tall ? b.x + (1 - born) * (i % 2 ? 6 : -6) : b.x, b.top + give + b.up * d - (tall ? 0 : (1 - born) * 5), b.up * d * 1.4);
        b.g.position.copy(b.spot);
        b.g.scale.setScalar(b.size * (1 + b.up * 0.05));
        b.g.rotation.y = b.look.turn + Math.sin(t * 0.35 + i * 1.7) * 0.16 * s + p.x * 0.16;
        b.front.emissive.set(projects[i].block[0]).multiplyScalar(b.up * 0.08);
        b.tick(t + i * 1.3, dt, still, 0.35 + 0.65 * b.up);
      });
      word.forEach((l, i) => {
        const born = still ? 1 : pop((t - 0.05 - i * 0.07) / 0.9);
        l.m.position.set(l.x, l.y + Math.sin(t * 0.7 + i * 0.9) * 0.006 * s, 0.03 + (1 - born) * -0.3);
        l.m.rotation.y = p.x * 0.05;
      });

      /* the marble */
      const stand = (i, v) => v.copy(blocks[i].block.position).add(blocks[i].land).setY(blocks[i].block.position.y + r);
      dot.scale.setScalar(dot.userData.r);
      if (call) {
        call.k = Math.min(1, call.k + dt / CALL);
        const to = stand(call.i, hold), wide = Math.abs(to.x - call.from.x) + Math.abs(to.y - call.from.y);
        dot.position.lerpVectors(call.from, to, smooth(call.k));
        dot.position.y += Math.sin(Math.PI * call.k) * (0.5 + wide * 0.12);
        dot.position.z += Math.sin(Math.PI * call.k) * 0.7;
        if (call.k === 1) { blocks[call.i].hit = now; call.ok(); from = call.i; own = 0; beat = 0; call = null; }
      } else {
        own += dt;
        const q = still ? { n: 0, s: 0, up: 0, flat: 0 } : bounce(Math.max(0, own), BEAT), a = stand(at(q.n), hold).clone(), b = stand(at(q.n + 1), hold);
        if (own > 0 && q.n !== beat) { beat = q.n; blocks[at(q.n)].hit = t; }
        const drop = still || own > 0 ? 0 : Math.max(0, -own - 0.1) * (tall ? 3 : 5);
        dot.position.lerpVectors(a, b, q.s);
        dot.position.y += q.up * (tall ? 0.42 : 1.15) + drop;
        dot.position.z += q.up * (tall ? 0.5 : 0.35);
        dot.scale.set(dot.userData.r * (1 + q.flat * 0.6), dot.userData.r * (1 - q.flat), dot.userData.r);
        dot.rotation.z = -Math.sign(b.x - a.x) * q.s * Math.PI * 2;
      }

      const pitch = lean + p.y * 0.05, yaw = p.x * 0.09 + Math.sin(t * 0.22) * 0.03 * s, up = aim;
      cam.position.set(Math.sin(yaw) * far, up + Math.sin(pitch) * far, Math.cos(yaw) * Math.cos(pitch) * far);
      cam.lookAt(0, up, 0);
    },

    over(ray) {
      const hit = ray.intersectObjects(blocks.map((b) => b.box), false)[0], i = hit ? hit.object.userData.i : -1;
      if (ray.intersectObject(hit ? dot : dot.target, false)[0]) return { kind: "gate", i };
      return hit ? { kind: "block", i } : null;
    },
    press() {}
  };
}
