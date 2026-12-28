// Rekan bot: berjalan ke tempat petunjuk, lalu memilih. Bot hanya memakai catatan sesi dan tas
// yang sudah terbuka untuk semua orang, jadi tidak tahu lebih banyak daripada pemain.
const city = require("./city");
const { shuffle } = require("./bags");
const { itemsMatching } = require("./cases");
const { match: rules } = require("../config");

const BOT_SPEED = rules.walkSpeed * 0.8;

function planBots(match) {
  const between = (min, max) => min + match.pick(1000) / 1000 * (max - min);
  const later = (min, max) => match.now() + between(min, max) * 1000 / match.speed;
  for (const bot of match.living.filter((player) => player.isBot)) {
    bot.goal = null;
    bot.stops = [];
    bot.actAt = later(2, 7);
    if (match.phase === "gather") {
      bot.stops = [{ map: city.HALL, x: city.coordinatorX + 160 + bot.seat * 60 }];
    } else if (match.phase === "explore") {
      bot.stops = shuffle(match.clueSpots(), match.pick);
    }
  }
}

function updateBots(match, delta) {
  const now = match.now();
  for (const bot of match.living.filter((player) => player.isBot)) {
    if (match.phase === "gather" || match.phase === "explore") {
      walk(match, bot, delta, now);
    } else if ((match.phase === "bag" || match.phase === "vote") &&
      now >= bot.actAt && !match.votes.has(bot.id)) {
      match.vote(bot, { target: match.phase === "bag" ? pickBag(match, bot) : pickSuspect(match, bot) });
    }
  }
}

function walk(match, bot, delta, now) {
  if (bot.goal !== null) {
    const distance = bot.goal - bot.x;
    const step = BOT_SPEED * delta;
    bot.facing = Math.sign(distance) || bot.facing;
    bot.moving = Math.abs(distance) > step;
    bot.x = bot.moving ? bot.x + bot.facing * step : bot.goal;
    if (!bot.moving) {
      bot.goal = null;
      bot.actAt = now + (4000 + match.pick(5000)) / match.speed;
    }
    match.dirtyMaps.add(bot.map);
    return;
  }
  if (now < bot.actAt) {
    return;
  }
  const stop = bot.stops.shift();
  const [left, right] = city.maps.get(stop?.map ?? bot.map).batas;
  if (stop && stop.map !== bot.map) {
    match.place(bot, stop.map, city.entrance(stop.map));
  }
  const goal = stop ? stop.x + (match.pick(2) ? 1 : -1) * (90 + match.pick(80)) : bot.x + match.pick(1200) - 600;
  bot.goal = Math.max(left, Math.min(right, goal));
}

function pickBag(match, bot) {
  const others = match.bagChoices().filter((player) => player.id !== bot.id);
  return others.length ? others[match.pick(others.length)].id : bot.id;
}

// Kalau tas terbuka memuat barang yang cocok dengan semua catatan sejauh ini, pilih pemiliknya.
// Selain itu bot menebak atau melewati voting.
function pickSuspect(match, bot) {
  const others = match.living.filter((player) => player.id !== bot.id);
  const matching = itemsMatching(match.case.id, match.session);
  const owner = others.find((player) =>
    match.opened.has(player.id) && player.bag.some((item) => matching.includes(item)));
  if (owner && matching.length <= 2) {
    return owner.id;
  }
  return match.pick(2) ? null : others[match.pick(others.length)].id;
}

module.exports = { planBots, updateBots };
