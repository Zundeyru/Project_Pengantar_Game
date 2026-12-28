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

// Setiap koneksi masuk ke kanal bernama id pemainnya, jadi pesan privat tetap sampai
// walaupun pemain itu tersambung ulang dengan koneksi baru.
function joinSocketRoom(io, socket, result) {
  if (result.error) {
    return result;
  }
  socket.join([result.room.code, result.playerId]);
  publishRoom(io, result.room.code, result.room);
  return { ok: true, ...result };
}

function registerRoomHandlers(io, serverConfig = config, roomManager = RoomManager, gameManager = game) {
  function publishRemoval(result) {
    if (!result) {
      return;
    }
    publishRoom(io, result.code, result.state);
    if (!result.state) {
      gameManager.close(result.code);
    }
  }

  function startMatch(room, test) {
    return gameManager.start(room, {
      emit: (playerId, event, data) => io.to(playerId).emit(event, data),
      onForfeit: (playerId) => publishRemoval(roomManager.removeById(room.code, playerId)),
      onEnd: () => publishRemoval(roomManager.finish(room.code))
    }, test);
  }

  io.on("connection", (socket) => {
    socket.emit("app:config", {
      testMode: serverConfig.testMode,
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

    socket.on("room:rejoin", (payload = {}, acknowledge = () => {}) => {
      const result = roomManager.rejoin(socket.id, payload?.code, payload?.token);
      const joined = joinSocketRoom(io, socket, result);
      acknowledge(joined);
      if (joined.ok) {
        gameManager.get(result.room.code)?.reconnect(result.playerId);
      }
    });

    // Perubahan di lobi: kalau berhasil, keadaan room dikirim ulang ke semua pemain.
    const handleLobby = (event, change) => {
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
    handleLobby("player:ready", (payload) => roomManager.setReady(socket.id, payload?.ready));
    handleLobby("player:customize", (payload) => roomManager.setCharacter(socket.id, payload?.character));
    handleLobby("room:settings", (payload) => roomManager.setSettings(socket.id, payload?.settings));
    handleLobby("room:add-bot", () => roomManager.addBot(socket.id));
    handleLobby("room:remove-bot", (payload) => roomManager.removeBot(socket.id, payload?.id));

    socket.on("room:start", (payload = {}, acknowledge = () => {}) => {
      const result = roomManager.start(socket.id);
      if (result.error) {
        acknowledge({ ok: false, error: result.error });
        return;
      }
      const started = startMatch(result.room, serverConfig.testMode ? payload?.test || {} : {});
      if (started.error) {
        acknowledge({ ok: false, error: started.error });
        return;
      }
      acknowledge({ ok: true });
    });

    socket.on("match:act", (payload = {}, acknowledge = () => {}) => {
      const session = roomManager.getSession(socket.id);
      const match = session && gameManager.get(session.code);
      const result = match
        ? match.act(session.playerId, payload?.action, payload?.data)
        : { error: "Tidak ada pertandingan yang berjalan." };
      if (typeof acknowledge === "function") {
        acknowledge(result);
      }
    });

    socket.on("room:leave", (_payload = {}, acknowledge = () => {}) => {
      const session = roomManager.getSession(socket.id);
      if (session) {
        socket.leave(session.code);
        socket.leave(session.playerId);
        // Saat bermain, forfeit yang mengeluarkan pemain dari room lewat onForfeit.
        gameManager.get(session.code)?.forfeit(session.playerId);
        publishRemoval(roomManager.removePlayer(socket.id));
      }
      acknowledge({ ok: true });
    });

    socket.on("disconnect", () => {
      const result = roomManager.disconnect(socket.id);
      if (result?.waiting) {
        gameManager.get(result.code)?.disconnect(result.playerId);
      } else {
        publishRemoval(result);
      }
    });
  });
}

module.exports = { registerRoomHandlers };
