// Menu teleport: label area di gambar peta kota menjadi tombol. Letaknya persen dari gambar.
const AREAS = [
  { map: "gang", name: "Gang Belakang", x: 36.7, y: 16.3, width: 12.6 },
  { map: "kafe-depan", name: "Kafe", x: 46.3, y: 17.8, width: 6.8 },
  { map: "pertokoan", name: "Jalan Utama dan Pertokoan", x: 48, y: 32, width: 19.5 },
  { map: "rs-depan", name: "Rumah Sakit", x: 82, y: 4.3, width: 11.5 },
  { map: "polisi-depan", name: "Kantor Polisi", x: 87.3, y: 26.8, width: 11.5 },
  { map: "apartemen-depan", name: "Apartemen", x: 85.8, y: 46.6, width: 10.5 },
  { map: "stasiun-depan", name: "Stasiun Kereta", x: 20, y: 63.2, width: 12.6 },
  { map: "taman", name: "Taman Kota", x: 50, y: 61.9, width: 10.8 },
  { map: "kantor-depan", name: "Gedung Kantor", x: 53.8, y: 68.1, width: 12.3 }
];
const areaOf = (mapId) => mapId.replace("-depan", "");

export const areaName = (mapId) => AREAS.find((area) => areaOf(area.map) === areaOf(mapId))?.name || "";

// marked: id map yang masih punya petunjuk belum diperiksa.
export function renderCityMap(container, { mood, here, marked, onChoose }) {
  const areas = new Set(marked.map(areaOf));
  const picture = document.createElement("img");
  picture.src = `/assets/ui/peta-kota/${mood}.webp`;
  picture.alt = "";
  picture.width = 1920;
  picture.height = 1080;
  container.replaceChildren(picture, ...AREAS.map((area) => {
    const button = document.createElement("button");
    button.type = "button";
    button.style.setProperty("--x", `${area.x}%`);
    button.style.setProperty("--y", `${area.y}%`);
    button.style.setProperty("--width", `${area.width}%`);
    const name = document.createElement("span");
    name.textContent = area.name;
    button.append(name);
    if (areas.has(areaOf(area.map))) {
      button.classList.add("has-clue");
      button.title = "Ada petunjuk di area ini";
    }
    if (areaOf(area.map) === areaOf(here)) {
      button.setAttribute("aria-current", "true");
    }
    button.addEventListener("click", () => onChoose(area.map));
    return button;
  }));
}
