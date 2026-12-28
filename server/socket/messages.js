// Bentuk semua pesan yang boleh dikirim browser. Pesan dengan isi lain ditolak sebelum diproses.
const text = (max) => (value) => typeof value === "string" && value.length <= max;
const flag = (value) => typeof value === "boolean";
const number = (value) => Number.isFinite(value);
const orNull = (check) => (value) => value === null || check(value);

const isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

// Isian boleh tidak ada (nanti ditolak dengan pesan yang lebih jelas), tetapi isian asing tidak boleh.
const shape = (fields) => (value) => isPlainObject(value) && Object.keys(value).every((key) =>
  Object.hasOwn(fields, key) && (value[key] === undefined || fields[key](value[key])));

const id = text(64);
const empty = shape({});

const ACTIONS = {
  move: shape({ x: number, facing: number, moving: flag }),
  travel: shape({ to: id, door: flag }),
  inspect: empty,
  talk: shape({ npc: id }),
  hold: shape({ item: orNull(id) }),
  chat: shape({ text: text(300) }),
  vote: shape({ target: orNull(id) }),
  kill: empty,
  ready: empty
};

const MESSAGES = {
  "room:create": shape({ name: text(60) }),
  "room:join": shape({ name: text(60), code: text(20) }),
  "room:rejoin": shape({ code: text(20), token: id }),
  "room:leave": empty,
  "room:settings": shape({ settings: shape({ exploration: number, discussion: number, secretVoting: flag }) }),
  "room:add-bot": empty,
  "room:remove-bot": shape({ id }),
  "room:start": shape({ test: shape({ caseId: id, impostorId: orNull(id), speed: (value) => value >= 1 && value <= 1000 }) }),
  "player:ready": shape({ ready: flag }),
  "player:customize": shape({ character: shape({ color: id, eyes: id, accessory: id }) }),
  "account:buy": shape({ id }),
  "account:recovery-code": empty,
  "account:recover": shape({ code: text(60) }),
  "match:act": (value) => isPlainObject(value) && Object.keys(value).every((key) => key === "action" || key === "data")
    && typeof value.action === "string" && Object.hasOwn(ACTIONS, value.action)
    && (value.data === undefined || ACTIONS[value.action](value.data))
};

const isValidMessage = (event, payload) => Object.hasOwn(MESSAGES, event) && MESSAGES[event](payload);

module.exports = { isValidMessage };
