const RoomManager = require("../rooms/RoomManager");
const Game = require("../game/Game");
const config = require("../config");
const game = new Game();

function publishRoom(io, code, state) {
  if (state) {
    io.to(code).emit("room:state", state);
  } else {
    io.to(code).emit("room:closed");
  }
}

function joinSocketRoom(io, socket, result) {
  if (result.error) {
    return result;
  }
  socket.join(result.room.code);
  publishRoom(io, result.room.code, result.room);
  return { ok: true, room: result.room };
}

function registerRoomHandlers(io, serverConfig = config, roomManager = RoomManager, gameManager = game) {
  io.on("connection", (socket) => {
    socket.emit("app:config", {
      minPlayers: serverConfig.minPlayers,
      maxPlayers: serverConfig.maxPlayers,
      roomCodeLength: serverConfig.roomCodeLength,
      playerNameMaxLength: serverConfig.playerNameMaxLength,
      characterOptions: serverConfig.characterOptions,
      defaultCharacter: serverConfig.defaultCharacter
    });

    socket.on("room:create", (payload = {}, acknowledge = () => {}) => {
      const result = roomManager.create(socket.id, payload?.name);
      acknowledge(joinSocketRoom(io, socket, result));
    });

    socket.on("room:join", (payload = {}, acknowledge = () => {}) => {
      const result = roomManager.join(socket.id, payload?.name, payload?.code);
      acknowledge(joinSocketRoom(io, socket, result));
    });

    socket.on("player:ready", (payload = {}, acknowledge = () => {}) => {
      const result = roomManager.setReady(socket.id, payload?.ready);
      if (result.error) {
        acknowledge({ ok: false, error: result.error });
        return;
      }
      publishRoom(io, result.code, result.state);
      acknowledge({ ok: true });
    });

    socket.on("player:customize", (payload = {}, acknowledge = () => {}) => {
      const result = roomManager.setCharacter(socket.id, payload?.character);
      if (result.error) {
        acknowledge({ ok: false, error: result.error });
        return;
      }
      publishRoom(io, result.code, result.state);
      acknowledge({ ok: true });
    });

    const handleBot = (event, change) => {
      socket.on(event, (payload = {}, acknowledge = () => {}) => {
        const result = change(payload);
        if (result.error) {
          acknowledge({ ok: false, error: result.error });
          return;
        }
        publishRoom(io, result.code, result.state);
        acknowledge({ ok: true });
      });
    };
    handleBot("room:add-bot", () => roomManager.addBot(socket.id));
    handleBot("room:remove-bot", (payload) => roomManager.removeBot(socket.id, payload?.id));

    socket.on("room:start", (_payload = {}, acknowledge = () => {}) => {
      const result = roomManager.start(socket.id);
      if (result.error) {
        acknowledge({ ok: false, error: result.error });
        return;
      }
      const gameResult = gameManager.start(result.code, result.room.players);
      if (gameResult.error) {
        acknowledge({ ok: false, error: gameResult.error });
        return;
      }
      io.to(result.code).emit("game:started", gameResult.state);
      for (const player of result.room.players) {
        if (!player.isBot) {
          io.to(player.id).emit("game:secret", gameResult.secrets.get(player.id));
        }
      }
      acknowledge({ ok: true, message: result.message });
    });

    socket.on("room:leave", (_payload = {}, acknowledge = () => {}) => {
      const result = roomManager.removePlayer(socket.id);
      if (result) {
        socket.leave(result.code);
        publishRoom(io, result.code, result.state);
        if (!result.state) {
          gameManager.close(result.code);
        }
      }
      acknowledge({ ok: true });
    });

    socket.on("disconnect", () => {
      const result = roomManager.removePlayer(socket.id);
      if (result) {
        publishRoom(io, result.code, result.state);
        if (!result.state) {
          gameManager.close(result.code);
        }
      }
    });
  });
}

module.exports = { registerRoomHandlers };
