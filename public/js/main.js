import * as homeScreen from "./screens/home.js";
import * as lobbyScreenModule from "./screens/lobby.js";
import * as customizeScreen from "./screens/customize.js";
import * as gameScreen from "./screens/game.js";
import * as startScreen from "./screens/start.js";
import * as menuScreen from "./screens/menu.js";
import * as helpScreen from "./screens/help.js";
import * as modeScreen from "./screens/mode.js";
import * as tutorialScreen from "./screens/tutorial.js";
import * as testMapScreen from "./screens/testmap.js";
import * as placeholderScreen from "./screens/placeholder.js";
import { createMenuStage } from "./menu-stage.js";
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
  help: helpScreen,
  mode: modeScreen,
  tutorial: tutorialScreen,
  testmap: testMapScreen,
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
    onPlay: () => router.show("mode", modeActions()),
    onCustomize: () => router.show("customize", customizeContext()),
    onHelp: () => router.show("help", { onBack: () => router.back() }),
    onSettings: () => showPlaceholder(
      "Pengaturan",
      "Pengaturan nama, audio, animasi, dan ukuran teks tersedia pada tahap berikutnya."
    )
  };
}

function modeActions() {
  return {
    onTutorial: () => enterWorld("tutorial"),
    onTestMap: () => enterWorld("testmap"),
    onMultiplayer: () => router.show("home", homeContext()),
    onBack: () => router.back()
  };
}

// Tutorial dan tes map berjalan di browser, tetapi memakai pilihan karakter dari server.
function enterWorld(screen) {
  if (!appConfig) {
    showNotice("Belum tersambung ke server. Tunggu sebentar lalu coba lagi.");
    return;
  }
  showNotice("");
  router.show(screen, {
    ...homeContext(),
    onExit: () => router.back(),
    onMultiplayer: () => {
      router.back();
      router.show("home", homeContext());
    },
    onError: showNotice
  });
}

function homeContext() {
  return {
    character: characterProfile || appConfig?.defaultCharacter,
    options: appConfig?.characterOptions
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
      onLeave: leaveToMenu,
      onAddBot: () => request("room:add-bot"),
      onRemoveBot: (id) => request("room:remove-bot", { id }),
      onCopy: () => copyRoomCode(room.code)
    }
  });
}

async function copyRoomCode(code) {
  try {
    await navigator.clipboard.writeText(code);
    showNotice("Kode room disalin.");
  } catch {
    showNotice(`Kode tidak bisa disalin otomatis. Kode room: ${code}`);
  }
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
createMenuStage(document.querySelector("#menu-stage"));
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
  homeScreen.setCodeLength(config.roomCodeLength);
  document.querySelector("#player-name").maxLength = config.playerNameMaxLength;
  if (currentRoom) {
    showLobby(currentRoom);
  } else if (router.current() === "home") {
    homeScreen.show(homeContext());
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
