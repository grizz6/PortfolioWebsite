// Copying the email address, with a spoken and visible confirmation. Where that is blocked, a new mail opens.
import { freshen } from "./util.js";

const EMAIL = "gajurel.grizma@gmail.com";
const label = document.querySelector("#copy small"), said = document.getElementById("said"), word = label.textContent;
let timer = 0;

export async function copyEmail() {
  let ok = true;
  try { await navigator.clipboard.writeText(EMAIL); } catch (err) { ok = false; }
  const now = ok ? "Copied" : "Copy blocked";
  if (label.textContent !== now) { label.textContent = now; freshen(label, 8); }
  said.textContent = ok ? "Copied to your clipboard" : "Copy was blocked, opening a new email";
  if (!ok) window.location.href = "mailto:" + EMAIL;
  clearTimeout(timer);
  timer = setTimeout(() => { label.textContent = word; freshen(label, 8); said.textContent = ""; }, 2200);
}
