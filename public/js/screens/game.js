import { createCharacterSvg } from "../character.js";

export function show({ state, secret }) {
  document.querySelector("#game-screen").hidden = false;
  render(state, secret);
}

export function render(state, secret) {
  const players = document.querySelector("#game-player-list");
  players.replaceChildren();
  for (const player of state.players) {
    const row = document.createElement("li");
    row.className = "player-row";

    const identity = document.createElement("div");
    identity.className = "player-identity";
    identity.append(createCharacterSvg(player.character, state.characterOptions));
    const name = document.createElement("span");
    name.className = "player-name";
    name.textContent = player.name;
    identity.append(name);
    row.append(identity);
    players.append(row);
  }

  document.querySelector("#secret-role").textContent = secret
    ? secret.role === "impostor" ? "Impostor" : "Investigator"
    : "Menyiapkan rahasia...";
  document.querySelector("#secret-item").textContent = secret?.item || "Menyiapkan rahasia...";
}

export function hide() {
  document.querySelector("#game-screen").hidden = true;
}
