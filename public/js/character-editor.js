import { createAccessorySvg, createCharacterSvg } from "./character.js";
import { isUnlocked, loadPoints } from "./points.js";

export function renderCharacterEditor(container, character, options, onChange) {
  const preview = container.querySelector(".character-preview");
  const points = loadPoints();
  let selected = { ...character };

  const groups = [
    makeChoices(".face-options", options.eyes, "eyes", (button, choice) => {
      const face = createCharacterSvg({ ...selected, eyes: choice.id, accessory: "none" }, options);
      face.setAttribute("viewBox", "128 152 256 190");
      showCard(button, face, choice.label);
    }),
    makeChoices(".color-options", options.colors, "color", (button, choice) => {
      button.className = "color-swatch";
      button.style.backgroundColor = choice.value;
      button.setAttribute("aria-label", choice.label);
      button.title = choice.label;
    }),
    makeChoices(".accessory-options", options.accessories, "accessory", (button, choice) => {
      const picture = choice.id === "none"
        ? createCharacterSvg({ ...selected, accessory: "none" }, options)
        : createAccessorySvg(choice.id);
      showCard(button, picture, choice.label);
      if (!isUnlocked(choice, points)) {
        button.disabled = true;
        button.append(makeLock(choice.points));
      }
    })
  ];

  // Mengembalikan fungsi yang menggambar ulang isi tombol tanpa mengganti tombolnya, jadi fokus tetap.
  function makeChoices(selector, choices, key, draw) {
    const buttons = choices.map((choice) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.choice = choice.id;
      button.addEventListener("click", () => {
        selected = { ...selected, [key]: choice.id };
        refresh();
        onChange(selected);
      });
      return button;
    });
    container.querySelector(selector).replaceChildren(...buttons);
    return () => buttons.forEach((button, index) => {
      draw(button, choices[index]);
      button.setAttribute("aria-pressed", String(selected[key] === choices[index].id));
    });
  }

  function refresh() {
    preview.replaceChildren(createCharacterSvg(selected, options));
    groups.forEach((draw) => draw());
  }

  refresh();
}

function makeLock(needed) {
  const lock = document.createElement("span");
  lock.className = "choice-lock";
  const icon = document.createElement("img");
  icon.src = "/assets/ui/ikon-putih/gembok.webp";
  icon.alt = "Terkunci";
  lock.append(icon, `${needed} poin`);
  return lock;
}

function showCard(button, picture, text) {
  const label = document.createElement("span");
  label.textContent = text;
  button.className = "choice-card";
  button.replaceChildren(picture, label);
}
