// Silk: thin threads through any points, spun into one mesh.
import * as THREE from "../vendor/three.module.min.js";

export function silk(lines, radius, sides = 5) {
  const position = [], normal = [], index = [], t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3();
  for (const line of lines) {
    const start = position.length / 3;
    line.forEach((p, i) => {
      t.subVectors(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 1, 0)]).normalize();
      up.set(0, 0, 1);
      if (Math.abs(t.z) > 0.9) up.set(0, 1, 0);
      a.crossVectors(t, up).normalize();
      b.crossVectors(a, t);
      for (let k = 0; k < sides; k++) {
        const w = k / sides * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), x = a.x * c + b.x * s, y = a.y * c + b.y * s, z = a.z * c + b.z * s;
        normal.push(x, y, z);
        position.push(p.x + x * radius, p.y + y * radius, p.z + z * radius);
        if (i) {
          const q = start + (i - 1) * sides, n = (k + 1) % sides;
          index.push(q + k, q + n, q + sides + k, q + n, q + sides + n, q + sides + k);
        }
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

// the thread between two spokes, sagging towards the middle
export function sag(from, to, middle, k = 0.16, steps = 8) {
  const bend = from.clone().add(to).multiplyScalar(0.5).lerp(middle, k);
  return new THREE.QuadraticBezierCurve3(from, bend, to).getPoints(steps);
}
