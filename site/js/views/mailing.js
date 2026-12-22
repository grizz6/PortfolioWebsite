// Software Mailing: one dot for each of the 2,000 people on the list. They start as a crowd, fall
// into the three groups k-means found, then split by who bought.
import { st } from "../state.js";
import { title, ask, say, seg, bindSeg } from "./parts.js";

const N = 2000, MOVE = 1100, LAG = 350;
const STEPS = [
  { text: "2,000 people on a software catalog’s mailing list.", groups: null },
  { text: "They fall into three groups, by how long and how active they’ve been.", groups: [[1092, "1,092 long-time", "moss"], [516, "516 gone quiet", "ring"], [392, "392 active", "accent"]] },
  { text: "Shown one buyer and one who isn’t, the model picks the buyer 92 times in 100.", groups: [[1000, "1,000 bought", "accent"], [1000, "1,000 didn’t", "ring"]] }
];
const GOLD = Math.PI * (3 - Math.sqrt(5));
// the same scatter on every visit
const noise = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = Array.from({ length: N }, (_, i) => i).sort((a, b) => noise(a) - noise(b));

export const mailing = {
  html: (p) => `<div class="v-text">${title(p)}${ask(p)}
      ${seg(["Everyone", "Three groups", "Who buys"], "Sort the list")}
      <p class="d-out" aria-live="polite"></p>${say(p)}</div>
    <div class="crowd"><canvas aria-hidden="true"></canvas><div class="tags" aria-hidden="true"></div></div>`,

  mount(root) {
    const box = root.querySelector(".crowd"), cv = box.querySelector("canvas"), ctx = cv.getContext("2d");
    const tags = box.querySelector(".tags"), out = root.querySelector(".d-out");
    const css = getComputedStyle(root), fill = {};
    ["ink", "accent", "moss"].forEach((n) => { fill[n] = css.getPropertyValue("--" + n).trim(); });
    let step = 0, W = 0, H = 0, from = null, to = null, t0 = 0, raf = 0;

    // where every dot goes, its size and its colour
    function plan(k) {
      const g = STEPS[k].groups, dots = new Array(N), marks = [];
      if (!g) {
        const s = Math.sqrt(W * H / N), cols = Math.max(1, Math.round(W / s)), rows = Math.ceil(N / cols);
        for (let i = 0; i < N; i++) {
          const x = (i % cols + 0.5) / cols * W, y = (Math.floor(i / cols) + 0.5) / rows * H;
          dots[mix[i]] = [x + (noise(i + 9) - 0.5) * s * 0.5, y + (noise(i + 77) - 0.5) * s * 0.5, s * 0.27, "ink"];
        }
        return { dots, marks };
      }
      // rounds side by side, stacked, or one large beside two small, whichever comes out largest
      const R = g.map(([n]) => Math.sqrt(n)), gap = 5, lab = 34;
      const sum = R.reduce((a, r) => a + 2 * r + gap, -gap), big = Math.max(...R);
      const ways = [
        [Math.min(W / sum, (H - lab) / (2 * big)), (c) => { let x = (W - sum * c) / 2; return R.map((r) => { const cx = x + r * c; x += (2 * r + gap) * c; return [cx, (H - lab) / 2]; }); }],
        [Math.min(W / (2 * big), (H - lab * g.length) / (sum - gap * (g.length - 1))), (c) => { let y = 0; return R.map((r) => { const cy = y + r * c; y += 2 * r * c + lab; return [W / 2, cy]; }); }]
      ];
      if (g.length === 3) {
        const side = Math.max(R[1], R[2]), w = 2 * R[0] + gap + 2 * side;
        ways.push([Math.min(W / w, (H - lab * 2) / (2 * (R[1] + R[2])), (H - lab) / (2 * R[0])), (c) => {
          const x = (W - w * c) / 2, h = 2 * (R[1] + R[2]) * c + lab * 2, y = (H - h) / 2, sx = x + (2 * R[0] + gap + side) * c;
          return [[x + R[0] * c, (H - lab) / 2], [sx, y + R[1] * c], [sx, y + (2 * R[1] + R[2]) * c + lab]];
        }]);
      }
      const [best, at] = ways.reduce((a, b) => (b[0] > a[0] ? b : a)), c = Math.max(best, 0.5), mid = at(c);
      let i = 0;
      g.forEach(([n, label, look], j) => {
        for (let m = 0; m < n; m++, i++) {
          const r = c * 0.97 * Math.sqrt(m + 0.5), a = m * GOLD;
          dots[mix[i]] = [mid[j][0] + r * Math.cos(a), mid[j][1] + r * Math.sin(a), c * 0.62, look];
        }
        marks.push([mid[j][0], mid[j][1] + R[j] * c + 6, label]);
      });
      return { dots, marks };
    }

    function draw(now) {
      raf = 0;
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;
      const paths = { ink: new Path2D(), accent: new Path2D(), moss: new Path2D(), ring: new Path2D() };
      for (let i = 0; i < N; i++) {
        const b = to.dots[i], a = from ? from.dots[i] : b;
        let e = from ? Math.min(1, Math.max(0, (t - noise(i) * LAG) / MOVE)) : 1;
        e = e * e * e * (e * (6 * e - 15) + 10);
        const x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e, r = a[2] + (b[2] - a[2]) * e;
        const p = paths[e < 0.5 ? a[3] : b[3]];
        p.moveTo(x + r, y);
        p.arc(x, y, r, 0, Math.PI * 2);
      }
      for (const n in fill) { ctx.fillStyle = fill[n]; ctx.fill(paths[n]); }
      ctx.strokeStyle = fill.ink; ctx.stroke(paths.ring);
      if (from && t < MOVE + LAG) raf = requestAnimationFrame(draw); else from = null;
    }

    function show(moving) {
      if (!W || !H) return;
      from = moving && !st.reduce ? to : null;
      to = plan(step);
      tags.replaceChildren(...to.marks.map(([x, y, label]) => {
        const s = document.createElement("span");
        s.textContent = label;
        s.style.left = x.toFixed(1) + "px";
        s.style.top = y.toFixed(1) + "px";
        return s;
      }));
      t0 = performance.now();
      if (raf) cancelAnimationFrame(raf);
      draw(t0);
    }
    const mark = bindSeg(root, (i) => set(i));
    function set(i) {
      step = i;
      mark(i);
      out.textContent = STEPS[i].text;
      show(true);
    }
    set(0);
    new ResizeObserver(() => {
      const w = box.clientWidth, h = box.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (w === W && h === H) return;
      W = w; H = h;
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      show(false);
    }).observe(box);
    return { arrive: (soon) => soon(900, () => set(1)) };
  }
};
