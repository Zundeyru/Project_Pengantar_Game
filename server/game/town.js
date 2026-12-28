// Warga kota untuk satu pertandingan: empat dari enam saksi kasus, beberapa penipu yang
// dipilih acak, dan warga lain yang hanya bercerita tentang hidupnya.
// Siapa saksi dan siapa penipu tidak boleh dikirim ke browser sebelum kasus selesai.
const city = require("./city");
const { suspiciousIds, traits, requirements } = require("./cases");
const { shuffle } = require("./bags");
const pool = require("../data/warga.json");
const { match: rules } = require("../config");

const COORDINATOR = "koordinator-kasus";

// impostorBag tidak dipakai sebagai umpan, supaya kebohongan selalu mengarah ke orang yang tak bersalah.
function buildTown(gameCase, impostorBag, pickIndex) {
  const pickOne = (list) => list[pickIndex(list.length)];
  const people = new Map(); // "map/sprite" -> warga
  const add = (person) => people.set(`${person.map}/${person.sprite}`, person);

  for (const map of city.AREAS) {
    for (const { sprite, x, range } of city.npcsIn(map).filter((npc) => npc.sprite !== COORDINATOR)) {
      add({ map, sprite, x, range, visitor: false });
    }
  }
  // Saksi yang diam berasal dari kelompok berbeda, jadi setiap ciri alat tetap punya saksi.
  const silent = new Map(shuffle([0, 1, 2], pickIndex).slice(0, rules.silentWitnesses).map((group) => [group, pickIndex(2)]));
  gameCase.sesi.forEach(({ saksi }, group) => saksi.forEach((witness, index) => {
    const { map, spriteNpc: sprite, nama: name, peran: job, dialog } = witness;
    const testimony = silent.get(group) === index ? null : dialog;
    const native = people.get(`${map}/${sprite}`);
    add({
      map, sprite, name, job, testimony, lying: false, trait: requirements[gameCase.id][group],
      x: native?.x ?? city.witnessX(map, sprite), range: native?.range ?? null, visitor: !native
    });
  }));

  // Orang tambahan yang bukan saksi, supaya wajah baru di suatu map tidak selalu berarti saksi.
  // Gambar mereka semua berbeda, jadi persediaan nama tiap gambar selalu cukup.
  let faces = shuffle(rules.visitorSprites, pickIndex);
  const crowded = new Set([...people.values()].filter((person) => person.visitor).map((person) => person.map));
  for (const map of shuffle(city.AREAS.filter((id) => !crowded.has(id)), pickIndex).slice(0, rules.extraVisitors)) {
    const sprite = faces.find((id) => !people.has(`${map}/${id}`));
    faces = faces.filter((id) => id !== sprite);
    add({ map, sprite, x: city.witnessX(map, sprite), range: null, visitor: true });
  }

  // Semua penipu menunjuk satu barang umpan, jadi cerita mereka saling menguatkan.
  // Ciri yang mereka sebut pasti bukan milik alat kasus ini.
  const lies = (item) => traits[item]
    .filter((trait) => pool.jebakan[trait] && !traits[gameCase.alat].includes(trait))
    .flatMap((trait) => pool.jebakan[trait].map((text) => ({ trait, text })));
  const baits = suspiciousIds.filter((item) => !impostorBag.includes(item) && lies(item).length >= rules.liars - 1);
  const stories = shuffle(lies(pickOne(baits)), pickIndex);
  const others = shuffle([...people.values()].filter((person) => !person.testimony), pickIndex);
  const victim = gameCase.korban.nama.split(" ")[0];
  others.slice(0, Math.min(rules.liars, stories.length)).forEach((person, index) => {
    const { trait, text } = stories[index];
    const opening = pickOne(pool.pembukaJebakan).replace("[korban]", victim);
    Object.assign(person, { trait, lying: true, testimony: `${opening} ${text}` });
  });

  const used = new Set();
  for (const person of people.values()) {
    const { nama, peran, cerita } = pool.warga[person.sprite];
    person.greeting = pickOne(pool.sapaan);
    person.stories = shuffle(cerita, pickIndex);
    if (!person.name) {
      person.name = pickOne(nama.filter((name) => !used.has(name)));
      person.job = pickOne(peran);
    }
    used.add(person.name);
  }
  return people;
}

// Halaman obrolan. Percakapan pertama selalu dua halaman dan dibuka dengan basa-basi,
// jadi saksi, penipu, dan warga biasa tidak bisa dibedakan dari awal obrolannya.
function conversation({ greeting, stories, testimony }, times) {
  if (times === 0) {
    return [`${greeting} ${stories[0]}`, testimony || stories[1]];
  }
  return [testimony ? `Seperti yang saya bilang tadi. ${testimony}` : stories[(times + 1) % stories.length]];
}

module.exports = { buildTown, conversation, COORDINATOR };
