const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const config = require("../server/config");
const RoomManager = require("../server/rooms/RoomManager");
const { Bucket, WindowLimit } = require("../server/socket/limits");
const { fillRoom, startServer, until } = require("./bantuan/server-asli");

const root = path.join(__dirname, "..");
const production = {
  production: true, testMode: false, allowBots: false, publicOrigin: "https://game.test", trustProxy: 1
};
const HTTPS = { "x-forwarded-proto": "https" };

// http.request mengirim path apa adanya, tidak seperti fetch yang merapikan "..".
const get = (port, target, headers = {}) => new Promise((resolve, reject) => {
  http.get({ host: "127.0.0.1", port, path: target, headers, agent: false }, (response) => {
    let body = "";
    response.setEncoding("utf8").on("data", (part) => { body += part; })
      .on("end", () => resolve({ status: response.statusCode, headers: response.headers, body }));
  }).on("error", reject);
});

test("file server, data kasus, database, dan .env tidak bisa dibuka lewat URL", async (t) => {
  const secrets = ["server/data/kasus.json", "server/index.js", "server/config.js", "docs/kasus-dan-item.json",
    "docs/GDD.pdf", "data/progres.db", ".env", ".env.example", ".git/config", "package.json", "CLAUDE.md",
    "tools/uji-multiplayer.html", "node_modules/express/package.json"];
  const prefixes = ["/", "/../", "/assets/../", "/assets/../../", "/%2e%2e/", "/assets/%2e%2e/", "/assets/..%2f",
    "/assets/..%5c", "/..\\", "//"];
  for (const overrides of [{}, { testMode: true }, production]) {
    const { port, stop } = await startServer(t, overrides);
    for (const secret of secrets) {
      for (const prefix of prefixes) {
        const { status } = await get(port, prefix + secret, HTTPS);
        assert.ok(status >= 400 && status < 500, `${prefix}${secret} dijawab ${status}`);
      }
    }
    await stop();
  }
});

test("jawaban kasus tidak ikut di file yang dikirim ke browser", () => {
  const cases = JSON.parse(fs.readFileSync(path.join(root, "server/data/kasus.json"), "utf8"));
  const files = ["public", "assets"].flatMap((folder) =>
    fs.readdirSync(path.join(root, folder), { recursive: true }).map((name) => path.join(root, folder, name)))
    .filter((name) => /\.(js|json|html|css|svg|txt|md)$/.test(name));
  assert.ok(files.length > 20);
  const content = files.map((name) => fs.readFileSync(name, "utf8")).join("\n");
  for (const entry of cases) {
    const answers = [...entry.kronologi, entry.akhir.investigatorMenang, entry.akhir.impostorMenang, entry.pesanImpostor];
    for (const answer of answers) {
      assert.equal(content.includes(answer), false, `${entry.id}: ${answer.slice(0, 50)}`);
    }
  }
});

test("produksi: HTTP dialihkan ke HTTPS, header keamanan terpasang, dan alat uji mati", async (t) => {
  const { port } = await startServer(t, production);
  const plain = await get(port, "/js/main.js?a=1");
  assert.deepEqual([plain.status, plain.headers.location], [308, "https://game.test/js/main.js?a=1"]);
  assert.equal((await get(port, "//situs-lain.test/")).headers.location, "https://game.test/situs-lain.test/");
  assert.equal((await get(port, "/healthz")).status, 200);

  const page = await get(port, "/", HTTPS);
  assert.equal(page.status, 200);
  assert.match(page.headers["strict-transport-security"], /max-age=\d+/);
  assert.match(page.headers["content-security-policy"], /script-src 'self'/);
  assert.equal(page.headers["x-powered-by"], undefined);
  assert.equal(page.body.includes("data-mode-uji"), false);
  assert.equal((await get(port, "/uji", HTTPS)).status, 404);
});

test("produksi: bot dan pilihan uji ditolak server", async (t) => {
  const { connect, app } = await startServer(t, production);
  const secure = (token) => connect(token, { origin: "https://game.test", ...HTTPS });
  const { clients, code } = await fillRoom(secure);
  const [, payload] = clients[0].received.find(([event]) => event === "app:config");
  assert.deepEqual([payload.testMode, payload.allowBots], [false, false]);
  assert.match((await clients[0].ask("room:add-bot")).error, /dimatikan/);
  await clients[0].ask("room:start", { test: { speed: 50 } });
  assert.equal(app.gameManager.get(code).speed, 1);
});

test("koneksi WebSocket dari situs lain, tanpa Origin, atau tanpa HTTPS ditolak", async (t) => {
  const local = await startServer(t);
  await assert.rejects(local.connect(null, { origin: "https://jahat.test" }));
  await assert.rejects(local.connect(null, { origin: "null" }));
  const live = await startServer(t, production);
  await assert.rejects(live.connect(null, { origin: "https://game.test" }));
  await assert.rejects(live.connect(null, { origin: "http://game.test", ...HTTPS }));
  await assert.rejects(live.connect(null, { origin: "https://game.test.jahat.test", ...HTTPS }));
  assert.ok(await live.connect(null, { origin: "https://game.test", ...HTTPS }));
});

test("situs di daftar ALLOWED_ORIGINS boleh menyambung, situs lain tetap ditolak", async (t) => {
  const allowedOrigins = ["https://karya.test"];
  const local = await startServer(t, { allowedOrigins });
  assert.ok(await local.connect(null, { origin: "https://karya.test" }));
  await assert.rejects(local.connect(null, { origin: "https://karya.test.jahat.test" }));
  const live = await startServer(t, { ...production, allowedOrigins });
  assert.ok(await live.connect(null, { origin: "https://karya.test", ...HTTPS }));
  await assert.rejects(live.connect(null, { origin: "https://karya.test" })); // tanpa HTTPS
  await assert.rejects(live.connect(null, { origin: "https://lain.test", ...HTTPS }));
  await assert.rejects(live.connect(null, { origin: "null", ...HTTPS }));
});

test("jumlah koneksi per jaringan dibatasi dan dihitung ulang setelah ada yang keluar", async (t) => {
  const { connect } = await startServer(t, { limits: { ...config.limits, connectionsPerIp: 2 } });
  const first = await connect();
  await connect();
  await assert.rejects(connect(), /Terlalu banyak koneksi/);
  first.disconnect();
  await new Promise((resolve) => { setTimeout(resolve, 100); });
  assert.ok(await connect());
});

test("pesan yang bentuknya salah ditolak tanpa mengganggu server", async (t) => {
  const { connect } = await startServer(t);
  const client = await connect();
  await client.ask("room:create", { name: "Host" });
  const bad = [null, 1, "teks", [], { asing: 1 }];
  const events = ["room:create", "room:join", "room:rejoin", "room:settings", "room:start", "player:ready",
    "player:customize", "account:buy", "account:recover", "match:act"];
  for (const event of events) {
    for (const payload of bad) {
      const answer = await client.ask(event, payload);
      assert.equal(answer.ok, false, `${event} ${JSON.stringify(payload)}`);
      await new Promise((resolve) => { setTimeout(resolve, 60); }); // di bawah batas frekuensi
    }
  }
  for (const payload of [{ action: "constructor" }, { action: "move", data: { x: "1" } }, { action: "vote", data: { target: 5 } }]) {
    assert.match((await client.ask("match:act", payload)).error, /tidak valid/);
  }
  client.emit("room:leave"); // tanpa fungsi jawaban
  client.emit("tidak:ada", { a: 1 });
  assert.equal((await client.ask("room:create", { name: "Host" })).ok, true);
});

test("pesan yang terlalu besar atau terlalu sering memutus koneksi pengirimnya saja", async (t) => {
  const { connect } = await startServer(t);
  const [big, spam, calm] = [await connect(), await connect(), await connect()];
  big.emit("room:create", { name: "x".repeat(config.limits.messageBytes) });
  await until(() => big.disconnected);
  const answers = [];
  for (let index = 0; index < 50; index += 1) spam.emit("player:ready", { ready: true }, (answer) => answers.push(answer.error));
  await until(() => answers.length === 50);
  assert.ok(answers.some((error) => /Terlalu banyak permintaan/.test(error)));
  for (let index = 0; index < 400; index += 1) spam.emit("player:ready", { ready: true });
  await until(() => spam.disconnected);
  assert.equal((await calm.ask("room:create", { name: "Tenang" })).ok, true);
});

test("nama dan obrolan berisi HTML sampai sebagai teks biasa, tanpa huruf kontrol", async (t) => {
  const { connect } = await startServer(t);
  const { clients } = await fillRoom(connect);
  await clients[1].ask("room:leave");
  const joined = await clients[1].ask("room:join", { name: "<b>\u202Ea\u0000b</b>", code: clients[0].room.code });
  assert.equal(joined.room.players.at(-1).name, "<b>a b</b>");
  // Teks seperti itu aman selama halaman tidak pernah menafsirkannya sebagai HTML. character.js memang
  // mengurai SVG, tetapi hanya dari pilihan warna, wajah, dan aksesori yang sudah diperiksa server.
  const scripts = fs.readdirSync(path.join(root, "public/js"), { recursive: true }).filter((name) => name.endsWith(".js"));
  for (const name of scripts) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, "public/js", name), "utf8"),
      /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, name);
  }
});

test("galat di satu room mengembalikan room itu ke lobi, room lain tetap berjalan", async (t) => {
  t.mock.method(console, "error", () => {});
  const { connect, app } = await startServer(t);
  const [broken, healthy] = [await fillRoom(connect), await fillRoom(connect)];
  await broken.clients[0].ask("room:start");
  await healthy.clients[0].ask("room:start");
  app.gameManager.get(broken.code).tick = () => { throw new Error("rusak"); };
  await until(() => broken.clients.every((client) => client.received.some(([event]) => event === "match:crashed")));
  assert.equal(app.gameManager.get(broken.code), null);
  assert.equal(broken.clients[0].room.started, false);
  assert.equal((await broken.clients[0].ask("player:ready", { ready: true })).ok, true);
  assert.ok(app.gameManager.get(healthy.code));
  assert.equal((await healthy.clients[1].ask("match:act", { action: "ready" })).ok, true);

  // Galat saat memproses aksi hanya ditolak.
  app.gameManager.get(healthy.code).act = () => { throw new Error("rusak"); };
  assert.match((await healthy.clients[1].ask("match:act", { action: "ready" })).error, /galat di server/);
  assert.equal((await connect()).connected, true);
});

test("pertandingan yang gagal dibuat tidak mengunci room", async (t) => {
  t.mock.method(console, "error", () => {});
  const { connect, app } = await startServer(t);
  const { clients, code } = await fillRoom(connect);
  app.gameManager.createMatch = () => { throw new Error("rusak"); };
  assert.equal((await clients[0].ask("room:start")).ok, false);
  await until(() => clients[1].room.started === false);
  assert.equal(app.gameManager.get(code), null);
});

test("room kosong dihapus saat ditinggal, dan pembersih menghapus yang pemainnya hilang tanpa kabar", async (t) => {
  const { connect } = await startServer(t);
  const { clients, code } = await fillRoom(connect);
  clients.forEach((client) => client.disconnect());
  await until(() => RoomManager.accountIds(code).size === 0);

  RoomManager.sweep(() => false, () => false); // sisa dari server tes yang sudah dimatikan
  const { room } = RoomManager.create("hilang", "Host");
  RoomManager.addBot("hilang");
  assert.deepEqual(RoomManager.sweep(() => true, () => false), []);
  assert.deepEqual(RoomManager.sweep((id) => id !== "hilang", () => false), [{ code: room.code, state: null }]);
  assert.match(RoomManager.join("tamu", "Tamu", room.code).error, /tidak ditemukan/);
});

test("pembatas frekuensi mengisi ulang seiring waktu", () => {
  let now = 0;
  const bucket = new Bucket({ rate: 10, burst: 2 }, () => now);
  assert.deepEqual([bucket.take(), bucket.take(), bucket.take()], [true, true, false]);
  now += 100;
  assert.deepEqual([bucket.take(), bucket.take()], [true, false]);
  const limit = new WindowLimit({ max: 1, minutes: 1 }, () => now);
  assert.deepEqual([limit.take("a"), limit.take("a"), limit.take("b")], [true, false, true]);
  now += 60_000;
  assert.equal(limit.take("a"), true);
});
