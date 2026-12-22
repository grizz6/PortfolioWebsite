// Boot: collect the posters, wire the controls, then start the loop once the type is ready.
import { root } from "./state.js";
import { el, collect } from "./dom.js";
import { build } from "./build.js";
import { initTunnel } from "./tunnel.js";
import { makePortals } from "./render.js";
import { step, bindProjects, bindInput, start } from "./motion.js";
import { bindCopy } from "./copy.js";
import { initStamps } from "./stamps.js";
import { initBounce } from "./bounce.js";
import { initAsk } from "./ask.js";
import { initViews } from "./views.js";

root.classList.add("js");
build();
collect();
initStamps();
initAsk();
initViews();
initTunnel(el.tun);
makePortals(step);
initBounce();
bindCopy("gajurel.grizma@gmail.com");
bindProjects();
bindInput();
start();
