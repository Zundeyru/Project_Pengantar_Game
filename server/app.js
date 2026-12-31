const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const express = require("express");
const compression = require("compression");
const proxyaddr = require("proxy-addr");
const { Server } = require("socket.io");
const defaultConfig = require("./config");
const Game = require("./game/Game");
const Accounts = require("./socket/accountHandlers");
const { registerRoomHandlers } = require("./socket/roomHandlers");

const root = path.join(__dirname, "..");
const SWEEP_MS = 60_000;

// Gambar, video, suara, dan font jarang berubah, jadi browser menyimpannya sehari tanpa bertanya lagi.
// File lain (JS, CSS, JSON) tetap dicek ke server supaya perubahan langsung terlihat.
const ONE_DAY = 24 * 60 * 60;
function cacheMedia(response, filePath) {
  if (/\.(webp|webm|woff2|ogg|mp3)$/.test(filePath)) {
    response.setHeader("Cache-Control", `public, max-age=${ONE_DAY}`);
  }
}

// Skrip hanya boleh dari server ini, jadi teks sisipan tidak pernah bisa berjalan sebagai kode.
const CONTENT_POLICY = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "connect-src 'self'",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"
].join("; ");

function createApp({ config = defaultConfig, store }) {
  const app = express();
  const server = http.createServer(app);
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  const trusts = app.get("trust proxy fn");

  // Sama dengan request.secure milik Express, tetapi juga bisa dipakai untuk permintaan WebSocket.
  const isSecure = (request) => Boolean(request.socket.encrypted) || (trusts(request.socket.remoteAddress, 0) &&
    String(request.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https");

  function isAllowed(request) {
    const { origin } = request.headers;
    const listed = config.allowedOrigins.includes(origin);
    if (config.production) {
      return (listed || origin === config.publicOrigin) && isSecure(request);
    }
    return listed || Boolean(origin) && URL.canParse(origin) && new URL(origin).host === request.headers.host;
  }

  const io = new Server(server, {
    // Hanya WebSocket: browser selalu menyertakan Origin, dan tidak perlu sesi yang menempel di satu server.
    transports: ["websocket"],
    maxHttpBufferSize: config.limits.messageBytes,
    allowRequest: (request, answer) => answer(null, isAllowed(request))
  });

  const connections = new Map();
  io.use((socket, next) => {
    const ip = proxyaddr(socket.request, trusts);
    const count = connections.get(ip) || 0;
    if (count >= config.limits.connectionsPerIp) {
      next(new Error("Terlalu banyak koneksi dari jaringan ini."));
      return;
    }
    socket.data.ip = ip;
    connections.set(ip, count + 1);
    // Memakai koneksi dasarnya, supaya tetap terhitung keluar walaupun gagal di tengah jalan.
    socket.conn.once("close", () => {
      const left = connections.get(ip) - 1;
      if (left > 0) {
        connections.set(ip, left);
      } else {
        connections.delete(ip);
      }
    });
    next();
  });

  app.get("/healthz", (_request, response) => response.type("text").send("ok"));
  app.use((request, response, next) => {
    response.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
    if (!config.production) {
      next();
      return;
    }
    if (!isSecure(request)) {
      if (request.method === "GET" || request.method === "HEAD") {
        // Garis miring ganda di awal dirapatkan, supaya alamatnya tidak bisa diarahkan ke situs lain.
        response.redirect(308, config.publicOrigin + request.originalUrl.replace(/^\/+/, "/"));
      } else {
        response.sendStatus(403);
      }
      return;
    }
    response.set({
      "Strict-Transport-Security": "max-age=31536000",
      "Content-Security-Policy": CONTENT_POLICY
    });
    next();
  });
  app.use(compression());

  // Hanya public/ dan assets/ yang disajikan. Server, data kasus, database, dan .env ada di luar keduanya.
  if (config.testMode) {
    // Penanda ini mengizinkan akun berbeda per tab lewat /?klien=1, /?klien=2, dan seterusnya.
    const page = fs.readFileSync(path.join(root, "public", "index.html"), "utf8")
      .replace("<html ", "<html data-mode-uji ");
    app.get(["/", "/index.html"], (_request, response) => response.type("html").send(page));
    app.get("/uji", (_request, response) => response.sendFile(path.join(root, "tools", "uji-multiplayer.html")));
  }
  app.use(express.static(path.join(root, "public")));
  app.use("/assets", express.static(path.join(root, "assets"), { setHeaders: cacheMedia }));

  const gameManager = new Game();
  const accounts = store ? new Accounts(io, store, config.limits) : null;
  const { sweep } = registerRoomHandlers(io, { serverConfig: config, gameManager, accounts });
  const sweeper = setInterval(() => {
    try {
      sweep((socketId) => io.sockets.sockets.has(socketId));
    } catch (error) {
      console.error("Pembersihan room gagal:", error);
    }
  }, SWEEP_MS);
  sweeper.unref();

  return {
    server,
    io,
    gameManager,
    close: () => {
      clearInterval(sweeper);
      gameManager.closeAll();
      return new Promise((resolve) => { io.close(() => resolve()); });
    }
  };
}

module.exports = { createApp };
