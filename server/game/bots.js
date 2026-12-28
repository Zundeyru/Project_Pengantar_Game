// Rekan bot: berkeliling kota, menanyai warga, lalu memilih. Bot hanya memakai keterangan yang
// didengarnya sendiri atau rekan bot lain, jadi bisa ikut tertipu seperti pemain.
// Bot Impostor juga memburu Investigator yang sendirian saat punya kesempatan eliminasi.
const city = require("./city");
const { weighEvidence } = require("./cases");
const { match: rules } = require("../config");

const BOT_SPEED = rules.walkSpeed * 0.85;
const SURE_LEAD = 2; // selisih nilai sebelum bot yakin

function planBots(match) {
  for (const bot of match.living.filter((player) => player.isBot)) {
    bot.steps = [];
    bot.goal = null;
    bot.actAt = match.now() + between(match, 1, 7) * 1000 / match.speed;
  }
}

const between = (match, min, max) => min + match.pick(1000) / 1000 * (max - min);

function updateBots(match, delta) {
  const now = match.now();
  for (const bot of match.living.filter((player) => player.isBot)) {
    if (match.phase === "explore") {
      walk(match, bot, delta, now);
    } else if ((match.phase === "bag" || match.phase === "vote") &&
      now >= bot.actAt && !match.votes.has(bot.id)) {
      match.vote(bot, { target: match.phase === "bag" ? pickBag(match, bot) : pickSuspect(match, bot) });
    }
  }
}

// Bot berjalan seperti pemain: lewat pintu atau tepi map, lalu berhenti sebentar di tujuan.
function walk(match, bot, delta, now) {
  const hunting = bot.id === match.impostorId && match.canKill();
  if (hunting && !match.kill(bot)) {
    bot.steps = [];
    bot.actAt = now + 3000 / match.speed;
    return;
  }
  if (now < bot.actAt) {
    return;
  }
  if (!bot.steps.length) {
    const prey = hunting && findPrey(match);
    bot.goal = null;
    bot.steps = prey ? route(bot, prey.map, prey.x) : stroll(match, bot);
  }
  const [step] = bot.steps;
  const distance = step.x - bot.x;
  const reach = BOT_SPEED * delta;
  bot.moving = Math.abs(distance) > reach;
  bot.facing = Math.sign(distance) || bot.facing;
  bot.x = bot.moving ? bot.x + bot.facing * reach : step.x;
  match.dirtyMaps.add(bot.map);
  if (bot.moving) {
    return;
  }
  bot.steps.shift();
  if (step.to) {
    match.place(bot, step.to, step.at);
    bot.actAt = now + 400 / match.speed;
  } else {
    if (bot.goal?.trace) {
      match.inspect(bot);
    } else if (bot.goal) {
      match.talk(bot, { npc: bot.goal.sprite });
    }
    bot.goal = null;
    bot.actAt = now + (hunting ? 500 : between(match, 2500, 7000)) / match.speed;
  }
}

// Langkah menuju x di map lain. Dari jalan ke jalan lewat peta kota, ke dalam gedung lewat pintu.
function route(bot, mapId, x) {
  const steps = [];
  let here = bot.map;
  let at = bot.x;
  while (here !== mapId) {
    const { pintu, batas } = city.maps.get(here);
    const door = pintu.find((entry) => entry.ke === mapId);
    const from = here;
    if (door) {
      here = mapId;
      steps.push({ x: door.x, to: here, at: city.maps.get(here).pintu.find((entry) => entry.ke === from).x });
    } else {
      here = city.maps.has(`${mapId}-depan`) ? `${mapId}-depan` : mapId;
      const edge = Math.abs(batas[0] - at) < Math.abs(batas[1] - at) ? batas[0] : batas[1];
      steps.push({ x: edge, to: here, at: city.entrance(here) });
    }
    ({ at } = steps.at(-1));
  }
  return [...steps, { x }];
}

// Bot tidak diberi tahu siapa saksinya. Ia menuju TKP kalau belum ke sana di sesi ini,
// atau ke warga acak yang belum pernah ia tanyai.
function stroll(match, bot) {
  const scene = match.case.tkp.map;
  if (bot.traced < match.visibleTraces.length && match.pick(10) < 4) {
    bot.goal = { trace: true };
    return route(bot, scene, city.maps.get(scene).tkp.x);
  }
  const strangers = [...match.town.entries()].filter(([key]) => !bot.talks.has(key)).map(([, person]) => person);
  const nearby = strangers.filter((person) => person.map === bot.map);
  const list = nearby.length ? nearby : strangers.length ? strangers : [...match.town.values()];
  const person = list[match.pick(list.length)];
  const [left, right] = city.maps.get(person.map).batas;
  const x = person.x + (match.pick(2) ? 130 : -130);
  bot.goal = person;
  return route(bot, person.map, Math.max(left + 150, Math.min(right - 150, x)));
}

// Investigator yang tidak ditemani siapa pun di mapnya.
function findPrey(match) {
  const others = match.living.filter((player) => player.id !== match.impostorId);
  const alone = others.filter((player) =>
    others.filter((other) => other.map === player.map).length === 1);
  return alone.length ? alone[match.pick(alone.length)] : null;
}

function pickBag(match, bot) {
  const others = match.bagChoices().filter((player) => player.id !== bot.id);
  return others.length ? others[match.pick(others.length)].id : bot.id;
}

// Kalau tas terbuka memuat barang yang paling cocok dengan keterangan para bot, pilih pemiliknya.
// Selain itu bot menebak atau melewati voting. Bot tahu tasnya sendiri, tetapi tidak bisa membuktikannya.
function pickSuspect(match, bot) {
  const others = match.living.filter((player) => player.id !== bot.id);
  const evidence = new Map(match.living.filter((player) => player.isBot).flatMap((player) => [...player.clues]));
  const { item, lead } = weighEvidence([...evidence.values()]);
  const owner = others.find((player) => match.opened.has(player.id) && player.bag.includes(item));
  if (owner && lead >= SURE_LEAD) {
    return owner.id;
  }
  if (match.session === rules.sessions) {
    // Voting terakhir: melewati berarti kalah, jadi para bot menebak orang yang sama.
    const closed = match.living.filter((player) => !match.opened.has(player.id));
    match.botGuess ??= (closed.length ? closed : match.living)[match.pick(closed.length || match.living.length)].id;
    return match.botGuess === bot.id ? null : match.botGuess;
  }
  return match.pick(2) ? null : others[match.pick(others.length)].id;
}

module.exports = { planBots, updateBots };
