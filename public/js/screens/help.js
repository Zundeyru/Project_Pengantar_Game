export function show({ onBack }) {
  document.querySelector("#help-screen").hidden = false;
  document.querySelector("#help-back").onclick = onBack;
}

export function hide() {
  document.querySelector("#help-screen").hidden = true;
}
