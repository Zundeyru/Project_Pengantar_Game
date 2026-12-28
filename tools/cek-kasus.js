// Mengecek docs/kasus-dan-item.json (sumber cerita), lalu membuat data game dari file itu.
// node tools/cek-kasus.js          hanya mengecek
// node tools/cek-kasus.js --tulis  mengecek, lalu menulis server/data/kasus.json dan assets/data/item.json
const fs = require("fs");
const path = require("path");

const AKAR = path.join(__dirname, "..");
const lokasi = (...bagian) => path.join(AKAR, ...bagian);
const baca = (...bagian) => JSON.parse(fs.readFileSync(lokasi(...bagian), "utf8"));

// Data kasus berisi jawaban, jadi disimpan di server/ dan tidak ikut disajikan seperti assets/.
function buatData(sumber) {
  return {
    "server/data/kasus.json": sumber.kasus,
    "assets/data/item.json": sumber.item
  };
}

function cekKasus() {
  const sumber = baca("docs", "kasus-dan-item.json");
  const { sifat, syarat, pengecoh } = baca("server", "data", "sifat-item.json");
  const peta = new Set(baca("assets", "data", "data-map.json").map.map((m) => m.id));
  const masalah = [];
  const cek = (benar, pesan) => { if (!benar) masalah.push(pesan); };

  const item = new Map(sumber.item.map((i) => [i.id, i]));
  const curiga = sumber.item.filter((i) => i.kategori === "mencurigakan");
  cek(item.size === 36 && curiga.length === 18, "Harus ada 36 item berbeda: 18 mencurigakan dan 18 aman");
  for (const i of sumber.item) {
    cek(i.nama === i.nama.trim() && /^[a-z0-9-]+$/.test(i.id), `item ${i.id}: id atau nama tidak rapi`);
    for (const kolom of ["ikon", "ikonBesar"]) {
      cek(i[kolom] && fs.existsSync(lokasi("assets", i[kolom])), `item ${i.id}: ${kolom} tidak ada`);
    }
  }
  for (const i of curiga) {
    cek(sifat[i.id], `item ${i.id}: belum punya sifat`);
    cek(Boolean(i.capSayap) === Boolean(sifat[i.id]?.includes("cap-sayap")), `item ${i.id}: cap sayap tidak cocok`);
  }

  for (const k of sumber.kasus) {
    const salah = (pesan) => masalah.push(`kasus ${k.id}: ${pesan}`);
    if (item.get(k.alat)?.kategori !== "mencurigakan") salah(`alat ${k.alat} bukan item mencurigakan`);
    if (!peta.has(k.tkp.map)) salah(`map TKP ${k.tkp.map} tidak ada`);
    if (k.sesi.length !== 3) salah("harus punya 3 sesi");
    for (const teks of [k.akhir.investigatorMenang, k.akhir.impostorMenang]) {
      if (!teks.includes("[nama]")) salah("teks akhir tidak memuat [nama]");
    }

    const dipakai = new Set();
    for (const [nomor, sesi] of k.sesi.entries()) {
      if (sesi.saksi.length !== 2) salah(`sesi ${nomor + 1} harus punya 2 saksi`);
      for (const saksi of sesi.saksi) {
        if (!peta.has(saksi.map)) salah(`map saksi ${saksi.nama} (${saksi.map}) tidak ada`);
        if (!fs.existsSync(lokasi("assets", "karakter", "npc", saksi.spriteNpc))) {
          salah(`gambar NPC ${saksi.spriteNpc} tidak ada`);
        }
        const tempat = `${saksi.map}/${saksi.spriteNpc}`;
        if (dipakai.has(tempat)) salah(`NPC ${saksi.spriteNpc} dipakai dua kali di ${saksi.map}`);
        dipakai.add(tempat);
      }
    }

    // Setelah tiga catatan, harus tersisa tepat satu item: alatnya.
    const lolos = (jumlah) => curiga
      .filter((i) => syarat[k.id].slice(0, jumlah).every((s) => sifat[i.id].includes(s)))
      .map((i) => i.id);
    if (syarat[k.id].length !== 3) salah("harus punya 3 syarat");
    if (lolos(3).join() !== k.alat) salah(`tiga catatan menghasilkan ${lolos(3).join(", ") || "tidak ada"}`);
    const palsu = pengecoh[k.id];
    if (!lolos(1).includes(palsu)) salah(`pengecoh ${palsu} sudah gugur di sesi 1`);
    if (lolos(3).includes(palsu)) salah(`pengecoh ${palsu} tidak gugur`);
    if (!k.pengecoh.toLowerCase().includes(item.get(palsu).nama.toLowerCase())) salah("teks pengecoh menyebut item lain");
    console.log(`${k.id}: ${curiga.length} -> ${[1, 2, 3].map((n) => lolos(n).length).join(" -> ")} (${k.alat})`);
  }

  // Warga: tiap gambar NPC punya bahan obrolan, dan namanya tidak sama dengan nama di kasus.
  const { warga, jebakan } = baca("server", "data", "warga.json");
  const teksKasus = JSON.stringify(sumber.kasus);
  for (const id of fs.readdirSync(lokasi("assets", "karakter", "npc")).filter((nama) => nama !== "koordinator-kasus")) {
    const isi = warga[id];
    cek(isi?.nama.length >= 2 && isi.peran.length && isi.cerita.length >= 3, `warga ${id}: butuh minimal 2 nama, 1 peran, dan 3 cerita`);
    for (const nama of isi?.nama || []) {
      cek(!new RegExp(`\\b${nama.replace(".", "\\.")}\\b`).test(teksKasus), `warga ${id}: nama ${nama} sudah dipakai di kasus`);
    }
  }
  const semuaSifat = new Set(Object.values(sifat).flat());
  Object.keys(jebakan).forEach((s) => cek(semuaSifat.has(s), `jebakan ${s}: sifat tidak dikenal`));
  return { sumber, masalah };
}

function utama() {
  const { sumber, masalah } = cekKasus();
  for (const [file, isi] of Object.entries(buatData(sumber))) {
    const teks = JSON.stringify(isi, null, 1) + "\n";
    if (process.argv.includes("--tulis") && !masalah.length) {
      fs.writeFileSync(lokasi(file), teks);
    } else if (!fs.existsSync(lokasi(file)) ||
      JSON.stringify(baca(file)) !== JSON.stringify(isi)) {
      masalah.push(`${file} belum sama dengan sumbernya. Jalankan: node tools/cek-kasus.js --tulis`);
    }
  }
  if (masalah.length) {
    console.error(masalah.join("\n"));
    process.exit(1);
  }
  console.log("Aman: data kasus dan item sesuai aturan.");
}

utama();
