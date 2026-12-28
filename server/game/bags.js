const { suspiciousIds, safeIds, itemsMatching } = require("./cases");

const SESSIONS = 3;
const PER_KIND = 3;

function shuffle(list, pickIndex) {
  const result = [...list];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = pickIndex(index + 1);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

// Tiap tas berisi 3 item mencurigakan dan 3 aman. Alat selalu di tas Impostor, dan item yang
// masih cocok setelah sesi 2 disebar ke tas berbeda supaya petunjuk sesi 3 tetap berguna.
function dealBags(playerIds, impostorId, gameCase, pickIndex) {
  if (playerIds.length * PER_KIND !== suspiciousIds.length || !playerIds.includes(impostorId)) {
    throw new Error("Pembagian tas membutuhkan tepat enam pemain, termasuk Impostor.");
  }

  const bags = new Map(playerIds.map((id) => [id, []]));
  bags.get(impostorId).push(gameCase.alat);
  const rivals = itemsMatching(gameCase.id, SESSIONS - 1).filter((id) => id !== gameCase.alat);
  const others = shuffle(playerIds.filter((id) => id !== impostorId), pickIndex);
  rivals.forEach((item, index) => bags.get(others[index]).push(item));

  const placed = new Set([gameCase.alat, ...rivals]);
  const rest = shuffle(suspiciousIds.filter((id) => !placed.has(id)), pickIndex);
  const safe = shuffle(safeIds, pickIndex);
  for (const [id, bag] of bags) {
    bag.push(...rest.splice(0, PER_KIND - bag.length), ...safe.splice(0, PER_KIND));
    // Urutannya diacak lagi supaya letak alat tidak bisa ditebak.
    bags.set(id, shuffle(bag, pickIndex));
  }
  return bags;
}

module.exports = { dealBags, shuffle };
