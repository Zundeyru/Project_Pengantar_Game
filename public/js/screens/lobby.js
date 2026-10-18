import { createCharacterSvg } from "../character.js";

export function show({ room, socketId, config, actions }) {
  document.querySelector("#lobby-screen").hidden = false;
  renderLobby(room, socketId, config, actions);
}

export function hide() {
  document.querySelector("#lobby-screen").hidden = true;
}

export function renderLobby(room, socketId, config, actions) {
  const codeDisplay = document.querySelector("#room-code-display");
  const help = document.querySelector("#lobby-help");
  const playerList = document.querySelector("#player-list");
  const readyButton = document.querySelector("#ready-button");
  const startButton = document.querySelector("#start-button");
  const isHost = room.hostId === socketId;
  const self = room.players.find((player) => player.id === socketId);
  const allReady = room.players.every((player) => player.ready);
  const enoughPlayers = room.players.length >= room.limits.minPlayers;

  codeDisplay.textContent = room.code;
  help.textContent = `Pemain ${room.players.length}/${room.limits.maxPlayers}. ${
    isHost
      ? "Kamu host; bagikan kode room ke teman."
      : "Tandai Ready setelah semua siap bermain."
  }`;

  // Bangun elemen daftar dengan textContent agar nama pemain tidak menjadi HTML.
  playerList.replaceChildren();
  for (const player of room.players) {
    const row = document.createElement("li");
    row.className = "player-row";

    const identity = document.createElement("div");
    identity.className = "player-identity";
    identity.append(createCharacterSvg(player.character, config?.characterOptions));
    const name = document.createElement("span");
    name.className = "player-name";
    name.textContent = player.name;
    identity.append(name);
    row.append(identity);

    const tags = document.createElement("span");
    tags.className = "player-tags";
    if (player.isHost) {
      tags.append(makeTag("Host"));
    }
    tags.append(makeTag(player.ready ? "Ready" : "Menunggu", player.ready));
    row.append(tags);
    playerList.append(row);
  }

  readyButton.hidden = false;
  readyButton.textContent = self?.ready ? "Batal Ready" : "Saya Ready";
  readyButton.onclick = () => actions.onReady(!self?.ready);

  startButton.hidden = !isHost;
  startButton.disabled = !enoughPlayers || !allReady;
  startButton.title = !enoughPlayers
    ? `Minimal ${room.limits.minPlayers} pemain`
    : !allReady
      ? "Tunggu sampai semua pemain Ready"
      : "";
  startButton.onclick = actions.onStart;
  document.querySelector("#leave-button").onclick = actions.onLeave;
}

function makeTag(text, ready = false) {
  const tag = document.createElement("span");
  tag.className = ready ? "tag tag-ready" : "tag tag-waiting";
  tag.textContent = text;
  return tag;
}
