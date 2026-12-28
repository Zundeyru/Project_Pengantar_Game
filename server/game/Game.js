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
    const timer = this.tickMs ? setInterval(() => match.tick(), this.tickMs) : null;
    this.matches.set(room.code, { match, timer });
    return { match };
  }

  get(roomCode) {
    return this.matches.get(roomCode)?.match || null;
  }

  stopTimer(roomCode) {
    clearInterval(this.matches.get(roomCode)?.timer);
  }

  close(roomCode) {
    this.stopTimer(roomCode);
    this.matches.delete(roomCode);
  }
}

module.exports = Game;
