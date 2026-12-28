// Salinan otomatis database progres. VACUUM INTO menghasilkan salinan utuh walaupun server sedang dipakai.
const fs = require("node:fs");
const path = require("node:path");

const PATTERN = /^progres-\d{8}-\d{9}\.db$/;

const listBackups = (folder) => (fs.existsSync(folder)
  ? fs.readdirSync(folder).filter((name) => PATTERN.test(name)).sort().map((name) => path.join(folder, name))
  : []);

// Membuka file sebagai database dan memastikan isinya utuh.
function checkDatabase(file) {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const [row] = db.prepare("PRAGMA integrity_check").all();
    if (row.integrity_check !== "ok") {
      throw new Error(`File database rusak: ${row.integrity_check}`);
    }
    return { players: db.prepare("SELECT COUNT(*) AS jumlah FROM pemain").get().jumlah };
  } finally {
    db.close();
  }
}

function makeBackup(store, { folder, keep }, now = new Date()) {
  fs.mkdirSync(folder, { recursive: true });
  const stamp = now.toISOString().replace(/[-:.Z]/g, "").replace("T", "-");
  const file = path.join(folder, `progres-${stamp}.db`);
  const unfinished = `${file}.sementara`;
  fs.rmSync(unfinished, { force: true });
  store.db.prepare("VACUUM INTO ?").run(unfinished);
  checkDatabase(unfinished);
  fs.renameSync(unfinished, file);
  // Hanya salinan buatan modul ini yang dihapus, dan hanya setelah salinan baru terbukti utuh.
  listBackups(folder).slice(0, -keep).forEach((old) => fs.rmSync(old));
  return file;
}

function scheduleBackups(store, settings) {
  const run = () => {
    try {
      console.log(`Backup progres: ${path.basename(makeBackup(store, settings))}`);
    } catch (error) {
      console.error("Backup progres gagal:", error.message);
    }
  };
  run();
  const timer = setInterval(run, settings.hours * 60 * 60 * 1000);
  timer.unref();
  return () => clearInterval(timer);
}

// Mengganti database dengan salinan. Database sekarang disimpan dulu di sebelahnya.
// Server harus dimatikan sebelum ini dijalankan.
function restoreBackup(backupFile, dbPath, now = new Date()) {
  const { players } = checkDatabase(backupFile);
  const incoming = `${dbPath}.masuk`;
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.copyFileSync(backupFile, incoming);
  let previous = null;
  if (fs.existsSync(dbPath)) {
    previous = `${dbPath}.sebelum-pulih-${now.getTime()}`;
    fs.renameSync(dbPath, previous);
    // Jurnal yang tertinggal milik database lama, jadi ikut dipindah bersamanya.
    if (fs.existsSync(`${dbPath}-journal`)) {
      fs.renameSync(`${dbPath}-journal`, `${previous}-journal`);
    }
  }
  fs.renameSync(incoming, dbPath);
  return { players, previous };
}

module.exports = { checkDatabase, listBackups, makeBackup, restoreBackup, scheduleBackups };
