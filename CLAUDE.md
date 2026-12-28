# One of Us — Konteks Proyek

Game web 2D bergenre murder mystery / social deduction. Proyek kelompok UMM Informatika.

Sumber kebenaran:
- `docs/GDD.pdf` — Game Design Document terbaru (Progres 7, sampai bagian 8 Levels).
- `assets/` — semua aset yang dimuat game (lihat **Struktur aset**).
- `referensi/` — mockup layar, konsep, dan sumber PNG satuan. **Jangan dimuat game.**
- `docs/kasus-dan-item.json` — **acuan utama** cerita, 36 item, dan alur pertandingan. Kalau GDD bertentangan, ikuti JSON ini.
- `CARA-MENJALANKAN.md` — panduan menjalankan game. `node_modules/` sengaja ikut di-push; setelah menambah paket, folder itu ikut di-commit.
- `docs/audit-aset.md`, `docs/layer-map.md` — catatan audit aset dan layer.
- File ini — ringkasan keputusan desain. Kalau GDD dan UI bertentangan, lihat bagian **"Bentrok yang belum diputuskan"** di bawah dan tanyakan ke user sebelum memilih.

## Tim
- Muhammad Iqbal Habibi (202410370110231)
- Chraitong Pranadipa Mardjun (202410370110226)
- Maulvinazir Achmad Indraraia (202410370110254)
- Azril Maulana Azhar (202410370110264)
- Vio Yuniar Nurdiansyah (202410370110224)

## Struktur aset
```
assets/
  ui/                       logo, tombol, papan-menu, ikon, ikon-putih, panel, kendali, latar, font
  map/<id-map>/siang|malam/ utama, depan-<benda>, cahaya (hanya malam), dan latar milik map itu
  map/bersama/siang|malam/  latar yang dipakai beberapa map, latar-dekat (dekat-*), garis-polisi
  map/peta-samping.js       penggambar map prosedural (sumber gambar, tidak perlu dimuat game)
  item/mencurigakan|aman/   36 item, <id>-256.webp (inventaris) dan <id>-512.webp (periksa)
  karakter/pemain/          karakter-pemain.webp, animasi webm, karakter.js
  karakter/aksesori/        1024x1024, satu titik jangkar dengan karakter-pemain.webp
  karakter/npc/<nama>/      diam, animasi-diam, animasi-jalan (satu versi untuk siang dan malam)
  data/                     data-map.json, layer-map.json, item.json, manifest.json
referensi/
  ui-layar/  konsep-karakter/  map-satuan/ (PNG asli + susunan-map-siang|malam.json)  peta-kota/ (PNG asli)
tools/
  cek-path.js  cek-kasus.js  server-uji.js  uji-paralaks.html  uji-multiplayer.html
server/data/
  kasus.json (jawaban kasus, rahasia)  sifat-item.json (sifat item dan syarat tiap sesi)
```
- **Penamaan**: huruf kecil, kata dipisah tanda hubung, tanpa spasi atau tanda kurung.
- Gambar game memakai **WebP**. Path di `assets/data/` relatif terhadap `assets/`.
- `manifest.json` mendaftar file dan ukuran per map dan suasana. Muat hanya map yang sedang dipakai.
- `assets/ui/latar/karakter-menu.webp` (6 kotak 180×250) dipotong dari `latar-menu-utama.webp`; menu memakai itu + `latar-menu-tanpa-karakter.webp`.
- **Hemat jaringan**: animasi menu dibuat dengan CSS, bukan video/GIF. Server mengompresi teks dan menyimpan gambar di cache browser sehari (setelah mengganti gambar, tekan Ctrl+F5).
- Setelah mengubah aset atau JSON, jalankan `node tools/cek-path.js`. File baru juga perlu didaftarkan di `manifest.json`.
- **Data kasus**: ubah `docs/kasus-dan-item.json`, lalu jalankan `node tools/cek-kasus.js --tulis`. Skrip itu mengecek isinya dan membuat `server/data/kasus.json` dan `assets/data/item.json`. Kasus **tidak boleh** ditaruh di `assets/`, karena folder itu bisa dibuka lewat browser.
- `assets/ui/peta-kota/siang|malam.webp` dipakai menu teleport. Letak labelnya di `public/js/game/city-map.js`.
- Pratinjau di `assets/ui/pratinjau-map/<id>.webp` (480 px) dipakai denah Tes map. Buat ulang kalau gambar map berubah.
- Melihat map: mode **Tes map** di game, atau `node tools/server-uji.js`, lalu buka http://localhost:8123/tools/uji-paralaks.html.
- Server game menyajikan `public/` di `/` dan `assets/` di `/assets`. `referensi/` dan `tools/` tidak disajikan.

## Konsep inti
- Berbasis browser. Tombol **Main** membuka pilihan **Tutorial** (satu pemain) dan **Multiplayer**. Mode offline/kasus solo tidak dibuat; kekurangan orang diisi **rekan bot** di room.
- Online: **tepat 6 pemain** untuk mulai (rekan bot dihitung), bergabung dengan **kode room 5 karakter** (contoh `KF7QX`). Pembuat room = host lobi (ikon mahkota), bisa mengubah aturan room.
- Peran dibagi acak & privat **per pertandingan**: **1 Impostor**, sisanya **Investigator**.
- **Koordinator Kasus NSIU (Host)** = NPC yang dijalankan sistem, di luar 6 slot, tidak bisa dieliminasi, tidak ikut voting. Berkacamata merah, kumis, jas, lencana NSIU.
- Cerita: tim NSIU (National Special Investigation Unit) menyelidiki pembunuhan di kota kecil; salah satu anggota tim adalah penyusup (Impostor). Motif Impostor sengaja misteri.

## Aturan
Sumbernya bagian `aturan` di `docs/kasus-dan-item.json`. Angkanya di `server/config.js` (`match`).
- Satu pertandingan = **1 kasus acak** dari 5 kasus, **maksimal 3 sesi**. Tidak ada ronde kelipatan 3.
- Tiap pemain membawa **6 barang: 3 mencurigakan + 3 aman**. Ke-36 item terbagi habis. Alat kejahatan selalu di tas Impostor, dan barang yang masih cocok setelah sesi 2 ditaruh di tas lain.
- Pembukaan (sekali): peran → berkumpul di Gedung Kantor → adegan pembuka → pengarahan Koordinator.
- Tiap sesi: **Eksplorasi** (45/60/90 dtk, default 60) → **Buka tas** (15 dtk, suara terbanyak, seri diundi) → **Diskusi** (50/60/90 dtk, default 50, di map `sidang`) → **Voting** (25 dtk).
- Eksplorasi: 1 objek TKP + 2 saksi khusus sesi itu. Setelah dua temuan, kesimpulan sesi masuk ke buku catatan.
- Voting: tersingkir jika **> 50% suara pemain hidup**. Bisa dilewati. Seri = tidak ada yang tersingkir. **Voting rahasia** menyembunyikan pilihan sampai kasus selesai.
- Kalau yang tersingkir **bukan** Impostor, Impostor mendapat **satu** kesempatan eliminasi (**Q**) di eksplorasi berikutnya. Syarat: jarak ≤ 1,2 m (200 satuan) dan tidak ada Investigator hidup lain dalam 1280 satuan di map itu. Setelahnya kaku 1,5 dtk. Tidak dipakai = hangus.
- Tiga barang mencurigakan milik pemain yang gugur langsung terbuka untuk semua.
- Menang:
  - Investigator: Impostor tersingkir lewat voting, atau Impostor keluar.
  - Impostor: tinggal 1 Investigator, atau lolos dari voting sesi 3.
- Pemenang mendapat 100 poin (disimpan di browser, `public/js/points.js`).
- Pemain tersingkir → **penonton**: tak terlihat orang lain, bisa berkeliling, tidak bisa memeriksa/memilih, obrolannya terpisah.
- Koneksi putus: slot disimpan 30 detik. Lewat itu dianggap tersingkir.

## Keandalan informasi
- Petunjuk Host & objek TKP: **selalu benar**.
- Keterangan NPC saksi: **benar tapi sebagian**.
- Pernyataan pemain: bisa benar atau bohong.

## Kontrol (sesuai layar "Cara bermain" di UI)
| Tombol | Aksi |
|---|---|
| **A / D** atau panah kiri/kanan | Bergerak **hanya ke kiri dan kanan** (game tampak samping). W/S tidak dipakai untuk gerak |
| E | Periksa benda, bicara dengan saksi, buka pintu, interaksi di room (mis. cermin → Ganti aksesori). Hanya dalam jarak tertentu; muncul penanda tombol |
| 1–6 | Pegang/tampilkan salah satu barang ke pemain di dekat, atau simpan lagi |
| Tab | Buku catatan / Detective Notebook (pengarahan Host, keterangan NPC, temuan TKP, daftar barang) |
| Enter / T | Kirim obrolan |
| Q | Eliminasi, khusus Impostor |
| Klik mouse | Voting / UI |

- Chat saat eksplorasi = **proximity chat** (balon teks, radius ~5 m).
- Objek TKP statis; pemain melakukan *Inspect*, hasil otomatis tercatat di Notebook.

## Teknis
- **Game 2D tampak samping (side-view).** Pemain hanya bergerak di sumbu X (kiri-kanan) di atas satu garis lantai. Tidak ada lompat, tidak ada gravitasi, tidak ada inersia (kecepatan langsung 0 saat tombol dilepas).
- Kamera mengikuti pemain secara horizontal; latar memakai **paralaks** (lihat Sistem peta).
- Ruang di balik tembok/ruangan lain tidak terlihat karena tiap ruangan adalah map terpisah. Fog-of-war raycast top-down dari GDD 4.3 **tidak dipakai**.
- Realtime WebSocket, server authoritative. `server/game/Match.js` = mesin tahap; `snapshot(player)` di sana adalah **satu-satunya** jalan data pertandingan ke browser. Jangan menambah alat, kronologi, tas tertutup, atau sesi berikutnya ke situ sebelum tahap `end` (dijaga `tests/game.test.js`).
- Event: `match:state` (keadaan lengkap per pemain), `match:people` (posisi orang di map yang sama, 10×/dtk), `match:chat`, dan `match:act` untuk semua aksi.
- Layar pertandingan: `public/js/screens/game.js` + `public/css/game.css`.
- **Mode uji**: jalankan server dengan `MODE_UJI=1`, buka `/uji` (6 klien sekaligus atau 1 klien + 5 bot, pilih kasus, Impostor, dan kecepatan).
- Kosmetik murni kosmetik (tidak membocorkan peran). **Poin** (Reputation Points) dari kemenangan untuk membuka kosmetik terkunci.

## UI (folder `assets/ui/`)
- Resolusi desain **1920 × 1080**. Semua elemen WebP transparan di ukuran aslinya.
- Font: **Lilita One** (judul & tombol), **Rubik 500/700** (teks). Lisensi OFL, ada di `assets/ui/font/`.
- Warna: garis `#2B2233`, kuning `#F7CB45`, merah `#E8604A`, toska `#3FB3A6`, kertas `#FBF7F0`, malam `#2A2548`.
- Tombol "kosong" tanpa teks → teks diisi lewat kode. Status tombol: normal, sorot, tekan, mati.
- Folder elemen: `logo/`, `tombol/`, `papan-menu/`, `ikon/`, `ikon-putih/`, `panel/`, `kendali/` (saklar, slider, slot, label nama), `latar/` (latar tanpa tombol).

### Alur layar (lihat `referensi/ui-layar/00-alur-layar.png`)
| No | Layar | Isi / navigasi |
|---|---|---|
| 01 | Menu utama | Logo, papan: Main, **Kustomisasi** (dulu "Ganti aksesori"), Cara bermain, Pengaturan. Pojok kanan atas: nama + poin |
| 02 | Buat nama (pertama kali) | Popup "Kartu anggota NSIU", input nama, Simpan nama |
| 03 | Pilih mode | **Tutorial** / **Multiplayer** / **Tes map** (alat uji 17 map, `screens/testmap.js`) (tulisan Offline/Online di gambar latar ditutup papan dari kode) |
| 04 | Main offline | **Tidak dipakai**; tutorial langsung mulai dari 03 |
| 05 | Main online | Gabung ke room teman (input kode 5 kotak, Gabung) atau Buat room |
| 06 | Popup kode salah | "Room tidak ditemukan", Ketik ulang kode |
| 07 | Room, menunggu | Ruang tunggu yang bisa dijelajahi: kode room + Salin, "x dari 6", pengaturan, keluar; slot "Menunggu pemain"; tombol Aturan room, Obrolan; status "Menunggu N pemain lagi" |
| 08 | Room, siap mulai | Sama, tombol **Mulai kasus** aktif (host) |
| 09 | Obrolan room | Panel chat di kanan |
| 10 | Aturan room | Waktu investigasi 45/60/90, waktu diskusi 60/90, voting rahasia; Batal / Simpan aturan |
| 11 | Keluar room | Konfirmasi; kalau pembuat keluar, room ditutup untuk semua |
| 12 | **Kustomisasi** | Dua tab: **Badan** (ekspresi, warna) dan **Aksesori** (kartu bergambar: tanpa aksesori + 5 gambar di `assets/karakter/aksesori/`). Belum ada: tampak samping/belakang, baju, kacamata, item terkunci poin |
| 13 | Ganti warna | Masuk ke tab Badan di layar 12 |
| 14 | Pengaturan | Volume utama, musik, efek suara; Mode buta warna; Layar penuh |
| 15 | Cara bermain | Penjelasan peran, jalannya permainan (5 langkah), daftar kontrol |

| 16 | **Pertandingan** | Peran + isi tas, HUD (sesi, tahap, waktu, daftar petunjuk, 6 barang), buku catatan (Tab), periksa barang, dialog saksi dan Koordinator, peta kota, buka tas, diskusi, voting, hasil, penonton, akhir kasus |

UI yang **belum ada**: pengaturan suara (14), popup "Kartu anggota NSIU" (02), obrolan di ruang tunggu (09), item kosmetik terkunci poin.

## Visual
- Karakter **berbentuk kotak** (bukan blocky/pixel), lucu & ekspresif — kontras dengan tema pembunuhan.
- Kota: awalnya cerah (abu beton, merah bata, hijau taman, lampu toko hangat); setelah pembunuhan makin gelap & dingin dari ronde ke ronde.

## Sistem peta (tampak samping)
- **17 map**: 15 map permainan + `lobi` (Lobi NSIU, ruang tunggu) + `sidang` (Ruang sidang, diskusi & voting). Ruang sidang **adalah map**, bukan hanya panel.
- Semua map tinggi **1080 px**, lebarnya berbeda (3000–4740 px). `garisLantai` = 880 (kaki benda), `garisKaki` = 920 (kaki karakter).
- Tiap area kota punya pasangan **dalam** dan **jalan depan**, dihubungkan **pintu** (berdiri di pintu + E). Contoh: `kafe-depan` ↔ `kafe`, `kafe` ↔ `gang` lewat pintu dapur.
- Menyentuh **batas kiri/kanan** map (`batas`) membuka **menu teleport** ke area lain (kecuali `lobi` dan `sidang`).
- Setiap map di `data-map.json` punya: `muncul` (x spawn), `batas`, `pintu` (x + tujuan), `saksi` (nama + x), `petunjuk` (nama + x), `tkp` (nama + x).
- Dua suasana: **siang** dan **malam** (folder terpisah, susunan sama). Sesuai GDD, kota makin gelap setelah pembunuhan → pakai versi malam.
- Layer per map ada di `assets/data/layer-map.json`, urut dari belakang ke depan. Rinciannya di `docs/layer-map.md`.

| Urutan | Layer | Isi | Faktor geser |
|---|---|---|---|
| 0 | langit | langit, awan, matahari/bulan | 0,05 |
| 1 | latar-jauh | siluet kota jauh | 0,2 |
| 2 | latar-sedang | siluet kota/pohon lebih dekat (hanya luar ruangan) | 0,5 |
| 3 | utama | tembok, lantai, bangunan, pintu, perabot, kereta, pohon | 1,0 |
| 4 | karakter | NPC dan pemain | 1,0 |
| 5 | depan-objek | meja, konter, loket, garis polisi (`hanyaSaatTKP`) | 1,0 |
| 6 | latar-dekat | tiang lampu, semak, tanaman, koper | 1,3 |
| 7 | cahaya | pendar lampu, hanya malam, blend additive | 1,0 |

- `xLayar = benda.x - kameraX * faktor`. Lebar pandang paling besar **2560** (`lebarLayarMaks`); lebih dari itu beri bilah hitam.
- Benda `depan-objek` menutupi NPC **dan pemain**. Cara lama `terpotongDiBawahY` tidak dipakai lagi.
- `assets/karakter/pemain/karakter.js` menggambar karakter kotak (warna, mata, mulut, baju, topi, kacamata, arah, animasi diam/jalan) sebagai SVG.

| id map | Nama | Lebar | Pintu | Saksi | TKP contoh |
|---|---|---|---|---|---|
| taman | Taman Kota (spawn) | 4200 | – | Pejalan kaki | Dekat air mancur |
| pertokoan | Jalan Utama & Pertokoan | 4700 | – | Penjaga toko, Pedagang bunga, Penjaga toko buku, Pejalan kaki | Depan toko bunga |
| kafe-depan | Jalan depan kafe | 3300 | → kafe | Pejalan kaki | Meja luar kafe |
| kafe | Kafe | 3820 | → kafe-depan, → gang (dapur) | Pegawai kafe, Pengunjung | Dapur kafe |
| kantor-depan | Jalan depan gedung kantor | 3700 | → kantor | Satpam | Samping mobil |
| kantor | Gedung Kantor | 4400 | → kantor-depan | Resepsionis, **Koordinator Kasus** | Ruang arsip |
| apartemen-depan | Jalan depan apartemen | 3700 | → apartemen | Penghuni apartemen | Halaman apartemen |
| apartemen | Apartemen | 4200 | → apartemen-depan | Penghuni apartemen | Kamar 04 |
| gang | Gang Belakang | 3900 | → kafe (dapur) | Pemulung | Di antara kardus |
| rs-depan | Jalan depan rumah sakit | 3800 | → rs | Perawat | Samping ambulans |
| rs | Rumah Sakit | 4740 | → rs-depan | Perawat, Dokter | Ruang obat |
| polisi-depan | Jalan depan kantor polisi | 3700 | → polisi | Petugas polisi | Samping mobil patroli |
| polisi | Kantor Polisi | 4400 | → polisi-depan | Petugas polisi | Ruang interogasi |
| stasiun-depan | Jalan depan stasiun | 3600 | → stasiun | Penumpang | Depan gerbang |
| stasiun | Peron stasiun | 4400 | → stasiun-depan | Petugas stasiun, Penumpang | Peron |
| lobi | Lobi NSIU | 3000 | – | – | – |
| sidang | Ruang sidang | 3000 | – | – | – |

Titik petunjuk tiap map ada di `data-map.json` (mis. Taman: bangku taman, semak, tempat sampah).

## Karakter — `assets/karakter/`
- `pemain/` — `karakter-pemain.webp` (1024×1024), animasi `idle-*.webm` dan `jalan-*.webm` (putih dan pink), `karakter.js`.
- `aksesori/` — bohlam-ide, kucing-tidur, pelampung-bebek, pita-garis-polisi, telur-ceplok.
- `npc/<nama>/` — `diam.webp` (512×512), `animasi-diam.webp` dan `animasi-jalan.webp` (8 frame berjajar, tiap frame 512×512). Semua menghadap **kanan**; untuk kiri, balik horizontal. Tampil **440×440**.
- NPC bergerak kalau punya `jelajah: [kiri, kanan]` di `layer-map.json` (siang dan malam). Tanpa itu, NPC tetap di tempat: yang di balik konter dan Koordinator Kasus. NPC berhenti kalau pemain diam di dekatnya. Di tutorial dan tes map posisinya acak; di pertandingan rutenya dihitung dari waktu server, jadi sama di semua browser. Saksi kasus menggantikan NPC bergambar sama dan tidak berpindah.
- Malam: gambar siang ditimpa warna `npcMalam` (`#2a2560`, alfa 24/255) dengan `source-atop`.
- NPC yang tersedia: dokter, koordinator-kasus, pedagang-bunga, pegawai-kafe, pejalan-kaki (2), pemulung, penghuni-apartemen (2), pengunjung, penjaga-toko, penjaga-toko-buku, penumpang (2), perawat, petugas-polisi, petugas-stasiun, resepsionis, satpam.

## Area kota (dari GDD bagian 6, semuanya bisa jadi TKP sesuai kasus acak)
| Area | Catatan | Terhubung dengan |
|---|---|---|
| Taman Kota | **Titik spawn** pemain, air mancur | Jalan Utama, Apartemen, Kantor Polisi |
| Jalan Utama & Pertokoan | Penghubung utama, banyak saksi (toko kelontong, bunga, buku) | Taman Kota, Kafe, Gedung Kantor, Gang Belakang, Stasiun Kereta |
| Kafe | Meja, kursi, meja kasir, pintu belakang | Jalan Utama, Gang Belakang |
| Gedung Kantor | **Tempat pengarahan Koordinator Kasus** (ruang rapat), lemari arsip | Jalan Utama, Apartemen |
| Apartemen | Lorong redup, unit kamar (sebagian terkunci) | Taman Kota, Gedung Kantor, Rumah Sakit |
| Gang Belakang | Gelap, jalan pintas, kardus & tempat sampah | Jalan Utama, Kafe, Stasiun Kereta |
| Rumah Sakit | Info waktu & cara kematian, kamar mayat, ruang obat | Apartemen, Kantor Polisi |
| Kantor Polisi | Info umum kota, ruang interogasi | Taman Kota, Rumah Sakit |
| Stasiun Kereta | Tepi peta, peron, barang tertinggal | Jalan Utama, Gang Belakang |

Di awal pertandingan sistem memilih **satu kasus acak** → menentukan TKP, korban, saksi kunci, dan posisi petunjuk.

## NPC saksi (rule-based, bukan AI)
Diam atau rute tetap; berhenti & bicara saat diinteraksi; dialog diambil dari data kasus; tidak bisa dipengaruhi pemain.
- Jalan Utama: pedagang, pejalan kaki
- Kafe: pegawai kafe
- Gedung Kantor: resepsionis
- Apartemen: penghuni
- Gang Belakang: pemulung/tunawisma
- Rumah Sakit: dokter, perawat
- Kantor Polisi: petugas polisi
- Stasiun Kereta: petugas stasiun

## Level
1. **Pelatihan NSIU (tutorial)** — 1 pemain, bisa dilewati. Area: Taman Kota dan Kafe (lihat Bentrok #3). Pemain lain = karakter latihan scripted. 9 tahap: gerak (A/D) → pengarahan → Notebook (Tab) → inspect TKP (E) → barang (1–6) → tanya saksi di Kafe (E) → chat (Enter/T) → diskusi & voting (klik) → pengenalan eliminasi (Q).
2. **Penugasan Kota** — level utama. Alur: spawn di Taman Kota → pengarahan di Gedung Kantor (sekali di awal) → tiap sesi (maks 3): eksplorasi → buka tas → diskusi → voting.
3. ~~Kasus solo~~ **Tidak dibuat.** Penggantinya rekan bot di room online.

## Sisa pekerjaan
1. Pengaturan suara, musik, dan efek (14)
2. Kosmetik yang dibuka dengan poin
3. Obrolan di ruang tunggu (09)
4. Menyesuaikan GDD dengan aturan 3 sesi

## Bentrok yang belum diputuskan (tanyakan ke user dulu)
1. ~~Mode offline~~ **SUDAH DIPUTUSKAN: diganti mode Tutorial** (`public/js/screens/tutorial.js`, sudah bisa dimainkan). Di room, host bisa menekan **Tambah rekan bot** (dihitung dalam 6 slot). Bot selalu Investigator karena GDD 7.2 mewajibkan Impostor manusia. GDD 7.2 dan 8.1 perlu disesuaikan: di sana karakter komputer hanya ada di tutorial, dan tutorial dijalankan server.
2. ~~Arah gerak~~ **SUDAH DIPUTUSKAN: hanya A/D, tampak samping.** Yang masih perlu disesuaikan: layar UI "Cara bermain" (15) masih menampilkan W A S D; GDD 4.3, 4.5, 6.1, 6.2 masih menulis top-down/8 arah.
3. ~~Area tutorial~~ **Dipakai: Taman Kota dan Kafe** (sesuai GDD 8.1). Di tutorial, Koordinator berdiri di Taman Kota.
4. ~~Tabrakan antarpemain~~ **Dipakai: pemain bisa saling lewat** (GDD 4.5).
5. ~~Batas maksimal ronde~~ **SUDAH DIPUTUSKAN: 3 sesi.**
6. ~~Ruang sidang~~ **Sudah ada sebagai map `sidang`.** Begitu juga `lobi` (Lobi NSIU). Perlu dicek: apakah layar room di UI (07/08) = map `lobi`.
7. ~~Tech stack~~ **Node + Express + Socket.IO, canvas murni.**
8. ~~Tema visual~~ **SUDAH DIPUTUSKAN: tema unyu.** Gambar tema thriller sudah dihapus (masih ada di commit `77b8b4e`).
9. ~~Koneksi antar-area~~ **Dipakai: menu teleport peta kota di tepi map**, pintu hanya dalam ↔ depan (plus kafe ↔ gang).
10. **Impostor dan bot.** Bot tidak pernah menjadi Impostor (GDD 7.2). Akibatnya, room berisi 1 manusia + 5 bot selalu menjadikan manusia itu Impostor.
