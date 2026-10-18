import { createCharacterSvg } from "./character.js";

export function renderCharacterEditor(container, character, options, onChange) {
  const preview = container.querySelector(".character-preview");
  const colors = container.querySelector(".color-options");
  const eyes = container.querySelector(".character-eyes");
  const accessories = container.querySelector(".character-accessory");
  let selected = { ...character };

  function updatePreview() {
    preview.replaceChildren(createCharacterSvg(selected, options));
  }

  function updateCharacter(changes) {
    selected = { ...selected, ...changes };
    updatePreview();
    onChange(selected);
  }

  colors.replaceChildren();
  for (const color of options.colors) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "color-swatch";
    button.style.backgroundColor = color.value;
    button.setAttribute("aria-label", color.label);
    button.title = color.label;
    button.setAttribute("aria-pressed", String(selected.color === color.id));
    button.onclick = () => {
      colors.querySelectorAll(".color-swatch").forEach((swatch) => {
        swatch.setAttribute("aria-pressed", "false");
      });
      button.setAttribute("aria-pressed", "true");
      updateCharacter({ color: color.id });
    };
    colors.append(button);
  }

  fillSelect(eyes, options.eyes, selected.eyes, (value) => updateCharacter({ eyes: value }));
  fillSelect(
    accessories,
    options.accessories,
    selected.accessory,
    (value) => updateCharacter({ accessory: value })
  );
  updatePreview();
}

function fillSelect(select, choices, selected, onChange) {
  select.replaceChildren();
  for (const choice of choices) {
    const option = document.createElement("option");
    option.value = choice.id;
    option.textContent = choice.label;
    option.selected = choice.id === selected;
    select.append(option);
  }
  select.onchange = () => onChange(select.value);
}
