const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../server/config");
const rooms = require("../server/rooms/RoomManager");
const Game = require("../server/game/Game");
const { registerRoomHandlers } = require("../server/socket/roomHandlers");

function makeSocket(id) {
  const handlers = new Map();
  return {
    id,
    data: {},
    disconnect() {},
    on: (event, handler) => handlers.set(event, handler),
    emit() {},
    join() {},
    leave() {},
    trigger(event, payload = {}) {
      let response;
      handlers.get(event)(payload, (value) => {
        response = value;
      });
      return response;
    }
  };
}

function openServer(serverConfig = config) {
  const sent = [];
  let onConnection;
  const io = {
    on: (_event, handler) => { onConnection = handler; },
    to: (target) => ({ emit: (event, payload) => sent.push({ target, event, payload }) })
  };
  const game = new Game({ tickMs: 0 });
  registerRoomHandlers(io, { serverConfig, gameManager: game });
  return { sent, game, connect: (id) => {
    const socket = makeSocket(id);
    onConnection(socket);
    return socket;
  } };
}

function fillRoom(server, prefix) {
  const sockets = Array.from({ length: 6 }, (_, index) => server.connect(`${prefix}-${index}`));
  const created = sockets[0].trigger("room:create", { name: "Host" });
  for (const [index, socket] of sockets.slice(1).entries()) {
    assert.equal(socket.trigger("room:join", { name: `Pemain ${index}`, code: created.room.code }).ok, true);
    assert.equal(socket.trigger("player:ready", { ready: true }).ok, true);
  }
  return { sockets, code: created.room.code, token: created.token };
}

test("mulai kasus mengirim keadaan pribadi ke tiap pemain, dan hanya Impostor menerima pesan rahasia", () => {
  const server = openServer();
  const { sockets, code } = fillRoom(server, "start");
  assert.equal(sockets[1].trigger("room:start").ok, false);
  assert.equal(sockets[0].trigger("room:start").ok, true);

  const states = server.sent.filter((entry) => entry.event === "match:state");
  assert.deepEqual(new Set(states.map((entry) => entry.target)), new Set(sockets.map((socket) => socket.id)));
  assert.equal(states.filter((entry) => entry.payload.me.secret).length, 1);
  assert.equal(states.filter((entry) => entry.payload.me.role === "impostor").length, 1);
  for (const { payload, target } of states) {
    assert.equal(payload.me.id, target);
    assert.equal(payload.players.some((player) => "role" in player || "bag" in player), false);
  }
  assert.deepEqual(sockets[0].trigger("room:start"), { ok: false, error: "Game di room ini sudah dimulai." });

  sockets.forEach((socket) => socket.trigger("room:leave"));
  assert.equal(server.game.get(code), null);
});

test("pilihan uji dari browser diabaikan kalau server tidak dalam mode uji", () => {
  const server = openServer({ ...config, testMode: false });
  const { sockets, code } = fillRoom(server, "cheat");
  sockets[0].trigger("room:start", { test: { speed: 50, caseId: "kamar-307" } });
  assert.equal(server.game.get(code).speed, 1);
  sockets.forEach((socket) => socket.trigger("room:leave"));
});

test("pemain yang tersambung ulang menerima lagi keadaannya, dan yang keluar dianggap tersingkir", async () => {
  const server = openServer({ ...config, testMode: true });
  const { sockets, code, token } = fillRoom(server, "back");
  sockets[0].trigger("room:start", { test: { impostorId: "back-1" } });
  const match = server.game.get(code);

  sockets[0].trigger("disconnect");
  assert.equal(match.players.get("back-0").connected, false);
  const again = server.connect("back-0-baru");
  server.sent.length = 0;
  const result = again.trigger("room:rejoin", { code, token });
  assert.equal(result.playerId, "back-0");
  await null; // keadaan dikirim setelah jawaban rejoin
  assert.equal(match.players.get("back-0").connected, true);
  assert.ok(server.sent.some((entry) => entry.target === "back-0" && entry.event === "match:state"));
  assert.ok(again.trigger("match:act", { action: "ready" }).ok);

  sockets[2].trigger("room:leave");
  assert.equal(match.players.get("back-2").alive, false);
  sockets[1].trigger("room:leave");
  assert.equal(match.ending.winner, "investigator");

  // Setelah selesai, room kembali ke lobi dan bisa dipakai lagi.
  assert.equal(again.trigger("player:ready", { ready: true }).ok, true);
  [again, ...sockets.slice(3)].forEach((socket) => socket.trigger("room:leave"));
  assert.equal(server.game.get(code), null);
});
