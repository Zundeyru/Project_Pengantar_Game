const { randomInt } = require("node:crypto");
const config = require("../config");
const { assignRoles } = require("./roles");
const { dealBags } = require("./bags");
const { cases, suspiciousIds } = require("./cases");
const city = require("./city");
const { planBots, updateBots } = require("./bots");

const { match: rules } = config;
const suspicious = new Set(suspiciousIds);
const WALKING = new Set(["gather", "explore"]);
const SKIPPABLE = new Set(["role", "cutscene", "briefing"]);
const clean = (text) => (typeof text === "string"
  ? text.trim().replace(/\s+/g, " ").slice(0, rules.chatMaxLength)
  : "");

// Satu pertandingan. Semua acak, waktu, dan hasil dihitung di sini; browser hanya menerima
// snapshot() miliknya sendiri. emit(playerId, event, data) dan now() diberikan dari luar.
class Match {
  constructor({ code, players, settings, emit, onEnd = () => {}, onForfeit = () => {}, now = Date.now, pick = randomInt, test = {} }) {
    this.code = code;
    this.settings = settings;
    this.emit = emit;
    this.onEnd = onEnd;
    this.onForfeit = onForfeit;
    this.now = now;
    this.pick = (length) => pick(length);
    this.speed = test.speed || 1; // mode uji mempercepat waktu tiap tahap
    this.case = cases.find((entry) => entry.id === test.caseId) || cases[this.pick(cases.length)];

    const roles = assignRoles(players, this.pick, test.impostorId);
    this.impostorId = players.find((player) => roles.get(player.id) === "impostor").id;
    const bags = dealBags(players.map((player) => player.id), this.impostorId, this.case, this.pick);
    this.players = new Map(players.map((player, seat) => [player.id, {
      id: player.id,
      name: player.name,
      character: { ...player.character },
      isBot: Boolean(player.isBot),
      role: roles.get(player.id),
      bag: bags.get(player.id),
      seat,
      alive: true,
      gone: false,
      connected: true,
      lostAt: 0,
      map: city.OPENING,
      x: 0,
      facing: 1,
      moving: false,
      movedAt: now(),
      placed: 0,
      frozenUntil: 0,
      held: null,
      chatAt: 0,
      notes: [],
      clues: new Set()
    }]));

    this.session = 0;
    this.opened = new Map(); // id pemain -> alasan tasnya terbuka
    this.bodies = [];
    this.history = [];
    this.votes = new Map();
    this.ready = new Set();
    this.killSession = 0; // sesi saat Impostor boleh mengeliminasi
    this.result = null;
    this.ending = null;
    this.dirtyMaps = new Set();
    this.startedAt = now();
    this.tickedAt = now();
    this.gatherAt(city.OPENING);
    this.enter("role", rules.seconds.role);
  }

  // Daftar pemain
  get all() { return [...this.players.values()]; }
  get living() { return this.all.filter((player) => player.alive); }
  get impostor() { return this.players.get(this.impostorId); }
  get humans() { return this.all.filter((player) => !player.isBot && !player.gone && player.connected); }

  // Tahap
  enter(phase, seconds) {
    this.phase = phase;
    this.phaseAt = this.now();
    this.endsAt = seconds === null ? null : this.phaseAt + seconds * 1000 / this.speed;
    this.ready.clear();
    this.votes.clear();
    for (const player of this.all) {
      player.moving = false;
      player.movedAt = this.phaseAt;
      if (player.held && !WALKING.has(phase)) {
        player.held = null;
      }
    }
    planBots(this);
    this.sync();
  }

  advance() {
    const { seconds } = rules;
    switch (this.phase) {
      case "role": return this.enter("gather", seconds.gather);
      case "gather":
        // Yang belum sampai tetap ikut pengarahan di ruang rapat.
        this.all.filter((player) => player.map !== city.HALL).forEach((player) => this.placeAtHall(player));
        return this.enter("cutscene", seconds.cutscene);
      case "cutscene":
        this.addNote(this.all, { kind: "briefing", title: "Koordinator Kasus", text: this.case.narasiHost });
        return this.enter("briefing", seconds.briefing);
      case "briefing": return this.startSession();
      case "explore": return this.enter("bag", seconds.bag);
      case "bag": return this.openChosenBag();
      case "bagResult":
        this.all.forEach((player) => this.place(player, city.COURT, 900 + player.seat * 240, player.seat < 3 ? 1 : -1));
        return this.enter("discuss", this.settings.discussion);
      case "discuss": return this.enter("vote", seconds.vote);
      case "vote": return this.countVotes();
      case "voteResult":
        return this.session < rules.sessions ? this.startSession() : this.finish("impostor", "Impostor lolos dari voting terakhir.");
      default: return undefined;
    }
  }

  startSession() {
    this.session += 1;
    this.result = null;
    if (this.session === 1) {
      this.addNote(this.all, { kind: "radio", title: "Radio Koordinator", text: this.case.radioHostSesi1 });
    } else {
      this.gatherAt(city.OPENING);
    }
    this.enter("explore", this.settings.exploration);
  }

  finish(winner, reason) {
    this.ending = { winner, reason };
    this.enter("end", null);
    this.onEnd();
  }

  // Dipanggil berkala oleh Game. Semua batas waktu diperiksa di sini.
  tick() {
    const now = this.now();
    const delta = Math.min(1, (now - this.tickedAt) / 1000);
    this.tickedAt = now;
    if (this.ending) {
      return;
    }
    for (const player of this.all) {
      if (!player.connected && !player.gone && now - player.lostAt >= rules.graceSeconds * 1000) {
        this.forfeit(player.id);
        if (this.ending) {
          return;
        }
      }
    }
    updateBots(this, delta);
    this.sendPeople();
    if (now >= this.endsAt || this.everyoneDone()) {
      this.advance();
    }
  }

  everyoneDone() {
    const { humans } = this;
    if (SKIPPABLE.has(this.phase)) {
      return humans.length > 0 && humans.every((player) => this.ready.has(player.id));
    }
    if (this.phase === "gather") {
      return humans.length > 0 && humans.every((player) =>
        player.map === city.HALL && Math.abs(player.x - city.coordinatorX) <= rules.hallRadius);
    }
    if (this.phase === "bag" || this.phase === "vote") {
      return this.living.every((player) => this.votes.has(player.id) || !player.connected);
    }
    return false;
  }

  // Letak pemain
  place(player, map, x, facing = player.facing) {
    this.dirtyMaps.add(player.map).add(map);
    Object.assign(player, { map, x, facing, moving: false, movedAt: this.now(), placed: player.placed + 1 });
  }

  gatherAt(mapId) {
    const { muncul } = city.maps.get(mapId);
    this.all.forEach((player) => this.place(player, mapId, muncul + (player.seat - 2.5) * 130, 1));
  }

  placeAtHall(player) {
    this.place(player, city.HALL, city.coordinatorX + 160 + player.seat * 60, -1);
  }

  // Aksi pemain. Setiap aksi mengembalikan { error } atau { ok: true, ... }.
  act(playerId, action, payload) {
    const player = this.players.get(playerId);
    const handler = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null;
    if (!player || player.gone || !handler) {
      return { error: "Aksi tidak dikenal." };
    }
    return handler.call(this, player, payload && typeof payload === "object" ? payload : {}) || { ok: true };
  }

  canWalk(player) {
    return WALKING.has(this.phase) && !player.gone && this.now() >= player.frozenUntil;
  }

  move(player, { x, facing, moving }) {
    if (!Number.isFinite(x)) {
      return { error: "Posisi tidak valid." };
    }
    if (!this.canWalk(player)) {
      return undefined;
    }
    const now = this.now();
    const elapsed = Math.min(rules.maxMoveGap, (now - player.movedAt) / 1000);
    const [left, right] = city.maps.get(player.map).batas;
    const reach = rules.walkSpeed * rules.speedTolerance * elapsed + rules.speedSlack;
    if (Math.abs(x - player.x) > reach) {
      // Terlalu jauh untuk waktu yang lewat: kembalikan ke posisi terakhir yang sah.
      player.placed += 1;
      player.movedAt = now;
      this.sync([player]);
      return undefined;
    }
    player.x = Math.max(left, Math.min(right, x));
    player.facing = facing === -1 ? -1 : 1;
    player.moving = Boolean(moving);
    player.movedAt = now;
    this.dirtyMaps.add(player.map);
    return undefined;
  }

  travel(player, { to, door }) {
    if (!this.canWalk(player)) {
      return { error: "Belum bisa berpindah tempat." };
    }
    const here = city.maps.get(player.map);
    if (door) {
      const exit = here.pintu.find((entry) => entry.ke === to);
      if (!exit || Math.abs(exit.x - player.x) > rules.reach) {
        return { error: "Dekati pintunya dulu." };
      }
      const back = city.maps.get(to).pintu.find((entry) => entry.ke === here.id);
      this.place(player, to, back.x);
    } else {
      const atEdge = here.batas.some((edge) => Math.abs(edge - player.x) <= rules.edgeReach);
      if (!atEdge || !city.teleportTargets.has(to)) {
        return { error: "Peta kota hanya bisa dibuka di tepi map." };
      }
      this.place(player, to, city.entrance(to));
    }
    this.sync([player]);
    return undefined;
  }

  // Petunjuk yang aktif di sesi ini. Teksnya baru dikirim setelah diperiksa.
  clueSpots() {
    const { sesi, tkp } = this.case;
    const current = sesi[this.session - 1];
    return [
      { id: "tkp", map: tkp.map, x: city.maps.get(tkp.map).tkp.x, name: tkp.titik.split(" (")[0] },
      ...current.saksi.map((witness, index) => ({
        id: `saksi-${index + 1}`,
        map: witness.map,
        x: city.witnessX(witness.map, witness.spriteNpc),
        name: witness.nama,
        job: witness.peran,
        sprite: witness.spriteNpc
      }))
    ];
  }

  inspect(player, { id }) {
    if (this.phase !== "explore" || !player.alive) {
      return { error: "Belum bisa memeriksa." };
    }
    const spot = this.clueSpots().find((entry) => entry.id === id);
    if (!spot || spot.map !== player.map || Math.abs(spot.x - player.x) > rules.reach) {
      return { error: "Dekati dulu sebelum memeriksa." };
    }
    const session = this.case.sesi[this.session - 1];
    const witness = session.saksi[Number(id.at(-1)) - 1];
    const text = witness ? witness.dialog : session.objekTkp;
    const title = witness ? `${witness.nama}, ${witness.peran}` : `TKP: ${spot.name}`;
    const key = `${this.session}:${id}`;
    if (!player.clues.has(key)) {
      player.clues.add(key);
      this.addNote([player], { kind: witness ? "witness" : "scene", title, text });
      // Kesimpulan sesi muncul setelah dua temuan yang saling menguatkan.
      if ([...player.clues].filter((clue) => clue.startsWith(`${this.session}:`)).length === 2) {
        this.addNote([player], { kind: "conclusion", title: session.judul, text: session.catatan });
      }
      this.sync([player]);
    }
    return { ok: true, title, text };
  }

  addNote(players, note) {
    for (const player of players) {
      player.notes.push({ session: this.session, ...note });
    }
  }

  // Barang dan obrolan
  hold(player, { item }) {
    if (!WALKING.has(this.phase) || !player.alive || (item !== null && !player.bag.includes(item))) {
      return { error: "Barang itu tidak bisa dipegang sekarang." };
    }
    player.held = item;
    this.dirtyMaps.add(player.map);
    return undefined;
  }

  chat(player, { text }) {
    const message = clean(text);
    const now = this.now();
    if (!message || now - player.chatAt < rules.chatGapMs) {
      return { error: message ? "Tunggu sebentar sebelum mengirim lagi." : "Pesan kosong." };
    }
    const near = (other) => other.map === player.map && Math.abs(other.x - player.x) <= rules.chatRadius;
    let listeners;
    if (!player.alive) {
      listeners = this.all.filter((other) => !other.alive);
    } else if (WALKING.has(this.phase)) {
      listeners = this.all.filter((other) => !other.alive || near(other));
    } else if (["bagResult", "discuss", "voteResult", "end"].includes(this.phase)) {
      listeners = this.all;
    } else {
      return { error: "Obrolan ditutup di tahap ini." };
    }
    player.chatAt = now;
    this.send(listeners, "match:chat", {
      id: player.id, name: player.name, text: message, ghost: !player.alive
    });
    return undefined;
  }

  // Buka tas dan voting
  bagChoices() {
    return this.living.filter((player) => !this.opened.has(player.id));
  }

  vote(player, { target }) {
    const choices = this.phase === "bag" ? this.bagChoices() : this.phase === "vote" ? this.living : [];
    const skip = this.phase === "vote" && target === null;
    if (!player.alive || (!skip && !choices.some((choice) => choice.id === target))) {
      return { error: "Pilihan tidak valid." };
    }
    this.votes.set(player.id, target);
    this.sync();
    return undefined;
  }

  tally() {
    const counts = new Map();
    for (const target of this.votes.values()) {
      counts.set(target, (counts.get(target) || 0) + 1);
    }
    return counts;
  }

  openChosenBag() {
    const choices = this.bagChoices();
    if (choices.length) {
      const counts = this.tally();
      const most = Math.max(...choices.map((choice) => counts.get(choice.id) || 0));
      const top = choices.filter((choice) => (counts.get(choice.id) || 0) === most);
      const chosen = top[this.pick(top.length)];
      this.openBag(chosen, `Dipilih tim di sesi ${this.session}`);
      this.result = { kind: "bag", id: chosen.id };
    } else {
      this.result = { kind: "bag", id: null };
    }
    this.enter("bagResult", rules.seconds.bagResult);
  }

  openBag(player, reason) {
    if (!this.opened.has(player.id)) {
      this.opened.set(player.id, { session: this.session, reason });
    }
  }

  suspiciousItems(player) {
    return player.bag.filter((item) => suspicious.has(item));
  }

  countVotes() {
    const counts = this.tally();
    const total = this.living.length;
    const outId = this.living.find((player) => (counts.get(player.id) || 0) > total / 2)?.id || null;
    this.history.push({ session: this.session, votes: [...this.votes], outId });
    this.result = {
      kind: "vote",
      id: outId,
      total,
      counts: this.settings.secretVoting ? null : [...counts].map(([id, count]) => ({ id, count })),
      votes: this.settings.secretVoting ? null : [...this.votes]
    };
    if (outId === this.impostorId) {
      this.finish("investigator", "Impostor tersingkir lewat voting.");
      return;
    }
    if (outId) {
      this.eliminate(this.players.get(outId), `Tersingkir lewat voting sesi ${this.session}`);
      this.killSession = this.session + 1;
      if (this.checkLastInvestigator()) {
        return;
      }
    }
    if (this.session >= rules.sessions) {
      this.finish("impostor", "Impostor lolos dari voting terakhir.");
      return;
    }
    this.enter("voteResult", rules.seconds.voteResult);
  }

  eliminate(player, reason) {
    player.alive = false;
    player.moving = false;
    player.held = null;
    this.openBag(player, reason);
    this.dirtyMaps.add(player.map);
  }

  checkLastInvestigator() {
    if (this.living.filter((player) => player.role === "investigator").length > 1) {
      return false;
    }
    this.finish("impostor", "Hanya satu Investigator yang tersisa.");
    return true;
  }

  // Eliminasi oleh Impostor
  canKill() {
    return this.phase === "explore" && this.killSession === this.session && this.impostor.alive;
  }

  kill(player) {
    const now = this.now();
    if (player.id !== this.impostorId || !this.canKill() || now < player.frozenUntil) {
      return { error: "Kamu belum punya kesempatan eliminasi." };
    }
    const others = this.living
      .filter((other) => other.id !== player.id && other.map === player.map)
      .map((other) => ({ other, distance: Math.abs(other.x - player.x) }))
      .sort((a, b) => a.distance - b.distance);
    const target = others[0];
    if (!target || target.distance > rules.killRadius) {
      return { error: "Tidak ada target yang cukup dekat." };
    }
    if (others.slice(1).some(({ distance }) => distance <= rules.sightRadius)) {
      return { error: "Ada Investigator lain yang bisa melihatmu." };
    }
    const victim = target.other;
    this.killSession = 0;
    player.frozenUntil = now + rules.freezeSeconds * 1000;
    player.moving = false;
    this.bodies.push({ id: victim.id, map: victim.map, x: victim.x });
    this.eliminate(victim, `Dieliminasi Impostor di sesi ${this.session}`);
    if (!this.checkLastInvestigator()) {
      this.sync();
    }
    return undefined;
  }

  // Koneksi
  disconnect(playerId) {
    const player = this.players.get(playerId);
    if (player && !player.gone) {
      player.connected = false;
      player.lostAt = this.now();
      player.moving = false;
      this.dirtyMaps.add(player.map);
      if (!this.ending) {
        this.sync();
      }
    }
  }

  reconnect(playerId) {
    const player = this.players.get(playerId);
    if (!player || player.gone) {
      return false;
    }
    player.connected = true;
    player.movedAt = this.now();
    this.sync();
    return true;
  }

  // Keluar sendiri atau tidak kembali dalam batas waktu.
  forfeit(playerId) {
    const player = this.players.get(playerId);
    if (!player || player.gone) {
      return;
    }
    player.gone = true;
    player.connected = false;
    this.onForfeit(playerId);
    if (this.ending) {
      return;
    }
    if (player.id === this.impostorId) {
      this.finish("investigator", "Impostor meninggalkan permainan.");
      return;
    }
    if (player.alive) {
      this.votes.delete(player.id);
      for (const [voter, target] of this.votes) {
        if (target === player.id) {
          this.votes.delete(voter);
        }
      }
      this.eliminate(player, "Meninggalkan permainan");
      if (this.checkLastInvestigator()) {
        return;
      }
    }
    this.sync();
  }

  // Pengiriman data
  send(players, event, data) {
    for (const player of players) {
      if (!player.isBot && !player.gone && player.connected) {
        this.emit(player.id, event, data);
      }
    }
  }

  sync(players = this.all) {
    for (const player of players) {
      this.send([player], "match:state", this.snapshot(player));
    }
  }

  // Orang hidup di map yang sama. Penonton tidak pernah dikirim ke pemain lain.
  peopleNear(viewer) {
    return this.living
      .filter((player) => player.id !== viewer.id && player.map === viewer.map)
      .map(({ id, x, facing, moving, held }) => ({ id, x: Math.round(x), facing, moving, held }));
  }

  sendPeople() {
    if (!this.dirtyMaps.size) {
      return;
    }
    for (const viewer of this.humans.filter((player) => this.dirtyMaps.has(player.map))) {
      this.emit(viewer.id, "match:people", { map: viewer.map, people: this.peopleNear(viewer) });
    }
    this.dirtyMaps.clear();
  }

  // Satu-satunya data pertandingan yang dikirim ke browser. Jawaban kasus, kronologi, tas
  // tertutup milik orang lain, dan sesi berikutnya tidak boleh masuk ke sini sebelum "end".
  snapshot(player) {
    const { phase, session, ending } = this;
    const now = this.now();
    const current = this.case.sesi[session - 1];
    const isImpostor = player.id === this.impostorId;
    const known = !["role", "gather"].includes(phase);
    return {
      code: this.code,
      phase,
      session,
      sessions: rules.sessions,
      remaining: this.endsAt === null ? null : Math.max(0, this.endsAt - now),
      clock: now - this.startedAt,
      mood: known ? "malam" : "siang",
      caseTitle: known ? this.case.judul : null,
      sceneMap: known ? this.case.tkp.map : null,
      hall: { map: city.HALL, x: city.coordinatorX },
      players: this.all.map((entry) => ({
        id: entry.id,
        name: entry.name,
        character: entry.character,
        isBot: entry.isBot,
        alive: entry.alive,
        connected: entry.connected || entry.isBot,
        opened: this.opened.has(entry.id)
          ? { ...this.opened.get(entry.id), items: this.suspiciousItems(entry) }
          : null
      })),
      bodies: this.bodies,
      people: this.peopleNear(player),
      me: {
        id: player.id,
        role: player.role,
        bag: player.bag,
        alive: player.alive,
        map: player.map,
        x: player.x,
        facing: player.facing,
        placed: player.placed,
        frozen: Math.max(0, player.frozenUntil - now),
        canKill: isImpostor && this.canKill(),
        secret: isImpostor ? this.case.pesanImpostor : null,
        ready: this.ready.has(player.id),
        notes: player.notes,
        clues: [...player.clues].filter((clue) => clue.startsWith(`${session}:`)).map((clue) => clue.slice(2))
      },
      cutscene: phase === "cutscene"
        ? {
          x: city.maps.get(this.case.tkp.map).tkp.x,
          total: this.endsAt - this.phaseAt,
          lines: [this.case.cutscene.awal, this.case.cutscene.kejadian, this.case.cutscene.akhir]
        }
        : null,
      briefing: phase === "briefing" ? this.case.narasiHost : null,
      radio: phase === "explore" && session === 1 ? this.case.radioHostSesi1 : null,
      clues: phase === "explore" ? this.clueSpots() : [],
      question: ["discuss", "vote"].includes(phase) ? current.pertanyaanDiskusi : null,
      choices: phase === "bag" ? this.bagChoices().map((choice) => choice.id)
        : phase === "vote" ? this.living.map((choice) => choice.id) : [],
      voted: [...this.votes.keys()],
      myVote: this.votes.has(player.id) ? { target: this.votes.get(player.id) } : null,
      result: this.result,
      ending: ending ? this.endingFor(player) : null
    };
  }

  endingFor(player) {
    const { winner, reason } = this.ending;
    const name = this.impostor.name;
    const text = winner === "investigator" ? this.case.akhir.investigatorMenang : this.case.akhir.impostorMenang;
    return {
      winner,
      reason,
      impostorId: this.impostorId,
      weapon: this.case.alat,
      timeline: this.case.kronologi,
      text: text.replaceAll("[nama]", () => name),
      history: this.history,
      points: player.role === winner ? rules.winPoints : 0
    };
  }
}

const ACTIONS = {
  move: Match.prototype.move,
  travel: Match.prototype.travel,
  inspect: Match.prototype.inspect,
  hold: Match.prototype.hold,
  chat: Match.prototype.chat,
  vote: Match.prototype.vote,
  kill: Match.prototype.kill,
  ready(player) {
    if (!SKIPPABLE.has(this.phase)) {
      return { error: "Tahap ini tidak bisa dilewati." };
    }
    this.ready.add(player.id);
    this.sync([player]);
    return undefined;
  }
};

module.exports = Match;
