const path = require("node:path");
const express = require("express");
const compression = require("compression");
const http = require("node:http");
const { Server } = require("socket.io");
const config = require("./config");
const { registerRoomHandlers } = require("./socket/roomHandlers");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const port = process.env.PORT || 3000;

// Gambar, video, suara, dan font jarang berubah, jadi browser menyimpannya sehari tanpa bertanya lagi.
// File lain (JS, CSS, JSON) tetap dicek ke server supaya perubahan langsung terlihat.
const ONE_DAY = 24 * 60 * 60;
function cacheMedia(response, filePath) {
  if (/\.(webp|webm|woff2|ogg|mp3)$/.test(filePath)) {
    response.setHeader("Cache-Control", `public, max-age=${ONE_DAY}`);
  }
}

app.use(compression());
app.use(express.static(path.join(__dirname, "..", "public")));
app.use("/assets", express.static(path.join(__dirname, "..", "assets"), { setHeaders: cacheMedia }));

// Halaman uji enam klien. Hanya ada kalau server dijalankan dengan MODE_UJI=1.
if (config.testMode) {
  app.get("/uji", (_request, response) =>
    response.sendFile(path.join(__dirname, "..", "tools", "uji-multiplayer.html")));
}

registerRoomHandlers(io);

server.listen(port, () => {
  console.log(`Murder Mystery berjalan di http://localhost:${port}`);
});
