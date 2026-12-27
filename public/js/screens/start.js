export function show({ onStart }) {
  const screen = document.querySelector("#start-screen");
  let started = false;

  screen.hidden = false;

  function begin(event) {
    if (started) {
      return;
    }
    started = true;
    if (event.type === "keydown") {
      event.preventDefault();
      window.requestAnimationFrame(onStart);
      return;
    }
    onStart();
  }

  document.addEventListener("pointerdown", begin, true);
  document.addEventListener("keydown", begin, true);
  screen._removeStartListeners = () => {
    document.removeEventListener("pointerdown", begin, true);
    document.removeEventListener("keydown", begin, true);
    delete screen._removeStartListeners;
  };
}

export function hide() {
  const screen = document.querySelector("#start-screen");
  screen.hidden = true;
  screen._removeStartListeners?.();
}
