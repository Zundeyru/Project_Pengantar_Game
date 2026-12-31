require("./env");
const config = require("./config");
const { createApp } = require("./app");
const ProgressStore = require("./progress/ProgressStore");
const { scheduleBackups } = require("./progress/backup");

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (config.production && !/^https:\/\/[^/]+$/.test(config.publicOrigin)) {
  stop("PUBLIC_ORIGIN wajib diisi di produksi, contoh: https://game.example.com (tanpa garis miring di akhir).");
}

// Alamat lengkap saja, jadi "*" dan "null" (iframe tanpa allow-same-origin) tidak pernah lolos.
const badOrigin = config.allowedOrigins.find((origin) =>
  !/^https?:\/\/[^*]+$/.test(origin) || !URL.canParse(origin) || new URL(origin).origin !== origin);
if (badOrigin) {
  stop(`ALLOWED_ORIGINS berisi "${badOrigin}". Isi dengan alamat lengkap dipisah koma, contoh: https://situs-a.com,https://situs-b.com`);
}

let store;
try {
  store = new ProgressStore(config.dbPath);
} catch (error) {
  stop(`Database progres tidak bisa dibuka (${config.dbPath}): ${error.message}`);
}
const stopBackups = scheduleBackups(store, config.backup);
const app = createApp({ config, store });

app.server.on("error", (error) => stop(error.code === "EADDRINUSE"
  ? `EADDRINUSE: port ${config.port} sedang dipakai program lain. Matikan server lama atau ganti PORT.`
  : `Server tidak bisa berjalan: ${error.message}`));
app.server.listen(config.port, () => {
  console.log(config.production
    ? `One of Us berjalan di port ${config.port} untuk ${config.publicOrigin}`
    : `Murder Mystery berjalan di http://localhost:${config.port}`);
});

// Hosting mengirim SIGTERM sebelum mengganti versi. Database ditutup dengan rapi.
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, async () => {
    stopBackups();
    await app.close();
    store.close();
    process.exit(0);
  });
}
