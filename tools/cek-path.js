// Mengecek aset: setiap path di file JSON harus ada (huruf besar/kecil harus persis),
// nama file di assets/ harus kebab-case, dan file map tidak boleh ada yang tidak dipakai.
// Jalankan: node tools/cek-path.js
const fs = require("fs");
const path = require("path");

const AKAR = path.join(__dirname, "..");
const ASET = path.join(AKAR, "assets");
const masalah = [];

function daftar(folder, awalan = "") {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? daftar(path.join(folder, e.name), awalan + e.name + "/") : [awalan + e.name]
  );
}

function kumpulkanPath(nilai, hasil = []) {
  if (Array.isArray(nilai)) nilai.forEach((v) => kumpulkanPath(v, hasil));
  else if (nilai && typeof nilai === "object") {
    if (typeof nilai.file === "string") hasil.push(nilai.file);
    Object.values(nilai).forEach((v) => kumpulkanPath(v, hasil));
  }
  return hasil;
}

const fileAset = new Set(daftar(ASET));
const baca = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
let jumlah = 0;

// 1. Path di assets/data
const layerMap = baca(path.join(ASET, "data/layer-map.json"));
const manifest = baca(path.join(ASET, "data/manifest.json"));
for (const [nama, data] of Object.entries({ "layer-map.json": layerMap, "manifest.json": manifest })) {
  for (const p of kumpulkanPath(data)) {
    jumlah++;
    if (!fileAset.has(p)) masalah.push(`${nama}: ${p} tidak ada`);
  }
}

// 2. NPC di layer-map harus punya tiga gambarnya
for (const [id, map] of Object.entries(layerMap.map)) {
  for (const suasana of ["siang", "malam"]) {
    for (const benda of map[suasana].flatMap((l) => l.benda)) {
      if (!benda.npc) continue;
      for (const gambar of ["diam", "animasi-diam", "animasi-jalan"]) {
        jumlah++;
        const p = `karakter/npc/${benda.npc}/${gambar}.webp`;
        if (!fileAset.has(p)) masalah.push(`${id} ${suasana}: ${p} tidak ada`);
      }
    }
  }
}

// 3. Tujuan pintu di data-map harus map yang ada
for (const m of baca(path.join(ASET, "data/data-map.json")).map) {
  if (!layerMap.map[m.id]) masalah.push(`data-map: map ${m.id} tidak ada di layer-map`);
  for (const p of m.pintu || []) if (!layerMap.map[p.ke]) masalah.push(`data-map: pintu ${m.id} ke ${p.ke} tidak ada`);
}

// 4. Susunan satuan di referensi (path relatif terhadap foldernya)
const satuan = path.join(AKAR, "referensi/map-satuan");
if (fs.existsSync(satuan)) {
  const semua = new Set(daftar(path.join(AKAR, "referensi")).map((f) => "referensi/" + f));
  fileAset.forEach((f) => semua.add("assets/" + f));
  for (const f of ["susunan-map-siang.json", "susunan-map-malam.json"]) {
    for (const p of kumpulkanPath(baca(path.join(satuan, f)))) {
      jumlah++;
      if (!semua.has(path.posix.join("referensi/map-satuan", p))) masalah.push(`${f}: ${p} tidak ada`);
    }
  }
}

// 5. Suara yang dipakai public/js/audio.js harus punya versi .ogg dan .mp3
const kodeSuara = fs.readFileSync(path.join(AKAR, "public/js/audio.js"), "utf8");
const suaraDipakai = new Set([...kodeSuara.matchAll(/"(sfx\/[^"]+)"/g)].map(([, f]) => `audio/${f}`));
const suaraAda = new Set([...fileAset].filter((f) => f.startsWith("audio/")).map((f) => f.replace(/\.\w+$/, "")));
for (const f of new Set([...suaraDipakai, ...suaraAda])) {
  for (const akhiran of [".ogg", ".mp3"]) {
    jumlah++;
    if (!fileAset.has(f + akhiran)) masalah.push(`suara: ${f + akhiran} tidak ada`);
  }
}

// 6. Penamaan dan file map yang tidak dipakai
const dipakai = new Set(kumpulkanPath(layerMap));
for (const f of fileAset) {
  if (f !== "ui/font/LICENSE" && !/^[a-z0-9/.-]+$/.test(f)) masalah.push(`nama tidak kebab-case: ${f}`);
  if (/^map\/.*\.webp$/.test(f) && !dipakai.has(f)) masalah.push(`tidak dipakai layer-map: ${f}`);
}

if (masalah.length) {
  console.error(masalah.join("\n"));
  console.error(`\n${masalah.length} masalah dari ${jumlah} path.`);
  process.exit(1);
}
console.log(`Aman: ${jumlah} path diperiksa, ${fileAset.size} file aset.`);
