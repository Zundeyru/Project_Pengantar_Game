const { randomInt } = require("node:crypto");

// chosenId hanya diisi oleh mode uji.
function assignRoles(players, pickIndex = (length) => randomInt(length), chosenId = null) {
  if (!Array.isArray(players) || !players.some((player) => !player.isBot)) {
    throw new TypeError("Daftar pemain tidak valid.");
  }

  // Impostor selalu manusia (GDD 7.2), jadi bot tidak ikut diundi.
  const humans = players.filter((player) => !player.isBot);
  let impostorId = players.find((player) => player.id === chosenId)?.id;
  if (!impostorId) {
    const impostorIndex = pickIndex(humans.length);
    if (!Number.isInteger(impostorIndex) || impostorIndex < 0 || impostorIndex >= humans.length) {
      throw new RangeError("Pilihan impostor tidak valid.");
    }
    impostorId = humans[impostorIndex].id;
  }

  return new Map(players.map((player) => [
    player.id,
    player.id === impostorId ? "impostor" : "investigator"
  ]));
}

module.exports = { assignRoles };
