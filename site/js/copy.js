// Copying the email address, with a spoken and visible confirmation.
const EMAIL = "gajurel.grizma@gmail.com";
const button = document.getElementById("copy"), said = document.getElementById("said"), word = button.textContent;
let timer = 0;

export async function copyEmail() {
  let ok = true;
  try { await navigator.clipboard.writeText(EMAIL); } catch (err) { ok = false; }
  button.textContent = ok ? "Copied" : "Copy blocked";
  said.textContent = ok ? "Copied to your clipboard" : "Copy was blocked, use Email me";
  clearTimeout(timer);
  timer = setTimeout(() => { button.textContent = word; said.textContent = ""; }, 2200);
}
