const { randomInt } = require("node:crypto");
const itemCatalog = require("../data/items.json");

function takeRandom(items, pickIndex) {
  const index = pickIndex(items.length);
  if (!Number.isInteger(index) || index < 0 || index >= items.length) {
    throw new RangeError("Pilihan barang acak tidak valid.");
  }
  return items.splice(index, 1)[0];
}

function assignItems(players, impostorId, catalog = itemCatalog, pickIndex = (length) => randomInt(length)) {
  const suspicious = catalog.filter((item) => item.suspicious);
  const safe = catalog.filter((item) => !item.suspicious);
  const citizens = players.filter((player) => player.id !== impostorId);

  if (
    !players.some((player) => player.id === impostorId) ||
    suspicious.length < 2 ||
    safe.length < players.length - 2
  ) {
    throw new Error("Daftar pemain atau barang tidak cukup untuk pembagian.");
  }

  const assignments = new Map();
  assignments.set(impostorId, takeRandom(suspicious, pickIndex));
  const decoy = takeRandom(citizens, pickIndex);
  assignments.set(decoy.id, takeRandom(suspicious, pickIndex));

  for (const player of citizens) {
    if (!assignments.has(player.id)) {
      assignments.set(player.id, takeRandom(safe, pickIndex));
    }
  }

  return assignments;
}

module.exports = { assignItems };
