// 911 Calls: one day as a ring, midnight at the back and noon in front. Each hour is a stack of
// ambulance, traffic and fire calls. Asking for one kind leaves only that one standing.
import { calls } from "../../data/calls.js";
import { around, ease, smooth } from "../util.js";
import { lacquer } from "../gl/light.js";
import { THREE, std, gold, solid, many } from "./kit.js";

const KINDS = ["EMS", "Traffic", "Fire"], COLOURS = ["#8a1428", "#ffab30", "#efb6a6"];
const TOP = 1.5;   // how tall the busiest hour stands
const highest = (list) => Math.max(...list);
const ALL = highest(calls.EMS.map((_, h) => KINDS.reduce((sum, k) => sum + calls[k][h], 0)));
const angle = (h) => Math.PI / 2 - (h + 0.5) / 24 * Math.PI * 2;

export function hours() {
  const g = new THREE.Group(), wedge = new THREE.Shape(), half = Math.PI / 24 * 0.86;
  wedge.absarc(0, 0, 1.42, -half, half, false);
  wedge.absarc(0, 0, 0.8, half, -half, true);
  wedge.closePath();
  const geometry = new THREE.ExtrudeGeometry(wedge, { depth: 1, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2);
  const bars = KINDS.map((_, k) => many(geometry, std(COLOURS[k]), 24));
  const hub = solid(new THREE.CylinderGeometry(0.66, 0.7, 0.1, 96), lacquer()), hand = new THREE.Group(), stick = solid(new THREE.BoxGeometry(0.52, 0.03, 0.045), gold());
  hub.position.y = 0.05;
  stick.position.set(0.28, 0.13, 0);
  hand.add(stick);
  g.add(...bars, hub, hand);

  const o = new THREE.Object3D(), tall = KINDS.map(() => new Float32Array(24)), out = new Float32Array(24);
  let kind = 0, picked = -1;
  return {
    g, parts: bars, value: (hit) => hit.instanceId,
    show(choice, hour = -1) { kind = choice || 0; picked = hour; },
    tick(t, dt, still) {
      const now = (t * 1.6) % 24;
      hand.rotation.y += around(hand.rotation.y, picked < 0 ? angle(now - 0.5) : angle(picked)) * (picked < 0 ? 1 : ease(dt, 10, still));
      for (let h = 0; h < 24; h++) {
        const gap = Math.abs(h + 0.5 - now), d = Math.min(gap, 24 - gap);
        const wave = still || picked >= 0 ? 1 : 1 + 0.16 * Math.exp(-d * d * 0.7), born = still ? 1 : smooth((t - h * 0.04) / 0.8);
        out[h] += ((h === picked ? 1 : 0) - out[h]) * ease(dt, 12, still);
        let y = out[h] * 0.1;
        KINDS.forEach((name, k) => {
          const want = kind === 0 ? calls[name][h] / ALL : kind === k + 1 ? calls[name][h] / highest(calls[name]) : 0;
          tall[k][h] += (want * TOP - tall[k][h]) * ease(dt, 5, still);
          const v = Math.max(0.0005, tall[k][h] * wave * born);
          o.position.set(0, y, 0);
          o.rotation.y = angle(h);
          o.scale.set(1 + out[h] * 0.1, v * 0.985, 1 + out[h] * 0.1);
          o.updateMatrix();
          bars[k].setMatrixAt(h, o.matrix);
          y += v;
        });
      }
      for (const m of bars) m.instanceMatrix.needsUpdate = true;
    }
  };
}
