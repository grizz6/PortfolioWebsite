// Copying the email address, with a spoken and visible confirmation.
import { el } from "./dom.js";

let copyTimer = 0;

export function bindCopy(email) {
  async function doCopy() {
    let ok = false;
    try { await navigator.clipboard.writeText(email); ok = true; } catch (err) { ok = false; }
    el.copyBtn.textContent = ok ? "Copied" : "Copy blocked";
    el.copyState.textContent = ok ? "Copied to your clipboard" : "Copy was blocked, use Email me";
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { el.copyBtn.textContent = "Copy email"; el.copyState.textContent = ""; }, 2200);
  }
  el.copyBtn.addEventListener("click", doCopy);
  el.mailBtn.addEventListener("click", doCopy);
}
