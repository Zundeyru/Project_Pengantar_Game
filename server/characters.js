const { characterOptions } = require("./config");

const has = (options, id) => typeof id === "string" && options.some((option) => option.id === id);

// Kostum yang sah berisi tepat warna, ekspresi, dan aksesori yang ada di config.
function isValidCharacter(character) {
  if (!character || typeof character !== "object" || Object.keys(character).length !== 3) {
    return false;
  }
  const { colors, eyes, accessories } = characterOptions;
  return has(colors, character.color) && has(eyes, character.eyes) && has(accessories, character.accessory);
}

module.exports = { isValidCharacter };
