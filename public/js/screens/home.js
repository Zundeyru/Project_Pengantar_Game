import { createCharacterSvg } from "../character.js";

let codeLength = 5;

export function show({ character, options } = {}) {
  document.querySelector("#home-screen").hidden = false;
  document.querySelector("#ticket-character").replaceChildren(createCharacterSvg(character, options));
}

export function hide() {
  document.querySelector("#home-screen").hidden = true;
}

// Panjang kode ditentukan server, jadi jumlah kotak mengikuti konfigurasi.
export function setCodeLength(length) {
  codeLength = length;
  document.querySelector("#room-code").maxLength = length;
  document.querySelector("#join-help").textContent = `Ketik kode ${length} karakter dari pembuat room.`;
  renderCode();
}

function renderCode() {
  const input = document.querySelector("#room-code");
  const boxes = document.querySelector("#code-boxes");
  boxes.replaceChildren();
  for (let index = 0; index < codeLength; index += 1) {
    const box = document.createElement("span");
    box.className = "code-box";
    box.classList.toggle("is-next", index === Math.min(input.value.length, codeLength - 1));
    box.textContent = input.value[index] || "";
    boxes.append(box);
  }
  document.querySelector("#join-room").disabled = input.value.length !== codeLength;
}

export function bindHome({ onCreate, onJoin, onBack }) {
  const nameInput = document.querySelector("#player-name");
  const codeInput = document.querySelector("#room-code");
  const joinButton = document.querySelector("#join-room");

  document.querySelector("#create-room").addEventListener("click", () => {
    onCreate(nameInput.value.trim());
  });

  joinButton.addEventListener("click", () => {
    onJoin(nameInput.value.trim(), codeInput.value.trim().toUpperCase());
  });

  document.querySelector("#online-back").addEventListener("click", onBack);

  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.replace(/[^a-z0-9]/gi, "").toUpperCase();
    renderCode();
  });

  codeInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !joinButton.disabled) {
      joinButton.click();
    }
  });
  renderCode();
}
