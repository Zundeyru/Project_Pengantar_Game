import { bindHome } from "./screens/home.js";
import { renderLobby } from "./screens/lobby.js";

const socket = window.io();
const homeScreen = document.querySelector("#home-screen");
const lobbyScreen = document.querySelector("#lobby-screen");
const notice = document.querySelector("#notice");
let currentRoom = null;
let appConfig = null;

function showNotice(message = "") {
  notice.textContent = message;
}

function showHome() {
  currentRoom = null;
  lobbyScreen.hidden = true;
  homeScreen.hidden = false;
}

function showLobby(room) {
  currentRoom = room;
  homeScreen.hidden = true;
  lobbyScreen.hidden = false;
  renderLobby(room, socket.id, {
    onReady: (ready) => request("player:ready", { ready }),
    onStart: () => request("room:start"),
    onLeave: () => request("room:leave").then((result) => {
      if (result.ok) {
        showHome();
      }
    })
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

bindHome({
  onCreate: (name) => request("room:create", { name }),
  onJoin: (name, code) => request("room:join", { name, code })
});

socket.on("app:config", (config) => {
  appConfig = config;
  document.querySelector("#room-code").maxLength = config.roomCodeLength;
  document.querySelector("#player-name").maxLength = config.playerNameMaxLength;
});

socket.on("room:state", (room) => {
  showNotice("");
  showLobby(room);
});

socket.on("room:closed", () => {
  showHome();
  showNotice("Room ditutup karena semua pemain sudah keluar.");
});

socket.on("room:start-accepted", ({ message }) => {
  showNotice(message);
});

socket.on("connect", () => showNotice(""));
socket.on("disconnect", () => {
  if (currentRoom) {
    showHome();
    showNotice("Koneksi terputus. Silakan sambungkan kembali dan gabung ke room.");
  }
});
