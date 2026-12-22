// Complaint Radar: every bank keeps its direction and moves in or out as the order changes. The
// closer to the middle, the higher it ranks.
import { banks } from "../../data/banks.js";
import { title, ask, say, seg, bindSeg, esc, nth, num } from "./parts.js";

const place = (key) => { const o = [...banks].sort((a, b) => b[key] - a[key]); return banks.map((b) => o.indexOf(b)); };
const ORDER = [place("complaints"), place("rate")];
const most = Math.max(...banks.map((b) => b.complaints));
const SWEEP = 7;   // seconds for one turn of the beam; css/projects.css has the same number

export const radar = {
  html: (p) => `<div class="v-text">${title(p)}${ask(p)}
      ${seg(["Most complaints", "For their size"], "Rank the banks by")}
      <p class="r-out" aria-live="polite"><b></b><span></span></p>
      ${say(p)}</div>
    <div class="radar"><i class="ring"></i><i class="ring"></i><i class="ring"></i><i class="beam"></i>
      ${banks.map((b) => `<button type="button" class="blip" style="--s:${(2 + 6.6 * Math.sqrt(b.complaints / most)).toFixed(2)}%;--at:${(((450 - b.turn) % 360) / 360 * SWEEP).toFixed(2)}s" aria-label="${esc(b.name)}"><i></i><span>${esc(b.name)}</span></button>`).join("")}
    </div>`,

  mount(root) {
    const blips = Array.from(root.querySelectorAll(".blip"));
    const name = root.querySelector(".r-out b"), text = root.querySelector(".r-out span");
    let order = 0, who = banks.findIndex((b) => b.name === "Capital One");
    const tell = () => {
      const b = banks[who];
      name.textContent = b.name;
      text.textContent = `${nth(ORDER[0][who] + 1)} for credit card complaints (${num(b.complaints)}), ${nth(ORDER[1][who] + 1)} for its size.`;
      blips.forEach((x, i) => x.classList.toggle("on", i === who));
    };
    const mark = bindSeg(root, (i) => set(i));
    function set(i) {
      order = i;
      mark(i);
      blips.forEach((x, k) => {
        const n = ORDER[i][k], r = 9 + n / (banks.length - 1) * 35.5, a = banks[k].turn * Math.PI / 180;
        x.style.left = (50 + r * Math.cos(a)).toFixed(2) + "%";
        x.style.top = (50 - r * Math.sin(a)).toFixed(2) + "%";
        x.classList.toggle("top", n < 3);
      });
    }
    blips.forEach((x, i) => {
      const pick = () => { who = i; tell(); };
      x.addEventListener("click", pick);
      x.addEventListener("focus", pick);
      x.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pick(); });
    });
    set(order);
    tell();
    return { arrive: (soon) => soon(900, () => set(1)) };
  }
};
