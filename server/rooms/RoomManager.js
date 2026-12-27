const { randomInt, randomUUID } = require("node:crypto");
const config = require("../config");

// Tanpa I, O, 0, dan 1 supaya kode tidak salah baca.
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const rooms = new Map();
const socketRooms = new Map();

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
  const code = socketRooms.get(socketId);
  return code ? rooms.get(code) : null;
}

function removePlayer(socketId) {
  const room = getRoomForSocket(socketId);
  if (!room) {
    return null;
  }

  room.players.delete(socketId);
  socketRooms.delete(socketId);

  // Bot tidak bisa menjadi host, jadi room tanpa pemain manusia ditutup.
  const nextHost = Array.from(room.players.values()).find((player) => !player.isBot);
  if (!nextHost) {
    rooms.delete(room.code);
    return { code: room.code, state: null };
  }

  // Jika host keluar, pemain yang paling lama berada di room menjadi host.
  if (room.hostId === socketId) {
    room.hostId = nextHost.id;
    nextHost.ready = true;
  }

  return { code: room.code, state: publicRoom(room) };
}

function create(socketId, name) {
  const cleanedName = normalizeName(name);
  if (!cleanedName) {
    return { error: `Nama wajib diisi (maksimal ${config.playerNameMaxLength} karakter).` };
  }
  if (socketRooms.has(socketId)) {
    return { error: "Keluar dari room saat ini sebelum membuat room baru." };
  }

  const code = createRoomCode();
  const room = {
    code,
    hostId: socketId,
    players: new Map([[
      socketId,
      { id: socketId, name: cleanedName, ready: true, character: { ...config.defaultCharacter } }
    ]])
  };
  rooms.set(code, room);
  socketRooms.set(socketId, code);
  return { room: publicRoom(room) };
}

function join(socketId, name, rawCode) {
  const cleanedName = normalizeName(name);
  if (!cleanedName) {
    return { error: `Nama wajib diisi (maksimal ${config.playerNameMaxLength} karakter).` };
  }
  if (socketRooms.has(socketId)) {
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

  room.players.set(socketId, {
    id: socketId,
    name: cleanedName,
    ready: false,
    character: { ...config.defaultCharacter }
  });
  socketRooms.set(socketId, code);
  return { room: publicRoom(room) };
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

  room.players.get(socketId).ready = ready;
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

  room.players.get(socketId).character = {
    color: character.color,
    eyes: character.eyes,
    accessory: character.accessory
  };
  return { code: room.code, state: publicRoom(room) };
}

function getLobbyForHost(socketId) {
  const room = getRoomForSocket(socketId);
  if (!room) {
    return { error: "Kamu belum berada di room." };
  }
  if (room.hostId !== socketId) {
    return { error: "Hanya host yang dapat mengatur rekan bot." };
  }
  if (room.started) {
    return { error: "Game di room ini sudah dimulai." };
  }
  return { room };
}

function addBot(socketId) {
  const { room, error } = getLobbyForHost(socketId);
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
  const { room, error } = getLobbyForHost(socketId);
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
  if (room.hostId !== socketId) {
    return { error: "Hanya host yang dapat memulai." };
  }
  if (room.started) {
    return { error: "Game di room ini sudah dimulai." };
  }
  if (room.players.size < config.minPlayers) {
    return { error: `Dibutuhkan minimal ${config.minPlayers} pemain.` };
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
  create, join, setReady, setCharacter, addBot, removeBot, start, removePlayer
};
