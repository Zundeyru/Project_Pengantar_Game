const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../server/config");
const rooms = require("../server/rooms");

function createPlayer(id, name) {
  const result = rooms.create(id, name);
  assert.ok(result.room);
  return result.room;
}

test("room baru punya host dan kode dengan panjang yang dikonfigurasi", () => {
  const room = createPlayer("host-create-test", "Host");

  assert.equal(room.code.length, config.roomCodeLength);
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].isHost, true);
  assert.equal(room.players[0].ready, true);
  assert.equal("role" in room.players[0], false);

  rooms.removePlayer("host-create-test");
});

test("host hanya bisa memulai ketika jumlah pemain cukup dan semuanya Ready", () => {
  const room = createPlayer("host-start-test", "Host");
  const guestIds = ["guest-start-one", "guest-start-two"];

  assert.match(rooms.start("host-start-test").error, /minimal/);
  for (const [index, id] of guestIds.entries()) {
    assert.ok(rooms.join(id, `Pemain ${index}`, room.code).room);
  }
  assert.match(rooms.start("host-start-test").error, /Ready/);

  for (const id of guestIds) {
    assert.ok(rooms.setReady(id, true).state);
  }
  assert.equal(rooms.start(guestIds[0]).error, "Hanya host yang dapat memulai.");
  assert.equal(rooms.start("host-start-test").code, room.code);

  for (const id of guestIds) {
    rooms.removePlayer(id);
  }
  rooms.removePlayer("host-start-test");
});

test("room membatasi jumlah pemain dan memindahkan host saat host keluar", () => {
  const room = createPlayer("host-limits-test", "Host");
  const ids = [];

  for (let index = 1; index < config.maxPlayers; index += 1) {
    const id = `guest-limits-${index}`;
    ids.push(id);
    assert.ok(rooms.join(id, `Pemain ${index}`, room.code).room);
  }

  assert.match(rooms.join("extra-limits-player", "Tambahan", room.code).error, /penuh/);
  const afterHostLeaves = rooms.removePlayer("host-limits-test");
  assert.equal(afterHostLeaves.state.hostId, ids[0]);
  assert.equal(afterHostLeaves.state.players[0].ready, true);

  for (const id of ids) {
    rooms.removePlayer(id);
  }
});

test("menolak nama kosong dan kode room tidak valid", () => {
  assert.match(rooms.create("invalid-name-test", " ").error, /Nama wajib/);
  assert.match(rooms.join("invalid-code-test", "Pemain", "12").error, /Kode room/);
});
