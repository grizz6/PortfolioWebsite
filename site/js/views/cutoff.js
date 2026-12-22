// Mortgage Payback: a hundred people who will stop paying, one house each. Asking the model to speak
// up at 35% risk in place of 50% catches more of them, and raises more false alarms.
import { title, ask, say, seg, bindSeg } from "./parts.js";

// the bagged trees in the report: out of 100 who default, and out of 100 who pay
const AT = [{ caught: 69, wrong: 10 }, { caught: 81, wrong: 19 }];
const N = 100;
const rank = Array.from({ length: N }, (_, i) => (i * 37 + 11) % N);   // scattered, the same every time

export const cutoff = {
  html: (p) => `<div class="v-text">${title(p)}${ask(p)}</div>
    <div class="town" aria-hidden="true">${rank.map((r) => `<i style="--d:${(r % 12) * 45}ms"></i>`).join("")}</div>
    <div class="m-row">
      <p class="m-out" aria-live="polite">Catches <b></b> of every 100 people who stop paying, with <span></span> false alarms for every 100 who don’t.</p>
      <div>${seg(["Flag at 50% risk", "Flag at 35% risk"], "When the model speaks up")}${say(p)}</div>
    </div>`,

  mount(root) {
    const homes = Array.from(root.querySelectorAll(".town i"));
    const caught = root.querySelector(".m-out b"), wrong = root.querySelector(".m-out span");
    const mark = bindSeg(root, (i) => set(i));
    function set(i) {
      mark(i);
      caught.textContent = AT[i].caught;
      wrong.textContent = AT[i].wrong;
      homes.forEach((h, k) => {
        h.classList.toggle("lit", rank[k] < AT[i].caught);
        h.classList.toggle("new", i === 1 && rank[k] >= AT[0].caught && rank[k] < AT[1].caught);
      });
    }
    set(0);
    return { arrive: (soon) => soon(900, () => set(1)) };
  }
};
