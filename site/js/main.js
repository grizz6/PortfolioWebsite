// Boot: collect the posters, wire the controls, then start the loop once the type is ready.
import { root } from "./state.js";
import { el, collect } from "./dom.js";
import { build } from "./build.js";
import { initTunnel } from "./tunnel.js";
import { makePortals, makeDots } from "./render.js";
import { step, go, bindProjects, bindInput, start } from "./motion.js";
import { bindCopy } from "./copy.js";

async function boot() {
  root.classList.add("js");
  const q = new URLSearchParams(location.search);
  if (q.has("look") || q.has("design")) await (await import("./looks.js")).applyLook(q);
  build();
  collect();
  initTunnel(el.tun);
  makePortals(step);
  makeDots(go);
  bindCopy("gajurel.grizma@gmail.com");
  bindProjects();
  bindInput();
  start();
}
boot();
