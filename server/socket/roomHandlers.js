const { randomUUID } = require("node:crypto");
const RoomManager = require("../rooms/RoomManager");
const Game = require("../game/Game");
const config = require("../config");
const { createListener } = require("./listener");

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
    return { ok: false, error: result.error };
  }
  socket.join([result.room.code, result.playerId]);
  publishRoom(io, result.room.code, result.room);
  return { ok: true, ...result };
}

function registerRoomHandlers(io, {
  serverConfig = config, roomManager = RoomManager, gameManager = new Game(), accounts = null
} = {}) {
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
    const matchId = randomUUID();
    const accountOf = roomManager.accountIds(room.code); // pemain -> akun saat kasus dimulai
    return gameManager.start(room, {
      emit: (playerId, event, data) => io.to(playerId).emit(event, data),
      onForfeit: (playerId) => publishRemoval(roomManager.removeById(room.code, playerId)),
      onResult: (winnerIds) => {
        for (const id of winnerIds) {
          if (accounts && accountOf.get(id)) {
            accounts.award(accountOf.get(id), matchId, serverConfig.match.winPoints);
          }
        }
      },
      onEnd: () => publishRemoval(roomManager.finish(room.code)),
      onCrash: () => {
        publishRemoval(roomManager.finish(room.code));
        io.to(room.code).emit("match:crashed");
      }
    }, test);
  }

  io.on("connection", (socket) => {
    socket.data ||= {};
    const listen = createListener(socket, serverConfig.limits);
    socket.emit("app:config", {
      testMode: serverConfig.testMode,
      allowBots: serverConfig.allowBots,
      minPlayers: serverConfig.minPlayers,
      maxPlayers: serverConfig.maxPlayers,
      roomCodeLength: serverConfig.roomCodeLength,
      playerNameMaxLength: serverConfig.playerNameMaxLength,
      characterOptions: serverConfig.characterOptions,
      defaultCharacter: serverConfig.defaultCharacter
    });
    accounts?.connect(socket);
    accounts?.register(socket, listen, () => Boolean(roomManager.getSession(socket.id)));

    const enter = (event, open) => listen(event, (payload) => {
      const joined = joinSocketRoom(io, socket, open(payload));
      if (joined.ok) {
        const { name } = joined.room.players.find((player) => player.id === joined.playerId);
        accounts?.rename(socket, name);
      }
      return joined;
    });
    enter("room:create", ({ name }) => roomManager.create(socket.id, name, accounts?.seat(socket)));
    enter("room:join", ({ name, code }) => roomManager.join(socket.id, name, code, accounts?.seat(socket)));

    listen("room:rejoin", ({ code, token }) => {
      const joined = joinSocketRoom(io, socket, roomManager.rejoin(socket.id, code, token, socket.data.accountId));
      if (joined.ok) {
        // Setelah jawaban rejoin, supaya browser sudah tahu ia berada di room mana.
        queueMicrotask(() => gameManager.reconnect(code, joined.playerId));
      }
      return joined;
    });

    // Perubahan di lobi: kalau berhasil, keadaan room dikirim ulang ke semua pemain.
    const listenLobby = (event, change) => listen(event, (payload) => {
      const result = change(payload);
      if (result.error) {
        return { ok: false, error: result.error };
      }
      publishRoom(io, result.code, result.state);
      return { ok: true };
    });
    const needBots = (change) => (serverConfig.allowBots ? change() : { error: "Rekan bot dimatikan di server ini." });
    listenLobby("player:ready", ({ ready }) => roomManager.setReady(socket.id, ready));
    listenLobby("room:settings", ({ settings }) => roomManager.setSettings(socket.id, settings));
    listenLobby("room:add-bot", () => needBots(() => roomManager.addBot(socket.id)));
    listenLobby("room:remove-bot", ({ id }) => needBots(() => roomManager.removeBot(socket.id, id)));

    // Kostum disimpan di akun. Kalau pemain sedang di lobi, pemain lain langsung melihatnya.
    listen("player:customize", ({ character }) => {
      const inRoom = Boolean(roomManager.getSession(socket.id));
      if (inRoom && roomManager.isStarted(socket.id)) {
        return { ok: false, error: "Game di room ini sudah dimulai." };
      }
      if (accounts) {
        const saved = accounts.change(socket, (id) => accounts.store.wear(id, character));
        if (!saved.ok) {
          return saved;
        }
      }
      if (inRoom || !accounts) {
        const result = roomManager.setCharacter(socket.id, character);
        if (result.error) {
          return { ok: false, error: result.error };
        }
        publishRoom(io, result.code, result.state);
      }
      return { ok: true };
    });

    listen("room:start", ({ test }) => {
      const result = roomManager.start(socket.id);
      if (result.error) {
        return { ok: false, error: result.error };
      }
      try {
        const started = startMatch(result.room, serverConfig.testMode ? test || {} : {});
        if (!started.error) {
          return { ok: true };
        }
        publishRemoval(roomManager.finish(result.code));
        return { ok: false, error: started.error };
      } catch (error) {
        gameManager.close(result.code);
        publishRemoval(roomManager.finish(result.code));
        throw error;
      }
    });

    listen("match:act", ({ action, data }) => {
      const session = roomManager.getSession(socket.id);
      const match = session && gameManager.get(session.code);
      return match
        ? match.act(session.playerId, action, data)
        : { error: "Tidak ada pertandingan yang berjalan." };
    });

    listen("room:leave", () => {
      const session = roomManager.getSession(socket.id);
      if (session) {
        socket.leave(session.code);
        socket.leave(session.playerId);
        // Saat bermain, forfeit yang mengeluarkan pemain dari room lewat onForfeit.
        gameManager.get(session.code)?.forfeit(session.playerId);
        publishRemoval(roomManager.removePlayer(socket.id));
      }
      return { ok: true };
    });

    socket.on("disconnect", () => {
      const result = roomManager.disconnect(socket.id);
      if (result?.waiting) {
        gameManager.disconnect(result.code, result.playerId);
      } else {
        publishRemoval(result);
      }
    });
  });

  // Jaring pengaman: room yang tidak lagi berisi pemain tersambung dihapus dari memori.
  return {
    sweep: (isOnline) => roomManager
      .sweep(isOnline, (code) => Boolean(gameManager.get(code)))
      .forEach(publishRemoval)
  };
}

module.exports = { registerRoomHandlers };
