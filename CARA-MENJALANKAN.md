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
