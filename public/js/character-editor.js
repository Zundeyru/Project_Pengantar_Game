import { createAccessorySvg, createCharacterSvg } from "./character.js";
import { isUnlocked } from "./account.js";
import { ASSETS } from "./paths.js";

export function renderCharacterEditor(container, character, options, { progress, onChange, onBuy }) {
  const preview = container.querySelector(".character-preview");
  const offer = container.querySelector(".accessory-buy");
  let selected = { ...character };
  let wanted = null; // aksesori terkunci yang sedang dicoba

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
      if (!isUnlocked(choice, progress)) {
        button.classList.add("is-locked");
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
        wanted = key === "accessory" && !isUnlocked(choice, progress) ? choice : null;
        if (wanted) {
          refresh();
          return;
        }
        selected = { ...selected, [key]: choice.id };
        refresh();
        onChange(selected);
      });
      return button;
    });
    container.querySelector(selector).replaceChildren(...buttons);
    return () => buttons.forEach((button, index) => {
      draw(button, choices[index]);
      button.setAttribute("aria-pressed", String((key === "accessory" && wanted ? wanted.id : selected[key]) === choices[index].id));
    });
  }

  function refresh() {
    const shown = wanted ? { ...selected, accessory: wanted.id } : selected;
    preview.replaceChildren(createCharacterSvg(shown, options));
    groups.forEach((draw) => draw());
    showOffer();
  }

  // Aksesori terkunci bisa dicoba dulu di pratinjau, tetapi baru terpasang setelah dibeli.
  function showOffer() {
    offer.hidden = !wanted;
    if (!wanted) {
      offer.replaceChildren();
      return;
    }
    const choice = wanted;
    const missing = choice.points - progress.points;
    const text = document.createElement("span");
    text.textContent = missing > 0
      ? `${choice.label} seharga ${choice.points} poin. Kurang ${missing} poin lagi.`
      : `Buka ${choice.label} seharga ${choice.points} poin?`;
    offer.replaceChildren(text);
    if (missing <= 0) {
      const buy = document.createElement("button");
      buy.type = "button";
      buy.className = "button button-small";
      buy.textContent = "Buka";
      buy.addEventListener("click", () => {
        buy.disabled = true;
        onBuy({ ...selected, accessory: choice.id });
      });
      offer.append(buy);
    }
  }

  refresh();
}

function makeLock(needed) {
  const lock = document.createElement("span");
  lock.className = "choice-lock";
  const icon = document.createElement("img");
  icon.src = `${ASSETS}ui/ikon-putih/gembok.webp`;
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
