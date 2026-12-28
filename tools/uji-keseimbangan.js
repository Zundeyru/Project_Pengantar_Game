// Menguji strategi Investigator dan Impostor dengan memainkan ribuan pertandingan memakai mesin
// game yang asli. Geraknya memakai bot, sedangkan cara berpikir dan memilihnya diatur di sini.
//   node tools/uji-keseimbangan.js            tabel semua strategi, eksplorasi 2 menit
//   node tools/uji-keseimbangan.js 60 400     eksplorasi 60 detik, 400 pertandingan tiap kotak
const Match = require("../server/game/Match");
const { weighEvidence, traits, suspiciousIds } = require("../server/game/cases");
const { match: rules } = require("../server/config");

// bersama: peluang tiap kelompok tetap berjalan bersama di satu sesi.
// berbagi: peluang satu keterangan disampaikan ke tim. yakin: selisih bukti sebelum berani memilih.
// menebak: peluang memilih orang acak saat belum yakin. membantah: peluang kebohongan Impostor terbongkar.
// kompak: peluang mengikuti pilihan pembicara yang menuduh.
const INVESTIGATOR = {
  "sendirian, asal pilih": { bersama: 0, berbagi: 0.35, yakin: 1, menebak: 0.5, membantah: 0.1, kompak: 0.6 },
  "sendirian, teliti": { bersama: 0, berbagi: 0.8, yakin: 2, menebak: 0, membantah: 0.5, kompak: 0.9 },
  "berkelompok, asal pilih": { bersama: 0.7, berbagi: 0.35, yakin: 1, menebak: 0.5, membantah: 0.1, kompak: 0.6 },
  "berkelompok, teliti": { bersama: 0.7, berbagi: 0.8, yakin: 2, menebak: 0, membantah: 0.5, kompak: 0.9 }
};
const IMPOSTOR = {
  "diam saja": { bunuh: false, bohong: false },
  "berbohong": { bunuh: false, bohong: true },
  "membunuh": { bunuh: true, bohong: false },
  "membunuh dan berbohong": { bunuh: true, bohong: true }
};

const STEP = 200; // milidetik permainan tiap langkah
const FIND_DELAY = 0.25; // manusia tidak langsung menemukan mangsa: jeda sampai 25% lama eksplorasi

function play(team, impostor, exploration) {
  let clock = 0;
  const match = new Match({
    code: "UJI",
    players: Array.from({ length: 6 }, (_, index) => ({ id: `p${index}`, name: `P${index}`, character: {}, isBot: true })),
    settings: { exploration, discussion: 50, secretVoting: false },
    emit() {},
    now: () => clock
  });
  const random = (list) => list[Math.floor(Math.random() * list.length)];
  const investigators = () => match.living.filter((player) => player.id !== match.impostorId);
  const shared = new Map();
  let groups = [];
  let stage = "";

  let huntAt = 0;
  let cooldown = null;
  const kill = match.kill.bind(match);
  match.kill = (player) => {
    if (match.killAt !== cooldown) {
      cooldown = match.killAt;
      huntAt = cooldown + Math.random() * FIND_DELAY * exploration * 1000;
    }
    return impostor.bunuh && clock >= huntAt ? kill(player) : { error: "Belum." };
  };

  // Kelompok berdua atau bertiga. Pengikut berada di samping pemimpinnya dan mendengar hal yang sama.
  const formGroups = () => {
    const people = investigators().sort(() => Math.random() - 0.5);
    groups = [];
    while (people.length > 1) {
      groups.push(people.splice(0, people.length === 3 ? 3 : 2));
    }
    groups = groups.filter(() => Math.random() < team.bersama);
  };
  const walkTogether = () => {
    for (const [leader, ...followers] of groups) {
      followers.filter((player) => player.alive && leader.alive).forEach((player, index) => {
        Object.assign(player, { map: leader.map, x: leader.x - 90 * (index + 1), steps: [], actAt: Infinity });
        leader.clues.forEach((clue, key) => player.clues.set(key, clue));
      });
    }
  };

  const decide = (player) => {
    const others = match.living.filter((other) => other.id !== player.id);
    const { item, lead } = weighEvidence([...new Map([...shared, ...player.clues]).values()]);
    const sure = lead >= team.yakin;
    const owner = others.find((other) => match.opened.has(other.id) && other.bag.includes(item));
    const closed = others.filter((other) => !match.opened.has(other.id));
    if (sure && owner) {
      return owner.id;
    }
    if (sure && closed.length === 1) {
      return closed[0].id;
    }
    const guess = match.session === rules.sessions || Math.random() < team.menebak;
    return guess ? random(sure && closed.length ? closed : others).id : null;
  };
  const vote = () => {
    const voters = investigators();
    voters.forEach((player) => player.clues.forEach((clue, key) => {
      if (Math.random() < team.berbagi) {
        shared.set(key, clue);
      }
    }));
    if (impostor.bohong && Math.random() >= team.membantah) {
      // Satu keterangan palsu tiap sesi, sedapat mungkin mendukung cerita penipu yang didengarnya.
      const weapon = traits[match.case.alat];
      const heard = [...match.impostor.clues.values()].map((clue) => clue.trait).filter((trait) => !weapon.includes(trait));
      const any = suspiciousIds.flatMap((id) => traits[id]).filter((trait) => !weapon.includes(trait));
      shared.set(`bohong/${match.session}`, { trait: random(heard.length ? heard : any), weight: 1 });
    }
    const speaker = random(voters);
    const plan = decide(speaker);
    for (const player of voters) {
      const follow = plan && plan !== player.id && Math.random() < team.kompak;
      match.vote(player, { target: player === speaker || follow ? plan : decide(player) });
    }
    match.vote(match.impostor, { target: plan === match.impostorId ? null : plan });
  };

  while (!match.ending) {
    const now = `${match.phase}${match.session}`;
    const fresh = now !== stage;
    stage = now;
    if (match.phase === "explore") {
      if (fresh) {
        formGroups();
      }
      walkTogether();
      clock += STEP;
    } else if (match.phase === "bag") {
      clock += 1000;
    } else {
      if (fresh && match.phase === "vote") {
        vote();
      }
      clock = Math.max(clock + STEP, match.endsAt);
    }
    match.tick();
  }
  return { impostorWins: match.ending.winner === "impostor", sessions: match.session, kills: match.bodies.length };
}

function simulate(teamName, impostorName, { exploration = 120, games = 200 } = {}) {
  const results = Array.from({ length: games }, () => play(INVESTIGATOR[teamName], IMPOSTOR[impostorName], exploration));
  const mean = (value) => results.reduce((sum, result) => sum + Number(value(result)), 0) / games;
  return {
    impostor: mean((result) => result.impostorWins),
    sessions: mean((result) => result.sessions),
    kills: mean((result) => result.kills),
    late: mean((result) => result.sessions >= rules.killFromSession)
  };
}

function main() {
  const exploration = Number(process.argv[2]) || 120;
  const games = Number(process.argv[3]) || 200;
  const percent = (value) => `${Math.round(value * 100)}%`;
  console.log(`Peluang Impostor menang, eksplorasi ${exploration} detik, ${games} pertandingan tiap kotak\n`);
  const names = Object.keys(IMPOSTOR);
  console.log(["Tim Investigator".padEnd(26), ...names.map((name) => name.padEnd(24))].join(""));
  const all = [];
  for (const team of Object.keys(INVESTIGATOR)) {
    const row = names.map((name) => simulate(team, name, { exploration, games }));
    all.push(...row);
    console.log([team.padEnd(26), ...row.map(({ impostor, sessions, kills }) =>
      `${percent(impostor)} (${sessions.toFixed(1)} sesi, ${kills.toFixed(1)} bunuh)`.padEnd(24))].join(""));
  }
  const mean = (key, cells = all) => cells.reduce((sum, cell) => sum + cell[key], 0) / cells.length;
  // Impostor yang wajar pasti berbohong. Dua kolom lain menunjukkan ruginya kalau ia pasif.
  const active = mean("impostor", all.filter((_, index) => IMPOSTOR[names[index % names.length]].bohong));
  console.log(`\nImpostor yang berbohong: Impostor ${percent(active)}, Investigator ${percent(1 - active)}`);
  console.log(`Semua strategi, termasuk Impostor yang pasif: Impostor ${percent(mean("impostor"))}`);
  console.log(`Pertandingan yang sampai sesi ${rules.killFromSession}: ${percent(mean("late"))}`);
}

if (require.main === module) {
  main();
}

module.exports = { simulate, INVESTIGATOR, IMPOSTOR };
