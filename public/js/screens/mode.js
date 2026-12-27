export function show({ onTutorial, onMultiplayer, onTestMap, onBack }) {
  document.querySelector("#mode-screen").hidden = false;
  document.querySelector("#mode-tutorial").onclick = onTutorial;
  document.querySelector("#mode-multiplayer").onclick = onMultiplayer;
  document.querySelector("#mode-testmap").onclick = onTestMap;
  document.querySelector("#mode-back").onclick = onBack;
}

export function hide() {
  document.querySelector("#mode-screen").hidden = true;
}
