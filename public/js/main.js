import * as homeScreen from "./screens/home.js";
import * as lobbyScreenModule from "./screens/lobby.js";
import * as customizeScreen from "./screens/customize.js";
import * as gameScreen from "./screens/game.js";
import * as startScreen from "./screens/start.js";
import * as menuScreen from "./screens/menu.js";
import * as placeholderScreen from "./screens/placeholder.js";
import { createRouter } from "./core/router.js";
import { loadCharacterProfile, saveCharacterProfile } from "./character-profile.js";

const socket = window.io();
const notice = document.querySelector("#notice");
const router = createRouter({
  start: startScreen,
  menu: menuScreen,
  home: homeScreen,
  lobby: lobbyScreenModule,
  game: gameScreen,
  customize: customizeScreen,
  placeholder: placeholderScreen
});
let currentRoom = null;
let appConfig = null;
let characterProfile = null;
let profileAppliedRoom = null;
let currentGameState = null;
let currentGameSecret = null;

function showNotice(message = "") {
  notice.textContent = message;
}

function showMenu() {
  currentRoom = null;
  currentGameState = null;
  currentGameSecret = null;
  router.show("menu", menuActions(), { reset: true });
}

function showStartPrompt() {
  currentRoom = null;
  profileAppliedRoom = null;
  currentGameState = null;
  currentGameSecret = null;
  showNotice("");
  router.show("start", { onStart: showMenu }, { reset: true });
}

function menuActions() {
  return {
    onPlay: () => router.show("home"),
    onCustomize: () => router.show("customize", customizeContext()),
    onSettings: () => showPlaceholder(
      "Pengaturan",
      "Pengaturan nama, audio, animasi, dan ukuran teks tersedia pada tahap berikutnya."
    )
  };
}

function customizeContext() {
  return {
    character: characterProfile || appConfig?.defaultCharacter,
    options: appConfig?.characterOptions,
    onChange: updateCharacterProfile,
    onBack: () => router.back()
  };
}

function updateCharacterProfile(character) {
  characterProfile = { ...character };
  saveCharacterProfile(characterProfile, showNotice);
}

function showPlaceholder(title, message) {
  router.show("placeholder", {
    title,
    message,
    onBack: () => router.back()
  });
}

function showLobby(room) {
  currentRoom = room;
  router.show("lobby", {
    room,
    socketId: socket.id,
    config: appConfig,
    actions: {
      onReady: (ready) => request("player:ready", { ready }),
      onStart: () => request("room:start"),
      onLeave: leaveToMenu
    }
  });
}

function leaveToMenu() {
  return request("room:leave").then((result) => {
    if (result.ok) {
      profileAppliedRoom = null;
      showMenu();
    }
  });
}

function request(eventName, payload = {}) {
  return new Promise((resolve) => {
    socket.emit(eventName, payload, (response) => {
      if (!response || !response.ok) {
        showNotice(response?.error || "Server tidak memberikan jawaban yang valid.");
        resolve({ ok: false });
        return;
      }
      showNotice(response.message || "");
      resolve(response);
    });
  });
}

homeScreen.bindHome({
  onCreate: (name) => request("room:create", { name }),
  onJoin: (name, code) => request("room:join", { name, code }),
  onBack: () => router.back()
});
showStartPrompt();

// Browser dapat memulihkan halaman dari back-forward cache tanpa memuat ulang JS.
window.addEventListener("pagehide", () => {
  socket.disconnect();
});

window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    showStartPrompt();
    socket.connect();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") {
    return;
  }
  if (router.current() === "game") {
    return;
  }
  if (router.current() === "lobby") {
    event.preventDefault();
    leaveToMenu();
  } else if (router.current() !== "start" && router.current() !== "menu") {
    event.preventDefault();
    router.back();
  }
});

socket.on("app:config", (config) => {
  appConfig = config;
  characterProfile = loadCharacterProfile(
    config.characterOptions,
    config.defaultCharacter,
    showNotice
  );
  document.querySelector("#room-code").maxLength = config.roomCodeLength;
  document.querySelector("#player-name").maxLength = config.playerNameMaxLength;
  if (currentRoom) {
    showLobby(currentRoom);
  } else if (router.current() === "customize") {
    customizeScreen.render(customizeContext());
  }
});

socket.on("room:state", (room) => {
  if (router.current() === "game") {
    return;
  }
  showNotice("");
  const self = room.players.find((player) => player.id === socket.id);
  const profileKey = `${room.code}:${socket.id}`;
  if (
    self &&
    characterProfile &&
    profileAppliedRoom !== profileKey &&
    JSON.stringify(self.character) !== JSON.stringify(characterProfile)
  ) {
    profileAppliedRoom = profileKey;
    request("player:customize", { character: characterProfile }).then((result) => {
      if (!result.ok) {
        profileAppliedRoom = null;
      }
    });
  } else if (self && JSON.stringify(self.character) === JSON.stringify(characterProfile)) {
    profileAppliedRoom = profileKey;
  }
  showLobby(room);
});

socket.on("room:closed", () => {
  profileAppliedRoom = null;
  showMenu();
  showNotice("Room ditutup karena semua pemain sudah keluar.");
});

socket.on("game:started", (state) => {
  currentGameState = state;
  router.show("game", { state, secret: currentGameSecret }, { reset: true });
  showNotice("");
});

socket.on("game:secret", (secret) => {
  currentGameSecret = secret;
  if (currentGameState && router.current() === "game") {
    gameScreen.render(currentGameState, currentGameSecret);
  }
});

socket.on("connect", () => showNotice(""));
socket.on("disconnect", () => {
  if (currentRoom) {
    showMenu();
    showNotice("Koneksi terputus. Silakan sambungkan kembali dan gabung ke room.");
  }
});
