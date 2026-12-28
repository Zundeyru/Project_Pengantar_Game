const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ProgressStore = require("../server/progress/ProgressStore");
const { checkDatabase, listBackups, makeBackup, restoreBackup } = require("../server/progress/backup");

function makeFolder(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "backup-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));
  return folder;
}

test("backup dibuat saat database dipakai, bisa dipulihkan, dan database lama tidak hilang", (t) => {
  const folder = makeFolder(t);
  const dbPath = path.join(folder, "progres.db");
  const settings = { folder: path.join(folder, "backup"), keep: 3 };
  let store = new ProgressStore(dbPath);
  const { id, token } = store.createGuest();
  store.award(id, "kasus-1", 100);
  store.buy(id, "egg");
  store.award(id, "kasus-2", 100);
  const code = store.createRecoveryCode(id);
  const backup = makeBackup(store, settings);
  store.award(id, "kasus-3", 100); // setelah backup, jadi hilang saat dipulihkan
  store.close();

  const { players, previous } = restoreBackup(backup, dbPath);
  assert.equal(players, 1);
  store = new ProgressStore(dbPath);
  assert.equal(store.find(token).id, id);
  assert.deepEqual([store.progress(id).points, store.progress(id).owned], [100, ["egg"]]);
  assert.equal(store.award(id, "kasus-2", 100), false); // riwayatnya ikut pulih
  assert.equal(store.recover(code).id, id);
  store.close();
  const old = new ProgressStore(previous);
  assert.equal(old.progress(id).points, 200);
  old.close();
});

test("backup lama dibuang sesuai batas, file lain dibiarkan, dan file rusak ditolak", (t) => {
  const folder = makeFolder(t);
  const store = new ProgressStore(":memory:");
  store.createGuest();
  fs.writeFileSync(path.join(folder, "catatan.db"), "milik orang lain");
  const files = [1, 2, 3, 4].map((day) => makeBackup(store, { folder, keep: 2 }, new Date(Date.UTC(2026, 0, day))));
  store.close();
  assert.deepEqual(listBackups(folder), files.slice(2));
  assert.equal(fs.existsSync(path.join(folder, "catatan.db")), true);

  const dbPath = path.join(folder, "utama.db");
  fs.copyFileSync(files[3], dbPath);
  assert.throws(() => restoreBackup(path.join(folder, "catatan.db"), dbPath));
  assert.equal(checkDatabase(dbPath).players, 1);
});

test("server sungguhan membuat backup saat mulai, dan alat pemulihan mengembalikannya", async (t) => {
  const folder = makeFolder(t);
  const dbPath = path.join(folder, "progres.db");
  const env = { ...process.env, NODE_ENV: "", DB_PATH: dbPath, BACKUP_DIR: path.join(folder, "backup"), PORT: "0" };
  const seed = new ProgressStore(dbPath);
  const { token } = seed.createGuest();
  seed.close();

  const server = spawn(process.execPath, ["server/index.js"], { cwd: path.join(__dirname, ".."), env });
  let output = "";
  await new Promise((resolve, reject) => {
    server.stderr.on("data", (part) => reject(new Error(String(part))));
    server.stdout.on("data", (part) => {
      output += part;
      if (output.includes("berjalan")) resolve();
    });
  });
  const exited = new Promise((resolve) => { server.once("exit", resolve); });
  server.kill();
  await exited;
  assert.match(output, /Backup progres: progres-/);

  fs.rmSync(dbPath);
  const result = execFileSync(process.execPath, ["tools/pulihkan-backup.js", "terbaru"], {
    cwd: path.join(__dirname, ".."), env, encoding: "utf8"
  });
  assert.match(result, /1 akun/);
  const store = new ProgressStore(dbPath);
  assert.ok(store.find(token));
  store.close();
});

test("server menolak menyala di produksi tanpa PUBLIC_ORIGIN https", () => {
  for (const PUBLIC_ORIGIN of ["", "http://game.test", "https://game.test/sub"]) {
    assert.throws(() => execFileSync(process.execPath, ["server/index.js"], {
      cwd: path.join(__dirname, ".."), env: { ...process.env, NODE_ENV: "production", PUBLIC_ORIGIN, DB_PATH: ":memory:" }, stdio: "pipe"
    }), /PUBLIC_ORIGIN wajib/);
  }
});
