import { renderCharacterEditor } from "../character-editor.js";

export function show(context) {
  document.querySelector("#customize-screen").hidden = false;
  render(context);
}

export function render({ character, options, progress, offline, onChange, onBuy, onBack }) {
  const screen = document.querySelector("#customize-screen");
  if (!options) {
    screen.querySelector("#customize-help").textContent = "Memuat pilihan karakter...";
    return;
  }

  screen.querySelector("#customize-help").textContent = offline
    ? "Belum tersambung ke server, jadi pilihanmu berlaku sampai halaman ditutup."
    : `Pilihanmu langsung tersimpan. Poinmu: ${progress.points}. Menangkan kasus untuk mendapat poin.`;
  bindTabs(screen);
  renderCharacterEditor(
    screen.querySelector("#profile-customizer"),
    character,
    options,
    { progress, onChange, onBuy }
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
