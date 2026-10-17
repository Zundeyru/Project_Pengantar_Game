<<<<<<< HEAD
# Project_Pengantar_Game
=======
# Murder Mystery

Tahap yang tersedia saat ini adalah koneksi room dan lobby: pemain dapat membuat room, bergabung dengan kode, melihat daftar pemain secara langsung, dan mengubah status Ready. Host dapat menguji validasi Mulai setelah room berisi cukup pemain dan semuanya Ready. Gameplay belum tersedia pada tahap ini.

## Menjalankan

1. Pasang [Node.js](https://nodejs.org/) versi LTS.
2. Buka terminal di folder proyek.
3. Jalankan `npm install`.
4. Jalankan `npm start`.
5. Buka `http://localhost:3000` pada browser.

Room disimpan di memori server, sehingga semua room akan hilang saat server dimulai ulang.

## Menguji dengan beberapa tab

1. Buka `http://localhost:3000` di tiga tab.
2. Tab pertama isi nama lalu pilih **Buat room**. Bagikan kode 4 huruf yang muncul.
3. Tab kedua dan ketiga isi nama, masukkan kode yang sama, lalu pilih **Gabung**.
4. Pastikan daftar pemain di semua tab berubah langsung. Host melihat tombol **Mulai**; pemain lain menandai **Saya Ready**.
5. Tombol **Mulai** host aktif setelah jumlah pemain minimal tercapai dan semua pemain lain Ready. Klik tombol untuk menguji validasi; gameplay akan ditambahkan pada tahap selanjutnya.
6. Coba menutup tab host. Salah satu pemain tersisa otomatis menjadi host.

## Event Socket.IO

| Event | Arah | Fungsi |
| --- | --- | --- |
| `app:config` | Server → client | Mengirim batas lobby dari konfigurasi server. |
| `room:create` | Client → server | Membuat room dan menetapkan pembuat sebagai host. |
| `room:join` | Client → server | Bergabung menggunakan nama dan kode room. |
| `room:leave` | Client → server | Keluar secara eksplisit dari room. |
| `player:ready` | Client → server | Mengubah status Ready pemain non-host. |
| `room:start` | Client → server | Memvalidasi host, jumlah pemain, dan status Ready. |
| `room:state` | Server → room | Menyiarkan kode serta daftar pemain publik. |
| `room:closed` | Server → room | Memberi tahu bahwa room sudah kosong dan ditutup. |
| `room:start-accepted` | Server → room | Memberi tahu bahwa syarat lobby untuk mulai terpenuhi. |

Data room yang dibagikan hanya berisi kode, host, nama, ID koneksi, dan status Ready. Aksi yang mengubah room divalidasi oleh server. Nama pemain ditampilkan menggunakan `textContent`, bukan sebagai HTML.
>>>>>>> 6cae50d (pembuatan lobby (masih Struktur))
