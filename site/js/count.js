// Counts visits with GoatCounter, which sets no cookies and keeps nothing personal. ACCOUNT is the name of the account
// there, the first part of its address; if it is empty, nothing is counted and nothing is sent.
// Open the site once with ?me at the end of the address, and it never counts the visits from that browser again.
const ACCOUNT = "griz";

const asked = new URLSearchParams(location.search);
let mine = asked.has("me");
try { if (mine) localStorage.setItem("mine", "1"); else mine = localStorage.getItem("mine") === "1"; } catch (err) { /* this browser keeps nothing */ }
const on = ACCOUNT && !mine && !navigator.webdriver && /(^|\.)grishmagajurel\.com$/.test(location.hostname);

const sent = new Set();            // each thing once a visit
let from = document.referrer;      // where the visitor came from belongs to the first page
function send(path, title, event) {
  if (!on || sent.has(path)) return;
  sent.add(path);
  const q = new URLSearchParams({ p: path, t: title, r: event ? "" : from, s: screen.width, q: location.search, rnd: Math.random().toString(36).slice(2, 7) });
  if (event) q.set("e", "true"); else from = "";
  const to = `https://${ACCOUNT}.goatcounter.com/count?${q}`;
  if (!(navigator.sendBeacon && navigator.sendBeacon(to))) new Image().src = to;
}
export const countPage = (path, title) => send(path, title, false);
export const countClick = (what) => send(what, what, true);
