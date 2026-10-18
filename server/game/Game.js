const config = require("../config");
const { assignRoles } = require("./roles");
const { assignItems } = require("./items");

class Game {
  constructor(options = {}) {
    this.games = new Map();
    this.assignRoles = options.assignRoles || assignRoles;
    this.assignItems = options.assignItems || assignItems;
  }

  start(roomCode, players) {
    if (this.games.has(roomCode)) {
      return { error: "Game di room ini sudah dimulai." };
    }
    if (
      !Array.isArray(players) ||
      players.length < config.minPlayers ||
      players.length > config.maxPlayers
    ) {
      return { error: `Jumlah pemain harus ${config.minPlayers}-${config.maxPlayers}.` };
    }

    const roles = this.assignRoles(players);
    const impostorId = players.find((player) => roles.get(player.id) === "impostor")?.id;
    if (!impostorId) {
      return { error: "Peran impostor tidak berhasil dipilih." };
    }

    const items = this.assignItems(players, impostorId);
    const secrets = new Map(players.map((player) => {
      const item = items.get(player.id);
      if (!item) {
        throw new Error(`Barang rahasia pemain ${player.id} belum dibagikan.`);
      }
      return [player.id, { role: roles.get(player.id), item: item.name }];
    }));
    const state = {
      roomCode,
      characterOptions: config.characterOptions,
      players: players.map((player) => ({
        id: player.id,
        name: player.name,
        character: { ...player.character }
      }))
    };

    this.games.set(roomCode, { state, secrets });
    return { state, secrets: new Map(secrets) };
  }

  close(roomCode) {
    this.games.delete(roomCode);
  }
}

module.exports = Game;
