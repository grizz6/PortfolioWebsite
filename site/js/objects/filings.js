// Filings Q&A: a stack of annual reports, with the page an answer came from held up over it. A new
// question sends the page back into the stack and brings up another.
import { answers } from "../../data/answers.js";
import { ease, hash, lerp } from "../util.js";
import { THREE, std, solid } from "./kit.js";

const SHEETS = 16;

// one printed page; with an answer, its sentence stands out in gold
function page(answer) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 720; c.height = 960;
  x.fillStyle = "#faf4f0";
  x.fillRect(0, 0, 720, 960);
  const grey = (y, w) => { x.fillStyle = "#cbbfba"; x.fillRect(60, y, w, 8); };
  if (!answer) for (let k = 0; k < 36; k++) grey(80 + k * 23, k % 6 === 5 ? 340 : 600);
  else {
    x.fillStyle = "#17090b";
    x.font = '900 46px "Inter Tight"';
    x.fillText("Risk Factors", 60, 104);
    x.font = '400 25px "Inter Tight"';
    x.fillText(answer.chip + ", Form 10-K", 60, 146);
    x.font = '800 38px "Inter Tight"';
    const rows = [];
    let row = "";
    for (const w of answer.quote.split(" ")) {
      if (row && x.measureText(row + w).width > 590) { rows.push(row.trim()); row = ""; }
      row += w + " ";
    }
    rows.push(row.trim());
    for (let k = 0; k < 7; k++) grey(196 + k * 21, k % 4 === 3 ? 380 : 600);
    rows.forEach((r, i) => {
      const y = 404 + i * 52;
      x.fillStyle = "#f7a328";
      x.fillRect(54, y - 38, x.measureText(r).width + 14, 50);
      x.fillStyle = "#17090b";
      x.fillText(r, 60, y);
    });
    for (let y = 404 + rows.length * 52, k = 0; y < 900; y += 21, k++) grey(y, k % 4 === 3 ? 300 : 600);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function filings() {
  const g = new THREE.Group(), geometry = new THREE.BoxGeometry(1.5, 0.028, 2), edge = std("#f4e9e3"), pages = [];
  const get = (i) => (pages[i] = pages[i] || page(answers[i]));
  const plain = new THREE.MeshStandardMaterial({ map: page(), roughness: 0.8 }), shown = new THREE.MeshStandardMaterial({ map: get(0), roughness: 0.75 });
  const sheets = Array.from({ length: SHEETS }, (_, i) => {
    const m = solid(geometry, [edge, edge, plain, edge, edge, edge]);
    m.position.set(hash(i, 1) * 0.12 - 0.06, 0, hash(i, 2) * 0.12 - 0.06);
    m.rotation.y = (hash(i, 3) - 0.5) * 0.24;
    g.add(m);
    return m;
  });
  const lift = solid(geometry, [edge, edge, shown, edge, edge, edge]);
  g.add(lift);

  let want = 0, on = 0, away = 0;   // away: 1 when the page lies in the stack
  return {
    g,
    show(choice) { want = choice === undefined ? 0 : choice; },
    tick(t, dt, still, up) {
      const s = still ? 0 : 1;
      if (want !== on && (still || away > 0.94)) { on = want; shown.map = get(on); }
      away += ((want !== on ? 1 : 0) - away) * ease(dt, want !== on ? 9 : 5, still);
      const k = (0.25 + 0.75 * up) * (1 - away), b = Math.sin(t * 1.1) * s;
      lift.position.set(0, lerp(0.76 + k * 0.8, 0.72, away) + b * 0.04 * (1 - away), 0.1 + k * 0.1);
      lift.rotation.set((0.28 + 0.62 * k) * (1 - away) + b * 0.02, 0.1 * Math.sin(t * 0.7) * s, 0);
      sheets.forEach((m, i) => { m.position.y = 0.03 + i * 0.044 + (0.012 * Math.max(0, Math.sin(t * 1.6 - i * 0.35)) + away * 0.02 * Math.sin(i * 2 + t * 20)) * s; });
    }
  };
}
