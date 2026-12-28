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
  const guestIds = ["one", "two", "three", "four", "five"].map((name) => `guest-start-${name}`);

  assert.match(rooms.start("host-start-test").error, /Dibutuhkan 6 pemain/);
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

test("host berpindah terus ke pemain yang paling dulu masuk, dan bot dilewati", () => {
  const room = createPlayer("chain-0", "Host");
  rooms.addBot("chain-0");
  for (const id of ["chain-1", "chain-2", "chain-3"]) {
    assert.ok(rooms.join(id, id, room.code).room);
  }
  for (let left = 0; left < 3; left += 1) {
    assert.equal(rooms.removePlayer(`chain-${left}`).state.hostId, `chain-${left + 1}`);
  }
  assert.equal(rooms.removePlayer("chain-3").state, null);
});

test("kode room lima karakter tanpa huruf dan angka yang mirip", () => {
  for (let index = 0; index < 50; index += 1) {
    const room = createPlayer("code-test", "Host");
    assert.match(room.code, /^[A-HJ-NP-Z2-9]{5}$/);
    assert.ok(rooms.join("code-guest", "Tamu", room.code.toLowerCase()).room);
    rooms.removePlayer("code-guest");
    rooms.removePlayer("code-test");
  }
});

test("hanya host yang mengatur bot, bot memenuhi syarat mulai, dan tidak pernah jadi host", () => {
  const room = createPlayer("bot-host", "Host");
  assert.ok(rooms.join("bot-guest", "Tamu", room.code).room);
  assert.match(rooms.addBot("bot-guest").error, /Hanya host/);

  let state;
  for (let count = room.players.length + 1; count < config.maxPlayers; count += 1) {
    state = rooms.addBot("bot-host").state;
  }
  assert.match(rooms.addBot("bot-host").error, /penuh/);
  const bots = state.players.filter((player) => player.isBot);
  assert.equal(new Set(bots.map((bot) => bot.name)).size, bots.length);
  assert.equal(new Set(state.players.map((player) => player.character.color)).size >= bots.length, true);

  assert.match(rooms.removeBot("bot-guest", bots[0].id).error, /Hanya host/);
  assert.match(rooms.removeBot("bot-host", "bot-guest").error, /tidak ditemukan/);
  assert.equal(rooms.removeBot("bot-host", bots[0].id).state.players.length, config.maxPlayers - 1);

  rooms.setReady("bot-guest", true);
  assert.match(rooms.start("bot-host").error, /Dibutuhkan 6 pemain/);
  rooms.addBot("bot-host");
  assert.ok(rooms.start("bot-host").room);
  assert.match(rooms.addBot("bot-host").error, /sudah dimulai/);
  assert.equal(rooms.removePlayer("bot-host").state.hostId, "bot-guest");
  assert.equal(rooms.removePlayer("bot-guest").state, null);
  assert.match(rooms.join("bot-late", "Telat", room.code).error, /tidak ditemukan/);
});

test("hanya host yang mengubah aturan room, dan hanya ke pilihan yang tersedia", () => {
  const room = createPlayer("settings-host", "Host");
  assert.ok(rooms.join("settings-guest", "Tamu", room.code).room);
  const settings = { exploration: 120, discussion: 50, secretVoting: true };

  assert.deepEqual(rooms.setSettings("settings-host", settings).state.settings, settings);
  assert.match(rooms.setSettings("settings-guest", settings).error, /Hanya host/);
  for (const wrong of [null, {}, { ...settings, exploration: 5 }, { ...settings, secretVoting: "ya" }]) {
    assert.match(rooms.setSettings("settings-host", wrong).error, /tidak valid/);
  }
  rooms.removePlayer("settings-guest");
  rooms.removePlayer("settings-host");
});

test("pemain yang putus saat bermain bisa masuk lagi ke slotnya dengan token", () => {
  const { room, playerId, token } = rooms.create("rejoin-host", "Host");
  for (let count = 1; count < config.maxPlayers; count += 1) {
    rooms.addBot("rejoin-host");
  }
  assert.ok(rooms.start("rejoin-host").room);
  assert.equal(JSON.stringify(room).includes(token), false);

  assert.deepEqual(rooms.disconnect("rejoin-host"), { code: room.code, playerId, waiting: true });
  assert.match(rooms.rejoin("rejoin-new", room.code, "salah").error, /tidak bisa/);
  assert.match(rooms.rejoin("rejoin-new", room.code, undefined).error, /tidak bisa/);
  assert.equal(rooms.rejoin("rejoin-new", room.code, token).playerId, playerId);

  const after = rooms.finish(room.code).state;
  assert.equal(after.started, false);
  assert.equal(after.players.length, config.maxPlayers);
  rooms.disconnect("rejoin-new");
  assert.match(rooms.join("rejoin-late", "Telat", room.code).error, /tidak ditemukan/);
});

test("menolak nama kosong dan kode room tidak valid", () => {
  assert.match(rooms.create("invalid-name-test", " ").error, /Nama wajib/);
  assert.match(rooms.join("invalid-code-test", "Pemain", "12").error, /Kode room/);
});

test("pilihan karakter valid disiarkan ke seluruh room dan input tidak valid ditolak", () => {
  const room = createPlayer("host-character-test", "Host");
  const guestId = "guest-character-test";
  assert.ok(rooms.join(guestId, "Pemain", room.code).room);

  const character = { color: "ocean", eyes: "angry", accessory: "cat" };
  const result = rooms.setCharacter(guestId, character);
  assert.deepEqual(result.state.players[1].character, character);
  assert.deepEqual(
    rooms.setCharacter(guestId, { color: "neon", eyes: "angry", accessory: "cat" }),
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

test("room menyediakan delapan warna, empat ekspresi, dan enam pilihan aksesori", () => {
  assert.equal(config.characterOptions.colors.length, 8);
  assert.equal(config.characterOptions.eyes.length, 4);
  assert.equal(config.characterOptions.accessories.length, 6);
});
