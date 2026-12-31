# Cara Menjalankan One Of Us

Panduan ini dimulai dari proyek yang **sudah di-clone**. Semua paket sudah ikut di folder `node_modules`, jadi **tidak perlu menjalankan `npm install`**.

## Langkah setelah clone

### 1. Pastikan Node.js terpasang

Buka terminal, lalu ketik:

```
node -v
```

- Kalau muncul angka versi, misalnya `v24.17.0`, lanjut ke langkah 2.
- Kalau `node` tidak dikenali, pasang versi **LTS** dari <https://nodejs.org/>, lalu tutup dan buka lagi terminalnya. Ini cukup dilakukan sekali.

### 2. Buka folder proyek

1. Di VS Code, pilih **File → Open Folder**.
2. Pilih folder hasil clone, yaitu `Project_Pengantar_Game`.

### 3. Buka terminal di folder itu

Pilih **Terminal → New Terminal**. Untuk memastikan foldernya benar, ketik `dir`. Di daftarnya harus ada `package.json`, `server`, dan `node_modules`.

### 4. Jalankan server

```
node server/index.js
```

Kalau berhasil, muncul tulisan:

```
Murder Mystery berjalan di http://localhost:3000
```

### 5. Buka game

Buka <http://localhost:3000> di Chrome atau Edge. Biarkan terminalnya tetap terbuka selama bermain.

### 6. Mulai bermain

Tekan tombol apa saja, pilih **Main**, lalu pilih modenya.

### 7. Matikan server setelah selesai

Klik terminalnya, lalu tekan **Ctrl+C**.

Lain kali, cukup ulangi langkah 2 sampai 5.

## Mode yang bisa dicoba

| Mode | Isi |
|---|---|
| **Tutorial** | Sembilan tahap latihan untuk satu pemain |
| **Multiplayer** | Buat room atau gabung dengan kode 5 karakter. Dimulai dengan tepat 6 pemain. Kekurangan orang bisa diisi dengan **Tambah rekan bot** |
| **Tes map** | Menjelajahi semua map dan melihat tata letaknya |

Satu pertandingan berisi satu kasus acak dengan paling banyak tiga sesi. Tiap sesi: eksplorasi, buka tas, diskusi, voting.

## Bermain dengan teman di Wi-Fi yang sama

1. Di laptop yang menjalankan server, buka terminal kedua dan ketik `ipconfig`.
2. Cari **IPv4 Address**, misalnya `192.168.1.5`.
3. Teman membuka `http://192.168.1.5:3000` di browser. Ganti angkanya dengan alamat milikmu.
4. Kalau Windows menanyakan izin firewall, pilih **Allow**.

## Mengambil perubahan terbaru

```
git pull
node server/index.js
```

Kalau tampilannya masih yang lama, tekan **Ctrl+F5** di browser.

## Kalau ada masalah

| Pesan atau gejala | Solusi |
|---|---|
| `node` tidak dikenali | Pasang Node.js, lalu tutup dan buka lagi terminalnya |
| `Cannot find module` | Jalankan `npm install` sekali, lalu jalankan server lagi |
| `EADDRINUSE` | Server lain masih menyala. Tekan **Ctrl+C** di terminal lamanya, lalu jalankan lagi |
| Halaman tidak bisa dibuka | Pastikan terminal server masih terbuka dan alamatnya `http://localhost:3000` |

## Mencoba multiplayer sendirian

Jalankan server dalam mode uji (PowerShell), lalu buka <http://localhost:3000/uji>:

```
$env:MODE_UJI = "1"
node server/index.js
```

Di halaman itu enam klien terbuka sekaligus. Kasus, Impostor, dan kecepatannya bisa dipilih. Tutup terminalnya setelah selesai supaya mode uji mati lagi.

## Menjalankan tes

```
node --test
```

## Progres pemain dan backup

Poin dan aksesori disimpan di `data/progres.db`. File itu dibuat otomatis dan tidak ikut ke git. Salinannya dibuat saat server menyala dan setiap 6 jam di `data/backup/`.

Untuk mengembalikan backup, **matikan servernya dulu**:

```
node tools/pulihkan-backup.js            # melihat daftar backup
node tools/pulihkan-backup.js terbaru    # memulihkan yang paling baru
```

Database yang diganti tidak dihapus, hanya diberi nama `progres.db.sebelum-pulih-...`.

## Menjalankan untuk umum (produksi)

1. Salin `.env.example` menjadi `.env`, atau isi variabel yang sama di halaman pengaturan hosting.
2. Isi `PUBLIC_ORIGIN` dengan alamat https game, dan `DB_PATH` serta `BACKUP_DIR` dengan folder di disk permanen. Tanpa disk permanen, semua progres hilang setiap kali deploy.
3. Jalankan `node server/index.js` di belakang proxy HTTPS. Proxy itu harus meneruskan WebSocket dan mengirim header `X-Forwarded-Proto` dan `X-Forwarded-For`.
4. Pakai **satu** proses server saja, karena room disimpan di memori.
5. Alamat untuk pemeriksaan kesehatan: `/healthz`.

Di mode ini rekan bot mati, jadi satu kasus butuh enam orang. Backup di disk yang sama tidak melindungi dari disk yang rusak, jadi unduh salinannya sesekali.

### Daftar uji dengan enam orang

Pakai minimal dua jaringan (misalnya Wi-Fi kampus dan data seluler) dan campuran laptop serta HP.

- [ ] Keenam orang masuk room yang sama dan kasus dimulai.
- [ ] Satu orang mematikan internet 10 detik, lalu kembali ke slot yang sama.
- [ ] Satu orang berpindah dari Wi-Fi ke data seluler di tengah eksplorasi.
- [ ] Satu orang mengunci layar HP lebih dari 30 detik, lalu dianggap tersingkir.
- [ ] Satu orang memuat ulang halaman di layar akhir, dan poinnya tidak bertambah dua kali.
- [ ] Kode pemulihan dari laptop dipakai di HP.

## Membuat zip web statis

Untuk form pengumpulan karya atau hosting statis (tanpa server):

```
npm run build:web
```

Hasilnya `one-of-us-web.zip` dengan `index.html` di akarnya. Tutorial bisa dimainkan tanpa server. Supaya multiplayer ikut jalan, isi alamat servernya saat build (PowerShell):

```
$env:SERVER_URL = "https://alamat-server-game"
npm run build:web
```

Lalu daftarkan alamat tempat zip itu dibuka di variabel `ALLOWED_ORIGINS` pada server, misalnya `ALLOWED_ORIGINS=https://situs-karya.com`. Kalau game dibuka di dalam iframe, yang didaftarkan adalah alamat iframe-nya. Alamatnya terlihat di alat pengembang browser (F12): ketik `origin` di Console dengan memilih konteks iframe itu.

Musik diperkecil dengan [ffmpeg](https://ffmpeg.org/). Hasilnya disimpan di komputer, jadi ffmpeg hanya dibutuhkan saat pertama kali atau setelah musiknya berubah. Tanpa ffmpeg, build tetap jalan dengan musik asli dan zip-nya sekitar 6 MB lebih besar.

Jangan membuka `index.html` dengan klik dua kali, karena browser memblokir modul JavaScript dari file lokal. Buka lewat server web.
