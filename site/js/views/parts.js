// Pieces the project pages share.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const list = (items, label, cls = "") => `<ul${cls ? ` class="${cls}"` : ""} aria-label="${esc(label)}">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;

// the project's name, ending in the full stop the page is left through
export const title = (p) => `<h2 class="p-name" id="pt-${p.id}" tabindex="-1">${p.poster.lines.map(esc).join(" <br>")}<span class="pt" aria-hidden="true"><i class="tg" data-kind="el"></i></span></h2>`;
export const ask = (p) => `<p class="p-ask">${esc(p.ask)}</p>`;
export const say = (p) => `<p class="p-say">${esc(p.poster.say)}</p>`;

// a row of choices, one of them on
export const seg = (names, label, on = 0) => `<div class="seg" role="group" aria-label="${esc(label)}">${names.map((n, i) => `<button type="button" aria-pressed="${i === on}">${esc(n)}</button>`).join("")}</div>`;
export function bindSeg(root, pick) {
  const btns = Array.from(root.querySelectorAll(".seg button"));
  btns.forEach((b, i) => b.addEventListener("click", () => pick(i)));
  return (i) => btns.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
}

export const num = (n) => n.toLocaleString("en-US");
export const nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
