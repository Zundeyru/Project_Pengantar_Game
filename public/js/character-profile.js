import { isUnlocked, loadPoints } from "./points.js";

const STORAGE_KEY = "murder-mystery.character";

export function loadCharacterProfile(options, defaults, onError = () => {}) {
  let saved;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    onError(`Profil karakter tidak dapat dibaca: ${error.message}`);
    return { ...defaults };
  }

  if (saved === null) {
    return { ...defaults };
  }

  let character;
  try {
    character = JSON.parse(saved);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    return resetInvalidProfile(defaults, onError);
  }

  // Aksesori yang sudah tidak ada atau masih terkunci dilepas saja, warna dan ekspresinya tetap.
  const points = loadPoints();
  if (character && !options.accessories.some((choice) =>
    choice.id === character.accessory && isUnlocked(choice, points))) {
    character.accessory = defaults.accessory;
  }

  if (
    character &&
    options.colors.some((choice) => choice.id === character.color) &&
    options.eyes.some((choice) => choice.id === character.eyes) &&
    options.accessories.some((choice) => choice.id === character.accessory)
  ) {
    return {
      color: character.color,
      eyes: character.eyes,
      accessory: character.accessory
    };
  }

  return resetInvalidProfile(defaults, onError);
}

function resetInvalidProfile(defaults, onError) {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    onError(`Profil karakter tidak dapat diatur ulang: ${error.message}`);
  }
  return { ...defaults };
}

export function saveCharacterProfile(character, onError) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(character));
    return true;
  } catch (error) {
    onError(`Profil karakter tidak dapat disimpan: ${error.message}`);
    return false;
  }
}
