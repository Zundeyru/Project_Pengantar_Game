const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../server/config");
const Match = require("../server/game/Match");
const city = require("../server/game/city");
const { assignRoles } = require("../server/game/roles");
const { dealBags } = require("../server/game/bags");
const {
  cases, suspiciousIds, safeIds, itemsMatching, weighEvidence, traits, requirements
} = require("../server/game/cases");

const IDS = ["p0", "p1", "p2", "p3", "p4", "p5"];
const IMPOSTOR = "p0";

function setup({ caseId = cases[0].id, settings = {}, bots = [] } = {}) {
  const clock = { time: 1000 };
  const last = new Map();
  const chats = [];
  const sent = [];
  const forfeited = [];
  let ended = 0;
  const match = new Match({
    code: "TESTS",
    players: IDS.map((id) => ({
      id, name: `Pemain ${id}`, isBot: bots.includes(id), character: { ...config.defaultCharacter }
    })),
    settings: { ...config.defaultSettings, ...settings },
    emit: (id, event, data) => {
      sent.push({ id, event, text: JSON.stringify(data), phase: data.phase, session: data.session });
      if (event === "match:state") {
        last.set(id, data);
      } else if (event === "match:chat") {
        chats.push({ to: id, ...data });
      }
    },
    onEnd: () => { ended += 1; },
    onForfeit: (id) => forfeited.push(id),
    now: () => clock.time,
    test: { caseId, impostorId: IMPOSTOR }
  });

  const wait = (seconds) => {
    clock.time += seconds * 1000;
    match.tick();
  };
  // Lewati waktu sampai tahap yang diminta.
  const until = (phase, session = match.session) => {
    for (let count = 0; count < 40; count += 1) {
      if (match.phase === phase && match.session >= session) {
        return;
      }
      wait(match.ending ? 0 : (match.endsAt - clock.time) / 1000 + 0.01);
    }
    assert.fail(`Tahap ${phase} tidak tercapai, berhenti di ${match.phase}.`);
  };
  const put = (id, map, x) => match.place(match.players.get(id), map, x);
  const voteAll = (target) => match.living.forEach((player) => match.act(player.id, "vote", { target }));
  return {
    match, clock, last, chats, sent, forfeited, wait, until, put, voteAll,
    get ended() { return ended; }
  };
}

// Tanyai satu warga lewat aksi yang sama dengan pemain.
function ask({ match, put }, id, { map, sprite, x }) {
  put(id, map, x);
  const result = match.act(id, "talk", { npc: sprite });
  assert.ok(result.ok, result.error);
  return result;
}

function search({ match, put }, id) {
  const { map } = match.case.tkp;
  put(id, map, city.maps.get(map).tkp.x);
  const result = match.act(id, "inspect");
  assert.ok(result.ok, result.error);
  return result;
}

test("Impostor diundi dari semua pemain, termasuk bot", () => {
  const players = [{ id: "bot-a", isBot: true }, { id: "human-a" }, { id: "bot-b", isBot: true }];
  players.forEach(({ id }, pick) => {
    const roles = assignRoles(players, (length) => {
      assert.equal(length, players.length);
      return pick;
    });
    assert.equal(roles.get(id), "impostor");
    assert.equal(Array.from(roles.values()).filter((role) => role === "impostor").length, 1);
  });
  assert.throws(() => assignRoles([]), TypeError);
});

test("bot Impostor membunuh Investigator yang sendirian setelah cooldown awal", () => {
  const { match, until, put, wait } = setup({ bots: [IMPOSTOR] });
  until("explore", 4);
  put("p1", "gang", 3000);
  ["p2", "p3", "p4", "p5"].forEach((id) => put(id, "kafe", 1500));
  const start = match.phaseAt;
  while (match.phase === "explore" && !match.bodies.length) {
    wait(0.1);
  }
  assert.ok(match.now() - start >= 120000 * config.match.killWarmup);
  assert.deepEqual(match.bodies.map((body) => body.id), ["p1"]);
});

test("urutan pembukaan: adegan, pengarahan, peran, lalu eksplorasi dari kantor", () => {
  const { match, until } = setup();
  const phases = [];
  const enter = match.enter.bind(match);
  match.enter = (phase, seconds) => { phases.push(phase); enter(phase, seconds); };
  assert.equal(match.phase, "cutscene");
  until("explore", 1);
  assert.deepEqual(phases, ["briefing", "role", "explore"]);
  assert.equal((match.endsAt - match.phaseAt) / 1000, 120);
  for (const session of [1, 2, 3]) {
    until("explore", session);
    assert.ok(match.all.every((player) => player.map === city.HALL));
  }
});

test("isi kota: saksi benar, penipu menunjuk satu umpan milik orang lain, sisanya warga biasa", () => {
  for (const gameCase of cases) {
    for (let round = 0; round < 40; round += 1) {
      const { match } = setup({ caseId: gameCase.id });
      const people = [...match.town.values()];
      const honest = people.filter((person) => person.testimony && !person.lying);
      const liars = people.filter((person) => person.lying);
      assert.equal(honest.length, 4);
      assert.ok(liars.length >= 4 && liars.length <= 5);
      assert.equal(new Set(people.map((person) => person.name)).size, people.length);
      // Tiap ciri alat punya saksi, jadi kasus selalu bisa dipecahkan.
      assert.deepEqual(new Set(honest.map((person) => person.trait)), new Set(requirements[gameCase.id]));
      const lies = new Set(liars.map((person) => person.trait));
      assert.ok([...lies].every((trait) => !traits[gameCase.alat].includes(trait)));
      const bait = suspiciousIds.filter((item) => [...lies].every((trait) => traits[item].includes(trait)));
      assert.ok(bait.some((item) => !match.players.get(IMPOSTOR).bag.includes(item)));
    }
  }
});

test("siapa saksi dan siapa penipu tidak bisa dibaca dari data yang dikirim", () => {
  for (const gameCase of cases) {
    const game = setup({ caseId: gameCase.id });
    const { match, last, until, put } = game;
    until("explore", 1);
    const people = [...match.town.values()];
    for (const map of city.AREAS) {
      put("p1", map, 1000);
      const state = match.snapshot(match.players.get("p1"));
      assert.deepEqual([state.clues, state.met], [[], []]);
      const text = JSON.stringify(state);
      for (const { name, testimony } of people) {
        // Nama yang memang disebut Koordinator di pengarahan tidak dihitung.
        assert.ok(gameCase.narasiHost.includes(name) || !text.includes(`"${name}`), `${name} bocor`);
        assert.ok(!testimony || !text.includes(testimony));
      }
    }

    // Semua warga menjawab dua halaman. Yang memberi kesaksian masuk catatan, benar atau tidak.
    for (const person of people) {
      const first = ask(game, "p1", person);
      assert.equal(first.pages.length, 2);
      assert.equal(first.noted, Boolean(person.testimony));
      const again = ask(game, "p1", person);
      assert.ok(!person.testimony || again.pages[0].endsWith(person.testimony));
    }
    const told = people.filter((person) => person.testimony);
    const { me, clues, met } = last.get("p1");
    assert.deepEqual(me.notes.filter((note) => note.kind === "witness").map((note) => note.text), told.map((person) => person.testimony));
    assert.equal(clues.length, told.length);
    assert.equal(met.length, people.length);
    assert.equal(/lying|"trait"|weight/.test(JSON.stringify(last.get("p1"))), false);
    assert.deepEqual(last.get("p2").clues, []);
    put("p1", "taman", 1000);
    assert.match(match.act("p1", "talk", { npc: "tidak-ada" }).error, /tidak ada/);
  }
});

test("TKP: jejak baru muncul di sesi 1 dan 6, dan yang terlewat masih bisa ditemukan", () => {
  const game = setup();
  const { match, last, until } = game;
  until("explore", 1);
  const [first] = search(game, "p1").pages;
  assert.deepEqual(search(game, "p1").pages, [first]);
  until("explore", 5);
  assert.deepEqual(search(game, "p1").pages, [first]);
  until("explore", 6);
  const [second] = search(game, "p1").pages;
  assert.notEqual(second, first);
  assert.deepEqual(search(game, "p2").pages, [first, second]);
  assert.deepEqual(search(game, "p1").pages, [second]);
  assert.equal(last.get("p1").clues.length, 2);
  assert.ok([first, second].every((text) => match.case.sesi.some((entry) => entry.objekTkp === text)));
});

test("Koordinator menjelaskan setiap kasus lengkap sebelum sesi pertama", () => {
  for (const { id, narasiHost, korban } of cases) {
    const { match, until } = setup({ caseId: id });
    until("briefing");
    const { briefing, session } = match.snapshot(match.all[0]);
    assert.equal(session, 0);
    assert.deepEqual(briefing.victim, korban);
    assert.ok(briefing.lines.join(" ").startsWith(narasiHost));
    assert.ok(briefing.lines.every((line) => line.length <= 260), id);
  }
});

test("36 item terbagi habis, alat di tas Impostor, dan saingannya di tas lain", () => {
  for (const gameCase of cases) {
    for (let round = 0; round < 50; round += 1) {
      const bags = dealBags(IDS, IMPOSTOR, gameCase, (length) => Math.floor(Math.random() * length));
      assert.deepEqual([...bags.values()].flat().sort(), [...suspiciousIds, ...safeIds].sort());
      for (const bag of bags.values()) {
        assert.equal(bag.filter((item) => suspiciousIds.includes(item)).length, 3);
        assert.equal(bag.filter((item) => safeIds.includes(item)).length, 3);
      }
      assert.ok(bags.get(IMPOSTOR).includes(gameCase.alat));
      const holders = itemsMatching(gameCase.id, 2)
        .map((item) => IDS.find((id) => bags.get(id).includes(item)));
      assert.equal(new Set(holders).size, holders.length);
    }
  }
  assert.throws(() => dealBags(IDS.slice(1), "p1", cases[0], () => 0), /enam pemain/);
});

for (const gameCase of cases) {
  test(`${gameCase.id}: Investigator menang dengan mencocokkan catatan`, () => {
    const game = setup({ caseId: gameCase.id });
    const { match, last, until, voteAll } = game;
    for (let session = 1; session <= 3; session += 1) {
      until("explore", session);
      search(game, "p1");
      until("bag", session);
      voteAll("p2");
      match.tick();
      until("vote", session);
      assert.ok(last.get("p1").question);
      if (session < 3) {
        voteAll(null);
        match.tick();
      }
    }
    // Alat adalah satu-satunya barang yang cocok dengan jejak TKP dan semua saksi jujur.
    const { clues } = match.players.get("p1");
    const honest = [...match.town.values()].filter((person) => person.testimony && !person.lying);
    const evidence = [...clues.values(), ...honest.map(({ trait }) => ({ trait, weight: 1 }))];
    assert.equal(weighEvidence(evidence).item, gameCase.alat);
    assert.ok(weighEvidence(evidence).lead > 0);

    voteAll(IMPOSTOR);
    match.tick();
    const { ending } = last.get("p1");
    assert.equal(ending.winner, "investigator");
    assert.equal(ending.weapon, gameCase.alat);
    assert.equal(ending.victim, gameCase.korban.nama);
    assert.ok(ending.liars.length >= 4);
    assert.ok(ending.text.includes("Pemain p0") && !ending.text.includes("[nama]"));
    assert.equal(ending.points, config.match.winPoints);
    assert.equal(last.get(IMPOSTOR).ending.points, 0);
    assert.equal(game.ended, 1);
  });

  test(`${gameCase.id}: Impostor menang kalau lolos voting terakhir`, () => {
    const { match, last, until, voteAll } = setup({ caseId: gameCase.id });
    for (let session = 1; session <= config.match.sessions; session += 1) {
      until("vote", session);
      voteAll(null);
      match.tick();
    }
    assert.equal(match.phase, "end");
    assert.equal(last.get("p3").ending.winner, "impostor");
    assert.deepEqual(last.get("p3").ending.timeline, gameCase.kronologi);
    assert.equal(last.get(IMPOSTOR).ending.points, config.match.winPoints);
  });

  test(`${gameCase.id}: jawaban, tas tertutup, dan temuan orang lain tidak pernah terkirim`, () => {
    const game = setup({ caseId: gameCase.id });
    const { match, sent, until, voteAll, wait } = game;
    for (let session = 1; session <= 3; session += 1) {
      until("explore", session);
      search(game, "p1");
      [...match.town.values()].forEach((person) => ask(game, "p1", person));
      wait(0.1);
      until("vote", session);
      voteAll(null);
      if (session < 3) {
        match.tick();
      }
    }
    const secretTexts = [gameCase.pesanImpostor, ...gameCase.kronologi,
      gameCase.akhir.investigatorMenang, gameCase.akhir.impostorMenang, gameCase.pengecoh,
      ...gameCase.sesi.flatMap((entry) => [entry.catatan, entry.pertanyaanDiskusi])];
    const leaks = (message, texts) => texts.filter((text) => message.text.includes(JSON.stringify(text).slice(1, -1)));
    const found = [...gameCase.sesi.map((entry) => entry.objekTkp), ...[...match.town.values()].map((person) => person.testimony).filter(Boolean)];

    for (const message of sent) {
      // Impostor boleh menerima pesan pribadinya, tetapi tidak yang lain.
      assert.deepEqual(leaks(message, secretTexts.slice(message.id === IMPOSTOR ? 1 : 0)), []);
      if (message.id !== IMPOSTOR) {
        assert.equal(/"impostor"/.test(message.text), false);
      }
      if (message.event !== "match:state") {
        continue;
      }
      if (message.id !== "p1") {
        assert.deepEqual(leaks(message, found), []);
      }
      const state = JSON.parse(message.text);
      const own = new Set(state.me.bag);
      const visible = new Set(state.players.flatMap((player) => player.opened?.items || []));
      for (const item of [...suspiciousIds, ...safeIds]) {
        if (!own.has(item) && !visible.has(item)) {
          assert.equal(message.text.includes(`"${item}"`), false, `${item} bocor ke ${message.id}`);
        }
      }
    }
  });
}

test("buka tas hanya memperlihatkan tiga item mencurigakan pemain terpilih", () => {
  const { match, last, until, voteAll } = setup();
  until("bag", 1);
  voteAll("p4");
  match.tick();
  const opened = last.get("p1").players.filter((player) => player.opened);
  assert.deepEqual(opened.map((player) => player.id), ["p4"]);
  assert.equal(opened[0].opened.items.length, 3);
  assert.ok(opened[0].opened.items.every((item) => suspiciousIds.includes(item)));

  until("bag", 2);
  assert.equal(last.get("p1").choices.includes("p4"), false);
  assert.ok(match.act("p1", "vote", { target: "p4" }).error);
});

test("voting seri atau tanpa mayoritas tidak menyingkirkan siapa pun dan tidak mempercepat pembunuhan", () => {
  const { match, last, until } = setup();
  until("vote", 3);
  ["p1", "p2", "p3"].forEach((id) => match.act(id, "vote", { target: "p4" }));
  ["p0", "p4", "p5"].forEach((id) => match.act(id, "vote", { target: "p1" }));
  match.tick();
  assert.equal(match.living.length, 6);
  assert.equal(last.get("p1").result.id, null);
  until("explore", 4);
  assert.equal(last.get(IMPOSTOR).me.kill.remaining, 24000);
});

test("membunuh: terkunci sampai sesi 4, lalu cooldown awal, jarak, saksi, lalu cooldown lagi sebelum korban berikutnya", () => {
  const { match, last, until, put, wait } = setup();
  const kill = (id = IMPOSTOR) => match.act(id, "kill");
  for (const session of [1, 2, 3]) {
    until("explore", session);
    put(IMPOSTOR, "gang", 1000);
    put("p1", "gang", 1150);
    wait(100);
    assert.match(kill().error, /mulai sesi 4/);
    assert.equal(last.get(IMPOSTOR).me.kill.from, 4);
  }
  until("explore", 4);
  put(IMPOSTOR, "gang", 1000);
  put("p1", "gang", 1150);
  assert.match(kill().error, /Tunggu 24 detik/);
  assert.deepEqual(last.get(IMPOSTOR).me.kill, { from: null, remaining: 24000, total: 24000 });
  assert.equal(last.get("p1").me.kill, null);
  wait(24);
  assert.match(kill("p1").error, /tidak bisa/);
  put("p1", "gang", 1300);
  assert.match(kill().error, /dekat/);
  put("p1", "gang", 1150);
  put("p2", "gang", 2000);
  assert.match(kill().error, /melihat/);
  put("p2", "kafe", 2000);
  assert.ok(kill().ok);
  assert.equal(match.players.get("p1").alive, false);
  // Hanya orang di map itu yang tahu letaknya, dan tas korban tetap tertutup.
  assert.deepEqual(last.get(IMPOSTOR).bodies, [{ id: "p1", map: "gang", x: 1150 }]);
  assert.deepEqual(last.get("p2").bodies, []);
  assert.doesNotMatch(String(match.opened.get("p1")?.reason), /Dibunuh/);

  // Impostor kaku 1,5 detik, lalu menunggu 30 detik sebelum bisa membunuh lagi.
  assert.match(match.act(IMPOSTOR, "travel", { to: "kafe", door: true }).error, /Belum bisa/);
  put("p2", "gang", 1100);
  wait(29);
  assert.match(kill().error, /Tunggu 1 detik/);
  wait(1.1);
  assert.ok(kill().ok);
  assert.deepEqual(match.bodies.map((body) => body.id), ["p1", "p2"]);
  // Penonton tidak bisa memeriksa, memilih, atau terlihat orang lain.
  assert.ok(match.act("p1", "inspect").error);
  assert.equal(last.get(IMPOSTOR).people.some((person) => person.id === "p1"), false);
  until("vote", 4);
  assert.match(kill().error, /tidak bisa/);
});

test("salah pilih: tas korban terbuka, dan sesi berikutnya Impostor bisa langsung membunuh", () => {
  const { match, last, until, voteAll, put } = setup();
  until("vote", 3);
  voteAll("p5");
  match.tick();
  const victim = last.get("p1").players.find((player) => player.id === "p5");
  assert.equal(victim.alive, false);
  assert.equal(victim.opened.items.length, 3);
  until("explore", 4);
  assert.equal(last.get(IMPOSTOR).me.kill.remaining, 0);
  put(IMPOSTOR, "gang", 1000);
  put("p1", "gang", 1050);
  assert.ok(match.act(IMPOSTOR, "kill").ok);
  // Tanpa salah pilih, cooldown awal kembali berlaku.
  until("explore", 5);
  assert.equal(last.get(IMPOSTOR).me.kill.remaining, 24000);
});

test("setelah sesi 3 masih ada eksplorasi dan voting, dan tahap buka tas dilewati kalau semua sudah terbuka", () => {
  const { match, last, until, voteAll } = setup();
  for (const session of [1, 2, 3, 4, 5, 6]) {
    until("vote", session);
    assert.equal(match.session, session);
    assert.ok(last.get("p1").question);
    if (session < 6) {
      voteAll(null);
      match.tick();
      until("explore", session + 1);
      assert.ok(last.get("p1").radio);
    }
  }
  IDS.forEach((id) => match.openBag(match.players.get(id), "uji"));
  match.phase = "explore";
  match.advance();
  assert.equal(match.phase, "discuss");
});

test("Impostor menang saat Investigator tinggal satu", () => {
  const { match, last, until, voteAll, put, wait } = setup();
  for (const [session, out, victim] of [[1, "p5", null], [4, "p3", "p4"], [5, null, "p2"]]) {
    until("explore", session);
    if (victim) {
      wait(30);
      put(IMPOSTOR, "gang", 1000);
      put(victim, "gang", 1050);
      assert.ok(match.act(IMPOSTOR, "kill").ok);
    }
    if (out) {
      until("vote", session);
      voteAll(out);
      match.tick();
    }
  }
  assert.equal(match.phase, "end");
  assert.equal(last.get("p1").ending.winner, "impostor");
});

test("voting rahasia menyembunyikan pilihan sampai akhir", () => {
  const { match, last, until, voteAll } = setup({ settings: { secretVoting: true } });
  until("vote", 1);
  voteAll(null);
  match.tick();
  assert.equal(last.get("p1").result.votes, null);
  assert.equal(last.get("p1").result.counts, null);
  until("vote", 2);
  voteAll(IMPOSTOR);
  match.tick();
  assert.equal(last.get("p1").ending.history[0].votes.length, 6);
});

test("putus 30 detik: slot disimpan, lalu dianggap tersingkir dan tasnya terbuka", () => {
  const { match, last, until, wait, forfeited } = setup({ settings: { exploration: 120 } });
  until("explore", 1);
  match.disconnect("p5");
  wait(20);
  assert.equal(match.players.get("p5").alive, true);
  assert.equal(match.reconnect("p5"), true);
  wait(20);
  assert.equal(match.players.get("p5").alive, true);

  match.disconnect("p5");
  wait(30);
  assert.deepEqual(forfeited, ["p5"]);
  assert.equal(last.get("p1").players.find((player) => player.id === "p5").opened.items.length, 3);
  assert.equal(match.reconnect("p5"), false);

  match.forfeit(IMPOSTOR);
  assert.equal(last.get("p1").ending.winner, "investigator");
});

test("gerak yang terlalu cepat ditolak, dan pindah map hanya lewat pintu atau tepi map", () => {
  const { match, until, clock, put } = setup();
  until("explore", 1);
  put("p1", "taman", 1700);
  clock.time += 100;
  match.act("p1", "move", { x: 1740, facing: 1, moving: true });
  assert.equal(match.players.get("p1").x, 1740);
  clock.time += 100;
  match.act("p1", "move", { x: 4000, facing: 1, moving: true });
  assert.equal(match.players.get("p1").x, 1740);
  assert.ok(match.act("p1", "move", { x: "jauh" }).error);
  assert.match(match.act("p1", "travel", { to: "kafe-depan" }).error, /tepi map/);
  put("p1", "taman", 120);
  assert.match(match.act("p1", "travel", { to: "sidang" }).error, /tepi map/);
  assert.ok(match.act("p1", "travel", { to: "kafe-depan" }).ok);
  assert.ok(match.act("p1", "travel", { to: "kafe", door: true }).ok);
  assert.equal(match.players.get("p1").map, "kafe");
  assert.ok(match.act("p1", "constructor").error);
});

test("obrolan eksplorasi hanya terdengar di dekat, dan obrolan penonton terpisah", () => {
  const { match, chats, until, voteAll, put, clock } = setup();
  until("explore", 1);
  put("p1", "gang", 1000);
  put("p2", "gang", 1700);
  put("p3", "gang", 3000);
  put("p4", "kafe", 1000);
  match.act("p1", "chat", { text: "  halo   semua " });
  assert.deepEqual(chats.map((chat) => chat.to), ["p1", "p2"]);
  assert.equal(chats[0].text, "halo semua");
  assert.ok(match.act("p1", "chat", { text: "lagi" }).error);

  until("vote", 1);
  voteAll("p5");
  match.tick();
  chats.length = 0;
  clock.time += 1000;
  match.act("p5", "chat", { text: "aku penonton" });
  assert.deepEqual(chats.map((chat) => chat.to), ["p5"]);
});

test("satu manusia dan lima bot bisa bermain sampai selesai", () => {
  for (const gameCase of cases) {
    const { match, wait, sent } = setup({ caseId: gameCase.id, bots: IDS.slice(1) });
    const visited = new Set();
    const places = new Map();
    for (let step = 0; step < 20000 && !match.ending; step += 1) {
      wait(0.1);
      match.living.filter((player) => player.isBot).forEach((bot) => {
        const before = places.get(bot.id);
        places.set(bot.id, { map: bot.map, x: bot.x, placed: bot.placed });
        // Bot tidak melompat: pindah tempat hanya dengan berjalan, lewat pintu, atau lewat peta kota.
        if (before && before.placed === bot.placed) {
          assert.equal(before.map, bot.map);
          assert.ok(Math.abs(before.x - bot.x) <= config.match.walkSpeed * 0.2);
        }
        visited.add(bot.map);
        const [left, right] = city.maps.get(bot.map).batas;
        assert.ok(bot.x >= left && bot.x <= right);
      });
    }
    assert.ok(match.ending);
    assert.ok(visited.has(gameCase.tkp.map));
    assert.equal(sent.some((message) => message.id !== IMPOSTOR), false);
  }
});
