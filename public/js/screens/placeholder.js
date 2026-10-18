export function show({ title, message, onBack }) {
  document.querySelector("#placeholder-title").textContent = title;
  document.querySelector("#placeholder-message").textContent = message;
  document.querySelector("#placeholder-back").onclick = onBack;
  document.querySelector("#placeholder-screen").hidden = false;
}

export function hide() {
  document.querySelector("#placeholder-screen").hidden = true;
}
