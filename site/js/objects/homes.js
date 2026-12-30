// Mortgage Payback: a hundred homes that will stop paying. The ones the model catches light up and rise.
import { ease, hash, pop } from "../util.js";
import { THREE, std, solid, many, polish } from "./kit.js";

const N = 100, CAUGHT = [69, 81];   // at 50% risk and at 35%, from the report

export function homes(mirror) {
  const g = new THREE.Group();
  const walls = many(new THREE.BoxGeometry(0.17, 0.15, 0.17).translate(0, 0.075, 0), std("#ffffff"), N);
  const roofs = many(new THREE.ConeGeometry(0.152, 0.13, 4, 1).rotateY(Math.PI / 4).translate(0, 0.215, 0), std("#ffffff"), N);
  const base = solid(new THREE.BoxGeometry(2.86, 0.09, 2.86), polish(std("#3c0811", { roughness: 0.22 }), { mirror, near: "vec2 q=max(abs(fract(p.xz/.275)-.5)*.275-.085,0.); near=1.-.6*exp(-length(q)/.04);" }));
  base.position.y = 0.045;
  g.add(base, walls, roofs);

  const white = new THREE.Color("#f3e8e3"), gold = new THREE.Color("#ffa92e"), dark = new THREE.Color("#5a0c18"), warm = new THREE.Color("#8f1a2b");
  const o = new THREE.Object3D(), c = new THREE.Color(), lit = new Float32Array(N);
  let choice;
  return {
    g, top: { mesh: base, high: 0.09 },
    show(i) { choice = i; },
    tick(t, dt, still) {
      const n = choice === undefined ? CAUGHT[still || t % 8 > 3.6 ? 1 : 0] : CAUGHT[choice];
      for (let i = 0; i < N; i++) {
        const rank = (i * 37 + 11) % N, fresh = rank >= CAUGHT[0] && rank < CAUGHT[1];   // scattered, the same every time
        lit[i] += ((rank < n ? 1 : 0) - lit[i]) * ease(dt, 3 + hash(i, 4) * 5, still);
        const up = fresh ? pop(lit[i]) * 0.06 + Math.sin(Math.min(1, lit[i]) * Math.PI) * 0.28 : 0;
        o.position.set((i % 10 - 4.5) * 0.275, 0.09 + lit[i] * 0.1 + up, (Math.floor(i / 10) - 4.5) * 0.275);
        o.updateMatrix();
        walls.setMatrixAt(i, o.matrix);
        roofs.setMatrixAt(i, o.matrix);
        walls.setColorAt(i, c.copy(dark).lerp(white, lit[i]));
        roofs.setColorAt(i, c.copy(warm).lerp(gold, lit[i]));
      }
      for (const m of [walls, roofs]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  };
}
