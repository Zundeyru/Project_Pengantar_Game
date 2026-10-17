export function bindHome({ onCreate, onJoin }) {
  const nameInput = document.querySelector("#player-name");
  const codeInput = document.querySelector("#room-code");

  document.querySelector("#create-room").addEventListener("click", () => {
    onCreate(nameInput.value.trim());
  });

  document.querySelector("#join-room").addEventListener("click", () => {
    onJoin(nameInput.value.trim(), codeInput.value.trim().toUpperCase());
  });

  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.replace(/[^a-z]/gi, "").toUpperCase();
  });
}
