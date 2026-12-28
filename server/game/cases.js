// Data kasus, item, dan sifat item. File ini hanya dipakai di server karena berisi jawaban kasus.
const cases = require("../data/kasus.json");
const { sifat: traits, syarat: requirements } = require("../data/sifat-item.json");
const items = require("../../assets/data/item.json");

const suspiciousIds = items.filter((item) => item.kategori === "mencurigakan").map((item) => item.id);
const safeIds = items.filter((item) => item.kategori === "aman").map((item) => item.id);

// Item mencurigakan yang masih cocok dengan catatan sesi 1 sampai sessionCount.
function itemsMatching(caseId, sessionCount) {
  const needed = requirements[caseId].slice(0, sessionCount);
  return suspiciousIds.filter((id) => needed.every((trait) => traits[id].includes(trait)));
}

module.exports = { cases, suspiciousIds, safeIds, itemsMatching };
