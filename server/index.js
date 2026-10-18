const path = require("node:path");
const express = require("express");
const http = require("node:http");
const { Server } = require("socket.io");
const { registerRoomHandlers } = require("./socket/roomHandlers");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const port = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "..", "public")));

registerRoomHandlers(io);

server.listen(port, () => {
  console.log(`Murder Mystery berjalan di http://localhost:${port}`);
});
