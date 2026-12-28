const menuActions = [
  ["play", "onPlay"],
  ["customize", "onCustomize"],
  ["help", "onHelp"],
  ["settings", "onSettings"]
];

export function showPoints(points) {
  document.querySelector("#menu-points").hidden = !points;
  document.querySelector("#menu-points span").textContent = `${points} poin`;
}

export function show(actions) {
  const screen = document.querySelector("#menu-screen");
  const menu = document.querySelector("#main-menu");
  const buttons = Array.from(menu.querySelectorAll(".menu-option"));
  let selectedIndex = 0;

  screen.hidden = false;
  showPoints(actions.points);
  updateSelection(true);
  document.querySelector("#menu-credits").onclick = actions.onCredits;

  for (const [action, callback] of menuActions) {
    menu.querySelector(`[data-menu-action="${action}"]`).onclick = actions[callback];
  }

  // lit: papan berwarna saat dipilih dengan keyboard. Untuk kursor, warnanya diatur CSS :hover.
  function updateSelection(focus = false, lit = false) {
    buttons.forEach((button, index) => {
      const selected = index === selectedIndex;
      button.classList.toggle("is-selected", selected);
      button.classList.toggle("is-lit", selected && lit);
      button.setAttribute("aria-current", String(selected));
      if (selected && focus) {
        button.focus();
      }
    });
  }

  buttons.forEach((button, index) => {
    button.onfocus = () => {
      if (selectedIndex !== index) {
        selectedIndex = index;
        updateSelection();
      }
    };
    button.onpointerenter = () => {
      selectedIndex = index;
      updateSelection();
    };
  });

  function onKeyDown(event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      selectedIndex = (selectedIndex + direction + buttons.length) % buttons.length;
      updateSelection(true, true);
    } else if (event.key === "Enter" && menu.contains(document.activeElement)) {
      event.preventDefault();
      buttons[selectedIndex].click();
    }
  }

  document.addEventListener("keydown", onKeyDown);
  screen._removeMenuListeners = () => {
    document.removeEventListener("keydown", onKeyDown);
    delete screen._removeMenuListeners;
  };
}

export function hide() {
  const screen = document.querySelector("#menu-screen");
  screen.hidden = true;
  screen._removeMenuListeners?.();
}
