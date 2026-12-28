// Memulihkan database progres dari backup. Matikan servernya dulu.
//   node tools/pulihkan-backup.js            menampilkan daftar backup
//   node tools/pulihkan-backup.js terbaru    memulihkan backup paling baru
//   node tools/pulihkan-backup.js <file>     memulihkan backup tertentu
require("../server/env");
const path = require("node:path");
const config = require("../server/config");
const { checkDatabase, listBackups, restoreBackup } = require("../server/progress/backup");

const backups = listBackups(config.backup.folder);
const [choice] = process.argv.slice(2);

if (!choice) {
  console.log(backups.length ? "Backup yang tersedia:" : `Belum ada backup di ${config.backup.folder}`);
  for (const file of backups) {
    console.log(`  ${path.basename(file)}  (${checkDatabase(file).players} akun)`);
  }
} else {
  const file = choice === "terbaru" ? backups.at(-1)
    : backups.find((entry) => path.basename(entry) === choice) || path.resolve(choice);
  if (!file) {
    console.error("Belum ada backup.");
    process.exit(1);
  }
  const { players, previous } = restoreBackup(file, config.dbPath);
  console.log(`Pulih dari ${path.basename(file)}: ${players} akun.`);
  if (previous) {
    console.log(`Database sebelumnya disimpan di ${previous}`);
  }
}
