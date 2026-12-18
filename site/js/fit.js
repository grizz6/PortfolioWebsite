// Display type is fitted to its grid box: set at 100px, measured, then scaled to fill the box.
import { root, vp } from "./state.js";
import { el } from "./dom.js";

function innerBox(node) {
  const cs = getComputedStyle(node);
  return {
    w: node.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
    h: node.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
  };
}

export function fitTo(node, bw, bh) {
  node.style.fontSize = "100px";
  const w = node.offsetWidth, h = node.offsetHeight;
  const s = Math.min(bw / w, bh / h) * 100 * 0.995;
  node.style.fontSize = Math.max(10, s).toFixed(2) + "px";
}

export function fitAll() {
  document.querySelectorAll("[data-fit]").forEach((n) => { n.style.fontSize = "10px"; });
  document.querySelectorAll("[data-fit]").forEach((n) => {
    const box = innerBox(n.parentElement);
    fitTo(n, box.w, box.h);
  });
  fitMail();
}

// the email: each line set edge to edge, then held to the room between head and bar
function fitMail() {
  const { W, H } = vp;
  const mail = el.mailBtn;
  const l1 = mail.querySelector(".l1"), l2 = mail.querySelector(".l2");
  const bleed = 14;
  root.style.setProperty("--bleed", bleed + "px");
  fitTo(l1, W - bleed * 2, 1e5);
  fitTo(l2, W - bleed * 2, 1e5);
  const head = el.S[el.CONTACT].querySelector(".c-head");
  placeNote(head);
  const topY = head.offsetTop + head.offsetHeight + 22;
  const room = H - 76 - 26 - topY;
  const mh = mail.offsetHeight;
  if (mh > room) {
    const k = room / mh;
    [l1, l2].forEach((l) => { l.style.fontSize = (parseFloat(l.style.fontSize) * k).toFixed(2) + "px"; });
  }
  const mh2 = mail.offsetHeight;
  root.style.setProperty("--mailTop", (topY + (room - mh2) * 0.62).toFixed(1) + "px");
}

// the note beside "Let's work together" starts a clear gap after the heading's longest line
function placeNote(head) {
  const say = head.parentElement.querySelector(".c-say");
  say.style.left = "";
  const range = document.createRange();
  range.selectNodeContents(head);
  let right = 0;
  for (const r of range.getClientRects()) right = Math.max(right, r.right);
  const min = right + 40;
  if (say.getBoundingClientRect().left < min) say.style.left = min.toFixed(1) + "px";
}
