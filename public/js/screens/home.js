export function show() {
  document.querySelector("#home-screen").hidden = false;
}

export function hide() {
  document.querySelector("#home-screen").hidden = true;
}

export function bindHome({ onCreate, onJoin, onBack }) {
  const nameInput = document.querySelector("#player-name");
  const codeInput = document.querySelector("#room-code");

  document.querySelector("#create-room").addEventListener("click", () => {
    onCreate(nameInput.value.trim());
  });

  document.querySelector("#join-room").addEventListener("click", () => {
    onJoin(nameInput.value.trim(), codeInput.value.trim().toUpperCase());
  });

  document.querySelector("#online-back").addEventListener("click", onBack);

  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.replace(/[^a-z]/gi, "").toUpperCase();
  });
}
