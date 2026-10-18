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

test("start menyiarkan state publik dan mengirim rahasia privat ke setiap socket", () => {
  const sent = [];
  let onConnection;
  const io = {
    on(event, handler) {
      if (event === "connection") {
        onConnection = handler;
      }
    },
    to(target) {
      return {
        emit(event, payload) {
          sent.push({ target, event, payload });
        }
      };
    }
  };
  const game = new Game();
  registerRoomHandlers(io, config, rooms, game);

  const sockets = ["game-handler-host", "game-handler-one", "game-handler-two"]
    .map(makeSocket);
  sockets.forEach(onConnection);
  const host = sockets[0];
  const room = host.trigger("room:create", { name: "Host" }).room;

  for (const [index, socket] of sockets.slice(1).entries()) {
    assert.equal(
      socket.trigger("room:join", { name: `Pemain ${index}`, code: room.code }).ok,
      true
    );
    assert.equal(socket.trigger("player:ready", { ready: true }).ok, true);
  }

  const startAck = host.trigger("room:start");
  assert.equal(startAck.ok, true);
  const publicEvents = sent.filter((entry) => entry.event === "game:started");
  const secretEvents = sent.filter((entry) => entry.event === "game:secret");
  const duplicateAck = host.trigger("room:start");

  assert.equal(publicEvents.length, 1);
  assert.equal(secretEvents.length, sockets.length);
  assert.deepEqual(
    new Set(secretEvents.map((entry) => entry.target)),
    new Set(sockets.map((socket) => socket.id))
  );
  assert.equal("secrets" in publicEvents[0].payload, false);
  assert.equal("secrets" in startAck, false);
  assert.equal(
    publicEvents[0].payload.players.every(
      (player) => !("role" in player) && !("item" in player)
    ),
    true
  );
  assert.deepEqual(duplicateAck, { ok: false, error: "Game di room ini sudah dimulai." });

  sockets.forEach((socket) => socket.trigger("disconnect"));
  game.close(room.code);
});
