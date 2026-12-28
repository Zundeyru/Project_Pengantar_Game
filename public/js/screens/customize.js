import { renderCharacterEditor } from "../character-editor.js";
import { loadPoints } from "../points.js";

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

  screen.querySelector("#customize-help").textContent = `Pilihanmu langsung tersimpan. Poinmu: ${loadPoints()}. Menangkan kasus untuk membuka aksesori.`;
  bindTabs(screen);
  renderCharacterEditor(
    screen.querySelector("#profile-customizer"),
    character,
    options,
    onChange
  );
  screen.querySelector("#customize-back").onclick = onBack;
}

function bindTabs(screen) {
  const tabs = Array.from(screen.querySelectorAll("[role=tab]"));
  const select = (selected) => {
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !active;
    }
  };
  tabs.forEach((tab, index) => {
    tab.onclick = () => select(tab);
    tab.onkeydown = (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const next = tabs[(index + 1) % tabs.length];
        select(next);
        next.focus();
      }
    };
  });
}

export function hide() {
  document.querySelector("#customize-screen").hidden = true;
}
