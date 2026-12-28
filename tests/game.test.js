const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../server/config");
const Match = require("../server/game/Match");
const city = require("../server/game/city");
const { assignRoles } = require("../server/game/roles");
const { dealBags } = require("../server/game/bags");
const { cases, suspiciousIds, safeIds, itemsMatching } = require("../server/game/cases");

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

// Kunjungi semua petunjuk sesi ini lewat aksi yang sama dengan pemain.
function inspectAll({ match, put }, id) {
  return match.clueSpots().map((spot) => {
    put(id, spot.map, spot.x);
    const result = match.act(id, "inspect", { id: spot.id });
    assert.ok(result.ok, result.error);
    return result.text;
  });
}

test("bot tidak pernah menjadi impostor", () => {
  const players = [
    { id: "bot-a", isBot: true }, { id: "human-a" }, { id: "bot-b", isBot: true }, { id: "human-b" }
  ];
  for (let pick = 0; pick < 2; pick += 1) {
    const roles = assignRoles(players, (length) => {
      assert.equal(length, 2);
      return pick;
    });
    assert.equal(roles.get(["human-a", "human-b"][pick]), "impostor");
    assert.equal(Array.from(roles.values()).filter((role) => role === "impostor").length, 1);
  }
  assert.throws(() => assignRoles([players[0]]), TypeError);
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
  test(`${gameCase.id}: Investigator menang hanya dari petunjuk`, () => {
    const game = setup({ caseId: gameCase.id });
    const { match, last, until, voteAll } = game;
    const found = [];
    for (let session = 1; session <= 3; session += 1) {
      until("explore", session);
      found.push(...inspectAll(game, "p1"));
      until("bag", session);
      voteAll("p2");
      match.tick();
      until("vote", session);
      assert.equal(last.get("p1").question, gameCase.sesi[session - 1].pertanyaanDiskusi);
      if (session < 3) {
        voteAll(null);
        match.tick();
      }
    }
    const conclusions = last.get("p1").me.notes.filter((note) => note.kind === "conclusion");
    assert.deepEqual(conclusions.map((note) => note.text), gameCase.sesi.map((entry) => entry.catatan));
    assert.equal(found.length, 9);
    assert.deepEqual(itemsMatching(gameCase.id, 3), [gameCase.alat]);

    voteAll(IMPOSTOR);
    match.tick();
    const { ending } = last.get("p1");
    assert.equal(ending.winner, "investigator");
    assert.equal(ending.weapon, gameCase.alat);
    assert.ok(ending.text.includes("Pemain p0") && !ending.text.includes("[nama]"));
    assert.equal(ending.points, config.match.winPoints);
    assert.equal(last.get(IMPOSTOR).ending.points, 0);
    assert.equal(game.ended, 1);
  });

  test(`${gameCase.id}: Impostor menang kalau lolos tiga sesi`, () => {
    const { match, last, until, voteAll } = setup({ caseId: gameCase.id });
    for (let session = 1; session <= 3; session += 1) {
      until("vote", session);
      voteAll(null);
      match.tick();
    }
    assert.equal(match.phase, "end");
    assert.equal(last.get("p3").ending.winner, "impostor");
    assert.deepEqual(last.get("p3").ending.timeline, gameCase.kronologi);
    assert.equal(last.get(IMPOSTOR).ending.points, config.match.winPoints);
  });

  test(`${gameCase.id}: jawaban, tas tertutup, dan sesi berikutnya tidak pernah terkirim`, () => {
    const game = setup({ caseId: gameCase.id });
    const { match, sent, until, voteAll, wait } = game;
    for (let session = 1; session <= 3; session += 1) {
      until("explore", session);
      inspectAll(game, "p1");
      wait(0.1);
      until("vote", session);
      voteAll(null);
      if (session < 3) {
        match.tick();
      }
    }
    const secretTexts = [gameCase.pesanImpostor, ...gameCase.kronologi,
      gameCase.akhir.investigatorMenang, gameCase.akhir.impostorMenang, gameCase.pengecoh];
    const leaks = (message, texts) => texts.filter((text) => message.text.includes(JSON.stringify(text).slice(1, -1)));
    const spoken = (session) => [gameCase.sesi[session].objekTkp, gameCase.sesi[session].catatan,
      gameCase.sesi[session].pertanyaanDiskusi, ...gameCase.sesi[session].saksi.map((witness) => witness.dialog)];

    for (const message of sent) {
      // Impostor boleh menerima pesan pribadinya, tetapi tidak yang lain.
      assert.deepEqual(leaks(message, secretTexts.slice(message.id === IMPOSTOR ? 1 : 0)), []);
      if (message.id !== IMPOSTOR) {
        assert.equal(/"impostor"/.test(message.text), false);
      }
      if (message.event !== "match:state") {
        continue;
      }
      for (let later = message.session; later < 3; later += 1) {
        assert.deepEqual(leaks(message, spoken(later)), []);
      }
      if (message.id === "p2") {
        const current = Math.max(0, message.session - 1);
        const { dialog } = gameCase.sesi[current].saksi[0];
        assert.deepEqual(leaks(message, [dialog, gameCase.sesi[current].objekTkp]), []);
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

test("voting seri atau tanpa mayoritas tidak menyingkirkan siapa pun dan tidak memberi eliminasi", () => {
  const { match, last, until } = setup();
  until("vote", 1);
  ["p1", "p2", "p3"].forEach((id) => match.act(id, "vote", { target: "p4" }));
  ["p0", "p4", "p5"].forEach((id) => match.act(id, "vote", { target: "p1" }));
  match.tick();
  assert.equal(match.living.length, 6);
  assert.equal(last.get("p1").result.id, null);
  until("explore", 2);
  assert.equal(last.get(IMPOSTOR).me.canKill, false);
});

test("salah pilih: tas korban terbuka, dan Impostor punya satu eliminasi di sesi berikutnya saja", () => {
  const { match, last, until, voteAll, put, wait } = setup();
  until("explore", 1);
  put(IMPOSTOR, "gang", 1000);
  put("p1", "gang", 1050);
  assert.match(match.act(IMPOSTOR, "kill").error, /kesempatan/);
  until("vote", 1);
  voteAll("p5");
  match.tick();
  const victim = last.get("p1").players.find((player) => player.id === "p5");
  assert.equal(victim.alive, false);
  assert.equal(victim.opened.items.length, 3);

  until("explore", 2);
  assert.equal(last.get(IMPOSTOR).me.canKill, true);
  assert.equal(last.get("p1").me.canKill, false);
  assert.match(match.act("p1", "kill").error, /kesempatan/);
  put(IMPOSTOR, "gang", 1000);
  put("p1", "gang", 1300);
  assert.match(match.act(IMPOSTOR, "kill").error, /dekat/);
  put("p1", "gang", 1150);
  put("p2", "gang", 2000);
  assert.match(match.act(IMPOSTOR, "kill").error, /melihat/);
  put("p2", "kafe", 2000);
  assert.ok(match.act(IMPOSTOR, "kill").ok);
  assert.equal(match.players.get("p1").alive, false);
  assert.deepEqual(last.get("p2").bodies, [{ id: "p1", map: "gang", x: 1150 }]);
  assert.equal(last.get("p2").players.find((player) => player.id === "p1").opened.items.length, 3);

  // Impostor kaku 1,5 detik, dan kesempatannya habis.
  assert.match(match.act(IMPOSTOR, "travel", { to: "kafe", door: true }).error, /Belum bisa/);
  wait(1.6);
  assert.match(match.act(IMPOSTOR, "kill").error, /kesempatan/);
  // Penonton tidak bisa memeriksa, memilih, atau terlihat orang lain.
  assert.ok(match.act("p1", "inspect", { id: "tkp" }).error);
  assert.equal(last.get(IMPOSTOR).people.some((person) => person.id === "p1"), false);
});

test("Impostor menang saat Investigator tinggal satu", () => {
  const { match, last, until, voteAll, put } = setup();
  for (const [session, out, victim] of [[1, "p5", null], [2, "p3", "p4"], [3, null, "p2"]]) {
    until("explore", session);
    if (victim) {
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
  const { match, last, until, wait, forfeited } = setup({ settings: { exploration: 90 } });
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
    for (let step = 0; step < 20000 && !match.ending; step += 1) {
      wait(0.1);
      match.living.filter((player) => player.isBot).forEach((bot) => {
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
