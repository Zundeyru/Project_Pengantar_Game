import { createCharacterSvg } from "../character.js";
import { ASSETS } from "../paths.js";

export function show({ room, selfId, config, actions }) {
  document.querySelector("#lobby-screen").hidden = false;
  renderLobby(room, selfId, config, actions);
}

export function hide() {
  document.querySelector("#lobby-screen").hidden = true;
  closeRules();
}

// Mengembalikan true kalau jendela aturan memang sedang terbuka.
export function closeRules() {
  const popup = document.querySelector("#rules-popup");
  const wasOpen = !popup.hidden;
  popup.hidden = true;
  return wasOpen;
}

function openRules(room, isHost, onSave) {
  const { settings, settingChoices } = room;
  const secret = document.querySelector("#rules-secret");
  for (const name of ["exploration", "discussion"]) {
    document.querySelector(`#rules-${name}`).replaceChildren(...settingChoices[name].map((seconds) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = name;
      input.value = seconds;
      input.checked = settings[name] === seconds;
      input.disabled = !isHost;
      label.append(input, name === "exploration" ? `${seconds / 60} menit`.replace(".", ",") : `${seconds} detik`);
      return label;
    }));
  }
  secret.checked = settings.secretVoting;
  secret.disabled = !isHost;
  document.querySelector("#rules-note").textContent = isHost ? "" : "Hanya host yang bisa mengubah aturan.";
  document.querySelector("#rules-save").hidden = !isHost;
  document.querySelector("#rules-cancel").textContent = isHost ? "Batal" : "Tutup";
  document.querySelector("#rules-cancel").onclick = closeRules;
  document.querySelector("#rules-form").onsubmit = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = await onSave({
      exploration: Number(data.get("exploration")),
      discussion: Number(data.get("discussion")),
      secretVoting: secret.checked
    });
    if (result.ok) {
      closeRules();
    }
  };
  document.querySelector("#rules-popup").hidden = false;
  document.querySelector("#rules-cancel").focus();
}

function renderLobby(room, selfId, config, actions) {
  const playerList = document.querySelector("#player-list");
  const readyButton = document.querySelector("#ready-button");
  const startButton = document.querySelector("#start-button");
  const { minPlayers, maxPlayers } = room.limits;
  const isHost = room.hostId === selfId;
  const self = room.players.find((player) => player.id === selfId);
  const allReady = room.players.every((player) => player.ready);
  const missing = Math.max(0, minPlayers - room.players.length);

  document.querySelector("#room-code-display").textContent = room.code;
  document.querySelector("#player-count").textContent = `${room.players.length} dari ${maxPlayers}`;
  document.querySelector("#lobby-help").textContent = isHost
    ? `Kamu host. Kasus dimulai dengan tepat 6 pemain. Bagikan kode room${config?.allowBots ? ", atau tambah rekan bot" : ""}.`
    : "Tekan Saya Ready kalau sudah siap. Host yang memulai kasus.";
  document.querySelector("#rules-button").onclick = () => openRules(room, isHost, actions.onSaveRules);

  // Bangun elemen daftar dengan textContent agar nama pemain tidak menjadi HTML.
  playerList.replaceChildren();
  for (const player of room.players) {
    const slot = makeSlot(player.name);
    slot.classList.toggle("is-self", player.id === selfId);
    if (player.isHost) {
      const crown = document.createElement("img");
      crown.src = `${ASSETS}ui/ikon/mahkota.webp`;
      crown.alt = "Host";
      slot.firstElementChild.prepend(crown);
    }
    slot.append(createCharacterSvg(player.character, config?.characterOptions));
    slot.append(makeTag(
      player.isBot ? "Rekan bot" : player.ready ? "Ready" : "Belum Ready",
      player.ready
    ));
    if (player.isBot && isHost) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-bot";
      remove.textContent = "×";
      remove.title = "Keluarkan bot";
      remove.setAttribute("aria-label", `Keluarkan ${player.name}`);
      remove.onclick = () => actions.onRemoveBot(player.id);
      slot.firstElementChild.append(remove);
    }
    playerList.append(slot);
  }
  for (let index = room.players.length; index < maxPlayers; index += 1) {
    const slot = makeSlot("Menunggu...");
    slot.classList.add("is-empty");
    const image = document.createElement("img");
    image.className = "empty-slot";
    image.src = `${ASSETS}ui/kendali/slot-kosong.webp`;
    image.alt = "";
    slot.append(image);
    playerList.append(slot);
  }

  const addBotButton = document.querySelector("#add-bot-button");
  addBotButton.hidden = !config?.allowBots || !isHost || room.players.length >= maxPlayers;
  addBotButton.onclick = actions.onAddBot;

  readyButton.textContent = self?.ready ? "Batal Ready" : "Saya Ready";
  readyButton.onclick = () => actions.onReady(!self?.ready);

  startButton.hidden = !isHost;
  startButton.disabled = missing > 0 || !allReady;
  startButton.textContent = missing > 0
    ? `Menunggu ${missing} pemain lagi`
    : allReady
      ? "Mulai kasus"
      : "Menunggu semua Ready";
  startButton.onclick = actions.onStart;
  document.querySelector("#leave-button").onclick = actions.onLeave;
  document.querySelector("#copy-code").onclick = actions.onCopy;
}

function makeSlot(text) {
  const slot = document.createElement("li");
  slot.className = "player-slot";
  const label = document.createElement("span");
  label.className = "name-label";
  const name = document.createElement("span");
  name.className = "player-name";
  name.textContent = text;
  label.append(name);
  slot.append(label);
  return slot;
}

function makeTag(text, ready) {
  const tag = document.createElement("span");
  tag.className = ready ? "tag tag-ready" : "tag tag-waiting";
  tag.textContent = text;
  return tag;
}
