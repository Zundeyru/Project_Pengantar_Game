const path = require("node:path");
const express = require("express");
const http = require("node:http");
const { Server } = require("socket.io");
const config = require("./config");
const rooms = require("./rooms");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const port = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "..", "public")));

function publishRoom(code, state) {
  if (state) {
    io.to(code).emit("room:state", state);
  } else {
    io.to(code).emit("room:closed");
  }
}

function joinSocketRoom(socket, result) {
  if (result.error) {
    return result;
  }
  socket.join(result.room.code);
  publishRoom(result.room.code, result.room);
  return { ok: true, room: result.room };
}

io.on("connection", (socket) => {
  socket.emit("app:config", {
    minPlayers: config.minPlayers,
    maxPlayers: config.maxPlayers,
    roomCodeLength: config.roomCodeLength,
    playerNameMaxLength: config.playerNameMaxLength
  });

  socket.on("room:create", (payload = {}, acknowledge = () => {}) => {
    const result = rooms.create(socket.id, payload?.name);
    const response = joinSocketRoom(socket, result);
    acknowledge(response);
  });

  socket.on("room:join", (payload = {}, acknowledge = () => {}) => {
    const result = rooms.join(socket.id, payload?.name, payload?.code);
    const response = joinSocketRoom(socket, result);
    acknowledge(response);
  });

  socket.on("player:ready", (payload = {}, acknowledge = () => {}) => {
    const result = rooms.setReady(socket.id, payload?.ready);
    if (result.error) {
      acknowledge({ ok: false, error: result.error });
      return;
    }
    publishRoom(result.code, result.state);
    acknowledge({ ok: true });
  });

  socket.on("room:start", (_payload = {}, acknowledge = () => {}) => {
    const result = rooms.start(socket.id);
    if (result.error) {
      acknowledge({ ok: false, error: result.error });
      return;
    }
    socket.to(result.code).emit("room:start-accepted", { message: result.message });
    acknowledge({ ok: true, message: result.message });
  });

  socket.on("room:leave", (_payload = {}, acknowledge = () => {}) => {
    const result = rooms.removePlayer(socket.id);
    if (result) {
      socket.leave(result.code);
      publishRoom(result.code, result.state);
    }
    acknowledge({ ok: true });
  });

  socket.on("disconnect", () => {
    const result = rooms.removePlayer(socket.id);
    if (result) {
      publishRoom(result.code, result.state);
    }
  });
});

server.listen(port, () => {
  console.log(`Murder Mystery berjalan di http://localhost:${port}`);
});
