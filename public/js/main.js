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
import { BUILD } from "./build-info.js";
import { TAB, dropToken, loadProgress, loadToken, saveProgress, saveToken } from "./account.js";

// Token dikirim saat menyambung, bukan lewat alamat, supaya tidak tercatat di log mana pun.
// Build web statis tanpa SERVER_URL tidak punya server, jadi soketnya tidak pernah disambungkan.
const hasServer = !BUILD.web || Boolean(BUILD.serverUrl);
const socket = window.io(BUILD.serverUrl || undefined, {
  transports: ["websocket"], autoConnect: hasServer, auth: (send) => send({ token: loadToken() })
});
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
const SERVER_WAIT = 10_000; // milidetik
const RECONNECTING = "Koneksi terputus. Menyambungkan lagi, slotmu disimpan 30 detik.";
let currentRoom = null;
let appConfig = BUILD.config; // diganti kiriman server begitu tersambung
let reaching = false; // sedang menunggu server multiplayer
// Kunci untuk masuk lagi kalau koneksi putus atau halaman dimuat ulang saat bermain.
// Halaman uji membuka enam klien sekaligus, jadi tiap klien punya kunci sendiri.
const SEAT_KEY = `murder-mystery.seat${TAB}`;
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
  showNotice("");
  router.show("start", { onStart: showMenu }, { reset: true });
}

function menuActions() {
  return {
    get points() { return loadProgress().points; },
    onPlay: () => router.show("mode", modeActions()),
    onCustomize: () => router.show("customize", customizeContext()),
    onHelp: () => router.show("help", { onBack: () => router.back() }),
    onSettings: () => router.show("settings", {
      hasServer,
      hasCode: loadProgress().hasRecoveryCode,
      onCreateCode: () => ask("account:recovery-code"),
      onRecover: recoverProgress,
      onBack: () => router.back()
    }),
    onCredits: () => router.show("credits", { onBack: () => router.back() })
  };
}

function modeActions() {
  return {
    onTutorial: () => enterWorld("tutorial"),
    onTestMap: BUILD.web || (appConfig && !appConfig.allowBots) ? null : () => enterWorld("testmap"),
    onMultiplayer: openMultiplayer,
    onBack: () => {
      showNotice("");
      router.back();
    }
  };
}

// Di build web statis servernya bisa tidak ada, mati, atau butuh beberapa detik untuk bangun.
async function openMultiplayer() {
  if (!BUILD.web || socket.connected) {
    router.show("home", homeContext());
    return;
  }
  if (!hasServer) {
    showNotice("Multiplayer tidak tersedia di versi ini. Tutorial tetap bisa dimainkan.");
    return;
  }
  if (reaching) {
    return;
  }
  reaching = true;
  showNotice("Menghubungi server multiplayer...");
  const connected = await new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      socket.off("connect", finish);
      resolve(socket.connected);
    };
    const timer = setTimeout(finish, SERVER_WAIT);
    socket.on("connect", finish);
  });
  reaching = false;
  if (router.current() !== "mode") {
    return;
  }
  if (connected) {
    router.show("home", homeContext());
  } else {
    showNotice("Server multiplayer sedang tidak bisa dihubungi. Coba lagi nanti. Tutorial tetap bisa dimainkan.");
  }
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
      openMultiplayer();
    },
    onError: showNotice
  });
}

function homeContext() {
  return {
    character: loadProgress().character || appConfig?.defaultCharacter,
    options: appConfig?.characterOptions
  };
}

function customizeContext() {
  return {
    character: loadProgress().character || appConfig?.defaultCharacter,
    options: appConfig?.characterOptions,
    progress: loadProgress(),
    offline: BUILD.web && !socket.connected,
    onChange: (character) => {
      if (BUILD.web && !socket.connected) {
        saveProgress({ ...loadProgress(), character });
        return;
      }
      request("player:customize", { character });
    },
    onBuy: async (character) => {
      const { ok } = await request("account:buy", { id: character.accessory });
      if (ok) {
        await request("player:customize", { character });
      }
      if (router.current() === "customize") {
        customizeScreen.render(customizeContext());
      }
    },
    onBack: () => router.back()
  };
}

// Menukar kode pemulihan dengan token baru, lalu menyambung ulang memakai akun itu.
async function recoverProgress(code) {
  const result = await ask("account:recover", { code });
  if (result.ok) {
    saveToken(result.token);
    socket.disconnect().connect();
  }
  return result;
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
    onNotice: (text) => showNotice(text || (socket.connected ? "" : RECONNECTING)),
    onLeave: leaveToMenu,
    onLobby: () => (currentRoom ? showLobby(currentRoom) : showMenu())
  }, { reset: true });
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
      showMenu();
    }
  });
}

// Mengirim pesan dan menunggu jawabannya. Selalu selesai: { ok: true, ... } atau { ok: false, error }.
async function ask(eventName, payload = {}) {
  if (!socket.connected) {
    return { ok: false, error: "Belum tersambung ke server. Tunggu sebentar lalu coba lagi." };
  }
  try {
    return await socket.timeout(10_000).emitWithAck(eventName, payload);
  } catch {
    return { ok: false, error: "Server tidak menjawab. Coba lagi." };
  }
}

async function request(eventName, payload) {
  const response = await ask(eventName, payload);
  showNotice(response.ok ? response.message || "" : response.error);
  return response;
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
    if (hasServer) {
      socket.connect();
    }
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

// Progres milik akun ini. Total poin tiba sebelum layar akhir, jadi angkanya sudah termasuk hadiah.
socket.on("account:state", (progress) => {
  const before = loadProgress();
  saveProgress(progress);
  const nameInput = document.querySelector("#player-name");
  nameInput.value ||= progress.name;
  if (router.current() === "menu") {
    menuScreen.showPoints(progress.points);
  } else if (router.current() === "customize" && (!before.character ||
    before.points !== progress.points || before.owned.length !== progress.owned.length)) {
    customizeScreen.render(customizeContext());
  } else if (router.current() === "home") {
    homeScreen.show(homeContext());
  }
});
socket.on("account:token", (token) => {
  // Dua tab pertama bisa mendapat dua akun. Tab yang kalah cepat memakai akun yang sudah tersimpan.
  if (!saveToken(token, { keepOther: true })) {
    socket.disconnect().connect();
  }
});
socket.on("account:error", showNotice);
// Progres ini dipulihkan di browser lain, jadi token di sini sudah batal.
let moved = false;
socket.on("account:moved", () => {
  moved = true;
  dropToken();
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
  showLobby(room);
}

socket.on("room:closed", () => {
  if (!currentRoom) {
    return;
  }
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
// Pertandingan ini berhenti karena galat di server. Room-nya tetap ada.
socket.on("match:crashed", () => {
  if (router.current() === "game" && currentRoom) {
    showLobby(currentRoom);
    showNotice("Pertandingan berhenti karena galat di server. Kalian dikembalikan ke room.");
  }
});
socket.on("match:people", (data) => gameScreen.updatePeople(data));
socket.on("match:chat", (message) => gameScreen.addChat(message));

// Tersambung (lagi). Kalau pertandingan masih berjalan, kembali ke slot yang sama.
socket.on("connect", async () => {
  showNotice(moved ? "Progres ini sudah dipulihkan di browser lain. Browser ini memakai akun tamu baru." : "");
  moved = false;
  const seat = currentRoom?.started || router.current() === "game" ? loadSeat() : savedSeat;
  if (!seat || (selfId && !currentRoom?.started)) {
    return;
  }
  const result = await ask("room:rejoin", seat);
  if (result.ok) {
    saveSeat(result);
    currentRoom = result.room;
  } else if (router.current() === "game") {
    showMenu();
    showNotice("Pertandingan sudah selesai atau waktumu untuk masuk lagi sudah habis.");
  }
});
socket.on("disconnect", (reason) => {
  // Diputus server: Socket.IO tidak menyambung ulang sendiri.
  if (reason === "io server disconnect") {
    setTimeout(() => socket.connect(), 1000);
  }
  if (currentRoom?.started) {
    showNotice(RECONNECTING);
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
