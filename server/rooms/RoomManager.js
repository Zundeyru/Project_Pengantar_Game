const { randomInt, randomUUID } = require("node:crypto");
const config = require("../config");

// Tanpa I, O, 0, dan 1 supaya kode tidak salah baca.
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const rooms = new Map();
// Id pemain tetap sama walaupun koneksinya berganti: socketId -> { code, playerId }.
const sessions = new Map();

function createRoomCode() {
  let code;
  do {
    code = Array.from({ length: config.roomCodeLength }, () =>
      ROOM_CODE_CHARS[randomInt(ROOM_CODE_CHARS.length)]
    ).join("");
  } while (rooms.has(code));
  return code;
}

function normalizeName(name) {
  if (typeof name !== "string") {
    return null;
  }

  const cleaned = name.trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > config.playerNameMaxLength) {
    return null;
  }
  return cleaned;
}

function isCharacterChoice(value, options) {
  return typeof value === "string" && options.some((option) => option.id === value);
}

function publicRoom(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    started: Boolean(room.started),
    settings: { ...room.settings },
    settingChoices: config.roomSettings,
    players: Array.from(room.players.values(), (player) => ({
      id: player.id,
      name: player.name,
      ready: player.ready,
      isHost: player.id === room.hostId,
      isBot: Boolean(player.isBot),
      character: { ...player.character }
    })),
    limits: {
      minPlayers: config.minPlayers,
      maxPlayers: config.maxPlayers,
      playerNameMaxLength: config.playerNameMaxLength
    }
  };
}

function getRoomForSocket(socketId) {
  const session = sessions.get(socketId);
  return session ? rooms.get(session.code) || null : null;
}

function getSession(socketId) {
  return sessions.get(socketId) || null;
}

// Pemain yang mengirim aksi, dari koneksi yang sedang dipakainya.
function getSelf(socketId, room) {
  return room.players.get(sessions.get(socketId).playerId);
}

function openSession(socketId, room, player) {
  sessions.set(socketId, { code: room.code, playerId: player.id });
  player.socketId = socketId;
  return { room: publicRoom(room), playerId: player.id, token: player.token };
}

function removePlayer(socketId) {
  const session = sessions.get(socketId);
  return session ? removeById(session.code, session.playerId) : null;
}

function removeById(code, playerId) {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  if (!player) {
    return null;
  }

  room.players.delete(playerId);
  sessions.delete(player.socketId);

  // Bot tidak bisa menjadi host, jadi room tanpa pemain manusia ditutup.
  const nextHost = Array.from(room.players.values()).find((player) => !player.isBot);
  if (!nextHost) {
    rooms.delete(room.code);
    return { code: room.code, state: null };
  }

  // Jika host keluar, pemain yang paling lama berada di room menjadi host.
  if (room.hostId === playerId) {
    room.hostId = nextHost.id;
    nextHost.ready = true;
  }

  return { code: room.code, state: publicRoom(room) };
}

// Koneksi putus. Di lobi pemain langsung keluar; saat bermain slotnya disimpan dulu.
function disconnect(socketId) {
  const room = getRoomForSocket(socketId);
  if (!room?.started) {
    return removePlayer(socketId);
  }
  const { playerId } = sessions.get(socketId);
  sessions.delete(socketId);
  return { code: room.code, playerId, waiting: true };
}

function rejoin(socketId, code, token) {
  const room = rooms.get(code);
  const player = room?.started && typeof token === "string"
    ? Array.from(room.players.values()).find((entry) => entry.token && entry.token === token)
    : null;
  if (!player || sessions.has(socketId)) {
    return { error: "Pertandingan itu sudah tidak bisa dimasuki lagi." };
  }
  sessions.delete(player.socketId);
  return openSession(socketId, room, player);
}

// Pertandingan selesai: room kembali menjadi ruang tunggu untuk kasus berikutnya.
function finish(code) {
  const room = rooms.get(code);
  if (!room) {
    return null;
  }
  room.started = false;
  for (const player of room.players.values()) {
    player.ready = Boolean(player.isBot);
  }
  for (const player of Array.from(room.players.values())) {
    if (!player.isBot && !sessions.has(player.socketId)) {
      removeById(code, player.id);
    }
  }
  return { code, state: rooms.has(code) ? publicRoom(room) : null };
}

function makePlayer(id, name, ready) {
  return { id, name, ready, token: randomUUID(), character: { ...config.defaultCharacter } };
}

function create(socketId, name) {
  const cleanedName = normalizeName(name);
  if (!cleanedName) {
    return { error: `Nama wajib diisi (maksimal ${config.playerNameMaxLength} karakter).` };
  }
  if (sessions.has(socketId)) {
    return { error: "Keluar dari room saat ini sebelum membuat room baru." };
  }

  const code = createRoomCode();
  const room = {
    code,
    hostId: socketId,
    settings: { ...config.defaultSettings },
    players: new Map([[socketId, makePlayer(socketId, cleanedName, true)]])
  };
  rooms.set(code, room);
  return openSession(socketId, room, room.players.get(socketId));
}

function join(socketId, name, rawCode) {
  const cleanedName = normalizeName(name);
  if (!cleanedName) {
    return { error: `Nama wajib diisi (maksimal ${config.playerNameMaxLength} karakter).` };
  }
  if (sessions.has(socketId)) {
    return { error: "Keluar dari room saat ini sebelum bergabung ke room lain." };
  }
  if (typeof rawCode !== "string") {
    return { error: "Kode room tidak valid." };
  }

  const code = rawCode.trim().toUpperCase();
  if (code.length !== config.roomCodeLength || !/^[A-Z0-9]+$/.test(code)) {
    return { error: `Kode room harus terdiri dari ${config.roomCodeLength} karakter huruf atau angka.` };
  }

  const room = rooms.get(code);
  if (!room) {
    return { error: "Room tidak ditemukan." };
  }
  if (room.started) {
    return { error: "Game di room ini sudah dimulai." };
  }
  if (room.players.size >= config.maxPlayers) {
    return { error: "Room sudah penuh." };
  }

  room.players.set(socketId, makePlayer(socketId, cleanedName, false));
  return openSession(socketId, room, room.players.get(socketId));
}

function setReady(socketId, ready) {
  const room = getRoomForSocket(socketId);
  if (!room) {
    return { error: "Kamu belum berada di room." };
  }
  if (room.started) {
    return { error: "Game di room ini sudah dimulai." };
  }
  if (typeof ready !== "boolean") {
    return { error: "Status Ready tidak valid." };
  }

  getSelf(socketId, room).ready = ready;
  return { code: room.code, state: publicRoom(room) };
}

function setCharacter(socketId, character) {
  const room = getRoomForSocket(socketId);
  if (!room) {
    return { error: "Kamu belum berada di room." };
  }
  if (room.started) {
    return { error: "Game di room ini sudah dimulai." };
  }
  if (!character || typeof character !== "object" || Array.isArray(character)) {
    return { error: "Pilihan karakter tidak valid." };
  }

  const { colors, eyes, accessories } = config.characterOptions;
  const characterKeys = Object.keys(character);
  if (
    characterKeys.length !== 3 ||
    !characterKeys.includes("color") ||
    !characterKeys.includes("eyes") ||
    !characterKeys.includes("accessory") ||
    !isCharacterChoice(character.color, colors) ||
    !isCharacterChoice(character.eyes, eyes) ||
    !isCharacterChoice(character.accessory, accessories)
  ) {
    return { error: "Pilihan karakter tidak valid." };
  }

  getSelf(socketId, room).character = {
    color: character.color,
    eyes: character.eyes,
    accessory: character.accessory
  };
  return { code: room.code, state: publicRoom(room) };
}

function getLobbyForHost(socketId, message) {
  const room = getRoomForSocket(socketId);
  if (!room) {
    return { error: "Kamu belum berada di room." };
  }
  if (room.hostId !== getSelf(socketId, room).id) {
    return { error: message };
  }
  if (room.started) {
    return { error: "Game di room ini sudah dimulai." };
  }
  return { room };
}

const BOT_HOST_ONLY = "Hanya host yang dapat mengatur rekan bot.";

function setSettings(socketId, settings) {
  const { room, error } = getLobbyForHost(socketId, "Hanya host yang dapat mengubah aturan room.");
  if (error) {
    return { error };
  }
  const { exploration, discussion } = config.roomSettings;
  if (
    !exploration.includes(settings?.exploration) ||
    !discussion.includes(settings?.discussion) ||
    typeof settings?.secretVoting !== "boolean"
  ) {
    return { error: "Aturan room tidak valid." };
  }
  room.settings = {
    exploration: settings.exploration,
    discussion: settings.discussion,
    secretVoting: settings.secretVoting
  };
  return { code: room.code, state: publicRoom(room) };
}

function addBot(socketId) {
  const { room, error } = getLobbyForHost(socketId, BOT_HOST_ONLY);
  if (error) {
    return { error };
  }
  if (room.players.size >= config.maxPlayers) {
    return { error: "Room sudah penuh." };
  }

  const players = Array.from(room.players.values());
  const pick = (choices) => choices[randomInt(choices.length)];
  const { colors, eyes, accessories } = config.characterOptions;
  // Jumlah nama dan warna melebihi jumlah bot, jadi selalu ada yang belum dipakai bot lain.
  const freeNames = config.botNames.filter((name) =>
    !players.some((player) => player.isBot && player.name === name));
  const freeColors = colors.filter(({ id }) =>
    !players.some((player) => player.character.color === id));
  const id = `bot-${randomUUID()}`;
  room.players.set(id, {
    id,
    name: pick(freeNames),
    ready: true,
    isBot: true,
    character: {
      color: pick(freeColors).id,
      eyes: pick(eyes).id,
      accessory: pick(accessories).id
    }
  });
  return { code: room.code, state: publicRoom(room) };
}

function removeBot(socketId, botId) {
  const { room, error } = getLobbyForHost(socketId, BOT_HOST_ONLY);
  if (error) {
    return { error };
  }
  if (!room.players.get(botId)?.isBot) {
    return { error: "Rekan bot tidak ditemukan." };
  }

  room.players.delete(botId);
  return { code: room.code, state: publicRoom(room) };
}

function start(socketId) {
  const room = getRoomForSocket(socketId);
  if (!room) {
    return { error: "Kamu belum berada di room." };
  }
  if (room.hostId !== getSelf(socketId, room).id) {
    return { error: "Hanya host yang dapat memulai." };
  }
  if (room.started) {
    return { error: "Game di room ini sudah dimulai." };
  }
  if (room.players.size < config.minPlayers) {
    return { error: `Dibutuhkan ${config.minPlayers} pemain untuk memulai.` };
  }
  if (Array.from(room.players.values()).some((player) => !player.ready)) {
    return { error: "Semua pemain harus Ready sebelum mulai." };
  }

  room.started = true;
  return {
    code: room.code,
    message: "Game dimulai.",
    room: publicRoom(room)
  };
}

module.exports = {
  create, join, rejoin, disconnect, finish, getSession, setReady, setCharacter, setSettings,
  addBot, removeBot, start, removePlayer, removeById
};
