// The page of a project: its object on a stand, close enough to pick at. Drag to turn it. The marble hops
// beside it and leads on to the next one.
import * as THREE from "../vendor/three.module.min.js";
import { studio, sun, reach, lacquer } from "../gl/light.js";
import { marble, hop } from "../gl/marble.js";
import { ease, pop } from "../util.js";
import { OBJECTS } from "../objects/all.js";

const FLOOR = -0.24, BALL = 0.2;

export default function project(renderer, projects) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 90), bg = new THREE.Color();
  scene.background = bg;
  scene.fog = new THREE.Fog(bg, 14, 26);
  scene.environment = studio(renderer, "#5b4a47", [["#fffaf6", 8, 6, 4, -6, 9, 5], ["#ffe6da", 3, 3, 8, 9, 2, 5], ["#ffffff", 3, 6, 1.4, 0, 9, -6]]);
  scene.environmentIntensity = 0.8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: bg, roughness: 0.75 }));
  floor.receiveShadow = true;
  floor.position.y = FLOOR;
  const key = sun(3.1, [-6, 10, 6], 4.6), dot = marble(BALL);
  dot.material.emissive.set("#a81c33");
  dot.material.emissiveIntensity = 0;
  scene.add(floor, key, key.target, dot);

  const plate = new THREE.CylinderGeometry(1.66, 1.7, 0.2, 128), black = lacquer({ roughness: 0.2 });
  const box = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.9, 24).translate(0, 0.7, 0), new THREE.MeshBasicMaterial({ visible: false }));
  scene.add(box);
  const stands = projects.map((p) => {
    const look = OBJECTS[p.view], o = look.make(), stand = new THREE.Group(), foot = new THREE.Mesh(plate, black);
    foot.castShadow = foot.receiveShadow = true;
    foot.position.y = -0.14;
    o.g.position.y = -0.03;
    stand.add(foot, o.g);
    stand.visible = false;
    scene.add(stand);
    return { ...o, look, stand, ground: new THREE.Color(p.ground) };
  });

  const one = new THREE.Vector3(), two = new THREE.Vector3(), at = (n) => (n % 2 ? two : one);
  let front = 0, tall = false, side = -1.05, close = 0, spin = 0, drag = null, slide = 0;   // slide: the speed it is let go with
  let room = [0.35, 0.8], near = null;   // the part of a tall screen the words leave free, and the camera's distance and height for it

  // the distance and the height that put the object in front in that room
  function fitRoom() {
    const { pitch, high, back } = stands[front].look, c = Math.cos(pitch), k = Math.sin(pitch);
    const low = FLOOR * c - 1.75 * k, top = high * c + back * k, share = Math.max(0.24, room[1] - room[0]);
    const view = Math.max((top - low) / share, 3.9 / cam.aspect) * 1.04;
    return { dist: view / 2 / Math.tan(cam.fov * Math.PI / 360), aim: ((top + low) / 2 - (0.5 - (room[0] + room[1]) / 2) * view) / c };
  }

  return {
    scene, cam, gate: dot,

    enter(i) {
      front = i;
      spin = slide = 0;
      drag = near = null;
      stands.forEach((o, k) => { o.stand.visible = k === i; });
      bg.copy(stands[i].ground);
      floor.material.color.copy(bg);
      scene.fog.color.copy(bg);
      dot.material.emissiveIntensity = bg.r < 0.02 ? 0.55 : 0;   // black on black needs a light in it
    },
    show(...what) { stands[front].show(...what); },
    // the words end at `top` and start again at `bottom`, in shares of the height
    leave(top, bottom) { room = [top, bottom]; },

    // turning the object; x is in widths of the screen, and the speed in widths a second
    pull(x) {
      if (drag === null) drag = spin;
      const to = drag + x * 4.5;
      slide = 0;
      spin = to;
    },
    release(speed) { drag = null; slide = speed * 4.5; },

    fit(t) {
      tall = t;
      const short = window.innerHeight < 600;            // the words take more of a short screen
      side = short ? -1.35 : -1.05;
      close = short ? reach(cam, 8.2, 4.3) : reach(cam, 7.2, 3.9);
      near = null;
      const y = FLOOR + BALL, x = tall ? 1.42 : 1.4;
      one.set(x, y, tall ? 1.1 : 1.45);
      two.set(x + (tall ? 0.1 : 0.5), y, tall ? -0.9 : 0.25);
    },

    update(t, dt, p, still) {
      const s = still ? 0 : 1, o = stands[front], born = still ? 1 : pop((t - 0.1) / 1.1);
      if (drag === null) { spin += slide * dt; slide *= still ? 0 : Math.exp(-dt * 2.6); }
      o.stand.rotation.y = o.look.turn + spin + Math.sin(t * 0.3) * 0.1 * s + p.x * 0.18 + (1 - born) * -1.6;
      o.stand.position.y = (1 - born) * -1.4;
      o.tick(t, dt, still, 1);
      hop(dot, at, t, { beat: 1.3, rise: 0.72, size: tall ? 0.72 : 1, still });

      if (tall) {
        const want = fitRoom(), e = ease(dt, 4.2, still);
        near = near || want;
        near.dist += (want.dist - near.dist) * e;
        near.aim += (want.aim - near.aim) * e;
      }
      const dist = tall ? near.dist : close, pitch = o.look.pitch + p.y * 0.06, yaw = p.x * 0.1 + Math.sin(t * 0.2) * 0.04 * s, x = tall ? 0 : side, h = tall ? near.aim : o.look.aim;
      cam.position.set(x + Math.sin(yaw) * dist, h + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
      cam.lookAt(x, h, 0);
      scene.fog.near = dist + 3;
      scene.fog.far = dist + 13;
    },

    over(ray) {
      if (ray.intersectObject(dot.target)[0]) return { kind: "gate" };
      const o = stands[front];
      if (!o.parts) return ray.intersectObject(box)[0] ? { kind: "next" } : null;
      const hit = ray.intersectObjects(o.parts, false)[0];
      return hit ? { kind: "part", value: o.value(hit) } : null;
    },
    press() {}
  };
}
