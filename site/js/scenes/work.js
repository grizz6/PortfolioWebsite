// Work: the five projects as objects on a turning table. The one in front can be opened, which brings
// the camera down to it. The marble leaps back and forth over whichever project is in front.
import * as THREE from "../vendor/three.module.min.js";
import { studio, sun, reach, lacquer } from "../gl/light.js";
import { marble, hop } from "../gl/marble.js";
import { around, clamp, ease, lerp, mod, pop, smooth } from "../util.js";
import { radar } from "../objects/radar.js";
import { filings } from "../objects/filings.js";
import { homes } from "../objects/homes.js";
import { mail } from "../objects/mail.js";
import { hours } from "../objects/hours.js";

const RED = "#74101f";
const RING = 3.75;                 // from the middle of the table to the middle of a stand
const FLOOR = -0.24, BALL = 0.2;

// each object, how far it is turned to its best side, the camera's angle and height on its own page, and
// how tall it stands and how far back, to fit it between the words on a tall screen
const OBJECTS = {
  radar: { make: radar, turn: 0, pitch: 0.72, aim: 0.3, high: 0.5, back: 1.5 },
  filings: { make: filings, turn: -0.22, pitch: 0.42, aim: 0.6, high: 2.3, back: 0.6 },
  homes: { make: homes, turn: 0.55, pitch: 0.62, aim: 0.22, high: 0.5, back: 1.7 },
  mail: { make: mail, turn: 0, pitch: 0.46, aim: 0.62, high: 1.7, back: 0.7 },
  hours: { make: hours, turn: 0, pitch: 0.6, aim: 0.42, high: 1.4, back: 1.5 }
};

export default function work(renderer, projects) {
  const N = projects.length, STEP = Math.PI * 2 / N;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 90);
  const red = new THREE.Color(RED), grounds = projects.map((p) => new THREE.Color(p.ground)), bg = red.clone();
  scene.background = bg;
  scene.fog = new THREE.Fog(bg, 14, 26);
  scene.environment = studio(renderer, "#5b4a47", [["#fffaf6", 8, 6, 4, -6, 9, 5], ["#ffe6da", 3, 3, 8, 9, 2, 5], ["#ffffff", 3, 6, 1.4, 0, 9, -6]]);
  scene.environmentIntensity = 0.8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: bg, roughness: 0.75 }));
  floor.receiveShadow = true;
  floor.position.y = FLOOR;
  const key = sun(3.1, [-6, 10, 6], 7.4), table = new THREE.Group(), dot = marble(BALL);
  dot.material.emissive.set("#a81c33");
  dot.material.emissiveIntensity = 0;
  scene.add(floor, key, key.target, table, dot);

  const plate = new THREE.CylinderGeometry(1.66, 1.7, 0.2, 128), black = lacquer({ roughness: 0.2 });
  const block = new THREE.CylinderGeometry(1.7, 1.7, 1.7, 24).translate(0, 0.6, 0), unseen = new THREE.MeshBasicMaterial({ visible: false });
  const stands = projects.map((p, i) => {
    const look = OBJECTS[p.view], o = look.make(), stand = new THREE.Group(), foot = new THREE.Mesh(plate, black), box = new THREE.Mesh(block, unseen);
    foot.castShadow = foot.receiveShadow = true;
    foot.position.y = -0.14;
    o.g.position.y = -0.03;
    box.userData.i = i;
    stand.add(foot, o.g, box);
    stand.position.set(Math.sin(i * STEP) * RING, 0, Math.cos(i * STEP) * RING);
    table.add(stand);
    return { ...o, look, stand, box, up: 0, near: 0, spin: 0 };
  });

  // where the marble lands: either side of the project in front, or one place beside an open one
  const left = new THREE.Vector3(), right = new THREE.Vector3();

  let front = 0, open = false, tall = false, far = 0, close = 0, spun = 0, zoom = 0, over = -1;
  let drag = null, slide = 0;      // the angle the table or the object is pulled to, and the speed it is let go with
  let room = [0.35, 0.8], near = null;                    // the part of a tall screen the words leave free, and the camera's distance and height for it

  // the distance and the height that put the object in front in that room
  function fitRoom() {
    const { pitch, high, back } = stands[front].look, c = Math.cos(pitch), k = Math.sin(pitch);
    const low = FLOOR * c - 1.75 * k, top = high * c + back * k, share = Math.max(0.24, room[1] - room[0]);
    const view = Math.max((top - low) / share, 3.7 / cam.aspect) * 1.04;
    return { dist: view / 2 / Math.tan(cam.fov * Math.PI / 360), aim: ((top + low) / 2 - (0.5 - (room[0] + room[1]) / 2) * view) / c };
  }

  return {
    scene, cam, dot, ground: RED,

    // the words end at `top` and start again at `bottom`, in shares of the height
    leave(top, bottom) { room = [top, bottom]; },

    pick(i, opened) { front = i; open = opened; drag = null; },
    show(...what) { stands.forEach((o, i) => o.show(...(open && i === front ? what : []))); },
    enter() { spun = -front * STEP; zoom = open ? 1 : 0; stands.forEach((o) => { o.spin = 0; }); },
    hover(hit) { over = hit && hit.kind === "stand" ? hit.i : -1; },

    // dragging turns the table, or on a project's page the object itself. x is in widths of the screen.
    pull(x) {
      if (drag === null) drag = open ? stands[front].spin : spun;
      const to = drag + x * (open ? 4.5 : tall ? 2.2 : 2.8);
      if (open) { slide = to - stands[front].spin; stands[front].spin = to; } else spun = to;
    },
    // let go: returns the project that should come to the front. A short, clear pull is one step.
    release(speed) {
      const moved = drag === null || open ? 0 : spun - drag + clamp(speed, -1.4, 1.4) * 0.5;
      drag = null;
      if (Math.abs(moved) < 0.2) return front;
      return mod(front - Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved) / STEP)), N);
    },

    fit(t) {
      tall = t;
      far = tall ? reach(cam, 5.8, 9.4) : reach(cam, 11, 5.9);
      close = reach(cam, 7.2, 3.7);
      near = null;
    },

    update(t, dt, p, still) {
      const s = still ? 0 : 1, e = ease(dt, 4.2, still);
      if (drag === null) spun += around(spun, -front * STEP) * e;
      zoom += ((open ? 1 : 0) - zoom) * ease(dt, 3.2, still);
      const z = smooth(zoom);
      table.rotation.y = spun;
      bg.lerp(open ? grounds[front] : red, ease(dt, 4, still));
      floor.material.color.copy(bg);
      scene.fog.color.copy(bg);

      stands.forEach((o, i) => {
        const on = i === front, born = still ? 1 : pop((t - 0.15 - mod(i - front, N) * 0.12) / 1.1);
        o.up += ((on ? 1 : 0) - o.up) * e;
        o.near += ((i === over && !open ? 1 : 0) - o.near) * ease(dt, 9, still);
        if (on && open && drag === null) { o.spin += slide; slide *= still ? 0 : Math.exp(-dt * 3); }
        if (!on || !open) o.spin += around(o.spin, 0) * e;
        o.stand.rotation.y = -spun + o.look.turn + o.spin + Math.sin(t * 0.3 + i) * 0.1 * s + p.x * 0.18 * o.up;
        o.stand.position.y = (1 - born) * -2.6 + o.near * 0.14;
        o.stand.scale.setScalar(0.86 + 0.14 * o.up + 0.03 * o.near);
        o.stand.visible = on || !((open && zoom > 0.6) || (tall && Math.cos(i * STEP + spun) < -0.3));
        if (o.stand.visible) o.tick(t, dt, still, o.up);
      });

      const y = FLOOR + BALL, side = tall ? 1.35 : 2.12, deep = RING + (tall ? 1.5 : lerp(0.75, 1.25, z)), beside = tall ? side : 1.58;
      left.set(lerp(-side, beside, z), y, deep);
      right.set(lerp(side, beside, z), y, deep);
      hop(dot, left, right, t, { beat: lerp(1.5, 1.3, z), rise: lerp(tall ? 1.7 : 2.1, 0.75, z), out: lerp(tall ? 0.5 : 0.7, 0, z), size: tall ? 1 - z : 1, still });
      dot.visible = !tall || z < 0.98;
      dot.material.emissiveIntensity += ((open && grounds[front].r < 0.02 ? 0.55 : 0) - dot.material.emissiveIntensity) * ease(dt, 4, still);   // black on black needs a light in it

      if (tall) {
        const want = fitRoom();
        near = near || want;
        near.dist += (want.dist - near.dist) * e;
        near.aim += (want.aim - near.aim) * e;
      }
      const dist = lerp(far, tall ? near.dist : close, z), pitch = lerp(0.34, stands[front].look.pitch, z) + p.y * 0.06, yaw = p.x * 0.1 + Math.sin(t * 0.2) * 0.04 * s;
      const x = tall ? 0 : lerp(-1.75, -1.2, z), h = tall ? lerp(0.2, near.aim, z) : lerp(0.55, stands[front].look.aim, z), aim = RING * lerp(0.62, 1, z);
      cam.position.set(x + Math.sin(yaw) * dist, h + Math.sin(pitch) * dist, aim + Math.cos(yaw) * Math.cos(pitch) * dist);
      cam.lookAt(x, h, aim);
      scene.fog.near = dist + lerp(0.5, 3, z);
      scene.fog.far = dist + 13;
    },

    over(ray) {
      if (dot.visible && ray.intersectObject(dot.target)[0]) return { kind: "dot" };
      const shown = stands.filter((o) => o.stand.visible);
      if (open) {
        const o = stands[front];
        if (!o.parts) return ray.intersectObject(o.box)[0] ? { kind: "next" } : null;
        const hit = ray.intersectObjects(o.parts, false)[0];
        return hit ? { kind: "part", value: o.value(hit) } : null;
      }
      const hit = ray.intersectObjects(shown.map((o) => o.box), false)[0];
      return hit ? { kind: "stand", i: hit.object.userData.i } : null;
    }
  };
}
