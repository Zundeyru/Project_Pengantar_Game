const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../server/config");
const rooms = require("../server/rooms/RoomManager");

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

test("host bisa mengubah Ready dan hanya bisa memulai saat semua pemain Ready", () => {
  const room = createPlayer("host-start-test", "Host");
  const guestIds = ["guest-start-one", "guest-start-two"];

  assert.match(rooms.start("host-start-test").error, /minimal/);
  assert.equal(rooms.setReady("host-start-test", false).state.players[0].ready, false);
  for (const [index, id] of guestIds.entries()) {
    assert.ok(rooms.join(id, `Pemain ${index}`, room.code).room);
  }
  assert.match(rooms.start("host-start-test").error, /Ready/);

  assert.equal(rooms.setReady("host-start-test", true).state.players[0].ready, true);
  for (const id of guestIds) {
    assert.ok(rooms.setReady(id, true).state);
  }
  assert.equal(rooms.start(guestIds[0]).error, "Hanya host yang dapat memulai.");
  assert.equal(rooms.setReady("host-start-test", false).state.players[0].ready, false);
  assert.match(rooms.start("host-start-test").error, /Ready/);
  assert.equal(rooms.setReady("host-start-test", true).state.players[0].ready, true);
  assert.equal(rooms.start("host-start-test").code, room.code);
  assert.equal(rooms.start("host-start-test").error, "Game di room ini sudah dimulai.");
  assert.equal(rooms.setReady("host-start-test", false).error, "Game di room ini sudah dimulai.");
  assert.equal(rooms.join("late-start-player", "Pemain Baru", room.code).error, "Game di room ini sudah dimulai.");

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

test("pilihan karakter valid disiarkan ke seluruh room dan input tidak valid ditolak", () => {
  const room = createPlayer("host-character-test", "Host");
  const guestId = "guest-character-test";
  assert.ok(rooms.join(guestId, "Pemain", room.code).room);

  const character = { color: "ocean", eyes: "angry", accessory: "crown" };
  const result = rooms.setCharacter(guestId, character);
  assert.deepEqual(result.state.players[1].character, character);
  assert.deepEqual(
    rooms.setCharacter(guestId, { color: "neon", eyes: "angry", accessory: "crown" }),
    { error: "Pilihan karakter tidak valid." }
  );
  assert.match(
    rooms.setCharacter(guestId, { ...character, role: "impostor" }).error,
    /tidak valid/
  );
  assert.deepEqual(rooms.setCharacter("outside-character-test", character), {
    error: "Kamu belum berada di room."
  });

  const latestState = rooms.setReady(guestId, true).state;
  assert.deepEqual(latestState.players[1].character, character);
  rooms.removePlayer(guestId);
  rooms.removePlayer("host-character-test");
});

test("room menyediakan delapan warna serta empat gaya mata dan aksesori", () => {
  assert.equal(config.characterOptions.colors.length, 8);
  assert.equal(config.characterOptions.eyes.length, 4);
  assert.equal(config.characterOptions.accessories.length, 4);
});
