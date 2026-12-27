# One Of Us

Start prompt, menu utama, navigasi keyboard, router layar, room/lobby multiplayer, status Ready yang bisa diubah semua pemain termasuk host, kustomisasi karakter melalui menu, serta pembagian peran dan barang rahasia sudah tersedia. Avatar dengan pilihan tersebut ditampilkan di lobby. Profil karakter disimpan di browser dan digunakan saat bergabung ke room. Alur round belum tersedia pada tahap ini.

## Struktur inti

- `server/index.js`: menyajikan folder `public/` dan `assets/` (di alamat `/assets`) serta memasang Socket.IO.
- `server/socket/roomHandlers.js`: menangani event Socket.IO untuk room.
- `server/rooms/RoomManager.js`: menyimpan room dan memvalidasi aksi pemain.
- `server/game/`: memilih peran dan membagikan barang rahasia setelah host memulai game.
- `server/data/items.json`: daftar barang aman dan mencurigakan.
- `public/js/core/router.js`: berpindah layar lewat pasangan fungsi `show(context)` dan `hide()`.
- `public/js/character-editor.js`: editor karakter pada menu kustomisasi profil.
- `public/js/character-profile.js`: membaca dan menyimpan profil karakter di `localStorage`.
- `public/js/screens/`: modul layar start, menu, cara bermain, placeholder, online, dan lobby.
- `public/js/menu-stage.js` dan `public/css/menu.css`: animasi menu (hujan, kota, karakter).
- `public/js/game/scene.js`: menggambar map berlapis, paralaks, dan orang di dalamnya.
- `public/js/screens/testmap.js`: mode **Tes map** untuk memeriksa semua map, pintu, dan titik tata letak.
- `public/js/screens/tutorial.js`: sembilan tahap tutorial. Berjalan di browser tanpa room.
- `public/js/character.js`: menggambar avatar memakai `assets/karakter/pemain/karakter.js`.

## Menjalankan

Panduan lengkap ada di [CARA-MENJALANKAN.md](CARA-MENJALANKAN.md).

1. Pasang [Node.js](https://nodejs.org/) versi LTS.
2. Buka terminal di folder proyek.
3. Jalankan `npm start`. Paketnya sudah ikut di folder `node_modules`, jadi `npm install` tidak perlu.
4. Buka `http://localhost:3000` pada browser. Jika terminal menampilkan `EADDRINUSE`, port itu sedang dipakai server lain; jalankan dengan port alternatif, misalnya `$env:PORT = "3101"` lalu `npm start`, dan buka `http://localhost:3101` (bukan alamat port lama).

Room disimpan di memori server, sehingga semua room akan hilang saat server dimulai ulang.
Start prompt tampil pada setiap pemuatan baru. Jika browser memulihkan halaman dari back-forward cache, aplikasi kembali ke start prompt dan menyambungkan ulang Socket.IO.

## Menguji dengan beberapa tab

1. Buka `http://localhost:3000` di tiga tab.
2. Tekan tombol apa saja atau klik layar pembuka untuk masuk ke menu utama.
3. Coba navigasi menu dengan panah atas/bawah dan Enter. Buka **Kustomisasi**, pilih warna, mata, dan aksesori; kembali ke menu lalu buka lagi untuk memastikan pilihan tersimpan.
4. Pilih **Main**, lalu **Main multiplayer**. (**Mulai tutorial** membuka pelatihan sembilan tahap untuk satu pemain.) Tab pertama isi nama lalu pilih **Buat room**. Bagikan kode 5 karakter (huruf dan angka) yang muncul. Kalau kurang orang, host bisa menekan **Tambah rekan bot**.
5. Tab kedua dan ketiga isi nama, masukkan kode yang sama, lalu pilih **Gabung**.
6. Pastikan daftar pemain di semua tab berubah langsung. Semua pemain, termasuk host, dapat mengubah status Ready.
7. Tombol **Mulai kasus** host aktif setelah jumlah pemain minimal tercapai dan semua pemain termasuk host berstatus Ready. Batalkan Ready host dan pastikan tombol **Mulai kasus** tidak aktif.
8. Atur warna, mata, dan aksesori melalui **Kustomisasi** di menu. Setelah masuk room, pastikan avatar di daftar lobby memakai pilihan profil tersebut.
9. Sebelum game dimulai, uji tombol Kembali atau Esc untuk kembali dari layar koneksi/lobby. Keluar dari lobby mengembalikan pemain ke menu.
10. Pastikan setelah host mulai, semua pemain melihat layar rahasia masing-masing. Peran dan barang harus berbeda/terdistribusi sesuai aturan, dan tidak tampil pada daftar pemain bersama.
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
| `room:state` | Server → room | Menyiarkan kode, daftar pemain, status Ready, dan karakter publik. |
| `game:started` | Server → room | Menyiarkan daftar pemain publik setelah game dimulai, tanpa rahasia pemain. |
| `game:secret` | Server → satu pemain | Mengirim peran dan barang rahasia hanya ke pemiliknya. |
| `room:closed` | Server → room | Memberi tahu bahwa room sudah kosong dan ditutup. |

Data room yang dibagikan berisi kode, host, nama, ID koneksi, status Ready, dan pilihan karakter publik. Peran dan barang hanya dikirim lewat event privat `game:secret`, tidak pernah dimasukkan ke state publik atau respons mulai. Aksi yang mengubah room dan pilihan karakter divalidasi oleh server. Nama pemain ditampilkan menggunakan `textContent`, bukan sebagai HTML.

Musik latar belum disambungkan; interaksi pertama pada start prompt menjadi titik masuk untuk membuka audio pada tahap poles.
