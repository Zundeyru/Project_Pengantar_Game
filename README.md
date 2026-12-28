# One Of Us

Game misteri pembunuhan untuk 6 pemain di browser. Satu Impostor membawa alat kejahatan, lima Investigator mencarinya dalam paling banyak enam sesi: eksplorasi, buka tas, diskusi, lalu voting. Tersedia tutorial, lima kasus, rekan bot, dan kustomisasi karakter.

## Struktur inti

- `server/index.js`: menyajikan folder `public/` dan `assets/` (di alamat `/assets`) serta memasang Socket.IO.
- `server/socket/roomHandlers.js`: menangani event Socket.IO untuk room.
- `server/rooms/RoomManager.js`: menyimpan room dan memvalidasi aksi pemain.
- `server/game/Match.js`: satu pertandingan (tahap, waktu, petunjuk, voting, eliminasi, hasil). `Game.js` menyimpan pertandingan tiap room.
- `server/game/bags.js`, `roles.js`, `bots.js`, `city.js`, `town.js`: pembagian tas, peran, bot, letak tempat, serta warga (saksi, penipu, dan warga biasa).
- `server/data/kasus.json`: lima kasus beserta jawabannya. Dibuat dari `docs/kasus-dan-item.json` dengan `node tools/cek-kasus.js --tulis`.
- `public/js/screens/game.js`: layar pertandingan. `public/js/game/` berisi penggambar map, peta kota, dan daftar item.
- `public/js/core/router.js`: berpindah layar lewat pasangan fungsi `show(context)` dan `hide()`.
- `public/js/character-editor.js`: editor karakter pada menu kustomisasi profil.
- `public/js/account.js`: token akun tamu dan salinan progres dari server.
- `server/progress/`: poin, kosmetik, kode pemulihan, dan backup di SQLite.
- `server/app.js`: server HTTP dan WebSocket beserta pengamanannya. `server/socket/messages.js` memuat bentuk semua pesan yang diterima.
- `public/js/screens/`: modul layar start, menu, cara bermain, pengaturan, kredit, online, dan lobby.
- `public/js/menu-stage.js` dan `public/css/menu.css`: animasi menu (hujan, kota, karakter).
- `public/js/game/scene.js`: menggambar map berlapis, paralaks, dan orang di dalamnya.
- `public/js/screens/testmap.js`: mode **Tes map** untuk memeriksa semua map, pintu, dan titik tata letak.
- `public/js/screens/tutorial.js`: sembilan tahap tutorial. Berjalan di browser tanpa room.
- `public/js/character.js`: menggambar avatar memakai `assets/karakter/pemain/karakter.js`.

## Menjalankan

Panduan lengkap ada di [CARA-MENJALANKAN.md](CARA-MENJALANKAN.md). Cara bermainnya ada di [CARA-BERMAIN.md](CARA-BERMAIN.md).

1. Pasang [Node.js](https://nodejs.org/) versi LTS terbaru (minimal 22.13).
2. Buka terminal di folder proyek.
3. Jalankan `npm start`. Paketnya sudah ikut di folder `node_modules`, jadi `npm install` tidak perlu.
4. Buka `http://localhost:3000` pada browser. Jika terminal menampilkan `EADDRINUSE`, port itu sedang dipakai server lain; jalankan dengan port alternatif, misalnya `$env:PORT = "3101"` lalu `npm start`, dan buka `http://localhost:3101` (bukan alamat port lama).

Room disimpan di memori server, sehingga semua room akan hilang saat server dimulai ulang. Poin dan kosmetik disimpan di `data/progres.db`, jadi tetap ada.
Start prompt tampil pada setiap pemuatan baru. Jika browser memulihkan halaman dari back-forward cache, aplikasi kembali ke start prompt dan menyambungkan ulang Socket.IO.

## Menguji dengan beberapa tab

Cara tercepat adalah halaman uji enam klien, lihat [CARA-MENJALANKAN.md](CARA-MENJALANKAN.md). Untuk mencoba manual:

1. Jalankan server dengan `MODE_UJI=1`, lalu buka `http://localhost:3000/?klien=1`, `?klien=2`, dan seterusnya. Tiap nomor memakai akun berbeda; tanpa itu, semua tab memakai akun yang sama dan satu akun hanya bisa mengisi satu slot.
2. Tekan tombol apa saja atau klik layar pembuka untuk masuk ke menu utama.
3. Coba navigasi menu dengan panah atas/bawah dan Enter. Buka **Kustomisasi**, pilih warna, mata, dan aksesori; kembali ke menu lalu buka lagi untuk memastikan pilihan tersimpan.
4. Pilih **Main**, lalu **Main multiplayer**. (**Mulai tutorial** membuka pelatihan sembilan tahap untuk satu pemain.) Tab pertama isi nama lalu pilih **Buat room**. Bagikan kode 5 karakter (huruf dan angka) yang muncul. Kalau kurang orang, host bisa menekan **Tambah rekan bot**.
5. Tab kedua dan ketiga isi nama, masukkan kode yang sama, lalu pilih **Gabung**.
6. Pastikan daftar pemain di semua tab berubah langsung. Semua pemain, termasuk host, dapat mengubah status Ready.
7. Tombol **Mulai kasus** host aktif setelah room berisi 6 dari 6 (termasuk bot) dan semua pemain berstatus Ready.
8. Atur warna, mata, dan aksesori melalui **Kustomisasi** di menu. Setelah masuk room, pastikan avatar di daftar lobby memakai pilihan profil tersebut.
9. Sebelum game dimulai, uji tombol Kembali atau Esc untuk kembali dari layar koneksi/lobby. Keluar dari lobby mengembalikan pemain ke menu.
10. Setelah host mulai, adegan pembuka diputar, Koordinator menjelaskan kasus, lalu setiap pemain melihat peran dan isi tasnya sendiri. Tutup satu tab lalu buka lagi dalam 30 detik: pemain itu kembali ke slotnya.
11. Coba menutup tab host saat masih di lobby. Salah satu pemain tersisa otomatis menjadi host.

## Event Socket.IO

| Event | Arah | Fungsi |
| --- | --- | --- |
| `app:config` | Server → client | Mengirim batas lobby serta pilihan karakter dan tampilan default dari konfigurasi server. |
| `room:create` | Client → server | Membuat room dan menetapkan pembuat sebagai host. |
| `room:join` | Client → server | Bergabung menggunakan nama dan kode room. |
| `room:leave` | Client → server | Keluar secara eksplisit dari room. |
| `room:add-bot` | Client → server | Host menambah satu rekan bot sebelum game dimulai. |
| `room:remove-bot` | Client → server | Host mengeluarkan satu rekan bot. |
| `player:ready` | Client → server | Mengubah status Ready pemain, termasuk host. |
| `player:customize` | Client → server | Menerapkan profil karakter pemain sendiri ke room. |
| `room:start` | Client → server | Memvalidasi host, jumlah pemain, dan status Ready, lalu memulai game. |
| `room:settings` | Client → server | Host mengubah waktu investigasi, waktu diskusi, dan voting rahasia. |
| `room:rejoin` | Client → server | Kembali ke slot yang sama setelah koneksi putus. |
| `match:act` | Client → server | Semua aksi saat bermain: gerak, pindah map, periksa, tunjukkan barang, obrolan, suara, eliminasi. |
| `match:state` | Server → client | Keadaan pertandingan khusus untuk satu pemain. |
| `match:people` | Server → client | Posisi orang di map yang sama. |
| `match:chat` | Server → client | Pesan obrolan untuk orang yang boleh mendengarnya. |
| `room:state` | Server → room | Menyiarkan kode, daftar pemain, status Ready, dan karakter publik. |
| `room:closed` | Server → room | Memberi tahu bahwa room sudah kosong dan ditutup. |

Data room yang dibagikan berisi kode, host, nama, ID pemain, status Ready, dan pilihan karakter publik. Peran dan barang hanya dikirim ke pemiliknya lewat `match:state`. Jawaban kasus baru dikirim setelah pertandingan selesai. Aksi yang mengubah room dan pilihan karakter divalidasi oleh server. Nama pemain ditampilkan menggunakan `textContent`, bukan sebagai HTML.

Musik latar belum disambungkan; interaksi pertama pada start prompt menjadi titik masuk untuk membuka audio pada tahap poles.
