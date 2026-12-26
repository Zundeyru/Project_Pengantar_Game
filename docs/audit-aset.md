# Audit aset One Of Us

> **Status: sudah dijalankan pada 26 Desember 2026** dengan tema unyu. Laporan di bawah adalah kondisi sebelum perapian.
> Perbedaan dari usulan: layer-3 sampai layer-6 tiap map digabung menjadi satu `utama.webp`, dan 20 PNG satuan calon benda depan juga disimpan di `referensi/`.
> Tema thriller awalnya dipindah ke `referensi/`, lalu dihapus atas keputusan tim.
> File asli bisa diambil lagi dari commit `77b8b4e`.

Diperiksa 26 Desember 2026 di folder `Asset/`. Belum ada aset yang dihapus, dipindah, atau diubah.
Usulan di bawah menganggap game memakai **tema unyu**. Keputusan itu masih menunggu persetujuan.

## 1. Ringkasan

| Usulan | File | Ukuran sekarang | Ukuran sesudah di folder aset |
|---|---|---|---|
| hapus | 183 | 71,19 MB | 0,00 MB |
| pindah ke `referensi/` | 574 | 74,20 MB | 0,00 MB |
| kompres | 375 | 64,76 MB | 10,44 MB |
| pertahankan | 13 | 2,58 MB | 2,58 MB |
| **Total** | **1145** | **212,72 MB** | **± 13,02 MB** |

- Angka "sesudah" berasal dari kompresi WebP percobaan pada tiap file, memilih yang lebih kecil antara lossless dan kualitas 85. Hasil percobaannya tidak disimpan.
- Belum dihitung: potongan baru untuk `depan-objek` dan `latar-dekat` (langkah 4), serta pengecilan aksesori.
- Folder `.git` sekarang 183 MB dan **tidak mengecil** dengan menghapus file, karena riwayat commit tetap menyimpannya.

## 2. Ukuran per folder

| Folder | File | Ukuran | Usulan utama |
|---|---|---|---|
| Karakter: aksesori | 6 | 1,14 MB | kompres, pratinjau pindah |
| Karakter: animasi pemain (webm) | 4 | 2,28 MB | pertahankan |
| Karakter: model | 1 | 0,15 MB | kompres |
| Karakter: NPC satuan siang | 57 | 8,48 MB | kompres |
| Karakter: NPC satuan malam | 57 | 8,45 MB | hapus, warnai lewat kode |
| Karakter: NPC per-map | 30 | 3,42 MB | hapus |
| Karakter: `rey/` | 7 | 16,51 MB | pindah |
| Map: layer per-map siang | 101 | 15,08 MB | kompres, salinan identik dihapus |
| Map: layer per-map malam | 118 | 41,46 MB | kompres, salinan identik dihapus |
| Map: satuan siang dan malam | 548 | 16,62 MB | sebagian kecil dipakai, sisanya pindah |
| Map: tema unyu, 4 folder gambar gabungan | 68 | 54,63 MB | hapus |
| Map: tema thiller | 18 | 28,71 MB | pindah |
| UI: elemen | 101 | 3,01 MB | kompres |
| UI: mockup `layar/` dan PDF | 17 | 11,63 MB | pindah |
| UI: font | 4 | 0,05 MB | pertahankan |

## 3. Temuan

### a. Duplikat
- Ada 40 grup file yang identik byte demi byte, dengan pemborosan sekitar 9,8 MB. Tidak ada grup tambahan yang pikselnya sama tetapi filenya berbeda.
- Langit dan siluet kota dipakai bersama oleh map yang lebarnya sama. Contoh: `kantor`, `polisi`, dan `stasiun` punya langit yang sama. Cukup simpan satu lalu dirujuk bersama.
- **NPC malam = NPC siang** yang ditimpa warna `#2a2560` sebesar 9,5%. Diuji pada 4 NPC, selisih rata-rata sekitar 1 dari 255. `peta-samping.js` memakai nilai yang sama (`#2a256018`).
- `ikon/` dan `ikon-putih/` tidak identik, jadi keduanya dipertahankan.
- `latar-menu-utama` dan `latar-menu-tanpa-karakter` berbeda (dengan dan tanpa karakter), jadi keduanya dipertahankan.

### b. Hanya referensi
`rey/`, `tema thiller/`, mockup `layar/`, `ui-one-of-us.pdf`, `contoh-susunan-layer.png`, `pratinjau.png`, dan dua `BACA-DULU.txt`.

### c. "per-map" atau "satuan"
**Usulan: pakai per-map untuk latar diam. Pakai satuan hanya untuk NPC, benda di depan karakter, dan garis polisi.**

| Pertimbangan | per-map | satuan + susunan-map.json |
|---|---|---|
| Tampilan siang | acuan | praktis sama (diuji di 6 map) |
| Tampilan malam | cahaya lampu mengikuti letaknya | **berbeda jelas**: warna malamnya rata, pada tembok sampai 98% piksel berbeda |
| Lubang jendela kafe | sudah ada | tidak ada, siluet kota di balik kaca tertutup |
| Jumlah gambar per map | 5 sampai 8 | puluhan |
| Memori gambar | 64–171 MB, atau 49–105 MB setelah tepi kosong dipotong | 19–45 MB |

Kelemahan per-map adalah memorinya. Untuk menekannya, tepi transparan dipotong dan posisinya dicatat. Langit serta siluet juga cukup selebar yang terlihat saat paralaks.

Gambar gabungan di `tema unyu unyu/` dibandingkan dengan tumpukan layer di semua 17 map:
- Siang: paling banyak 0,81% piksel berbeda.
- Malam: 0,04% sampai 13,74% piksel berbeda. Dua map dengan selisih besar (`gang`, `apartemen`) dilihat langsung: gambar gabungan hanya kekurangan pendar lampu yang berkedip. Tumpukan layer lebih lengkap.

### d. Terlalu besar untuk ukuran tampil
- **Aksesori dan model pemain**: kanvas 2048×2048, sekitar 17 MB memori per gambar, dan sebagian besar kosong. Usul: 1024×1024 dengan kanvas tetap utuh, supaya posisinya tetap pas di badan karakter.
- **NPC**: 512 px, tampil 440 px. Lihat bagian 5.
- **Langit per-map**: selebar map (3000–4740 px), padahal hampir diam. Cukup sekitar 1920–2100 px.

## 4. Kompresi: hasil uji

| Jenis | Cara terbaik | Alasan |
|---|---|---|
| Semua layer siang (langit, siluet, tembok, bangunan, dekorasi) | umumnya **lossless** | warnanya rata, sehingga lossless sering lebih kecil daripada kualitas 85 |
| Tembok, dekorasi belakang, bangunan malam | **kualitas 85** | ada gradasi cahaya. Bangunan malam 10,24 MB menjadi 0,77 MB, lossless 3,51 MB |
| Cahaya malam (layer 8) | **kualitas 85** | 12,23 MB menjadi 2,95 MB. Bisa dikecilkan lagi dengan resolusi setengah karena hanya pendar lembut |
| NPC dan elemen UI | pilih per file | selisihnya kecil |

Jadi aturan "latar selalu lossy" tidak dipakai mentah-mentah: tiap file memakai hasil yang lebih kecil. Perbandingan visual baru dilakukan pada satu potongan (`gang` malam) dan tidak terlihat bedanya.

## 5. Ukuran NPC: jangan dikecilkan ke 440
Untuk 57 file NPC siang (8,48 MB sebagai PNG):

| | Lossless | Kualitas 85 |
|---|---|---|
| Tetap 512 px | 3,00 MB | 2,71 MB |
| Dikecilkan ke 440 px | 6,52 MB | 3,02 MB |

Mengecilkan justru membuat file **lebih besar**, karena garis tegasnya menjadi kabur dan sulit dikompres. Keuntungannya hanya memori yang turun sekitar 26%. Usul: tetap 512 px.

## 6. Yang perlu diketahui sebelum lanjut
- **`docs/GDD.pdf` dan `CLAUDE.md` tidak ada di repo.** Folder aset bernama `Asset/` dengan sisa nama zip, bukan `assets/`.
- **Tidak ada aset untuk layer `latar-dekat`.** Layer itu perlu dibuat dari aset satuan yang ada, misalnya lampu jalan atau pohon.
- **Benda depan** yang NPC-nya sekarang dipotong dengan `terpotongDiBawahY`: `kafe`, `kantor`, `rs`, `polisi`. Loket stasiun dan etalase pertokoan perlu diperiksa satu per satu, karena petugasnya sekarang berdiri di depan.
- Untuk versi malam, benda depan perlu dipotong dari gambar per-map supaya cahayanya cocok.
- Kode game di `public/` dan `server/` belum merujuk ke aset ini, jadi memindahkannya tidak merusak game.
- Semua path di kedua `susunan-map.json` valid, dengan catatan `layer-7-npc/` sebenarnya berada di folder Character.

## 7. Daftar semua file
Kolom "Jenis" memakai huruf temuan di bagian 3. "Sesudah" adalah perkiraan ukuran WebP.

<details><summary><code>Character-20261226T105302Z-1-001/Character/Accesories</code> (6 file, 1,14 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| bohlam-ide.png | 160 KB | d | kanvas 2048 px, isi 670x708 | kompres | 27 KB |
| kucing-tidur.png | 157 KB | d | kanvas 2048 px, isi 995x747 | kompres | 25 KB |
| pelampung-bebek.png | 170 KB | d | kanvas 2048 px, isi 1444x563 | kompres | 30 KB |
| pita-garis-polisi.png | 154 KB | d | kanvas 2048 px, isi 990x499 | kompres | 20 KB |
| pratinjau.png | 373 KB | b | gambar contoh | pindah ke `referensi/` | - |
| telur-ceplok.png | 150 KB | d | kanvas 2048 px, isi 773x491 | kompres | 22 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/Animation Character</code> (4 file, 2,28 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| idle-pink.webm | 314 KB | - | animasi pemain | pertahankan | 314 KB |
| idle-putih.webm | 356 KB | - | animasi pemain | pertahankan | 356 KB |
| jalan-pink.webm | 788 KB | - | animasi pemain | pertahankan | 788 KB |
| jalan-putih.webm | 878 KB | - | animasi pemain | pertahankan | 878 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/Model Character</code> (1 file, 0,15 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Playable Character ( Karakter Pemain).png | 150 KB | d | kanvas 2048 px, isi 820x1216 | kompres | 22 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/per-map</code> (15 file, 1,71 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 97 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| apartemen.png | 111 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| gang.png | 105 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| kafe-depan.png | 101 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| kafe.png | 119 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| kantor-depan.png | 108 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| kantor.png | 135 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| pertokoan.png | 164 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| polisi-depan.png | 108 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| polisi.png | 113 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| rs-depan.png | 101 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| rs.png | 138 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| stasiun-depan.png | 96 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| stasiun.png | 149 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| taman.png | 107 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/dokter</code> (3 file, 0,47 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 198 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 242 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 37 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/koordinator-kasus</code> (3 file, 0,51 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 221 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 263 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 41 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/pedagang-bunga</code> (3 file, 0,37 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 143 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 211 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 27 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/pegawai-kafe</code> (3 file, 0,46 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 198 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 240 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 37 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/pejalan-kaki</code> (3 file, 0,38 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 148 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 209 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 28 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/pejalan-kaki-2</code> (3 file, 0,52 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 221 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 273 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 40 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/pemulung</code> (3 file, 0,44 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 170 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 253 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 31 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/penghuni-apartemen</code> (3 file, 0,42 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 175 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 227 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 33 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/penghuni-apartemen-2</code> (3 file, 0,37 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 144 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 213 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 27 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/pengunjung</code> (3 file, 0,40 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 154 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 227 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 29 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/penjaga-toko</code> (3 file, 0,43 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 178 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 233 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 34 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/penjaga-toko-buku</code> (3 file, 0,50 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 211 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 259 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 40 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/penumpang</code> (3 file, 0,52 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 221 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 273 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 40 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/penumpang-2</code> (3 file, 0,40 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 152 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 226 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 28 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/perawat</code> (3 file, 0,40 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 160 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 216 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 30 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/petugas-polisi</code> (3 file, 0,49 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 210 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 255 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 39 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/petugas-stasiun</code> (3 file, 0,48 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 206 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 247 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 39 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/resepsionis</code> (3 file, 0,40 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 159 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 215 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 30 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/malam/satuan/satpam</code> (3 file, 0,48 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 207 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| animasi-jalan.png | 248 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |
| diam.png | 39 KB | a | = NPC siang + lapisan #2a2560 9,5%; bisa diwarnai lewat kode | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/per-map</code> (15 file, 1,71 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 97 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| apartemen.png | 111 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| gang.png | 105 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| kafe-depan.png | 101 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| kafe.png | 119 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| kantor-depan.png | 108 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| kantor.png | 135 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| pertokoan.png | 164 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| polisi-depan.png | 108 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| polisi.png | 113 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| rs-depan.png | 101 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| rs.png | 138 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| stasiun-depan.png | 96 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| stasiun.png | 150 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |
| taman.png | 107 KB | c | NPC sudah ada di satuan + posisi di susunan-map.json; NPC per-map tidak bisa dianimasikan | hapus | - |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/dokter</code> (3 file, 0,46 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 197 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 59 KB |
| animasi-jalan.png | 242 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 72 KB |
| diam.png | 37 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 9,3 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/koordinator-kasus</code> (3 file, 0,51 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 221 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 64 KB |
| animasi-jalan.png | 263 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 80 KB |
| diam.png | 41 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 9,8 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/pedagang-bunga</code> (3 file, 0,37 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 144 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 40 KB |
| animasi-jalan.png | 212 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 71 KB |
| diam.png | 27 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 7,7 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/pegawai-kafe</code> (3 file, 0,46 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 198 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 57 KB |
| animasi-jalan.png | 240 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 71 KB |
| diam.png | 37 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 9,3 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/pejalan-kaki</code> (3 file, 0,38 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 149 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 42 KB |
| animasi-jalan.png | 210 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 68 KB |
| diam.png | 28 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 7,2 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/pejalan-kaki-2</code> (3 file, 0,52 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 222 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 66 KB |
| animasi-jalan.png | 274 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 91 KB |
| diam.png | 40 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 11 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/pemulung</code> (3 file, 0,45 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 171 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 48 KB |
| animasi-jalan.png | 253 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 80 KB |
| diam.png | 32 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 8,4 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/penghuni-apartemen</code> (3 file, 0,43 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 175 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 53 KB |
| animasi-jalan.png | 229 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 64 KB |
| diam.png | 33 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 7,5 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/penghuni-apartemen-2</code> (3 file, 0,38 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 144 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 39 KB |
| animasi-jalan.png | 213 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 62 KB |
| diam.png | 27 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 7,5 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/pengunjung</code> (3 file, 0,40 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 155 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 43 KB |
| animasi-jalan.png | 228 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 69 KB |
| diam.png | 29 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 7,1 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/penjaga-toko</code> (3 file, 0,44 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 179 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 52 KB |
| animasi-jalan.png | 234 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 71 KB |
| diam.png | 34 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 9,0 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/penjaga-toko-buku</code> (3 file, 0,50 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 212 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 70 KB |
| animasi-jalan.png | 261 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 84 KB |
| diam.png | 41 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 9,7 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/penumpang</code> (3 file, 0,52 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 222 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 66 KB |
| animasi-jalan.png | 274 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 93 KB |
| diam.png | 40 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 11 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/penumpang-2</code> (3 file, 0,40 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 154 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 43 KB |
| animasi-jalan.png | 226 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 77 KB |
| diam.png | 28 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 7,9 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/perawat</code> (3 file, 0,40 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 160 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 43 KB |
| animasi-jalan.png | 215 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 62 KB |
| diam.png | 30 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 7,2 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/petugas-polisi</code> (3 file, 0,49 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 211 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 67 KB |
| animasi-jalan.png | 255 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 80 KB |
| diam.png | 39 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 9,6 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/petugas-stasiun</code> (3 file, 0,48 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 208 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 67 KB |
| animasi-jalan.png | 247 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 78 KB |
| diam.png | 39 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 9,5 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/resepsionis</code> (3 file, 0,40 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 160 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 44 KB |
| animasi-jalan.png | 215 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 62 KB |
| diam.png | 30 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 7,1 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/npc/siang/satuan/satpam</code> (3 file, 0,48 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| animasi-diam.png | 209 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 66 KB |
| animasi-jalan.png | 248 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 79 KB |
| diam.png | 39 KB | d | 512 px, tampil 440 px; ukuran dipertahankan (lihat bagian 5) | kompres | 9,4 KB |

</details>

<details><summary><code>Character-20261226T105302Z-1-001/Character/rey</code> (7 file, 16,51 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| BOCIL KEMATIAN.jpeg | 2451 KB | b | JPEG konsep karakter, gaya berbeda dari karakter game | pindah ke `referensi/` | - |
| KULI.jpeg | 2568 KB | b | JPEG konsep karakter, gaya berbeda dari karakter game | pindah ke `referensi/` | - |
| PEKERJA KANTOR.jpeg | 2387 KB | b | JPEG konsep karakter, gaya berbeda dari karakter game | pindah ke `referensi/` | - |
| SISWA TADIKA MESRA.jpeg | 2255 KB | b | JPEG konsep karakter, gaya berbeda dari karakter game | pindah ke `referensi/` | - |
| SISWI MAN MODEL.jpeg | 2421 KB | b | JPEG konsep karakter, gaya berbeda dari karakter game | pindah ke `referensi/` | - |
| WANITA BARISTA.jpeg | 2290 KB | b | JPEG konsep karakter, gaya berbeda dari karakter game | pindah ke `referensi/` | - |
| WANITA GLAMOR.jpeg | 2533 KB | b | JPEG konsep karakter, gaya berbeda dari karakter game | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us</code> (2 file, 0,86 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| BACA-DULU.txt | 2,0 KB | b | panduan aset | pindah ke `referensi/` | - |
| contoh-susunan-layer.png | 875 KB | b | gambar contoh | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam</code> (1 file, 0,08 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| susunan-map.json | 77 KB | - | data atau kode | pertahankan | 77 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-1-langit/per-map</code> (17 file, 4,73 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 270 KB | - | layer map yang dipakai game | kompres | 12 KB |
| apartemen.png | 301 KB | - | layer map yang dipakai game | kompres | 13 KB |
| gang.png | 285 KB | - | layer map yang dipakai game | kompres | 12 KB |
| kafe-depan.png | 247 KB | - | layer map yang dipakai game | kompres | 11 KB |
| kafe.png | 279 KB | - | layer map yang dipakai game | kompres | 12 KB |
| kantor-depan.png | 270 KB | a | identik dengan apartemen-depan.png | hapus | - |
| kantor.png | 318 KB | - | layer map yang dipakai game | kompres | 14 KB |
| lobi.png | 223 KB | - | layer map yang dipakai game | kompres | 10 KB |
| pertokoan.png | 338 KB | - | layer map yang dipakai game | kompres | 14 KB |
| polisi-depan.png | 270 KB | a | identik dengan apartemen-depan.png | hapus | - |
| polisi.png | 318 KB | a | identik dengan kantor.png | hapus | - |
| rs-depan.png | 277 KB | - | layer map yang dipakai game | kompres | 12 KB |
| rs.png | 339 KB | - | layer map yang dipakai game | kompres | 15 KB |
| sidang.png | 223 KB | a | identik dengan lobi.png | hapus | - |
| stasiun-depan.png | 268 KB | - | layer map yang dipakai game | kompres | 12 KB |
| stasiun.png | 318 KB | a | identik dengan kantor.png | hapus | - |
| taman.png | 301 KB | a | identik dengan apartemen.png | hapus | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-2-bangunan-latar/per-map</code> (27 file, 2,42 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-1-jauh.png | 98 KB | - | layer map yang dipakai game | kompres | 4,9 KB |
| apartemen-depan-1-jauh.png | 87 KB | - | layer map yang dipakai game | kompres | 4,2 KB |
| apartemen-depan-2-dekat.png | 83 KB | - | layer map yang dipakai game | kompres | 3,4 KB |
| gang-1-jauh.png | 91 KB | - | layer map yang dipakai game | kompres | 4,4 KB |
| gang-2-dekat.png | 87 KB | - | layer map yang dipakai game | kompres | 3,5 KB |
| kafe-1-jauh.png | 89 KB | - | layer map yang dipakai game | kompres | 4,3 KB |
| kafe-depan-1-jauh.png | 78 KB | - | layer map yang dipakai game | kompres | 3,8 KB |
| kafe-depan-2-dekat.png | 74 KB | - | layer map yang dipakai game | kompres | 3,0 KB |
| kantor-1-jauh.png | 102 KB | - | layer map yang dipakai game | kompres | 5,1 KB |
| kantor-depan-1-jauh.png | 87 KB | a | identik dengan apartemen-depan-1-jauh.png | hapus | - |
| kantor-depan-2-dekat.png | 83 KB | a | identik dengan apartemen-depan-2-dekat.png | hapus | - |
| lobi-1-jauh.png | 71 KB | - | layer map yang dipakai game | kompres | 3,5 KB |
| pertokoan-1-jauh.png | 108 KB | - | layer map yang dipakai game | kompres | 5,7 KB |
| pertokoan-2-dekat.png | 103 KB | - | layer map yang dipakai game | kompres | 4,1 KB |
| polisi-1-jauh.png | 102 KB | a | identik dengan kantor-1-jauh.png | hapus | - |
| polisi-depan-1-jauh.png | 87 KB | a | identik dengan apartemen-depan-1-jauh.png | hapus | - |
| polisi-depan-2-dekat.png | 83 KB | a | identik dengan apartemen-depan-2-dekat.png | hapus | - |
| rs-1-jauh.png | 109 KB | - | layer map yang dipakai game | kompres | 5,8 KB |
| rs-depan-1-jauh.png | 89 KB | - | layer map yang dipakai game | kompres | 4,3 KB |
| rs-depan-2-dekat.png | 85 KB | - | layer map yang dipakai game | kompres | 3,2 KB |
| sidang-1-jauh.png | 71 KB | a | identik dengan lobi-1-jauh.png | hapus | - |
| stasiun-1-jauh.png | 102 KB | a | identik dengan kantor-1-jauh.png | hapus | - |
| stasiun-2-dekat.png | 97 KB | - | layer map yang dipakai game | kompres | 3,8 KB |
| stasiun-depan-1-jauh.png | 85 KB | - | layer map yang dipakai game | kompres | 4,1 KB |
| stasiun-depan-2-dekat.png | 81 KB | - | layer map yang dipakai game | kompres | 3,2 KB |
| taman-1-jauh.png | 98 KB | a | identik dengan apartemen-1-jauh.png | hapus | - |
| taman-2-dekat.png | 143 KB | - | layer map yang dipakai game | kompres | 14 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-3-tembok-dan-lantai/per-map</code> (17 file, 4,81 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 155 KB | - | layer map yang dipakai game | kompres | 24 KB |
| apartemen.png | 597 KB | - | layer map yang dipakai game | kompres | 43 KB |
| gang.png | 113 KB | - | layer map yang dipakai game | kompres | 10 KB |
| kafe-depan.png | 185 KB | - | layer map yang dipakai game | kompres | 22 KB |
| kafe.png | 391 KB | - | layer map yang dipakai game | kompres | 43 KB |
| kantor-depan.png | 146 KB | - | layer map yang dipakai game | kompres | 21 KB |
| kantor.png | 523 KB | - | layer map yang dipakai game | kompres | 26 KB |
| lobi.png | 107 KB | - | layer map yang dipakai game | kompres | 15 KB |
| pertokoan.png | 251 KB | - | layer map yang dipakai game | kompres | 19 KB |
| polisi-depan.png | 226 KB | - | layer map yang dipakai game | kompres | 35 KB |
| polisi.png | 453 KB | - | layer map yang dipakai game | kompres | 30 KB |
| rs-depan.png | 118 KB | - | layer map yang dipakai game | kompres | 7,5 KB |
| rs.png | 719 KB | - | layer map yang dipakai game | kompres | 35 KB |
| sidang.png | 203 KB | - | layer map yang dipakai game | kompres | 21 KB |
| stasiun-depan.png | 115 KB | - | layer map yang dipakai game | kompres | 7,9 KB |
| stasiun.png | 360 KB | - | layer map yang dipakai game | kompres | 69 KB |
| taman.png | 265 KB | - | layer map yang dipakai game | kompres | 35 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-3-tembok-dan-lantai/satuan</code> (38 file, 1,50 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| dinding-ruangan-apartemen.png | 73 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-kafe-2.png | 28 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-kafe.png | 82 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-kantor-2.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-kantor.png | 57 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-lobi.png | 54 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-polisi-2.png | 45 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-polisi.png | 50 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-rs-2.png | 19 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-rs-3.png | 18 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-rs-4.png | 28 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-rs.png | 30 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-sidang.png | 55 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| garis-karpet.png | 3,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jalan-taman.png | 57 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lantai-gang.png | 32 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lantai-peron-dan-rel.png | 23 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-2.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-3.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-4.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-5.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-7.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-8.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-9.png | 48 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-apartemen.png | 100 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-kafe.png | 92 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-kantor.png | 102 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-lobi.png | 75 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-polisi.png | 105 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-rs.png | 108 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sekat-ruangan.png | 2,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-gang.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-kafe-depan.png | 19 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-kantor-depan.png | 21 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-pertokoan.png | 26 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-rs-depan.png | 21 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-stasiun-depan.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-4-dekorasi-belakang/per-map</code> (6 file, 1,93 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 275 KB | - | layer map yang dipakai game | kompres | 43 KB |
| kafe-depan.png | 280 KB | - | layer map yang dipakai game | kompres | 40 KB |
| kantor-depan.png | 138 KB | - | layer map yang dipakai game | kompres | 20 KB |
| polisi-depan.png | 419 KB | - | layer map yang dipakai game | kompres | 67 KB |
| stasiun-depan.png | 375 KB | - | layer map yang dipakai game | kompres | 24 KB |
| stasiun.png | 488 KB | - | layer map yang dipakai game | kompres | 32 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-4-dekorasi-belakang/satuan</code> (10 file, 0,96 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| cemara-3.png | 36 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kereta-2.png | 210 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kereta.png | 326 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-sinyal.png | 16 KB | a,c | identik dengan layer-6-dekorasi/lampu-sinyal.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-3.png | 68 KB | a,c | identik dengan layer-6-dekorasi/pohon-3.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-5.png | 70 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-6.png | 61 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-7.png | 56 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-8.png | 74 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-9.png | 62 KB | a,c | identik dengan layer-6-dekorasi/pohon-9.png; sudah tercakup di per-map | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-5-bangunan/per-map</code> (17 file, 10,24 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 797 KB | - | layer map yang dipakai game | kompres | 54 KB |
| apartemen.png | 295 KB | - | layer map yang dipakai game | kompres | 37 KB |
| gang.png | 1059 KB | - | layer map yang dipakai game | kompres | 65 KB |
| kafe-depan.png | 902 KB | - | layer map yang dipakai game | kompres | 51 KB |
| kafe.png | 119 KB | - | layer map yang dipakai game | kompres | 18 KB |
| kantor-depan.png | 901 KB | - | layer map yang dipakai game | kompres | 47 KB |
| kantor.png | 180 KB | - | layer map yang dipakai game | kompres | 34 KB |
| lobi.png | 78 KB | - | layer map yang dipakai game | kompres | 7,0 KB |
| pertokoan.png | 2267 KB | - | layer map yang dipakai game | kompres | 147 KB |
| polisi-depan.png | 783 KB | - | layer map yang dipakai game | kompres | 39 KB |
| polisi.png | 211 KB | - | layer map yang dipakai game | kompres | 43 KB |
| rs-depan.png | 1378 KB | - | layer map yang dipakai game | kompres | 68 KB |
| rs.png | 107 KB | - | layer map yang dipakai game | kompres | 5,4 KB |
| sidang.png | 87 KB | - | layer map yang dipakai game | kompres | 10 KB |
| stasiun-depan.png | 744 KB | - | layer map yang dipakai game | kompres | 65 KB |
| stasiun.png | 415 KB | - | layer map yang dipakai game | kompres | 42 KB |
| taman.png | 166 KB | - | layer map yang dipakai game | kompres | 21 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-5-bangunan/satuan</code> (83 file, 6,33 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| atap-peron.png | 63 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| atap-stasiun.png | 27 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko-2.png | 89 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko-3.png | 60 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko-4.png | 61 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko-5.png | 63 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko.png | 68 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-apartemen-depan-2.png | 480 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-apartemen-depan.png | 186 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-gang-2.png | 327 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-gang-3.png | 237 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-gang-4.png | 248 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-gang.png | 258 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-kafe-depan-2.png | 148 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-kafe-depan.png | 301 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-kantor-depan-2.png | 190 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-kantor-depan.png | 333 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-pertokoan-2.png | 216 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-pertokoan-3.png | 315 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-pertokoan-4.png | 27 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-pertokoan.png | 319 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-polisi-depan.png | 335 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-rs-depan-2.png | 338 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-rs-depan-3.png | 181 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-rs-depan.png | 189 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-stasiun-depan-2.png | 187 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-stasiun-depan.png | 209 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gerbang-keluar.png | 46 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gerbang-stasiun.png | 72 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gerbang-taman-kota.png | 71 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-2.png | 8,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-3.png | 4,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-4.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-kantor-polisi.png | 2,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-kantor.png | 2,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-rumah-sakit.png | 37 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kamar-02.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kamar-04.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kanopi-rumah-sakit.png | 9,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| loket-tiket.png | 140 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 9,9 KB |
| pagar-10.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-6.png | 4,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-10.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-11.png | 6,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-12.png | 6,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-13.png | 7,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-14.png | 5,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-15.png | 7,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-16.png | 6,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-17.png | 9,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-18.png | 6,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-2.png | 6,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-3.png | 6,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-4.png | 7,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-5.png | 5,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-6.png | 6,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-7.png | 6,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-8.png | 5,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-9.png | 8,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-dapur-kafe.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-ke-gang.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-2.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-3.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-4.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-5.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-6.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu.png | 6,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pipa-2.png | 6,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pipa-3.png | 6,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pipa.png | 6,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ruang-interogasi.png | 134 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ruang-rapat-kaca.png | 66 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sel-tahanan-2.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sel-tahanan.png | 16 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tangga.png | 26 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tenda-toko-2.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tenda-toko-3.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tenda-toko-4.png | 9,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tenda-toko.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| undakan-2.png | 1,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| undakan.png | 1,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-6-dekorasi/per-map</code> (17 file, 5,10 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 179 KB | - | layer map yang dipakai game | kompres | 46 KB |
| apartemen.png | 219 KB | - | layer map yang dipakai game | kompres | 52 KB |
| gang.png | 253 KB | - | layer map yang dipakai game | kompres | 62 KB |
| kafe-depan.png | 206 KB | - | layer map yang dipakai game | kompres | 43 KB |
| kafe.png | 253 KB | - | layer map yang dipakai game | kompres | 87 KB |
| kantor-depan.png | 213 KB | - | layer map yang dipakai game | kompres | 46 KB |
| kantor.png | 259 KB | - | layer map yang dipakai game | kompres | 78 KB |
| lobi.png | 202 KB | - | layer map yang dipakai game | kompres | 55 KB |
| pertokoan.png | 575 KB | - | layer map yang dipakai game | kompres | 107 KB |
| polisi-depan.png | 205 KB | - | layer map yang dipakai game | kompres | 48 KB |
| polisi.png | 202 KB | - | layer map yang dipakai game | kompres | 55 KB |
| rs-depan.png | 345 KB | - | layer map yang dipakai game | kompres | 52 KB |
| rs.png | 352 KB | - | layer map yang dipakai game | kompres | 105 KB |
| sidang.png | 227 KB | - | layer map yang dipakai game | kompres | 36 KB |
| stasiun-depan.png | 184 KB | - | layer map yang dipakai game | kompres | 41 KB |
| stasiun.png | 494 KB | - | layer map yang dipakai game | kompres | 81 KB |
| taman.png | 858 KB | - | layer map yang dipakai game | kompres | 161 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-6-dekorasi/satuan</code> (143 file, 2,54 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| air-mancur.png | 53 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| alat-pemadam.png | 3,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bangku.png | 7,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-2.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-3.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-4.png | 16 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-5.png | 16 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-6.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-7.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga.png | 16 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| cemara-2.png | 31 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| cemara.png | 29 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| cermin.png | 31 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dispenser.png | 6,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase.png | 72 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 6,2 KB |
| gantungan-baju.png | 17 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gantungan-panci.png | 6,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| garis-polisi.png | 33 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 9,4 KB |
| hidran.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jam-dinding.png | 5,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jemuran.png | 76 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kantong-sampah.png | 6,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kardus-2.png | 1,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kardus-3.png | 2,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kardus.png | 3,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kompor.png | 52 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kontainer-sampah.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| koper-2.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| koper-3.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| koper-4.png | 4,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| koper.png | 4,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kotak-pos.png | 5,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kotak-surat.png | 5,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kulkas-2.png | 7,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kulkas.png | 71 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-2.png | 2,6 KB | a,c | identik dengan layer-6-dekorasi/kursi-3.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-3.png | 2,6 KB | a,c | identik dengan layer-6-dekorasi/kursi-2.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-kerja.png | 4,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-roda.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-tunggu-2.png | 7,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-tunggu-3.png | 8,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-tunggu.png | 7,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi.png | 2,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| laci-kamar-mayat.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lambang-palang-merah.png | 2,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-biru.png | 3,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-dinding.png | 1,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-10.png | 9,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-11.png | 7,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-2.png | 9,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-3.png | 8,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-4.png | 8,9 KB | a,c | identik dengan layer-6-dekorasi/lampu-gantung-5.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-5.png | 8,9 KB | a,c | identik dengan layer-6-dekorasi/lampu-gantung-4.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-6.png | 9,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-7.png | 8,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-8.png | 8,8 KB | a,c | identik dengan layer-6-dekorasi/lampu-gantung-9.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-9.png | 8,8 KB | a,c | identik dengan layer-6-dekorasi/lampu-gantung-8.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung.png | 9,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-jalan-2.png | 12 KB | a,c | identik dengan layer-6-dekorasi/lampu-jalan.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-jalan.png | 12 KB | a,c | identik dengan layer-6-dekorasi/lampu-jalan-2.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-neon-2.png | 9,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-neon-3.png | 9,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-neon.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-sinyal.png | 16 KB | a,c | identik dengan layer-4-dekorasi-belakang/lampu-sinyal.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lemari-arsip-2.png | 8,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lemari-arsip-3.png | 7,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lemari-arsip.png | 8,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lemari-obat.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| loker.png | 9,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lukisan-2.png | 3,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lukisan-3.png | 3,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lukisan.png | 3,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-2.png | 6,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-bundar.png | 7,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-hakim.png | 24 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 6,1 KB |
| meja-kerja-2.png | 40 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-kerja.png | 41 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-konter-2.png | 8,0 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 2,5 KB |
| meja-konter-3.png | 11 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 2,4 KB |
| meja-konter-4.png | 11 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 2,5 KB |
| meja-konter-5.png | 12 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 2,3 KB |
| meja-konter.png | 19 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 5,0 KB |
| meja-otopsi.png | 17 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-rapat.png | 18 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 3,6 KB |
| meja.png | 4,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| mobil-2.png | 54 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| mobil-3.png | 79 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| mobil.png | 48 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-arah-kanan.png | 5,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-arah-kiri.png | 5,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-jadwal-kereta.png | 76 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-apartemen.png | 35 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-arsip.png | 5,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-bangsal.png | 7,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-gedung-kantor.png | 43 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-kafe.png | 28 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-kamar-mayat.png | 36 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-kantor-polisi.png | 43 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-kelontong.png | 37 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-nsiu.png | 23 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-pendaftaran.png | 39 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-polisi.png | 21 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-rumah-sakit.png | 43 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-toko-buku.png | 35 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-toko-bunga.png | 42 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-pengumuman-2.png | 28 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-pengumuman-3.png | 21 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-pengumuman-4.png | 28 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-pengumuman.png | 8,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-peta.png | 6,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-tulis-lantai.png | 5,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-tulis-menu-hari-ini.png | 8,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| podium.png | 4,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-2.png | 67 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-3.png | 68 KB | a,c | identik dengan layer-4-dekorasi-belakang/pohon-3.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-4.png | 55 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-9.png | 62 KB | a,c | identik dengan layer-4-dekorasi-belakang/pohon-9.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon.png | 59 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| radiator.png | 5,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-2.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-3.png | 19 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-4.png | 17 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-5.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-cangkir.png | 9,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak.png | 6,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ranjang-2.png | 17 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ranjang-3.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ranjang.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rumput-2.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rumput.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| semak-2.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| semak-3.png | 8,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| semak-4.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| semak.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sofa-2.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sofa.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tanaman-pot-2.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tanaman-pot.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| televisi.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tempat-sampah.png | 6,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tirai.png | 4,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| troli-2.png | 9,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| troli.png | 9,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/malam/layer-8-cahaya/per-map</code> (17 file, 12,23 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 573 KB | - | layer map yang dipakai game | kompres | 153 KB |
| apartemen.png | 774 KB | - | layer map yang dipakai game | kompres | 143 KB |
| gang.png | 1332 KB | - | layer map yang dipakai game | kompres | 242 KB |
| kafe-depan.png | 583 KB | - | layer map yang dipakai game | kompres | 144 KB |
| kafe.png | 495 KB | - | layer map yang dipakai game | kompres | 117 KB |
| kantor-depan.png | 855 KB | - | layer map yang dipakai game | kompres | 181 KB |
| kantor.png | 798 KB | - | layer map yang dipakai game | kompres | 225 KB |
| lobi.png | 184 KB | - | layer map yang dipakai game | kompres | 37 KB |
| pertokoan.png | 1192 KB | - | layer map yang dipakai game | kompres | 331 KB |
| polisi-depan.png | 871 KB | - | layer map yang dipakai game | kompres | 198 KB |
| polisi.png | 725 KB | - | layer map yang dipakai game | kompres | 175 KB |
| rs-depan.png | 684 KB | - | layer map yang dipakai game | kompres | 204 KB |
| rs.png | 1335 KB | - | layer map yang dipakai game | kompres | 331 KB |
| sidang.png | 111 KB | - | layer map yang dipakai game | kompres | 13 KB |
| stasiun-depan.png | 518 KB | - | layer map yang dipakai game | kompres | 153 KB |
| stasiun.png | 1037 KB | - | layer map yang dipakai game | kompres | 236 KB |
| taman.png | 453 KB | - | layer map yang dipakai game | kompres | 134 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang</code> (1 file, 0,07 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| susunan-map.json | 75 KB | - | data atau kode | pertahankan | 75 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-1-langit/per-map</code> (17 file, 4,66 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 264 KB | - | layer map yang dipakai game | kompres | 20 KB |
| apartemen.png | 294 KB | - | layer map yang dipakai game | kompres | 22 KB |
| gang.png | 281 KB | - | layer map yang dipakai game | kompres | 21 KB |
| kafe-depan.png | 242 KB | - | layer map yang dipakai game | kompres | 18 KB |
| kafe.png | 277 KB | - | layer map yang dipakai game | kompres | 21 KB |
| kantor-depan.png | 264 KB | a | identik dengan apartemen-depan.png | hapus | - |
| kantor.png | 311 KB | - | layer map yang dipakai game | kompres | 23 KB |
| lobi.png | 231 KB | - | layer map yang dipakai game | kompres | 17 KB |
| pertokoan.png | 330 KB | - | layer map yang dipakai game | kompres | 23 KB |
| polisi-depan.png | 264 KB | a | identik dengan apartemen-depan.png | hapus | - |
| polisi.png | 311 KB | a | identik dengan kantor.png | hapus | - |
| rs-depan.png | 273 KB | - | layer map yang dipakai game | kompres | 21 KB |
| rs.png | 329 KB | - | layer map yang dipakai game | kompres | 23 KB |
| sidang.png | 231 KB | a | identik dengan lobi.png | hapus | - |
| stasiun-depan.png | 263 KB | - | layer map yang dipakai game | kompres | 20 KB |
| stasiun.png | 311 KB | a | identik dengan kantor.png | hapus | - |
| taman.png | 294 KB | a | identik dengan apartemen.png | hapus | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-2-bangunan-latar/per-map</code> (27 file, 2,39 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-1-jauh.png | 97 KB | - | layer map yang dipakai game | kompres | 4,7 KB |
| apartemen-depan-1-jauh.png | 86 KB | - | layer map yang dipakai game | kompres | 4,0 KB |
| apartemen-depan-2-dekat.png | 83 KB | - | layer map yang dipakai game | kompres | 3,3 KB |
| gang-1-jauh.png | 90 KB | - | layer map yang dipakai game | kompres | 4,2 KB |
| gang-2-dekat.png | 87 KB | - | layer map yang dipakai game | kompres | 3,5 KB |
| kafe-1-jauh.png | 88 KB | - | layer map yang dipakai game | kompres | 4,2 KB |
| kafe-depan-1-jauh.png | 77 KB | - | layer map yang dipakai game | kompres | 3,7 KB |
| kafe-depan-2-dekat.png | 74 KB | - | layer map yang dipakai game | kompres | 3,0 KB |
| kantor-1-jauh.png | 101 KB | - | layer map yang dipakai game | kompres | 5,0 KB |
| kantor-depan-1-jauh.png | 86 KB | a | identik dengan apartemen-depan-1-jauh.png | hapus | - |
| kantor-depan-2-dekat.png | 83 KB | a | identik dengan apartemen-depan-2-dekat.png | hapus | - |
| lobi-1-jauh.png | 71 KB | - | layer map yang dipakai game | kompres | 3,4 KB |
| pertokoan-1-jauh.png | 107 KB | - | layer map yang dipakai game | kompres | 5,3 KB |
| pertokoan-2-dekat.png | 103 KB | - | layer map yang dipakai game | kompres | 4,0 KB |
| polisi-1-jauh.png | 101 KB | a | identik dengan kantor-1-jauh.png | hapus | - |
| polisi-depan-1-jauh.png | 86 KB | a | identik dengan apartemen-depan-1-jauh.png | hapus | - |
| polisi-depan-2-dekat.png | 83 KB | a | identik dengan apartemen-depan-2-dekat.png | hapus | - |
| rs-1-jauh.png | 108 KB | - | layer map yang dipakai game | kompres | 5,3 KB |
| rs-depan-1-jauh.png | 88 KB | - | layer map yang dipakai game | kompres | 4,2 KB |
| rs-depan-2-dekat.png | 85 KB | - | layer map yang dipakai game | kompres | 3,4 KB |
| sidang-1-jauh.png | 71 KB | a | identik dengan lobi-1-jauh.png | hapus | - |
| stasiun-1-jauh.png | 101 KB | a | identik dengan kantor-1-jauh.png | hapus | - |
| stasiun-2-dekat.png | 97 KB | - | layer map yang dipakai game | kompres | 3,7 KB |
| stasiun-depan-1-jauh.png | 84 KB | - | layer map yang dipakai game | kompres | 3,9 KB |
| stasiun-depan-2-dekat.png | 80 KB | - | layer map yang dipakai game | kompres | 3,2 KB |
| taman-1-jauh.png | 97 KB | a | identik dengan apartemen-1-jauh.png | hapus | - |
| taman-2-dekat.png | 136 KB | - | layer map yang dipakai game | kompres | 11 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-3-tembok-dan-lantai/per-map</code> (17 file, 1,66 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 91 KB | - | layer map yang dipakai game | kompres | 3,6 KB |
| apartemen.png | 104 KB | - | layer map yang dipakai game | kompres | 3,5 KB |
| gang.png | 99 KB | - | layer map yang dipakai game | kompres | 7,1 KB |
| kafe-depan.png | 81 KB | - | layer map yang dipakai game | kompres | 3,3 KB |
| kafe.png | 133 KB | - | layer map yang dipakai game | kompres | 25 KB |
| kantor-depan.png | 87 KB | - | layer map yang dipakai game | kompres | 3,7 KB |
| kantor.png | 102 KB | - | layer map yang dipakai game | kompres | 2,9 KB |
| lobi.png | 74 KB | - | layer map yang dipakai game | kompres | 2,4 KB |
| pertokoan.png | 104 KB | - | layer map yang dipakai game | kompres | 4,1 KB |
| polisi-depan.png | 93 KB | - | layer map yang dipakai game | kompres | 4,0 KB |
| polisi.png | 125 KB | - | layer map yang dipakai game | kompres | 9,9 KB |
| rs-depan.png | 85 KB | - | layer map yang dipakai game | kompres | 3,4 KB |
| rs.png | 114 KB | - | layer map yang dipakai game | kompres | 4,0 KB |
| sidang.png | 76 KB | - | layer map yang dipakai game | kompres | 2,6 KB |
| stasiun-depan.png | 81 KB | - | layer map yang dipakai game | kompres | 3,2 KB |
| stasiun.png | 112 KB | - | layer map yang dipakai game | kompres | 3,0 KB |
| taman.png | 139 KB | - | layer map yang dipakai game | kompres | 12 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-3-tembok-dan-lantai/satuan</code> (38 file, 1,50 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| dinding-ruangan-apartemen.png | 73 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-kafe-2.png | 26 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-kafe.png | 86 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-kantor-2.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-kantor.png | 57 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-lobi.png | 54 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-polisi-2.png | 47 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-polisi.png | 50 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-rs-2.png | 19 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-rs-3.png | 18 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-rs-4.png | 27 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-rs.png | 30 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dinding-ruangan-sidang.png | 54 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| garis-karpet.png | 3,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jalan-taman.png | 62 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lantai-gang.png | 34 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lantai-peron-dan-rel.png | 23 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-2.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-3.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-4.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-5.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-7.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-8.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-9.png | 46 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-apartemen.png | 100 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-kafe.png | 92 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-kantor.png | 102 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-lobi.png | 76 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-polisi.png | 105 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rangka-gedung-rs.png | 109 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sekat-ruangan.png | 1,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-gang.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-kafe-depan.png | 19 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-kantor-depan.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-pertokoan.png | 26 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-rs-depan.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| trotoar-dan-jalan-stasiun-depan.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-4-dekorasi-belakang/per-map</code> (6 file, 0,94 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 195 KB | - | layer map yang dipakai game | kompres | 40 KB |
| kafe-depan.png | 178 KB | - | layer map yang dipakai game | kompres | 36 KB |
| kantor-depan.png | 140 KB | - | layer map yang dipakai game | kompres | 23 KB |
| polisi-depan.png | 254 KB | - | layer map yang dipakai game | kompres | 59 KB |
| stasiun-depan.png | 89 KB | - | layer map yang dipakai game | kompres | 6,1 KB |
| stasiun.png | 107 KB | - | layer map yang dipakai game | kompres | 6,4 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-4-dekorasi-belakang/satuan</code> (10 file, 0,47 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| cemara-3.png | 35 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kereta-2.png | 24 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kereta.png | 31 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-sinyal.png | 9,1 KB | a,c | identik dengan layer-6-dekorasi/lampu-sinyal.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-3.png | 66 KB | a,c | identik dengan layer-6-dekorasi/pohon-3.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-5.png | 68 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-6.png | 60 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-7.png | 55 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-8.png | 73 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-9.png | 60 KB | a,c | identik dengan layer-6-dekorasi/pohon-9.png; sudah tercakup di per-map | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-5-bangunan/per-map</code> (17 file, 2,19 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 121 KB | - | layer map yang dipakai game | kompres | 12 KB |
| apartemen.png | 149 KB | - | layer map yang dipakai game | kompres | 22 KB |
| gang.png | 160 KB | - | layer map yang dipakai game | kompres | 26 KB |
| kafe-depan.png | 128 KB | - | layer map yang dipakai game | kompres | 21 KB |
| kafe.png | 111 KB | - | layer map yang dipakai game | kompres | 14 KB |
| kantor-depan.png | 114 KB | - | layer map yang dipakai game | kompres | 10 KB |
| kantor.png | 157 KB | - | layer map yang dipakai game | kompres | 32 KB |
| lobi.png | 78 KB | - | layer map yang dipakai game | kompres | 7,0 KB |
| pertokoan.png | 283 KB | - | layer map yang dipakai game | kompres | 75 KB |
| polisi-depan.png | 102 KB | - | layer map yang dipakai game | kompres | 7,4 KB |
| polisi.png | 139 KB | - | layer map yang dipakai game | kompres | 18 KB |
| rs-depan.png | 130 KB | - | layer map yang dipakai game | kompres | 17 KB |
| rs.png | 106 KB | - | layer map yang dipakai game | kompres | 5,3 KB |
| sidang.png | 87 KB | - | layer map yang dipakai game | kompres | 11 KB |
| stasiun-depan.png | 138 KB | - | layer map yang dipakai game | kompres | 23 KB |
| stasiun.png | 134 KB | - | layer map yang dipakai game | kompres | 16 KB |
| taman.png | 107 KB | - | layer map yang dipakai game | kompres | 8,7 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-5-bangunan/satuan</code> (83 file, 1,61 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| atap-peron.png | 62 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| atap-stasiun.png | 26 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko-2.png | 38 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko-3.png | 8,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko-4.png | 8,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko-5.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase-toko.png | 16 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-apartemen-depan-2.png | 63 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-apartemen-depan.png | 31 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-gang-2.png | 38 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-gang-3.png | 35 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-gang-4.png | 42 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-gang.png | 51 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-kafe-depan-2.png | 35 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-kafe-depan.png | 41 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-kantor-depan-2.png | 40 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-kantor-depan.png | 44 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-pertokoan-2.png | 41 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-pertokoan-3.png | 43 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-pertokoan-4.png | 27 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-pertokoan.png | 43 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-polisi-depan.png | 51 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-rs-depan-2.png | 48 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-rs-depan-3.png | 38 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-rs-depan.png | 39 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-stasiun-depan-2.png | 32 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gedung-stasiun-depan.png | 35 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gerbang-keluar.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gerbang-stasiun.png | 24 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gerbang-taman-kota.png | 25 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-2.png | 9,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-3.png | 4,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-4.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-kantor-polisi.png | 2,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-kantor.png | 2,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela-rumah-sakit.png | 2,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jendela.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kamar-02.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kamar-04.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kanopi-rumah-sakit.png | 9,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| loket-tiket.png | 19 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 5,5 KB |
| pagar-10.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pagar-6.png | 4,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-10.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-11.png | 6,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-12.png | 6,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-13.png | 7,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-14.png | 5,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-15.png | 7,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-16.png | 6,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-17.png | 9,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-18.png | 6,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-2.png | 6,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-3.png | 6,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-4.png | 7,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-5.png | 5,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-6.png | 6,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-7.png | 6,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-8.png | 5,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-9.png | 8,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-dapur-kafe.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-ke-gang.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-2.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-3.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-4.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-5.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar-6.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu-keluar.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pintu.png | 6,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pipa-2.png | 5,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pipa-3.png | 6,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pipa.png | 5,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ruang-interogasi.png | 37 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ruang-rapat-kaca.png | 68 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sel-tahanan-2.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sel-tahanan.png | 17 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tangga.png | 28 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tenda-toko-2.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tenda-toko-3.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tenda-toko-4.png | 8,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tenda-toko.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| undakan-2.png | 1,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| undakan.png | 1,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-6-dekorasi/per-map</code> (17 file, 3,24 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 147 KB | - | layer map yang dipakai game | kompres | 26 KB |
| apartemen.png | 167 KB | - | layer map yang dipakai game | kompres | 29 KB |
| gang.png | 187 KB | - | layer map yang dipakai game | kompres | 30 KB |
| kafe-depan.png | 126 KB | - | layer map yang dipakai game | kompres | 22 KB |
| kafe.png | 201 KB | - | layer map yang dipakai game | kompres | 46 KB |
| kantor-depan.png | 154 KB | - | layer map yang dipakai game | kompres | 27 KB |
| kantor.png | 200 KB | - | layer map yang dipakai game | kompres | 40 KB |
| lobi.png | 185 KB | - | layer map yang dipakai game | kompres | 47 KB |
| pertokoan.png | 253 KB | - | layer map yang dipakai game | kompres | 65 KB |
| polisi-depan.png | 149 KB | - | layer map yang dipakai game | kompres | 26 KB |
| polisi.png | 176 KB | - | layer map yang dipakai game | kompres | 32 KB |
| rs-depan.png | 157 KB | - | layer map yang dipakai game | kompres | 28 KB |
| rs.png | 249 KB | - | layer map yang dipakai game | kompres | 52 KB |
| sidang.png | 126 KB | - | layer map yang dipakai game | kompres | 23 KB |
| stasiun-depan.png | 129 KB | - | layer map yang dipakai game | kompres | 21 KB |
| stasiun.png | 230 KB | - | layer map yang dipakai game | kompres | 53 KB |
| taman.png | 478 KB | - | layer map yang dipakai game | kompres | 143 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/per asset/aset-layer-one-of-us/siang/layer-6-dekorasi/satuan</code> (143 file, 1,73 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| air-mancur.png | 52 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| alat-pemadam.png | 3,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bangku.png | 7,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-2.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-3.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-4.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-5.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-6.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga-7.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| bunga.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| cemara-2.png | 30 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| cemara.png | 28 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| cermin.png | 30 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| dispenser.png | 6,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| etalase.png | 12 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 3,6 KB |
| gantungan-baju.png | 16 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| gantungan-panci.png | 6,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| garis-polisi.png | 32 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 10 KB |
| hidran.png | 3,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jam-dinding.png | 4,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| jemuran.png | 66 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kantong-sampah.png | 5,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kardus-2.png | 1,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kardus-3.png | 2,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kardus.png | 3,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kompor.png | 8,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kontainer-sampah.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| koper-2.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| koper-3.png | 3,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| koper-4.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| koper.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kotak-pos.png | 5,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kotak-surat.png | 5,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kulkas-2.png | 7,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kulkas.png | 15 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-2.png | 2,5 KB | a,c | identik dengan layer-6-dekorasi/kursi-3.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-3.png | 2,5 KB | a,c | identik dengan layer-6-dekorasi/kursi-2.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-kerja.png | 4,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-roda.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-tunggu-2.png | 7,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-tunggu-3.png | 7,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi-tunggu.png | 7,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| kursi.png | 2,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| laci-kamar-mayat.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lambang-palang-merah.png | 2,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-biru.png | 2,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-dinding.png | 1000 B | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-10.png | 5,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-11.png | 4,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-2.png | 4,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-3.png | 4,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-4.png | 4,8 KB | a,c | identik dengan layer-6-dekorasi/lampu-gantung-5.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-5.png | 4,8 KB | a,c | identik dengan layer-6-dekorasi/lampu-gantung-4.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-6.png | 5,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-7.png | 4,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-8.png | 4,6 KB | a,c | identik dengan layer-6-dekorasi/lampu-gantung-9.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung-9.png | 4,6 KB | a,c | identik dengan layer-6-dekorasi/lampu-gantung-8.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-gantung.png | 5,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-jalan-2.png | 9,9 KB | a,c | identik dengan layer-6-dekorasi/lampu-jalan.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-jalan.png | 9,9 KB | a,c | identik dengan layer-6-dekorasi/lampu-jalan-2.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-neon-2.png | 2,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-neon-3.png | 2,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-neon.png | 2,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lampu-sinyal.png | 9,1 KB | a,c | identik dengan layer-4-dekorasi-belakang/lampu-sinyal.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| lemari-arsip-2.png | 8,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lemari-arsip-3.png | 7,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lemari-arsip.png | 9,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lemari-obat.png | 20 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| loker.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lukisan-2.png | 3,5 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lukisan-3.png | 3,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| lukisan.png | 3,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-2.png | 6,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-bundar.png | 6,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-hakim.png | 24 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 6,6 KB |
| meja-kerja-2.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-kerja.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-konter-2.png | 7,8 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 2,6 KB |
| meja-konter-3.png | 11 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 2,5 KB |
| meja-konter-4.png | 11 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 2,7 KB |
| meja-konter-5.png | 11 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 2,4 KB |
| meja-konter.png | 19 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 5,3 KB |
| meja-otopsi.png | 17 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| meja-rapat.png | 18 KB | - | calon layer depan-objek / garis polisi TKP | kompres | 3,8 KB |
| meja.png | 4,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| mobil-2.png | 24 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| mobil-3.png | 32 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| mobil.png | 27 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-arah-kanan.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-arah-kiri.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-jadwal-kereta.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-apartemen.png | 8,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-arsip.png | 5,4 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-bangsal.png | 6,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-gedung-kantor.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-kafe.png | 5,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-kamar-mayat.png | 9,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-kantor-polisi.png | 10 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-kelontong.png | 8,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-nsiu.png | 5,8 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-pendaftaran.png | 8,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-polisi.png | 5,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-rumah-sakit.png | 9,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-toko-buku.png | 8,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-nama-toko-bunga.png | 9,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-pengumuman-2.png | 29 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-pengumuman-3.png | 22 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-pengumuman-4.png | 29 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-pengumuman.png | 8,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-peta.png | 6,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-tulis-lantai.png | 5,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| papan-tulis-menu-hari-ini.png | 8,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| podium.png | 3,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-2.png | 67 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-3.png | 66 KB | a,c | identik dengan layer-4-dekorasi-belakang/pohon-3.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-4.png | 55 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon-9.png | 60 KB | a,c | identik dengan layer-4-dekorasi-belakang/pohon-9.png; sudah tercakup di per-map | pindah ke `referensi/` | - |
| pohon.png | 57 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| radiator.png | 5,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-2.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-3.png | 19 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-4.png | 17 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-5.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak-cangkir.png | 9,1 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rak.png | 6,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ranjang-2.png | 16 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ranjang-3.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| ranjang.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rumput-2.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| rumput.png | 14 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| semak-2.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| semak-3.png | 8,2 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| semak-4.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| semak.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sofa-2.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| sofa.png | 12 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tanaman-pot-2.png | 13 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tanaman-pot.png | 11 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| televisi.png | 2,7 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tempat-sampah.png | 5,9 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| tirai.png | 4,6 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| troli-2.png | 9,3 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |
| troli.png | 9,0 KB | c | sudah tercakup di per-map | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller</code> (1 file, 0,33 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Keseluruhan Map.jpeg | 341 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/Map Tambahan</code> (2 file, 4,15 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Lobi.jpeg | 2210 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |
| Ruang Sidang (voting).jpeg | 2039 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/apartemen</code> (2 file, 3,99 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Apartemen.jpeg | 1813 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |
| jalan depan apartemen.jpeg | 2275 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/cafe</code> (2 file, 2,64 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Cafe.jpeg | 233 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |
| jalan depan cafe.jpeg | 2469 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/gang belakang</code> (1 file, 2,27 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Gang Belakang.jpeg | 2321 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/gedung kantor</code> (2 file, 2,35 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Gedung Kantor.jpeg | 190 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |
| jalan depan kantor.jpeg | 2213 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/jalanan pembelanjaan</code> (1 file, 0,27 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Jalanan pembelanjaan.jpeg | 280 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/kantor polisi</code> (2 file, 4,33 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| jalan depan polisi.jpeg | 2365 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |
| kantor polisi.jpeg | 2070 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/rumah sakit</code> (2 file, 3,75 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| jalan depan rumah sakit.jpeg | 2238 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |
| rumah sakit.jpeg | 1607 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/stasiun</code> (2 file, 4,38 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Stasiun.jpeg | 2238 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |
| jalan depan stasiun.jpeg | 2247 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema thiller/taman kota</code> (1 file, 0,24 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| Taman Kota.jpeg | 249 KB | b | JPEG konsep satu lapis; tidak bisa diparalaks atau dipisah | pindah ke `referensi/` | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema unyu unyu</code> (3 file, 0,10 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| data-map.json | 9,5 KB | - | data atau kode | pertahankan | 9,5 KB |
| karakter.js | 23 KB | - | data atau kode | pertahankan | 23 KB |
| peta-samping.js | 68 KB | - | data atau kode | pertahankan | 68 KB |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema unyu unyu/lapisan-utama-malam</code> (17 file, 22,24 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 1435 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| apartemen.png | 851 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| gang.png | 1307 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kafe-depan.png | 1541 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kafe.png | 812 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kantor-depan.png | 1477 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kantor.png | 1193 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| lobi.png | 322 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| pertokoan.png | 3229 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| polisi-depan.png | 1719 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| polisi.png | 944 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| rs-depan.png | 1857 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| rs.png | 1445 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| sidang.png | 323 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| stasiun-depan.png | 1372 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| stasiun.png | 1527 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| taman.png | 1422 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema unyu unyu/lapisan-utama-siang</code> (17 file, 4,70 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 305 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| apartemen.png | 241 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| gang.png | 282 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kafe-depan.png | 288 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kafe.png | 275 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kantor-depan.png | 255 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kantor.png | 271 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| lobi.png | 203 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| pertokoan.png | 425 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| polisi-depan.png | 346 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| polisi.png | 242 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| rs-depan.png | 211 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| rs.png | 276 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| sidang.png | 158 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| stasiun-depan.png | 203 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| stasiun.png | 289 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| taman.png | 543 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema unyu unyu/malam</code> (17 file, 22,42 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 1453 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| apartemen.png | 850 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| gang.png | 1316 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kafe-depan.png | 1549 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kafe.png | 812 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kantor-depan.png | 1504 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kantor.png | 1193 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| lobi.png | 322 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| pertokoan.png | 3232 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| polisi-depan.png | 1715 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| polisi.png | 944 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| rs-depan.png | 1871 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| rs.png | 1445 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| sidang.png | 326 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| stasiun-depan.png | 1411 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| stasiun.png | 1575 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| taman.png | 1443 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |

</details>

<details><summary><code>Map-20261226T105229Z-1-001/Map/tema unyu unyu/siang</code> (17 file, 5,26 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| apartemen-depan.png | 358 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| apartemen.png | 242 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| gang.png | 292 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kafe-depan.png | 337 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kafe.png | 279 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kantor-depan.png | 313 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| kantor.png | 271 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| lobi.png | 203 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| pertokoan.png | 465 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| polisi-depan.png | 396 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| polisi.png | 242 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| rs-depan.png | 248 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| rs.png | 276 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| sidang.png | 161 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| stasiun-depan.png | 271 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| stasiun.png | 388 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |
| taman.png | 645 KB | a,c | gambar gabungan; tergantikan oleh tumpukan layer per-map | hapus | - |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us</code> (2 file, 5,03 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| BACA-DULU.txt | 651 B | b | panduan aset | pindah ke `referensi/` | - |
| ui-one-of-us.pdf | 5146 KB | b | PDF rancangan UI | pindah ke `referensi/` | - |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/elemen/ikon</code> (19 file, 0,06 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| acak.png | 3,0 KB | - | elemen UI | kompres | 938 B |
| aturan.png | 3,2 KB | - | elemen UI | kompres | 928 B |
| bintang.png | 3,5 KB | - | elemen UI | kompres | 1,1 KB |
| buku.png | 2,5 KB | - | elemen UI | kompres | 612 B |
| centang.png | 3,1 KB | - | elemen UI | kompres | 918 B |
| gantungan.png | 3,5 KB | - | elemen UI | kompres | 1,1 KB |
| gembok.png | 2,8 KB | - | elemen UI | kompres | 818 B |
| kembali.png | 2,5 KB | - | elemen UI | kompres | 640 B |
| kirim.png | 3,5 KB | - | elemen UI | kompres | 846 B |
| mahkota.png | 2,6 KB | - | elemen UI | kompres | 938 B |
| main.png | 2,7 KB | - | elemen UI | kompres | 718 B |
| obrolan.png | 2,2 KB | - | elemen UI | kompres | 644 B |
| pemain.png | 1,8 KB | - | elemen UI | kompres | 470 B |
| pengaturan.png | 6,7 KB | - | elemen UI | kompres | 1,6 KB |
| pintu.png | 2,7 KB | - | elemen UI | kompres | 816 B |
| salin.png | 2,7 KB | - | elemen UI | kompres | 804 B |
| silang.png | 2,5 KB | - | elemen UI | kompres | 694 B |
| suara.png | 3,8 KB | - | elemen UI | kompres | 1,2 KB |
| tambah.png | 1,8 KB | - | elemen UI | kompres | 472 B |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/elemen/ikon-putih</code> (19 file, 0,05 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| acak.png | 2,4 KB | - | elemen UI | kompres | 696 B |
| aturan.png | 2,5 KB | - | elemen UI | kompres | 628 B |
| bintang.png | 2,9 KB | - | elemen UI | kompres | 886 B |
| buku.png | 2,1 KB | - | elemen UI | kompres | 436 B |
| centang.png | 2,7 KB | - | elemen UI | kompres | 706 B |
| gantungan.png | 3,0 KB | - | elemen UI | kompres | 876 B |
| gembok.png | 2,3 KB | - | elemen UI | kompres | 584 B |
| kembali.png | 2,1 KB | - | elemen UI | kompres | 458 B |
| kirim.png | 2,8 KB | - | elemen UI | kompres | 606 B |
| mahkota.png | 2,3 KB | - | elemen UI | kompres | 740 B |
| main.png | 2,1 KB | - | elemen UI | kompres | 540 B |
| obrolan.png | 1,9 KB | - | elemen UI | kompres | 452 B |
| pemain.png | 1,6 KB | - | elemen UI | kompres | 324 B |
| pengaturan.png | 3,9 KB | - | elemen UI | kompres | 1,1 KB |
| pintu.png | 2,3 KB | - | elemen UI | kompres | 634 B |
| salin.png | 2,2 KB | - | elemen UI | kompres | 568 B |
| silang.png | 2,2 KB | - | elemen UI | kompres | 574 B |
| suara.png | 3,2 KB | - | elemen UI | kompres | 956 B |
| tambah.png | 1,6 KB | - | elemen UI | kompres | 362 B |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/elemen/kendali</code> (8 file, 0,02 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| geser-gagang.png | 1,7 KB | - | elemen UI | kompres | 696 B |
| geser-isi.png | 2,0 KB | - | elemen UI | kompres | 562 B |
| geser-kosong.png | 2,0 KB | - | elemen UI | kompres | 580 B |
| label-nama-sendiri.png | 1,7 KB | - | elemen UI | kompres | 572 B |
| label-nama.png | 1,2 KB | - | elemen UI | kompres | 340 B |
| saklar-mati.png | 5,1 KB | - | elemen UI | kompres | 1,7 KB |
| saklar-nyala.png | 5,0 KB | - | elemen UI | kompres | 1,8 KB |
| slot-kosong.png | 6,3 KB | - | elemen UI | kompres | 1,4 KB |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/elemen/latar</code> (7 file, 2,53 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| latar-loket-online.png | 39 KB | - | elemen UI | kompres | 1,7 KB |
| latar-meja.png | 1651 KB | - | elemen UI | kompres | 16 KB |
| latar-menu-tanpa-karakter.png | 120 KB | - | elemen UI | kompres | 33 KB |
| latar-menu-utama.png | 190 KB | - | elemen UI | kompres | 55 KB |
| latar-pilih-mode.png | 193 KB | - | elemen UI | kompres | 62 KB |
| latar-room.png | 308 KB | - | elemen UI | kompres | 59 KB |
| latar-ruang-ganti.png | 92 KB | - | elemen UI | kompres | 18 KB |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/elemen/logo</code> (1 file, 0,05 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| logo-one-of-us.png | 49 KB | - | elemen UI | kompres | 17 KB |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/elemen/panel</code> (7 file, 0,06 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| isian.png | 2,9 KB | - | elemen UI | kompres | 716 B |
| kotak-aksesori-dipakai.png | 4,7 KB | - | elemen UI | kompres | 870 B |
| kotak-aksesori-normal.png | 4,8 KB | - | elemen UI | kompres | 888 B |
| kotak-kode.png | 2,1 KB | - | elemen UI | kompres | 674 B |
| panel-obrolan.png | 9,2 KB | - | elemen UI | kompres | 1,2 KB |
| panel-popup.png | 15 KB | - | elemen UI | kompres | 1,6 KB |
| tiket-gabung.png | 22 KB | - | elemen UI | kompres | 2,6 KB |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/elemen/papan-menu</code> (6 file, 0,04 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| cara-bermain.png | 8,1 KB | - | elemen UI | kompres | 2,7 KB |
| ganti-aksesori.png | 10 KB | - | elemen UI | kompres | 3,3 KB |
| kosong-kanan.png | 3,2 KB | - | elemen UI | kompres | 672 B |
| kosong-kiri.png | 3,2 KB | - | elemen UI | kompres | 638 B |
| main.png | 12 KB | - | elemen UI | kompres | 3,6 KB |
| pengaturan.png | 7,7 KB | - | elemen UI | kompres | 2,5 KB |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/elemen/tombol</code> (34 file, 0,20 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| ikon-acak.png | 3,5 KB | - | elemen UI | kompres | 1,2 KB |
| ikon-keluar.png | 3,4 KB | - | elemen UI | kompres | 1,4 KB |
| ikon-kirim.png | 3,7 KB | - | elemen UI | kompres | 1,4 KB |
| ikon-pengaturan.png | 4,6 KB | - | elemen UI | kompres | 1,4 KB |
| kosong-besar-mati.png | 4,9 KB | - | elemen UI | kompres | 1,2 KB |
| kosong-besar-normal.png | 4,9 KB | - | elemen UI | kompres | 1,5 KB |
| kosong-besar-sorot.png | 5,0 KB | - | elemen UI | kompres | 1,5 KB |
| kosong-besar-tekan.png | 4,9 KB | - | elemen UI | kompres | 1,5 KB |
| kosong-ikon-mati.png | 2,7 KB | - | elemen UI | kompres | 804 B |
| kosong-ikon-normal.png | 2,8 KB | - | elemen UI | kompres | 878 B |
| kosong-ikon-sorot.png | 2,8 KB | - | elemen UI | kompres | 862 B |
| kosong-ikon-tekan.png | 2,8 KB | - | elemen UI | kompres | 902 B |
| kosong-kuning.png | 3,5 KB | - | elemen UI | kompres | 1,1 KB |
| kosong-putih.png | 3,5 KB | - | elemen UI | kompres | 1,1 KB |
| kosong-tomat.png | 3,4 KB | - | elemen UI | kompres | 1,0 KB |
| kosong-toska.png | 3,5 KB | - | elemen UI | kompres | 1,1 KB |
| teks-acak.png | 6,1 KB | - | elemen UI | kompres | 2,1 KB |
| teks-aturan-room.png | 8,4 KB | - | elemen UI | kompres | 3,0 KB |
| teks-batal.png | 4,9 KB | - | elemen UI | kompres | 1,7 KB |
| teks-buat-room.png | 7,2 KB | - | elemen UI | kompres | 2,6 KB |
| teks-gabung.png | 8,9 KB | - | elemen UI | kompres | 3,4 KB |
| teks-keluar-room.png | 7,2 KB | - | elemen UI | kompres | 2,9 KB |
| teks-kembali.png | 6,8 KB | - | elemen UI | kompres | 2,4 KB |
| teks-ketik-ulang-kode.png | 9,6 KB | - | elemen UI | kompres | 3,6 KB |
| teks-main-offline.png | 11 KB | - | elemen UI | kompres | 4,1 KB |
| teks-main-online.png | 11 KB | - | elemen UI | kompres | 4,0 KB |
| teks-mulai-kasus.png | 12 KB | - | elemen UI | kompres | 4,6 KB |
| teks-mulai-pelatihan.png | 8,5 KB | - | elemen UI | kompres | 3,2 KB |
| teks-obrolan.png | 6,7 KB | - | elemen UI | kompres | 2,3 KB |
| teks-pakai.png | 7,6 KB | - | elemen UI | kompres | 2,9 KB |
| teks-salin.png | 5,8 KB | - | elemen UI | kompres | 2,1 KB |
| teks-simpan-aturan.png | 8,2 KB | - | elemen UI | kompres | 3,2 KB |
| teks-simpan-nama.png | 7,6 KB | - | elemen UI | kompres | 3,0 KB |
| teks-tetap-di-sini.png | 7,1 KB | - | elemen UI | kompres | 2,6 KB |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/font</code> (4 file, 0,05 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| LICENSE | 4,3 KB | - | font, tidak disentuh | pertahankan | 4,3 KB |
| lilita-one-latin-400-normal.woff2 | 10 KB | - | font, tidak disentuh | pertahankan | 10 KB |
| rubik-latin-500-normal.woff2 | 19 KB | - | font, tidak disentuh | pertahankan | 19 KB |
| rubik-latin-700-normal.woff2 | 19 KB | - | font, tidak disentuh | pertahankan | 19 KB |

</details>

<details><summary><code>ui-one-of-us/ui-one-of-us/layar</code> (16 file, 6,61 MB)</summary>

| File | Ukuran | Jenis | Alasan | Usulan | Sesudah |
|---|---|---|---|---|---|
| 00-alur-layar.png | 580 KB | b | mockup layar | pindah ke `referensi/` | - |
| 01-menu-utama.png | 312 KB | b | mockup layar | pindah ke `referensi/` | - |
| 02-buat-nama.png | 237 KB | b | mockup layar | pindah ke `referensi/` | - |
| 03-pilih-mode.png | 259 KB | b | mockup layar | pindah ke `referensi/` | - |
| 04-mode-offline.png | 889 KB | b | mockup layar | pindah ke `referensi/` | - |
| 05-mode-online.png | 211 KB | b | mockup layar | pindah ke `referensi/` | - |
| 06-popup-kode-salah.png | 200 KB | b | mockup layar | pindah ke `referensi/` | - |
| 07-room-menunggu.png | 429 KB | b | mockup layar | pindah ke `referensi/` | - |
| 08-room-siap-mulai.png | 437 KB | b | mockup layar | pindah ke `referensi/` | - |
| 09-obrolan-room.png | 437 KB | b | mockup layar | pindah ke `referensi/` | - |
| 10-aturan-room.png | 218 KB | b | mockup layar | pindah ke `referensi/` | - |
| 11-popup-keluar-room.png | 290 KB | b | mockup layar | pindah ke `referensi/` | - |
| 12-ganti-aksesori.png | 333 KB | b | mockup layar | pindah ke `referensi/` | - |
| 13-ganti-warna.png | 250 KB | b | mockup layar | pindah ke `referensi/` | - |
| 14-pengaturan.png | 960 KB | b | mockup layar | pindah ke `referensi/` | - |
| 15-cara-bermain.png | 726 KB | b | mockup layar | pindah ke `referensi/` | - |

</details>
