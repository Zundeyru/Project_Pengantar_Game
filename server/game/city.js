// Letak pintu, batas, TKP, dan saksi di kota. Sumbernya sama dengan yang digambar di browser.
const { map: mapList } = require("../../assets/data/data-map.json");
const { map: layerMaps } = require("../../assets/data/layer-map.json");

const maps = new Map(mapList.map((map) => [map.id, map]));
const HALL = "kantor";
const OPENING = "taman";
const COURT = "sidang";

const npcsIn = (mapId) => layerMaps[mapId].malam
  .flatMap((layer) => layer.benda)
  .filter((item) => item.npc)
  .map((item) => ({ sprite: item.npc, name: item.nama, x: item.x + item.lebar / 2 }));

const coordinatorX = npcsIn(HALL).find((npc) => npc.sprite === "koordinator-kasus").x;

// Saksi menggantikan NPC bergambar sama di map itu. Kalau tidak ada, saksi berdiri di titik
// petunjuk yang paling jauh dari NPC lain, pintu, dan TKP.
function witnessX(mapId, sprite) {
  const npcs = npcsIn(mapId);
  const existing = npcs.find((npc) => npc.sprite === sprite);
  if (existing) {
    return existing.x;
  }
  const map = maps.get(mapId);
  const taken = [...npcs, ...map.pintu, ...(map.tkp ? [map.tkp] : [])].map((spot) => spot.x);
  const room = (x) => Math.min(...taken.map((other) => Math.abs(other - x)));
  return map.petunjuk.map((spot) => spot.x).sort((a, b) => room(b) - room(a))[0];
}

// Menu teleport menuju bagian luar area, tepat di depan pintunya.
function entrance(mapId) {
  const map = maps.get(mapId);
  return map.pintu[0]?.x ?? map.muncul;
}

const teleportTargets = new Set(mapList
  .filter((map) => map.teleport && !maps.has(`${map.id}-depan`))
  .map((map) => map.id));

module.exports = { maps, HALL, OPENING, COURT, coordinatorX, witnessX, entrance, teleportTargets };
