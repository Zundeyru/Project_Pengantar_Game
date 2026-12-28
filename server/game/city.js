// Letak pintu, batas, TKP, dan saksi di kota. Sumbernya sama dengan yang digambar di browser.
const { map: mapList } = require("../../assets/data/data-map.json");
const { map: layerMaps } = require("../../assets/data/layer-map.json");

const maps = new Map(mapList.map((map) => [map.id, map]));
const HALL = "kantor";
const COURT = "sidang";
const AREAS = mapList.filter((map) => map.teleport).map((map) => map.id);

const npcsIn = (mapId) => layerMaps[mapId].malam
  .flatMap((layer) => layer.benda)
  .filter((item) => item.npc)
  .map((item) => ({ sprite: item.npc, name: item.nama, x: item.x + item.lebar / 2, range: item.jelajah || null }));

const coordinatorX = npcsIn(HALL).find((npc) => npc.sprite === "koordinator-kasus").x;

const PERSON_HALF = 130;
const STEPS = [0, -150, 150, -300, 300, -450, 450];

// Meja dan benda depan lain akan menutupi orang yang berdiri di baliknya.
const isHidden = (mapId, x) => layerMaps[mapId].malam
  .filter((layer) => layer.urutan === 5)
  .flatMap((layer) => layer.benda)
  .some((item) => !item.hanyaSaatTKP && item.x < x + PERSON_HALF && item.x + item.lebar > x - PERSON_HALF);

// Saksi menggantikan NPC bergambar sama di map itu. Kalau tidak ada, saksi berdiri di titik
// petunjuk yang paling jauh dari NPC lain, pintu, dan TKP, digeser kalau tertutup benda.
function witnessX(mapId, sprite) {
  const npcs = npcsIn(mapId);
  const existing = npcs.find((npc) => npc.sprite === sprite);
  if (existing) {
    return existing.x;
  }
  const map = maps.get(mapId);
  const taken = [...npcs, ...map.pintu, ...(map.tkp ? [map.tkp] : [])].map((spot) => spot.x);
  const room = (x) => Math.min(...taken.map((other) => Math.abs(other - x)));
  const spot = map.petunjuk.map((entry) => entry.x).sort((a, b) => room(b) - room(a))[0];
  return STEPS.map((step) => spot + step).find((x) => !isHidden(mapId, x) && room(x) >= PERSON_HALF * 2) ?? spot;
}

// Menu teleport menuju bagian luar area, tepat di depan pintunya.
function entrance(mapId) {
  const map = maps.get(mapId);
  return map.pintu[0]?.x ?? map.muncul;
}

const teleportTargets = new Set(mapList
  .filter((map) => map.teleport && !maps.has(`${map.id}-depan`))
  .map((map) => map.id));

module.exports = { maps, HALL, COURT, AREAS, coordinatorX, npcsIn, witnessX, entrance, teleportTargets };
