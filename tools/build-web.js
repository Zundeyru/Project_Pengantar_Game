// Membuat versi web statis: folder dist/ dan one-of-us-web.zip dengan index.html di akarnya.
//   npm run build:web                                     tanpa multiplayer
//   SERVER_URL=https://game.example.com npm run build:web dengan server multiplayer
//   (PowerShell: $env:SERVER_URL = "https://..."; npm run build:web)
// Musik diperkecil ke Opus 64 kbps memakai ffmpeg (FFMPEG=<path> atau yang ada di PATH). Hasilnya
// disimpan di node_modules/.cache, jadi ffmpeg hanya dibutuhkan saat musiknya berubah.
const { spawn, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const config = require("../server/config");
const { publicConfig } = require("../server/public-config");
const { createZip } = require("./zip");

const ROOT = path.join(__dirname, "..");
const ASSETS = path.join(ROOT, "assets");
const CACHE = path.join(ROOT, "node_modules", ".cache", "musik-web");
const MUSIC_RATE = "64k";
const MB = 1e6;
const MAX_SIZE = 95 * MB;
const TARGET_SIZE = 35 * MB;

// Map dan suasana yang bisa dibuka pemain. Pertandingan selalu malam; lobi hanya ada di Tes map.
const TUTORIAL_SCENES = [["taman", "siang"], ["kafe", "siang"], ["sidang", "siang"], ["taman", "malam"]];
const ONLY_TEST_MAP = ["lobi"];

const readText = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const readJson = (file) => JSON.parse(readText(file));
const listFiles = (folder) => fs.readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
  .sort();

// Hanya aset yang dirujuk kode atau data. Yang tidak ada di sini tidak masuk build.
function usedAssets() {
  const used = new Set(["ui/font/LICENSE", "ui/peta-kota/malam.webp", "data/data-map.json"]);
  // Path yang ditulis utuh di HTML, CSS, dan JS.
  for (const file of listFiles(path.join(ROOT, "public"))) {
    for (const [, name] of readText(`public/${file}`).matchAll(/(?:assets\/|\$\{ASSETS\})((?:[\w-]+\/)+[\w-]+\.\w+)/g)) {
      used.add(name);
    }
  }
  // Path yang disusun lewat kode.
  for (const [, name] of readText("public/js/audio.js").matchAll(/"(sfx\/[^"]+)"/g)) {
    used.add(`audio/${name}.ogg`);
  }
  listFiles(path.join(ASSETS, "audio/musik")).filter((name) => name.endsWith(".ogg"))
    .forEach((name) => used.add(`audio/musik/${name}`));
  listFiles(path.join(ASSETS, "karakter/aksesori")).forEach((name) => used.add(`karakter/aksesori/${name}`));
  listFiles(path.join(ASSETS, "karakter/npc")).filter((name) => /\/animasi-\w+\.webp$/.test(name))
    .forEach((name) => used.add(`karakter/npc/${name}`));
  for (const item of Object.values(readJson("assets/data/item.json")).flat()) {
    if (item?.ikon) {
      used.add(item.ikon).add(item.ikonBesar);
    }
  }
  const maps = readJson("assets/data/layer-map.json").map;
  const scenes = Object.keys(maps).filter((id) => !ONLY_TEST_MAP.includes(id)).map((id) => [id, "malam"]);
  for (const [id, mood] of [...scenes, ...TUTORIAL_SCENES]) {
    maps[id][mood].flatMap((layer) => layer.benda).forEach(({ file }) => file && used.add(file));
  }
  const missing = [...used].filter((name) => !fs.existsSync(path.join(ASSETS, name)));
  if (missing.length) {
    throw new Error(`Aset yang dirujuk tidak ada: ${missing.join(", ")}`);
  }
  return [...used].sort();
}

function findFfmpeg() {
  return [process.env.FFMPEG, "ffmpeg"].find((command) =>
    command && spawnSync(command, ["-version"], { stdio: "ignore" }).status === 0) || null;
}

function encode(ffmpeg, source, target) {
  const unfinished = `${target}.sementara`;
  return new Promise((resolve, reject) => {
    let log = "";
    const run = spawn(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", source, "-map_metadata", "-1",
      "-c:a", "libopus", "-b:a", MUSIC_RATE, "-vbr", "on", "-f", "ogg", unfinished], { stdio: ["ignore", "ignore", "pipe"] });
    run.stderr.on("data", (part) => { log += part; });
    run.on("error", reject);
    run.on("close", (code) => {
      if (code) {
        reject(new Error(`ffmpeg gagal untuk ${path.basename(source)}: ${log.trim()}`));
        return;
      }
      fs.renameSync(unfinished, target);
      resolve();
    });
  });
}

// Mengembalikan peta: nama aset musik -> file Opus 64 kbps.
async function smallMusic(names) {
  const result = new Map(names.map((name) => {
    const source = path.join(ASSETS, name);
    const digest = createHash("sha256").update(fs.readFileSync(source)).digest("hex").slice(0, 16);
    return [name, path.join(CACHE, `${path.basename(name, ".ogg")}-${MUSIC_RATE}-${digest}.ogg`)];
  }));
  const waiting = [...result].filter(([, file]) => !fs.existsSync(file));
  if (waiting.length) {
    const ffmpeg = findFfmpeg();
    if (!ffmpeg) {
      console.warn("PERINGATAN: ffmpeg tidak ditemukan, jadi musik memakai file asli (sekitar 110 kbps) dan zip lebih besar.");
      waiting.forEach(([name]) => result.set(name, path.join(ASSETS, name)));
      return result;
    }
    fs.mkdirSync(CACHE, { recursive: true });
    await Promise.all(waiting.map(([name, file]) => encode(ffmpeg, path.join(ASSETS, name), file)));
  }
  return result;
}

function cleanServerUrl(value) {
  const url = (value || "").trim().replace(/\/+$/, "");
  if (!url) {
    return "";
  }
  if (!/^https?:\/\//.test(url) || !URL.canParse(url) || new URL(url).origin !== url) {
    throw new Error(`SERVER_URL "${url}" tidak valid. Contoh: https://game.example.com`);
  }
  if (url.startsWith("http:") && !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
    console.warn("PERINGATAN: SERVER_URL memakai http. Halaman https tidak bisa menyambung ke sana.");
  }
  return url;
}

// Menghentikan build kalau isi yang rahasia atau tidak perlu ikut terbawa.
function checkContents(files) {
  const forbidden = files.map(({ name }) => name).filter((name) =>
    /(^|\/)(node_modules|server|docs|referensi|tests|tools)\/|\.env|\.db|\.map$|\.webm$|\.mp3$|\.png$|kasus.*\.json$/.test(name));
  if (forbidden.length) {
    throw new Error(`File ini tidak boleh ikut: ${forbidden.join(", ")}`);
  }
  const texts = files.filter(({ name }) => /\.(js|json|html|css)$/.test(name)).map(({ data }) => data.toString("utf8")).join("\n");
  for (const entry of readJson("server/data/kasus.json")) {
    const answers = [...entry.kronologi, ...Object.values(entry.akhir), entry.pesanImpostor];
    if (answers.some((answer) => texts.includes(answer))) {
      throw new Error(`Jawaban kasus "${entry.id}" ikut terbawa.`);
    }
  }
}

async function collectFiles({ serverUrl, encodeMusic }) {
  const add = (name, file) => ({ name, data: fs.readFileSync(file) });
  const names = usedAssets();
  const musicNames = names.filter((name) => name.startsWith("audio/musik/"));
  const music = encodeMusic ? await smallMusic(musicNames) : new Map();
  const info = {
    web: true, serverUrl,
    config: publicConfig({ ...config, testMode: false, allowBots: false })
  };
  const files = listFiles(path.join(ROOT, "public"))
    .filter((name) => name !== "js/build-info.js")
    .map((name) => add(name, path.join(ROOT, "public", name)));
  files.push({
    name: "js/build-info.js",
    data: Buffer.from(`// Dibuat oleh tools/build-web.js.\nexport const BUILD = ${JSON.stringify(info)};\n`)
  });
  const client = readText("node_modules/socket.io/client-dist/socket.io.min.js").replace(/\n\/\/# sourceMappingURL=.*\s*$/, "\n");
  files.push({ name: "socket.io/socket.io.js", data: Buffer.from(client) });
  files.push(...names.map((name) => add(`assets/${name}`, music.get(name) || path.join(ASSETS, name))));
  return files;
}

async function buildWeb({
  outDir = path.join(ROOT, "dist"), zipFile = path.join(ROOT, "one-of-us-web.zip"), serverUrl = "", encodeMusic = true
} = {}) {
  const files = await collectFiles({ serverUrl: cleanServerUrl(serverUrl), encodeMusic });
  checkContents(files);
  const { zip, sizes } = createZip(files);
  if (zip.length > MAX_SIZE) {
    throw new Error(`Zip ${(zip.length / MB).toFixed(1)} MB, melebihi batas ${MAX_SIZE / MB} MB.`);
  }
  fs.rmSync(outDir, { recursive: true, force: true, maxRetries: 5 });
  for (const { name, data } of files) {
    const target = path.join(outDir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
  }
  fs.writeFileSync(zipFile, zip);
  return { zipFile, zipSize: zip.length, sizes };
}

if (require.main === module) {
  buildWeb({ serverUrl: process.env.SERVER_URL }).then(({ zipFile, zipSize, sizes }) => {
    console.log(`${zipFile}\n${(zipSize / MB).toFixed(2)} MB, ${sizes.size} file${zipSize > TARGET_SIZE ? " (di atas target 35 MB)" : ""}`);
    console.log(`Server multiplayer: ${cleanServerUrl(process.env.SERVER_URL) || "tidak ada (SERVER_URL kosong)"}`);
    console.log("10 file terbesar:");
    for (const [name, size] of [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
      console.log(`  ${(size / MB).toFixed(2)} MB  ${name}`);
    }
  }).catch((error) => {
    console.error(`Build gagal: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { buildWeb };
