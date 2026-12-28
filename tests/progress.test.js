const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const config = require("../server/config");
const ProgressStore = require("../server/progress/ProgressStore");

const open = (t, file = ":memory:") => {
  const store = new ProgressStore(file);
  t.after(() => { try { store.close(); } catch { /* sudah ditutup */ } });
  return store;
};
const wearing = (accessory) => ({ ...config.defaultCharacter, accessory });

test("akun tamu: token acak, poin mulai dari 0, dan token yang sama memuat progres yang sama", (t) => {
  const store = open(t);
  const first = store.createGuest();
  const second = store.createGuest();
  assert.match(first.token, /^[\w-]{43}$/);
  assert.notEqual(first.token, second.token);
  assert.notEqual(first.id, second.id);
  assert.equal(store.find(first.token).id, first.id);
  for (const unknown of [undefined, null, {}, "", "bukan token", second.token.toLowerCase()]) {
    assert.equal(store.find(unknown), null);
  }
  assert.deepEqual(store.progress(first.id), {
    name: "", points: 0, character: config.defaultCharacter, owned: [], hasRecoveryCode: false
  });

  // Nama hanya tampilan, jadi boleh sama.
  store.setName(first.id, "Budi");
  store.setName(second.id, "Budi");
  store.award(first.id, "kasus", 100);
  assert.equal(store.progress(second.id).points, 0);
});

test("progres bertahan setelah server restart, dan file database tidak memuat token atau kode asli", (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "progres-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const file = path.join(folder, "baru", "progres.db");
  const before = new ProgressStore(file);
  const { id, token } = before.createGuest();
  before.award(id, "kasus", 100);
  before.buy(id, "egg");
  before.wear(id, wearing("egg"));
  before.award(id, "kasus-2", 100);
  const code = before.createRecoveryCode(id);
  before.close();

  const bytes = fs.readFileSync(file);
  for (const secret of [token, code, code.replaceAll("-", "")]) {
    assert.equal(bytes.includes(secret), false);
  }
  const after = open(t, file);
  assert.equal(after.find(token).id, id);
  const progress = after.progress(id);
  assert.deepEqual([progress.points, progress.owned, progress.character.accessory], [100, ["egg"], "egg"]);
  after.close();
});

test("satu pertandingan memberi poin paling banyak sekali per pemain", (t) => {
  const store = open(t);
  const [a, b] = [store.createGuest().id, store.createGuest().id];
  assert.equal(store.award(a, "kasus-1", 100), true);
  assert.equal(store.award(a, "kasus-1", 100), false);
  assert.equal(store.award(b, "kasus-1", 100), true);
  assert.equal(store.award(a, "kasus-2", 100), true);
  assert.deepEqual([store.progress(a).points, store.progress(b).points], [200, 100]);
});

test("membeli kosmetik memotong poin sekali, dan ditolak kalau poinnya kurang", (t) => {
  const store = open(t);
  const { id } = store.createGuest();
  store.award(id, "kasus-1", 100);
  store.award(id, "kasus-2", 50);
  assert.match(store.buy(id, "tape").error, /belum cukup/);
  assert.match(store.buy(id, "emas").error, /tidak ada/);
  assert.match(store.buy(id, "none").error, /sudah terbuka/);
  assert.deepEqual(store.progress(id).owned, []);
  assert.equal(store.progress(id).points, 150);

  assert.deepEqual(store.buy(id, "egg"), { ok: true });
  assert.match(store.buy(id, "egg").error, /sudah terbuka/);
  assert.equal(store.progress(id).points, 50);
  assert.deepEqual(store.progress(id).owned, ["egg"]);
});

test("pembelian yang gagal di tengah jalan tidak memotong poin", (t) => {
  const store = open(t);
  const { id } = store.createGuest();
  store.award(id, "kasus", 100);
  store.db.exec("CREATE TRIGGER rusak BEFORE INSERT ON kosmetik_pemain BEGIN SELECT RAISE(ABORT, 'gagal'); END");
  assert.throws(() => store.buy(id, "egg"), /gagal/);
  assert.equal(store.progress(id).points, 100);
});

test("kostum yang belum terbuka atau tidak sah ditolak", (t) => {
  const store = open(t);
  const { id } = store.createGuest();
  assert.match(store.wear(id, wearing("duck")).error, /belum terbuka/);
  assert.match(store.wear(id, wearing("emas")).error, /tidak valid/);
  assert.match(store.wear(id, { ...wearing("none"), role: "impostor" }).error, /tidak valid/);
  assert.match(store.wear(id, null).error, /tidak valid/);
  assert.deepEqual(store.wear(id, { color: "ocean", eyes: "line", accessory: "none" }), { ok: true });
  assert.equal(store.progress(id).character.color, "ocean");
});

test("kode pemulihan menukar token, lalu token lama dan kode itu tidak berlaku", (t) => {
  const store = open(t);
  const { id, token } = store.createGuest();
  store.award(id, "kasus", 100);
  const old = store.createRecoveryCode(id);
  const code = store.createRecoveryCode(id);
  assert.match(code, /^([A-HJ-NP-Z2-9]{5}-){3}[A-HJ-NP-Z2-9]{5}$/);
  assert.ok(store.recover(old).error);
  for (const wrong of [undefined, null, {}, "", "salah", "A".repeat(20)]) {
    assert.match(store.recover(wrong).error, /salah atau sudah dipakai/);
  }

  const restored = store.recover(` ${code.toLowerCase()} `);
  assert.equal(restored.id, id);
  assert.equal(store.find(restored.token).id, id);
  assert.equal(store.find(token), null);
  assert.ok(store.recover(code).error);
  assert.deepEqual([store.progress(id).points, store.progress(id).hasRecoveryCode], [100, false]);
});
