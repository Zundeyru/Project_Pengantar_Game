# Layer map

Konfigurasi ada di `assets/data/layer-map.json`. Contoh pemakaiannya ada di `tools/uji-paralaks.html`.

## Pemetaan aset lama ke layer baru

| Urutan | Layer | Faktor | Asal | Hasil |
|---|---|---|---|---|
| 0 | langit | 0,05 | layer-1-langit | dipotong selebar yang bisa terlihat, matahari/bulan tetap masuk |
| 1 | latar-jauh | 0,2 | layer-2, `-1-jauh` | dipotong selebar yang bisa terlihat |
| 2 | latar-sedang | 0,5 | layer-2, `-2-dekat` | sama. Tidak ada di map dalam ruangan |
| 3 | utama | 1,0 | layer-3, 4, 5, 6 | digabung menjadi satu gambar per map |
| 4 | karakter | 1,0 | layer-7-npc | posisi NPC saja; gambarnya di `assets/karakter/npc/` |
| 5 | depan-objek | 1,0 | sebagian layer-6 dan loket dari layer-5 | satu file per benda |
| 6 | latar-dekat | 1,3 | dibuat baru dari aset satuan | diperbesar, digelapkan, sedikit kabur |
| 7 | cahaya | 1,0 | layer-8-cahaya | hanya malam, blend additive, disimpan setengah ukuran |

Layer-4 (kereta dan pohon) masuk ke `utama`, bukan `latar-sedang`, karena bendanya menapak di lantai yang sama dengan pemain. Dengan faktor 0,5 benda itu akan terlihat meluncur di tanah.

## Rumus

`xLayar = benda.x - kameraX * faktor`, dengan `kameraX` antara 0 dan `lebarMap - lebarLayar`.

Tidak ada layer yang diulang (`ulang: false`). Celah dicegah dengan lebar gambar: `2560 + (lebarMap - 2560) * faktor`. Karena itu lebar pandang game **tidak boleh lebih dari 2560** (`lebarLayarMaks`) atau lebih dari lebar map. Pada layar yang lebih lebar, beri bilah hitam di kiri dan kanan.

## Benda di depan karakter

Cara lama `terpotongDiBawahY` tidak dipakai lagi.

| Map | Benda |
|---|---|
| kafe | meja kasir, etalase kue, dua meja bundar, konter dapur |
| kantor | meja resepsionis, dua meja kerja |
| rs | meja pendaftaran, meja otopsi |
| polisi | meja jaga |
| stasiun | bagian bawah loket tiket |
| pertokoan | rak buku di depan toko buku |
| apartemen | meja dan televisi |
| lobi | meja kopi |
| sidang | meja rapat, dua podium |

- Benda ini digeser 44 px ke bawah, supaya kakinya berada di depan garis kaki karakter (920) dan sepatu tidak menyembul di bawah meja.
- NPC di belakang meja punya `diBelakang`, dan ikut diturunkan 44 px.
- NPC dengan `jelajah: [kiri, kanan]` berjalan di antara dua titik x itu. Tanpa `jelajah`, NPC tetap di tempat.
- Etalase toko di `pertokoan` dan `kafe-depan` tetap di `utama`, karena berupa jendela di tembok. Kalau dipindah, pemain di trotoar akan hilang di balik tembok toko.
- Meja hakim tetap di `utama`, karena berada di belakang meja rapat.
- Garis polisi (`hanyaSaatTKP`) hanya digambar di map yang menjadi TKP.

## NPC malam

Tidak ada file khusus. Gambar siang ditimpa warna `npcMalam` dari `layer-map.json` (`source-atop`). Pemain diperlakukan sama.
