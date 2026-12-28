import { getVolume, playSound, setVolume } from "./audio.js";

const CHANNELS = [["utama", "Volume utama"], ["musik", "Musik"], ["efek", "Efek suara"]];

// Tiga penggeser volume. Dipakai di layar Pengaturan dan di jendela keluar saat bermain.
export function renderVolume(container) {
  container.replaceChildren(...CHANNELS.map(([name, text]) => {
    const label = document.createElement("label");
    const title = document.createElement("span");
    const slider = document.createElement("input");
    const value = document.createElement("output");
    const show = () => {
      value.textContent = `${slider.value}%`;
      slider.style.setProperty("--fill", `${slider.value}%`);
    };
    title.textContent = text;
    slider.type = "range";
    slider.min = 0;
    slider.max = 100;
    slider.step = 5;
    slider.value = Math.round(getVolume(name) * 100);
    slider.oninput = () => {
      setVolume(name, slider.value / 100);
      show();
    };
    // Contoh bunyi setelah digeser.
    slider.onchange = () => name !== "musik" && playSound("ui-klik");
    show();
    label.append(title, slider, value);
    return label;
  }));
}
