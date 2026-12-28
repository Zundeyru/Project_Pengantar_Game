export function show({ onBack }) {
  document.querySelector("#credits-screen").hidden = false;
  document.querySelector("#credits-back").onclick = onBack;
}

export function hide() {
  document.querySelector("#credits-screen").hidden = true;
}
