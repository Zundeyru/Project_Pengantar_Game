const config = require("../config");
const Match = require("./Match");

const TICK_MS = 100;

// Daftar pertandingan yang sedang berjalan, satu per room.
class Game {
  constructor(options = {}) {
    this.matches = new Map();
    this.createMatch = options.createMatch || ((setup) => new Match(setup));
    this.tickMs = options.tickMs ?? TICK_MS;
  }

  start(room, handlers, test) {
    if (room.players.length !== config.maxPlayers) {
      return { error: `Pertandingan membutuhkan tepat ${config.maxPlayers} pemain.` };
    }
    this.close(room.code);
    const match = this.createMatch({
      code: room.code,
      players: room.players,
      settings: room.settings,
      test,
      ...handlers,
      onEnd: () => {
        this.stopTimer(room.code);
        handlers.onEnd?.();
      }
    });
    const entry = { match, handlers, timer: null };
    this.matches.set(room.code, entry);
    if (this.tickMs) {
      entry.timer = setInterval(() => this.run(room.code, () => match.tick()), this.tickMs);
    }
    return { match };
  }

  // Galat di satu pertandingan hanya menutup pertandingan itu. Room lain dan server tetap jalan.
  run(roomCode, work) {
    const entry = this.matches.get(roomCode);
    if (!entry) {
      return;
    }
    try {
      work(entry.match);
    } catch (error) {
      console.error(`Pertandingan di room ${roomCode} dihentikan karena galat:`, error);
      this.close(roomCode);
      try {
        entry.handlers.onCrash?.();
      } catch (secondError) {
        console.error(`Room ${roomCode} gagal dikembalikan ke lobi:`, secondError);
      }
    }
  }

  reconnect(roomCode, playerId) {
    this.run(roomCode, (match) => match.reconnect(playerId));
  }

  disconnect(roomCode, playerId) {
    this.run(roomCode, (match) => match.disconnect(playerId));
  }

  get(roomCode) {
    return this.matches.get(roomCode)?.match || null;
  }

  stopTimer(roomCode) {
    clearInterval(this.matches.get(roomCode)?.timer);
  }

  closeAll() {
    Array.from(this.matches.keys()).forEach((code) => this.close(code));
  }

  close(roomCode) {
    this.stopTimer(roomCode);
    this.matches.delete(roomCode);
  }
}

module.exports = Game;
