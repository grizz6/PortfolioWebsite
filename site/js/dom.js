// Every element the script works with, collected once the posters are in the page.
export const el = {};

export function collect() {
  const $ = (id) => document.getElementById(id);
  el.S = Array.from(document.querySelectorAll("#stage > .st:not(.pd)"));
  el.PJ = Array.from(document.querySelectorAll("#stage > .st.pd"));
  el.ALL = el.S.concat(el.PJ);
  el.N = el.S.length;
  el.WORK = el.S.findIndex((s) => s.id === "s-work");
  el.CONTACT = el.N - 1;
  el.blocks = Array.from(document.querySelectorAll(".blk"));
  el.mailBtn = $("mail");
  el.copyBtn = $("copyBtn");
  el.copyState = $("copyState");
  el.cueWords = Array.from(document.querySelectorAll(".cue-word"));
  el.live = $("live");
  el.navBtns = Array.from(document.querySelectorAll(".nav [data-go]"));
  el.tun = $("tun");
}
