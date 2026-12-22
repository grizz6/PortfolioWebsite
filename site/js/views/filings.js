// Filings Q&A: a question, its answer, and the page of the report with the sentence it rests on.
import { answers } from "../../data/answers.js";
import { title, say, bindSeg, seg } from "./parts.js";

const BARS = [96, 88, 93, 71, 0, 94, 90, 97, 83, 58];   // the lines round the quote, in % of the page

export const filings = {
  html: (p) => `<div class="v-text">${title(p)}
      ${seg(answers.map((a) => a.chip), "Ask about")}
      <div class="q-out" aria-live="polite"><p class="q-q"></p><p class="q-a"></p></div>
      ${say(p)}</div>
    <figure class="sheet"><figcaption><b></b> 10-K, Risk Factors</figcaption>
      ${BARS.map((w) => w ? `<i style="width:${w}%"></i>` : "<blockquote></blockquote>").join("")}</figure>`,

  mount(root) {
    const q = root.querySelector(".q-q"), a = root.querySelector(".q-a"), quote = root.querySelector("blockquote");
    const sheet = root.querySelector(".sheet"), who = root.querySelector("figcaption b");
    const mark = bindSeg(root, (i) => set(i));
    function set(i, plain) {
      const x = answers[i];
      mark(i);
      q.textContent = x.q;
      a.textContent = x.a;
      who.textContent = x.chip;
      const m = document.createElement("mark");
      m.textContent = x.quote;
      quote.replaceChildren(...(x.quote ? [m] : []));
      sheet.classList.toggle("none", !x.quote);
      if (plain) return;
      // start the marker and the turn of the page again
      sheet.classList.remove("go");
      void sheet.offsetWidth;
      sheet.classList.add("go");
    }
    set(0, true);
    return { arrive: (soon) => soon(300, () => set(0)) };
  }
};
