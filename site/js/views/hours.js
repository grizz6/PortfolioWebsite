// 911 Calls: one bar for each hour of the day, stacked by the kind of call. Picking a kind leaves
// only that one standing.
import { calls } from "../../data/calls.js";
import { st } from "../state.js";
import { title, ask, say, seg, bindSeg, num } from "./parts.js";

const all = calls.EMS.map((_, h) => calls.EMS[h] + calls.Traffic[h] + calls.Fire[h]);
const KIND = [
  { name: "All calls", what: "calls", by: all },
  { key: "EMS", name: "Ambulance", what: "ambulance calls", by: calls.EMS },
  { key: "Traffic", name: "Traffic", what: "traffic calls", by: calls.Traffic },
  { key: "Fire", name: "Fire", what: "fire calls", by: calls.Fire }
];
const clock = (h) => (h === 0 ? "Midnight" : h === 12 ? "Noon" : (h % 12) + (h < 12 ? " AM" : " PM"));
const top = (by) => by.indexOf(Math.max(...by));

export const hours = {
  html: (p) => `<div class="v-text">${title(p)}${ask(p)}</div>
    <div class="h-row"><p class="h-out" aria-live="polite"><b></b><span></span></p>
      <div>${seg(KIND.map((k) => k.name), "Kind of call")}${say(p)}</div></div>
    <div class="day">${all.map((_, h) => `<button type="button" aria-label="${clock(h)}"><i><s></s><s></s><s></s></i>${h % 6 ? "" : `<span aria-hidden="true">${clock(h)}</span>`}</button>`).join("")}</div>`,

  mount(root) {
    const bars = Array.from(root.querySelectorAll(".day button"));
    const big = root.querySelector(".h-out b"), small = root.querySelector(".h-out span");
    let kind = 0, run = 0;
    const tell = (h) => {
      const k = KIND[kind], best = top(k.by);
      big.textContent = clock(h);
      small.textContent = `${num(k.by[h])} ${k.what}${h === best ? ", the busiest hour" : ""}.`;
      bars.forEach((b, i) => b.classList.toggle("on", i === h));
    };
    const mark = bindSeg(root, (i) => set(i));
    function set(i) {
      kind = i;
      mark(i);
      clearInterval(run);
      const max = Math.max(...KIND[i].by);
      const kinds = KIND.slice(1);
      root.dataset.kind = KIND[i].key || "all";
      bars.forEach((b, h) => {
        const sum = KIND[i].by[h];
        b.firstElementChild.style.height = (sum / max * 100).toFixed(2) + "%";
        b.querySelectorAll("s").forEach((s, k) => { s.style.height = (!i || i === k + 1 ? kinds[k].by[h] / sum * 100 : 0).toFixed(2) + "%"; });
      });
      tell(top(KIND[i].by));
    }
    bars.forEach((b, h) => {
      const pick = () => { clearInterval(run); tell(h); };
      b.addEventListener("click", pick);
      b.addEventListener("focus", pick);
      b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pick(); });
    });
    set(0);
    // on arrival the light runs through the day and stops at the busiest hour
    return {
      arrive: (soon) => soon(350, () => {
        if (st.reduce) return;
        let h = 0;
        run = setInterval(() => { tell(h); if (h++ === top(KIND[kind].by)) clearInterval(run); }, 70);
      }),
      leave: () => clearInterval(run)
    };
  }
};
