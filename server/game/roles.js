const { randomInt } = require("node:crypto");

function assignRoles(players, pickIndex = (length) => randomInt(length)) {
  if (!Array.isArray(players) || players.length < 1) {
    throw new TypeError("Daftar pemain tidak valid.");
  }

  const impostorIndex = pickIndex(players.length);
  if (!Number.isInteger(impostorIndex) || impostorIndex < 0 || impostorIndex >= players.length) {
    throw new RangeError("Pilihan impostor tidak valid.");
  }

  return new Map(players.map((player, index) => [
    player.id,
    index === impostorIndex ? "impostor" : "investigator"
  ]));
}

module.exports = { assignRoles };
