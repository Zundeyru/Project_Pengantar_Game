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

// Jejak TKP selalu benar, jadi bobotnya lebih besar daripada omongan warga.
// Mengembalikan item yang paling cocok dengan semua keterangan, dan selisihnya dari yang berikutnya.
function weighEvidence(evidence) {
  const scores = suspiciousIds
    .map((id) => ({ id, score: evidence.reduce((sum, { trait, weight }) => sum + (traits[id].includes(trait) ? weight : 0), 0) }))
    .sort((a, b) => b.score - a.score);
  return { item: scores[0].id, lead: scores[0].score - scores[1].score };
}

module.exports = { cases, suspiciousIds, safeIds, itemsMatching, weighEvidence, traits, requirements };
