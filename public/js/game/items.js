// Daftar 36 item dari assets/data/item.json: nama, ciri, ikon 256, dan ikon besar 512.
import { ASSETS } from "../paths.js";

let itemsPromise = null;

export function loadItems() {
  itemsPromise ||= fetch(`${ASSETS}data/item.json`).then(async (response) => {
    if (!response.ok) {
      throw new Error(`Daftar item tidak bisa dimuat (${response.status}).`);
    }
    return new Map((await response.json()).map((item) => [item.id, item]));
  }).catch((error) => {
    itemsPromise = null;
    throw error;
  });
  return itemsPromise;
}

export function makeItemButton(item, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "item-button";
  const picture = document.createElement("img");
  picture.src = ASSETS + item.ikon;
  picture.alt = "";
  picture.width = 256;
  picture.height = 256;
  const name = document.createElement("span");
  name.textContent = item.nama;
  button.append(picture, name);
  button.addEventListener("click", onClick);
  return button;
}
