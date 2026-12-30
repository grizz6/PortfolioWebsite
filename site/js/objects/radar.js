// Complaint Radar: every ball is a bank, larger for more complaints. It keeps its direction and moves in
// or out as the order changes: the closer to the middle, the higher it ranks.
import { banks } from "../../data/banks.js";
import { ease, mod } from "../util.js";
import { THREE, std, gold, solid, polish } from "./kit.js";

const place = (key) => { const o = [...banks].sort((a, b) => b[key] - a[key]); return banks.map((b) => o.indexOf(b)); };
const ORDER = [place("complaints"), place("rate")];
const most = Math.max(...banks.map((b) => b.complaints));
const FAN = 0.9;   // how wide the beam is, in radians
const COLOURS = ["#ffb03a", "#f8ebe5", "#e79a86"].map((c) => new THREE.Color(c));

// Every ball keeps some of the light of the room from the dish: as much as it covers of what a place there sees above it.
const NEAR = `if(vSide.y>.9) for(int i=0;i<${banks.length};i++){ vec3 v=uBalls[i].xyz-p; float q=dot(v,v); near*=1.-min(.85,v.y*uBalls[i].w*uBalls[i].w/(q*sqrt(q))); }`;

export function radar(mirror) {
  const round = banks.map(() => new THREE.Vector4());
  const skin = polish(std("#7a1022", { roughness: 0.16 }), { mirror, near: NEAR, more: `uniform vec4 uBalls[${banks.length}];`, uniforms: { uBalls: { value: round } } });
  const g = new THREE.Group(), dish = solid(new THREE.CylinderGeometry(1.42, 1.5, 0.14, 128), skin), line = gold();
  dish.position.y = 0.07;
  g.add(dish);
  for (const r of [0.45, 0.88, 1.3]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 8, 128).rotateX(Math.PI / 2), line);
    ring.position.y = 0.146;
    g.add(ring);
  }
  const beam = new THREE.Mesh(new THREE.CircleGeometry(1.36, 48, 0, FAN).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 p;void main(){float a=atan(-p.z,p.x)/.9;gl_FragColor=vec4(1.,.42,.28,a*a*.62);\n#include <colorspace_fragment>\n}"
  }));
  beam.position.y = 0.15;
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 10, 64).rotateX(Math.PI / 2), line);   // round the picked bank
  halo.position.y = 0.155;
  g.add(beam, halo);

  const balls = banks.map((b, i) => {
    const r = 0.045 + Math.sqrt(b.complaints / most) * 0.135, m = solid(new THREE.SphereGeometry(r, 32, 20), std(COLOURS[1]));
    m.userData = { i, r, a: b.turn * Math.PI / 180, d: 0, up: 0 };
    g.add(m);
    return m;
  });

  let order = 1, picked = -1, first = true;
  return {
    g, top: { mesh: dish, high: 0.14 }, parts: balls, value: (hit) => hit.object.userData.i,
    show(choice, who = -1) { order = choice === undefined ? 1 : choice; picked = who; },
    tick(t, dt, still) {
      beam.rotation.y = mod(t * FAN, Math.PI * 2) - FAN;
      const e = first ? 1 : ease(dt, 3.4, still), quick = ease(dt, 9, still);
      first = false;
      balls.forEach((m, i) => {
        const u = m.userData, rank = ORDER[order][i], near = 0.26 + rank / 18 * 0.98;
        u.d += (near - u.d) * e;
        u.up += ((i === picked ? 1 : 0) - u.up) * quick;
        const since = mod(beam.rotation.y + FAN - u.a, Math.PI * 2);   // how far the beam has gone past it
        const jump = still ? 0 : 0.34 * Math.exp(-since * 1.1) * Math.abs(Math.sin(since * 5));
        m.position.set(Math.cos(u.a) * u.d, 0.14 + u.r + jump * (1 - u.up) + u.up * 0.16, -Math.sin(u.a) * u.d);
        m.scale.setScalar(1 + u.up * 0.18);
        round[i].set(m.position.x, m.position.y - 0.07, m.position.z, u.r * m.scale.x);
        m.material.color.lerp(COLOURS[rank < 3 ? 0 : rank < 11 ? 1 : 2], e);
      });
      halo.visible = picked >= 0;
      if (picked >= 0) {
        const u = balls[picked].userData;
        halo.position.set(Math.cos(u.a) * u.d, 0.155, -Math.sin(u.a) * u.d);
        halo.scale.setScalar((u.r + 0.07) * (0.6 + 0.4 * u.up));
      }
    }
  };
}
