const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const config = require("../server/config");
const { fillRoom, startServer, until } = require("./bantuan/server-asli");

const wearing = (accessory) => ({ ...config.defaultCharacter, accessory });

test("enam akun berpoin beda: hanya pemenang yang mendapat poin, sekali, dan tetap ada setelah restart", async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "akun-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));
  const file = path.join(folder, "progres.db");
  const first = await startServer(t, { testMode: true }, file);
  const start = [0, 100, 200, 300, 400, 500];
  const tokens = start.map((points, index) => {
    const { id, token } = first.store.createGuest();
    if (points) first.store.award(id, `lama-${index}`, points);
    return token;
  });
  const { clients } = await fillRoom(first.connect, tokens);
  assert.deepEqual(clients.map((client) => client.progress.points), start);

  assert.equal((await clients[0].ask("room:start", { test: { impostorId: clients[5].playerId } })).ok, true);
  await until(() => clients.every((client) => client.match));
  await clients[5].ask("room:leave"); // Impostor keluar, jadi Investigator menang
  await until(() => clients.slice(0, 5).every((client) => client.match.ending));

  // Total poin tiba sebelum layar akhir.
  const events = clients[0].received;
  const rewarded = events.findIndex(([event, data]) => event === "account:state" && data.points === 100);
  const ended = events.findIndex(([event, data]) => event === "match:state" && data.ending);
  assert.ok(rewarded >= 0 && rewarded < ended);

  // Muat ulang di layar akhir: poin tidak bertambah lagi.
  clients[1].disconnect();
  const again = await first.connect(tokens[1]);
  assert.equal(again.progress.points, 200);
  await first.stop();

  const second = await startServer(t, {}, file);
  const after = [];
  for (const token of tokens) after.push((await second.connect(token)).progress.points);
  assert.deepEqual(after, [100, 200, 300, 400, 500, 500]);
  await second.stop();
});

test("satu akun tidak bisa mengisi dua slot, dan kursi tidak bisa diambil akun lain", async (t) => {
  const { connect } = await startServer(t);
  const { clients, code } = await fillRoom(connect);
  await clients[5].ask("room:leave");
  const twin = await connect(clients[0].token);
  assert.match((await twin.ask("room:join", { name: "Kembar", code })).error, /sudah ada di room/);
  const other = await connect();
  assert.equal((await other.ask("room:join", { name: "Host", code })).ok, true); // nama boleh sama
  await other.ask("player:ready", { ready: true });
  await clients[0].ask("room:start");

  clients[1].disconnect();
  const thief = await connect();
  const seat = { code, token: clients[1].seat };
  assert.equal((await thief.ask("room:rejoin", seat)).ok, false);
  const owner = await connect(clients[1].token);
  assert.equal((await owner.ask("room:rejoin", seat)).ok, true);
});

test("kosmetik: poin kurang ditolak, kostum terkunci ditolak, dan pembelian terlihat pemain lain", async (t) => {
  const { connect, store } = await startServer(t);
  const { id, token } = store.createGuest();
  store.award(id, "lama", 150);
  const [buyer, friend] = [await connect(token), await connect()];
  assert.match((await buyer.ask("account:buy", { id: "tape" })).error, /belum cukup/);
  assert.match((await buyer.ask("player:customize", { character: wearing("egg") })).error, /belum terbuka/);

  // Dua permintaan bersamaan tetap hanya memotong poin sekali.
  const results = await Promise.all([1, 2].map(() => buyer.ask("account:buy", { id: "egg" })));
  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.equal((await buyer.ask("player:customize", { character: wearing("egg") })).ok, true);
  await until(() => buyer.progress.points === 50 && buyer.progress.character.accessory === "egg");

  const { room } = await buyer.ask("room:create", { name: "Pembeli" });
  await friend.ask("room:join", { name: "Teman", code: room.code });
  assert.equal(friend.room.players[0].character.accessory, "egg");
  assert.deepEqual(Object.keys(friend.room.players[0]).sort(), ["character", "id", "isBot", "isHost", "name", "ready"]);
});

test("token, kode pemulihan, id akun, dan poin tidak pernah sampai ke pemain lain atau ke log", async (t) => {
  const logs = [];
  for (const name of ["log", "error", "warn"]) {
    t.mock.method(console, name, (...parts) => logs.push(parts.map(String).join(" ")));
  }
  const { connect, store } = await startServer(t);
  const { clients } = await fillRoom(connect);
  const { code } = await clients[0].ask("account:recovery-code");
  await clients[0].ask("room:start");
  await until(() => clients[1].match);
  const secrets = [clients[0].token, code, clients[0].seat, store.find(clients[0].token).id];
  const seen = JSON.stringify(clients.slice(1).map((client) => client.received)) + logs.join();
  assert.equal(secrets.some((secret) => seen.includes(secret)), false);
  assert.equal(seen.includes("accountId"), false);
});

test("pemulihan dari browser lain memindahkan progres dan memutus browser lama", async (t) => {
  const { connect, store } = await startServer(t);
  const { id, token } = store.createGuest();
  store.award(id, "lama", 300);
  const [old, fresh] = [await connect(token), await connect()];
  const { code } = await old.ask("account:recovery-code");

  const result = await fresh.ask("account:recover", { code });
  assert.equal(result.ok, true);
  await until(() => old.disconnected);
  assert.ok(old.received.some(([event]) => event === "account:moved"));
  assert.equal((await connect(result.token)).progress.points, 300);
  const stale = await connect(token);
  assert.equal(stale.progress.points, 0);
  assert.notEqual(stale.token, token);
  assert.equal((await fresh.ask("account:recover", { code })).ok, false);
});

test("percobaan kode pemulihan dibatasi per jaringan, dan ditolak saat berada di room", async (t) => {
  const { connect } = await startServer(t);
  const guesser = await connect();
  for (let index = 0; index < config.limits.recoveries.max; index += 1) {
    assert.match((await guesser.ask("account:recover", { code: "A".repeat(20) })).error, /salah/);
  }
  const second = await connect();
  assert.match((await second.ask("account:recover", { code: "A".repeat(20) })).error, /Terlalu banyak percobaan/);
  await second.ask("room:create", { name: "Host" });
  assert.match((await second.ask("account:recover", { code: "A".repeat(20) })).error, /Keluar dari room/);
});

test("database yang gagal tidak menghentikan permainan", async (t) => {
  t.mock.method(console, "error", () => {});
  const { connect, store } = await startServer(t);
  store.progress = () => { throw new Error("disk penuh"); };
  store.createGuest = () => { throw new Error("disk penuh"); };
  const player = await connect();
  assert.ok(player.received.some(([event]) => event === "account:error"));
  assert.equal((await player.ask("room:create", { name: "Host" })).ok, true);
  assert.equal((await player.ask("account:buy", { id: "egg" })).ok, false);
});
