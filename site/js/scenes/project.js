// The page of a project: its object on a stand, close enough to pick at. Drag to turn it. Its name
// stands beside it in letters; a click on it leads back to Projects.
import * as THREE from "../vendor/three.module.min.js";
import { falloff, studio, sun, reach, lacquer } from "../gl/light.js";
import { Mirror, beam, polish } from "../gl/sheen.js";
import { thrift } from "../pace.js";
import { forge, plates, setLines } from "../gl/letters.js";
import { gulp, within } from "../gl/marble.js";
import { SETTLED } from "../state.js";
import { clamp, ease, pop } from "../util.js";
import { OBJECTS } from "../objects/all.js";

const FLOOR = -0.24, NEAR = 4;           // NEAR: how far in front of the camera the name stands

export default function* project(renderer, projects) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 90), bg = new THREE.Color();
  scene.background = bg;
  scene.fog = new THREE.Fog(bg, 14, 26);
  scene.environment = studio(renderer, "#5b4a47", [["#fffaf6", 8, 6, 4, -6, 9, 5], ["#ffe6da", 3, 3, 8, 9, 2, 5], ["#ffffff", 3, 6, 1.4, 0, 9, -6], ["#ffb98a", 7, 9, 1.6, 5, 4, -9], ["#ffd8c4", 5, 1.2, 9, -10, 3, -5]]);
  scene.environmentIntensity = 0.8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: bg, roughness: 0.75 }));
  floor.receiveShadow = true;
  floor.renderOrder = 1;                 // after what stands on it
  floor.position.y = FLOOR;
  const key = sun(3.1, [-6, 10, 6], 4.6);
  /* the stand takes some of the light from the floor around it */
  polish(floor.material, { near: "float d=max(0.,length(p.xz)-1.7); near=1.-.7*(1.-d/sqrt(d*d+.07));" });
  const dim = { value: 1 };                // on a light ground it would only look dirty
  falloff(floor.material, { at: [0, 0, 0], near: 1.6, far: 8, less: dim });
  const mirror = new Mirror(), air = beam(key, { wide: 1.9, long: 6, floor: FLOOR + 0.2 });
  scene.add(floor, key, key.target, air);

  const plate = new THREE.CylinderGeometry(1.66, 1.7, 0.2, 128), black = polish(lacquer({ roughness: 0.2 }), { mirror });
  const box = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.9, 24).translate(0, 0.7, 0), new THREE.MeshBasicMaterial({ visible: false }));
  scene.add(box);
  const stands = [];
  for (const p of projects) {
    yield;
    yield* forge(p.lines, { depth: 0.1, fine: false });
    const look = OBJECTS[p.view], o = look.make(mirror), stand = new THREE.Group(), foot = new THREE.Mesh(plate, black);
    foot.castShadow = foot.receiveShadow = true;
    foot.position.y = -0.14;
    o.g.position.y = -0.03;
    stand.add(foot, o.g);
    const top = o.top || { mesh: foot, high: -0.01 };                // what the object is mirrored in
    stand.visible = false;
    scene.add(stand);
    yield;
    stands.push({ ...o, look, stand, foot, top, light: p.dark ? 0.062 : 0.028, ground: new THREE.Color(p.ground), name: name(p) });
  }
  yield;

  /* the name, one group for each line; it keeps its place on the screen */
  function name(p) {
    const ink = p.dark ? new THREE.MeshPhysicalMaterial({ color: "#fbf4f0", roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15, emissive: "#fbf4f0", emissiveIntensity: 0.16 }) : lacquer({ roughness: 0.25 });
    const g = new THREE.Group(), all = [];
    const rows = p.lines.map((line) => {
      const row = new THREE.Group(), l = setLines([line], ink, { depth: 0.1, fine: false, track: -0.008 });
      const pads = plates(l, { group: row });
      l.forEach((o, i) => { o.lift = 0; o.pad = pads[i]; pads[i].userData.i = all.length; o.m.castShadow = o.m.receiveShadow = false; row.add(o.m); all.push(o); });
      g.add(row);
      return row;
    });
    const dot = within(all, 0.08, ink);                    // made of what the letters are made of
    dot.castShadow = false;
    g.visible = false;
    scene.add(g);
    return { g, rows, all, dot, pads: all.map((l) => l.pad), spots: rows.map(() => ({ x: 200, y: 200, size: 20 })) };   // somewhere on the screen until the page is measured, so that warm() gets the letters ready
  }

  let front = 0, over = -1, tall = false, side = -1.05, close = 0, spin = 0, drag = null, held = 0, slide = 0, came = Infinity;   // slide: the speed it is let go with; came: when a ball went into its name
  let room = [0.35, 0.8], near = null;   // the part of a tall screen the words leave free, and the camera's distance and height for it

  // the distance and the height that put the object in front in that room
  function fitRoom() {
    const { pitch, high, back } = stands[front].look, c = Math.cos(pitch), k = Math.sin(pitch);
    const low = FLOOR * c - 1.75 * k, top = high * c + back * k, share = Math.max(0.24, room[1] - room[0]);
    const view = Math.max((top - low) / share, 3.9 / cam.aspect) * 1.04;
    return { dist: view / 2 / Math.tan(cam.fov * Math.PI / 360), aim: ((top + low) / 2 - (0.5 - (room[0] + room[1]) / 2) * view) / c };
  }

  return {
    scene, cam,
    get ball() { return stands[front].name.dot; },

    enter(i, settled) {
      front = i;
      came = settled ? SETTLED : Infinity;
      stands[i].name.dot.sink();
      spin = slide = 0;
      drag = near = null;
      over = -1;
      stands.forEach((o, k) => { o.stand.visible = o.name.g.visible = k === i; });
      bg.copy(stands[i].ground);
      floor.material.color.copy(bg);
      scene.fog.color.copy(bg);
      dim.value = projects[i].dark ? 0.72 : 0.97;
    },
    pour(project, letter) { stands[front].name.dot.pick(letter); },       // where the ink comes from when you leave
    show(...what) { stands[front].show(...what); },
    // The words of project i end at `top` and start again at `bottom`, in shares of the height. `spots` are
    // the lines of its name: where each starts, where its letters stand, and their size, in pixels.
    leave(i, top, bottom, spots) { room = [top, bottom]; stands[i].name.spots = spots; },
    hover(hit) { over = hit && hit.kind === "gate" ? hit.i : -1; },

    // turning the object; x is in widths of the screen, and the speed in widths a second
    pull(x) {
      if (drag === null) { drag = spin; held = 0; }
      slide = 0;
      held = x * 4.5;
    },
    release(speed) { drag = null; slide = speed * 4.5; },

    fit(t) {
      tall = t;
      const short = window.innerHeight < 600;            // the words take more of a short screen
      side = short ? -1.35 : -1.05;
      close = short ? reach(cam, 8.2, 4.3) : reach(cam, 7.2, 3.9);
      near = null;
    },

    update(t, dt, p, still) {
      const s = still ? 0 : 1, o = stands[front], born = still ? 1 : pop((t - 0.1) / 1.1);
      if (drag !== null) spin += (drag + held - spin) * ease(dt, 26, still);        // evenly, however unevenly the finger is reported
      if (drag === null) { spin += slide * dt; slide *= still ? 0 : Math.exp(-dt * 2.6); }
      o.stand.rotation.y = o.look.turn + spin + Math.sin(t * 0.3) * 0.1 * s + p.x * 0.18 + (1 - born) * -1.6;
      o.stand.position.y = (1 - born) * -1.4;
      o.tick(t, dt, still, 1);
      air.ready(o.light * clamp(born), t);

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

      const n = o.name, unit = 2 * NEAR * Math.tan(cam.fov * Math.PI / 360) / window.innerHeight;
      n.g.position.copy(cam.position);
      n.g.quaternion.copy(cam.quaternion);
      n.rows.forEach((row, k) => {
        const at = n.spots && n.spots[k];
        row.visible = !!at;
        if (!at) return;
        row.scale.setScalar(at.size * unit);
        row.position.set((at.x - window.innerWidth / 2) * unit, (window.innerHeight / 2 - at.y) * unit, -NEAR);
      });
      n.all.forEach((l, i) => {
        const here = still ? 1 : pop((t - 0.05 - i * 0.03) / 0.8);
        l.lift += (Math.max(0, 1 - Math.abs(i - over) * 0.5) * (over >= 0 ? 1 : 0) - l.lift) * ease(dt, 10, still);
        l.m.position.set(l.x, l.y + l.lift * 0.03 + Math.sin(t * 0.8 + i * 0.7) * 0.004 * s, (here - 1) * 0.5 + l.lift * 0.16);
        l.m.rotation.set(0, p.x * 0.1, 0);
        l.m.scale.setScalar(clamp(here, 0.01, 1.1));
      });
      const wide = still ? 0 : gulp(t - came);
      n.dot.landed.m.scale.x *= 1 + wide;
      n.dot.landed.m.scale.y *= 1 - wide * 0.8;
    },

    // first what the top of the stand mirrors, then everything
    draw(target) {
      const o = stands[front];
      if (thrift.mirror || target) {
        renderer.shadowMap.autoUpdate = false;            // the shadows of the picture before are good enough for it
        mirror.draw(renderer, scene, cam, o.stand.position.y - 0.03 + o.top.high, [floor, o.foot, o.top.mesh, o.name.g, air]);
        renderer.shadowMap.autoUpdate = true;
      }
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
    },

    over(ray) {
      const o = stands[front], letter = o.name.spots && ray.intersectObjects(o.name.pads, false)[0];
      if (letter) return { kind: "gate", i: letter.object.userData.i };
      if (!o.parts) return ray.intersectObject(box)[0] ? { kind: "next" } : null;
      const hit = ray.intersectObjects(o.parts, false)[0];
      return hit ? { kind: "part", value: o.value(hit) } : null;
    },
    press() {}
  };
}
