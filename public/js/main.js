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
import * as settingsScreen from "./screens/settings.js";
import * as creditsScreen from "./screens/credits.js";
import "./motion.js";
import { createMenuStage } from "./menu-stage.js";
import { createRouter } from "./core/router.js";
import { hush, playMusic, playSound } from "./audio.js";
import { addPoints, isUnlocked, loadPoints } from "./points.js";
import { loadCharacterProfile, saveCharacterProfile } from "./character-profile.js";

const socket = window.io();
const notice = document.querySelector("#notice");
// Layar lain memakai menu-1. Musik pertandingan diatur screens/game.js menurut tahapnya.
const SCREEN_MUSIC = {
  lobby: "menu-2", credits: "kredit", tutorial: "eksplorasi-1", testmap: "eksplorasi-1"
};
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
  settings: settingsScreen,
  credits: creditsScreen
}, (name) => {
  if (name !== "game") {
    hush();
    playMusic(SCREEN_MUSIC[name] || "menu-1");
  }
});
let currentRoom = null;
let appConfig = null;
let characterProfile = null;
let profileAppliedRoom = null;
// Kunci untuk masuk lagi kalau koneksi putus atau halaman dimuat ulang saat bermain.
// Halaman uji membuka enam klien sekaligus, jadi tiap klien punya kunci sendiri.
const query = new URLSearchParams(window.location.search);
const SEAT_KEY = `murder-mystery.seat${query.get("klien") || ""}`;
let selfId = null;

function showNotice(message = "") {
  notice.textContent = message;
}

function showMenu() {
  forgetSeat();
  router.show("menu", menuActions(), { reset: true });
}

function showStartPrompt() {
  forgetSeat();
  profileAppliedRoom = null;
  showNotice("");
  router.show("start", { onStart: showMenu }, { reset: true });
}

function menuActions() {
  return {
    points: loadPoints(),
    onPlay: () => router.show("mode", modeActions()),
    onCustomize: () => router.show("customize", customizeContext()),
    onHelp: () => router.show("help", { onBack: () => router.back() }),
    onSettings: () => router.show("settings", { onBack: () => router.back() }),
    onCredits: () => router.show("credits", { onBack: () => router.back() })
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

function showLobby(room) {
  router.show("lobby", {
    room,
    selfId,
    config: appConfig,
    actions: {
      onReady: (ready) => request("player:ready", { ready }),
      onStart: () => request("room:start"),
      onLeave: leaveToMenu,
      onSaveRules: (settings) => request("room:settings", { settings }),
      onAddBot: () => request("room:add-bot"),
      onRemoveBot: (id) => request("room:remove-bot", { id }),
      onCopy: () => copyRoomCode(room.code)
    }
  });
}

function showGame(state) {
  if (router.current() === "game") {
    gameScreen.update(state);
    return;
  }
  router.show("game", {
    state,
    options: appConfig.characterOptions,
    act: (action, data) => new Promise((resolve) => {
      if (!socket.connected) {
        resolve({ error: "Koneksi terputus. Menyambungkan lagi..." });
        return;
      }
      socket.emit("match:act", { action, data }, resolve);
    }),
    onPoints: earnPoints,
    onNotice: showNotice,
    onLeave: leaveToMenu,
    onLobby: () => (currentRoom ? showLobby(currentRoom) : showMenu())
  }, { reset: true });
}

// Mengembalikan nama aksesori yang baru terbuka karena poin ini.
function earnPoints(amount) {
  const before = loadPoints();
  const total = addPoints(amount);
  return appConfig.characterOptions.accessories
    .filter((choice) => isUnlocked(choice, total) && !isUnlocked(choice, before))
    .map((choice) => choice.label);
}

function saveSeat({ room, playerId, token }) {
  selfId = playerId;
  try {
    sessionStorage.setItem(SEAT_KEY, JSON.stringify({ code: room.code, token }));
  } catch (error) {
    console.error("Kunci untuk masuk lagi tidak bisa disimpan.", error);
  }
}

function loadSeat() {
  try {
    return JSON.parse(sessionStorage.getItem(SEAT_KEY));
  } catch {
    return null;
  }
}

function forgetSeat() {
  currentRoom = null;
  selfId = null;
  try {
    sessionStorage.removeItem(SEAT_KEY);
  } catch {
    // Penyimpanan dimatikan, jadi tidak ada yang perlu dihapus.
  }
}

async function enterRoom(eventName, payload) {
  const result = await request(eventName, payload);
  if (result.ok) {
    saveSeat(result);
    receiveRoom(result.room);
  }
  return result;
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
  onCreate: (name) => enterRoom("room:create", { name }),
  onJoin: (name, code) => enterRoom("room:join", { name, code }),
  onBack: () => router.back()
});
createMenuStage(document.querySelector("#menu-stage"));
const savedSeat = loadSeat();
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
    if (lobbyScreenModule.closeRules()) {
      return;
    }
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
  if (currentRoom && router.current() === "lobby") {
    showLobby(currentRoom);
  } else if (router.current() === "home") {
    homeScreen.show(homeContext());
  } else if (router.current() === "customize") {
    customizeScreen.render(customizeContext());
  }
});

socket.on("room:state", receiveRoom);

function receiveRoom(room) {
  // Kiriman pertama bisa datang sebelum server memberi tahu id pemain ini.
  if (!selfId) {
    return;
  }
  const before = currentRoom ? currentRoom.players : [];
  const missing = (list, others) => list.some(({ id }) => !others.some((other) => other.id === id));
  currentRoom = room;
  if (before && router.current() !== "game") {
    if (missing(room.players, before)) {
      playSound("pemain-masuk");
    } else if (missing(before, room.players)) {
      playSound("pemain-keluar");
    }
  }
  if (router.current() === "game" || room.started) {
    return;
  }
  showNotice("");
  const self = room.players.find((player) => player.id === selfId);
  const profileKey = `${room.code}:${selfId}`;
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
}

socket.on("room:closed", () => {
  if (!currentRoom) {
    return;
  }
  profileAppliedRoom = null;
  showMenu();
  showNotice("Room ditutup karena semua pemain sudah keluar.");
});

socket.on("match:state", (state) => {
  if (appConfig) {
    selfId = state.me.id;
    currentRoom = { ...currentRoom, code: state.code, started: state.phase !== "end" };
    showGame(state);
  }
});
socket.on("match:people", (data) => gameScreen.updatePeople(data));
socket.on("match:chat", (message) => gameScreen.addChat(message));

// Tersambung (lagi). Kalau pertandingan masih berjalan, kembali ke slot yang sama.
socket.on("connect", async () => {
  showNotice("");
  const seat = currentRoom?.started || router.current() === "game" ? loadSeat() : savedSeat;
  if (!seat || (selfId && !currentRoom?.started)) {
    return;
  }
  const result = await new Promise((resolve) => socket.emit("room:rejoin", seat, resolve));
  if (result.ok) {
    saveSeat(result);
    currentRoom = result.room;
  } else if (router.current() === "game") {
    showMenu();
    showNotice("Pertandingan sudah selesai atau waktumu untuk masuk lagi sudah habis.");
  }
});
socket.on("disconnect", () => {
  if (currentRoom?.started) {
    showNotice("Koneksi terputus. Menyambungkan lagi, slotmu disimpan 30 detik.");
  } else if (currentRoom) {
    showMenu();
    showNotice("Koneksi terputus. Silakan sambungkan kembali dan gabung ke room.");
  }
});

// Dipakai tools/uji-multiplayer.html. Server hanya mengizinkannya kalau MODE_UJI=1.
socket.on("app:config", ({ testMode }) => {
  if (testMode) {
    window.uji = {
      masuk: (name, code) => enterRoom(code ? "room:join" : "room:create", { name, code }),
      kirim: request,
      room: () => currentRoom
    };
  }
});
