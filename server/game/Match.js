const { randomInt } = require("node:crypto");
const config = require("../config");
const { assignRoles } = require("./roles");
const { dealBags, shuffle } = require("./bags");
const { cases, suspiciousIds, requirements } = require("./cases");
const city = require("./city");
const { planBots, updateBots } = require("./bots");
const { buildTown, conversation, COORDINATOR } = require("./town");
const { cleanText } = require("../text");

const { match: rules } = config;
const suspicious = new Set(suspiciousIds);
const WALKING = new Set(["explore"]);
const HALL_SPOTS = [-560, -390, -220, 220, 390, 560]; // jarak dari Koordinator, supaya tidak bertumpuk
const SKIPPABLE = new Set(["role", "cutscene", "briefing"]);
const clean = (text) => cleanText(text).slice(0, rules.chatMaxLength);

// Penutup pengarahan, sama untuk semua kasus.
const DUTIES = [
  `Waktu kita paling banyak ${rules.sessions} sesi. Di tiap sesi, periksa TKP dan tanyai warga di seluruh kota. Setelah itu, pilih satu tas untuk dibuka.`,
  "Hati-hati. Jejak di TKP selalu benar, tetapi tidak semua warga berkata jujur. Ada yang hanya ingin mengobrol, ada juga yang sengaja menyesatkan. Cocokkan semua keterangan di catatan kalian.",
  `Satu hal lagi. Pelakunya ada di antara kalian, dan mulai sesi ${rules.killFromSession} ia bisa membunuh lagi. Diskusikan temuan kalian, lalu pilih siapa yang harus keluar dari tim.`
];

const RADIO = [
  "Penyelidikan dimulai. Kami belum tahu siapa yang melihat kejadian itu, jadi tanyai warga di seluruh kota.",
  "Belum ada jejak baru di TKP. Cek catatan kalian: apakah ada keterangan yang saling bertentangan?",
  "Tim kami masih memeriksa TKP. Cari orang yang belum sempat kalian tanyai. Setelah sesi ini, pelakunya bisa membunuh.",
  "Hati-hati. Mulai sekarang pelakunya bisa membunuh siapa pun yang sendirian. Berjalanlah berdua.",
  "Tersangkanya makin sedikit. Perhatikan siapa yang selalu berada di dekat korban.",
  "Ini sesi terakhir, dan ada jejak baru di TKP. Kalau pelakunya lolos dari voting nanti, ia bebas."
];

// Tidak menyebut ciri apa pun, supaya tidak membocorkan keterangan mana yang benar.
const QUESTIONS = [
  "Siapa yang sudah ke TKP? Cocokkan jejak yang kalian temukan dengan cerita warga.",
  "Keterangan siapa yang bertentangan dengan jejak TKP? Barang mana yang paling cocok dengan sisanya?",
  "Siapa yang tasnya belum pernah dibuka? Siapa yang berjalan sendirian di sesi ini?",
  "Siapa yang tidak terlihat bersama orang lain di sesi ini? Barang mana yang masih cocok?",
  "Siapa pemilik barang yang paling cocok dengan semua jejak?",
  "Kesempatan terakhir. Apa yang ditunjukkan jejak baru di TKP, dan siapa pelakunya?"
];

// Memecah narasi Koordinator menjadi bagian pendek, paling banyak dua kalimat.
function splitStory(text) {
  const sentences = text.split(/(?<=[.?!])\s+/);
  const parts = [];
  for (let index = 0; index < sentences.length; index += 2) {
    parts.push(sentences.slice(index, index + 2).join(" "));
  }
  return parts;
}

// Satu pertandingan. Semua acak, waktu, dan hasil dihitung di sini; browser hanya menerima
// snapshot() miliknya sendiri. emit(playerId, event, data) dan now() diberikan dari luar.
class Match {
  constructor({ code, players, settings, emit, onResult = () => {}, onEnd = () => {}, onForfeit = () => {}, now = Date.now, pick = randomInt, test = {} }) {
    this.code = code;
    this.settings = settings;
    this.emit = emit;
    this.onResult = onResult;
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
      map: city.HALL,
      x: 0,
      facing: 1,
      moving: false,
      movedAt: now(),
      placed: 0,
      frozenUntil: 0,
      held: null,
      chatAt: 0,
      notes: [],
      clues: new Map(), // kunci petunjuk -> isinya, sesuai urutan ditemukan
      talks: new Map(), // warga -> berapa kali diajak bicara
      traced: 0 // jumlah jejak TKP yang sudah ditemukan
    }]));

    this.town = buildTown(this.case, this.impostor.bag, this.pick);
    this.traces = shuffle(this.case.sesi.map((_, index) => index), this.pick).slice(0, rules.traceSessions.length); // jejak TKP
    this.session = 0;
    this.opened = new Map(); // id pemain -> alasan tasnya terbuka
    this.bodies = [];
    this.history = [];
    this.votes = new Map();
    this.ready = new Set();
    this.botGuess = null; // tebakan bersama para bot di voting terakhir
    this.killWait = 0; // lama cooldown membunuh yang sedang berjalan, dalam milidetik
    this.killAt = 0; // saat cooldown itu selesai
    this.killBonus = false; // tim salah pilih, jadi sesi berikutnya tanpa cooldown awal
    this.result = null;
    this.ending = null;
    this.dirtyMaps = new Set();
    this.startedAt = now();
    this.tickedAt = now();
    this.gather();
    this.enter("cutscene", rules.seconds.cutscene);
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
      case "cutscene":
        this.addNote(this.all, { kind: "briefing", title: "Koordinator Kasus", text: this.case.narasiHost });
        return this.enter("briefing", seconds.briefing);
      case "briefing": return this.enter("role", seconds.role);
      case "role": return this.startSession();
      case "explore": return this.bagChoices().length ? this.enter("bag", seconds.bag) : this.openCourt();
      case "bag": return this.openChosenBag();
      case "bagResult": return this.openCourt();
      case "discuss": return this.enter("vote", seconds.vote);
      case "vote": return this.countVotes();
      case "voteResult":
        return this.session < rules.sessions ? this.startSession() : this.finish("impostor", "Impostor lolos dari voting terakhir.");
      default: return undefined;
    }
  }

  openCourt() {
    this.all.forEach((player) => this.place(player, city.COURT, 900 + player.seat * 240, player.seat < 3 ? 1 : -1));
    this.enter("discuss", this.settings.discussion);
  }

  startSession() {
    this.session += 1;
    this.result = null;
    this.gather();
    this.waitToKill(this.killBonus ? 0 : rules.killWarmup);
    this.killBonus = false;
    this.enter("explore", this.settings.exploration);
  }

  finish(winner, reason) {
    this.ending = { winner, reason };
    // Sebelum layar akhir dikirim, supaya total poin di layar itu sudah yang terbaru.
    this.onResult(this.all.filter((player) => player.role === winner && !player.isBot && !player.gone).map(({ id }) => id));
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

  // Semua orang mulai di kantor, di sekitar Koordinator Kasus.
  gather() {
    this.all.forEach((player) => {
      const offset = HALL_SPOTS[player.seat];
      this.place(player, city.HALL, city.coordinatorX + offset, -Math.sign(offset));
    });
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

  // Jejak yang sudah muncul di TKP sampai sesi ini. Isinya dipilih acak tiap pertandingan,
  // dan yang terlewat masih bisa ditemukan di sesi berikutnya.
  get visibleTraces() {
    return this.traces.slice(0, rules.traceSessions.filter((session) => session <= this.session).length);
  }

  inspect(player) {
    const { map, titik } = this.case.tkp;
    if (this.phase !== "explore" || !player.alive) {
      return { error: "Belum bisa memeriksa." };
    }
    if (map !== player.map || Math.abs(city.maps.get(map).tkp.x - player.x) > rules.reach) {
      return { error: "Dekati dulu sebelum memeriksa." };
    }
    const title = `TKP: ${titik.split(" (")[0]}`;
    const visible = this.visibleTraces;
    const fresh = visible.slice(player.traced);
    const found = fresh.length ? fresh : visible.slice(-1);
    player.traced = visible.length;
    for (const trace of fresh) {
      this.record(player, `tkp/${trace}`, {
        kind: "scene", title, text: this.case.sesi[trace].objekTkp, map, trait: requirements[this.case.id][trace]
      });
    }
    return { ok: true, title, pages: found.map((trace) => this.case.sesi[trace].objekTkp), noted: true };
  }

  // Semua warga bisa diajak bicara. Saksi dan penipu sama-sama masuk ke catatan tanpa tanda pembeda.
  talk(player, { npc }) {
    if (this.phase !== "explore" || !player.alive) {
      return { error: "Belum bisa bertanya." };
    }
    if (npc === COORDINATOR && player.map === city.HALL) {
      const area = city.maps.get(this.case.tkp.map).nama;
      return { ok: true, title: "Koordinator Kasus", pages: [`TKP-nya di ${area}. Soal warga, jangan langsung percaya. Kalau ceritanya bertentangan dengan jejak di TKP, percayai jejaknya.`], noted: false };
    }
    const key = `${player.map}/${npc}`;
    const person = this.town.get(key);
    if (!person) {
      return { error: "Orang itu tidak ada di sini." };
    }
    const [left, right] = person.range || [person.x, person.x];
    if (player.x < left - rules.reach || player.x > right + rules.reach) {
      return { error: "Dekati dulu sebelum bertanya." };
    }
    const times = player.talks.get(key) || 0;
    const { name, job, testimony, trait, map } = person;
    const title = `${name}, ${job}`;
    player.talks.set(key, times + 1);
    if (testimony) {
      this.record(player, key, { kind: "witness", title, text: testimony, map, trait });
    }
    if (times === 0) {
      this.sync([player]);
    }
    return { ok: true, title, pages: conversation(person, times), noted: Boolean(testimony) };
  }

  // trait hanya untuk bot, tidak ikut ke catatan yang dikirim ke pemain.
  record(player, key, { kind, title, text, map, trait }) {
    if (!player.clues.has(key)) {
      player.clues.set(key, { title, map, trait, weight: kind === "scene" ? 3 : 1 });
      this.addNote([player], { kind, title, text });
      this.sync([player]);
    }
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
      this.killBonus = true;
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

  // Tas korban pembunuhan tetap tertutup, supaya membunuh tidak membantu tim menyempitkan tersangka.
  eliminate(player, reason, showBag = true) {
    player.alive = false;
    player.moving = false;
    player.held = null;
    if (showBag) {
      this.openBag(player, reason);
    }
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
  waitToKill(share) {
    this.killWait = share * this.settings.exploration * 1000 / this.speed;
    this.killAt = this.now() + this.killWait;
  }

  killOpen() {
    return this.phase === "explore" && this.session >= rules.killFromSession && this.impostor.alive;
  }

  // from: sesi pertama Impostor boleh membunuh, hanya diisi selama masih terkunci.
  killInfo(now) {
    return this.killOpen()
      ? { from: null, remaining: Math.max(0, this.killAt - now), total: this.killWait }
      : { from: rules.killFromSession, remaining: 0, total: 0 };
  }

  canKill() {
    return this.killOpen() && this.now() >= this.killAt;
  }

  kill(player) {
    const now = this.now();
    if (player.id !== this.impostorId || !this.killOpen()) {
      return { error: `Kamu tidak bisa membunuh sekarang. Tunggu eksplorasi mulai sesi ${rules.killFromSession}.` };
    }
    if (!this.canKill() || now < player.frozenUntil) {
      return { error: `Tunggu ${Math.max(1, Math.ceil((this.killAt - now) / 1000))} detik lagi sebelum membunuh.` };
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
    this.waitToKill(rules.killCooldown);
    player.frozenUntil = now + rules.freezeSeconds * 1000;
    player.moving = false;
    this.bodies.push({ id: victim.id, map: victim.map, x: victim.x });
    this.eliminate(victim, `Dibunuh Impostor di sesi ${this.session}`, false);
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
    const isImpostor = player.id === this.impostorId;
    return {
      code: this.code,
      phase,
      session,
      sessions: rules.sessions,
      remaining: this.endsAt === null ? null : Math.max(0, this.endsAt - now),
      clock: now - this.startedAt,
      mood: "malam",
      caseTitle: this.case.judul,
      sceneMap: this.case.tkp.map,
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
      // Letak korban hanya diketahui orang yang ada di map itu.
      bodies: this.bodies.filter((body) => body.map === player.map),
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
        // Hanya dikirim ke Impostor, supaya tombolnya tidak pernah muncul di layar lain.
        kill: isImpostor && phase === "explore" && player.alive ? this.killInfo(now) : null,
        secret: isImpostor ? this.case.pesanImpostor : null,
        ready: this.ready.has(player.id),
        notes: player.notes
      },
      cutscene: phase === "cutscene"
        ? {
          id: this.case.id,
          total: this.endsAt - this.phaseAt,
          lines: [this.case.cutscene.awal, this.case.cutscene.kejadian, this.case.cutscene.akhir]
        }
        : null,
      briefing: phase === "briefing"
        ? { victim: this.case.korban, lines: [...splitStory(this.case.narasiHost), ...DUTIES] }
        : null,
      radio: phase === "explore" ? RADIO[session - 1] : null,
      // Hanya yang sudah ditemukan atau diajak bicara oleh pemain ini.
      clues: [...player.clues.values()].map(({ title, map }) => ({ title, map })),
      met: [...player.talks.keys()].map((key) => {
        const { map, sprite, name } = this.town.get(key);
        return { map, sprite, name };
      }),
      // Orang di map ini yang tidak ada di gambar map. Bisa saksi, penipu, atau warga biasa.
      visitors: phase !== "explore" ? [] : [...this.town.values()]
        .filter((person) => person.visitor && person.map === player.map)
        .map(({ x, sprite }) => ({ x, sprite })),
      question: ["discuss", "vote"].includes(phase) ? QUESTIONS[session - 1] : null,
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
      victim: this.case.korban.nama,
      timeline: this.case.kronologi,
      text: text.replaceAll("[nama]", () => name),
      history: this.history,
      liars: [...this.town.values()].filter((person) => person.lying).map(({ name, job }) => `${name}, ${job}`),
      points: player.role === winner ? rules.winPoints : 0
    };
  }
}

const ACTIONS = {
  move: Match.prototype.move,
  travel: Match.prototype.travel,
  inspect: Match.prototype.inspect,
  talk: Match.prototype.talk,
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
