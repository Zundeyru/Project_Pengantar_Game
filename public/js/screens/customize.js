import { renderCharacterEditor } from "../character-editor.js";

export function show(context) {
  document.querySelector("#customize-screen").hidden = false;
  render(context);
}

export function render({ character, options, onChange, onBack }) {
  const screen = document.querySelector("#customize-screen");
  if (!options) {
    screen.querySelector("#customize-help").textContent = "Memuat pilihan karakter...";
    return;
  }

  screen.querySelector("#customize-help").textContent =
    "Pilih tampilan karakter. Perubahan disimpan dan akan dipakai saat masuk lobby.";
  renderCharacterEditor(
    screen.querySelector("#profile-customizer"),
    character,
    options,
    onChange
  );
  screen.querySelector("#customize-back").onclick = onBack;
}

export function hide() {
  document.querySelector("#customize-screen").hidden = true;
}
