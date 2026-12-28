// Server dan klien WebSocket sungguhan untuk tes. Klien memakai berkas yang sama dengan browser.
const path = require("node:path");
const config = require("../../server/config");
const { createApp } = require("../../server/app");
const ProgressStore = require("../../server/progress/ProgressStore");

// Browser mengisi Origin sendiri. Di Node, header itu harus ditambahkan.
let headers = {};
const NativeWebSocket = globalThis.WebSocket;
globalThis.WebSocket = class extends NativeWebSocket {
  constructor(url) {
    super(url, { headers });
  }
};
const { io } = require(path.join(__dirname, "..", "..", "node_modules", "socket.io", "client-dist", "socket.io.js"));

async function startServer(t, overrides = {}, dbPath = ":memory:") {
  const store = new ProgressStore(dbPath);
  const app = createApp({ config: { ...config, ...overrides }, store });
  await new Promise((resolve) => { app.server.listen(0, "127.0.0.1", resolve); });
  const { port } = app.server.address();
  const url = `http://127.0.0.1:${port}`;
  const clients = new Set();
  let closed = false;
  const stop = async () => {
    if (!closed) {
      closed = true;
      clients.forEach((client) => client.disconnect());
      await app.close();
      store.close();
    }
  };
  t.after(stop);

  // Menyambung dan menunggu progresnya tiba. received menyimpan semua pesan dari server.
  async function connect(token = null, extraHeaders = {}) {
    headers = { origin: url, ...extraHeaders };
    const client = io(url, { transports: ["websocket"], forceNew: true, reconnection: false, auth: { token } });
    clients.add(client);
    client.token = token;
    client.received = [];
    client.onAny((event, payload) => {
      client.received.push([event, payload]);
      if (event === "account:token") client.token = payload;
      if (event === "account:state") client.progress = payload;
      if (event === "match:state") client.match = payload;
      if (event === "room:state") client.room = payload;
    });
    await new Promise((resolve, reject) => {
      client.once("connect_error", reject);
      client.once("account:state", resolve);
      client.once("account:error", resolve);
    });
    client.ask = (event, payload = {}) => client.timeout(3000).emitWithAck(event, payload);
    return client;
  }
  return { app, store, url, port, connect, stop };
}

async function until(check, message = "Terlalu lama menunggu.") {
  for (let index = 0; index < 150; index += 1) {
    if (check()) return;
    await new Promise((resolve) => { setTimeout(resolve, 20); });
  }
  throw new Error(message);
}

async function fillRoom(connect, tokens = Array(6).fill(null)) {
  const clients = [];
  for (const token of tokens) clients.push(await connect(token));
  const { room, token, playerId } = await clients[0].ask("room:create", { name: "Host" });
  Object.assign(clients[0], { seat: token, playerId });
  for (const [index, client] of clients.slice(1).entries()) {
    const joined = await client.ask("room:join", { name: `Pemain ${index}`, code: room.code });
    if (!joined.ok) throw new Error(joined.error);
    Object.assign(client, { seat: joined.token, playerId: joined.playerId });
    await client.ask("player:ready", { ready: true });
  }
  return { clients, code: room.code };
}

module.exports = { fillRoom, startServer, until };
