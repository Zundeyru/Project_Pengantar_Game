const { randomInt } = require("node:crypto");

// chosenId hanya diisi oleh mode uji.
function assignRoles(players, pickIndex = (length) => randomInt(length), chosenId = null) {
  if (!Array.isArray(players) || !players.length) {
    throw new TypeError("Daftar pemain tidak valid.");
  }

  // Semua pemain diundi, termasuk rekan bot.
  let impostorId = players.find((player) => player.id === chosenId)?.id;
  if (!impostorId) {
    const impostorIndex = pickIndex(players.length);
    if (!Number.isInteger(impostorIndex) || impostorIndex < 0 || impostorIndex >= players.length) {
      throw new RangeError("Pilihan impostor tidak valid.");
    }
    impostorId = players[impostorIndex].id;
  }

  return new Map(players.map((player) => [
    player.id,
    player.id === impostorId ? "impostor" : "investigator"
  ]));
}

module.exports = { assignRoles };
