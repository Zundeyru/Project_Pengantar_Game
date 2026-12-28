# Audio yang masih kurang

Suara di bawah ini sudah dipanggil di kode, tetapi belum ada filenya, jadi sekarang sunyi.

| Nama di kode | Kapan berbunyi | Saran |
|---|---|---|
| `konfeti` | Ledakan konfeti di layar akhir yang menang | Letupan pesta, ±0,6 dtk |
| `jeruji` | Jeruji jatuh menghantam lantai (Impostor kalah) | Benturan besi berat, ±0,8 dtk |
| `kapur` | Garis kapur korban digambar, sekali per korban | Goresan kapur, ±1 dtk |

## Musik yang belum ada

Layar akhir yang kalah belum punya musik sendiri dan sementara memakai `eksplorasi-1`, musik kita yang paling pelan. Gantinya: `musik/kalah`, lambat dan sedih dengan suara hujan, bisa diulang. Setelah filenya ada, ganti namanya di `musicFor` di `public/js/screens/game.js`.

## Cara memasang

1. Simpan filenya sebagai `assets/audio/sfx/<nama>.ogg` (Opus) dan `<nama>.mp3`. Keduanya mono dan tanpa gambar sampul.
2. Di `public/js/audio.js`, bagian `SOUNDS`, ganti `file: null` menjadi `file: "sfx/<nama>"`.
3. Atur `gain` di sana sampai senyaring suara lain, lalu dengarkan di `tools/uji-sfx.html`.
4. Jalankan `node tools/cek-path.js`. Skrip itu memberi tahu kalau salah satu versi filenya belum ada.

## Yang perlu diperbaiki

- **`waktu-hampir-habis` masih pelan** (-28 LUFS). Puncaknya sudah di -1,8 dB, jadi volumenya hanya bisa dinaikkan sekitar 1 dB sebelum pecah. Kalau kurang terdengar, tambah isinya di `tools/buat-sfx.py` (misalnya detak yang lebih panjang), lalu buat ulang filenya.

## Perlu didengarkan tim

Potongan, sambungan ulang, dan urutan musik ditentukan dari pengukuran gelombang suara, bukan dari telinga. Tolong dengarkan:

- **Urutan musik eksplorasi.** `eksplorasi-1` dari mapbacksound2 (paling renggang), `eksplorasi-2` dari mapbacksound3 (makin padat), `eksplorasi-3` dari mapbacksound-1 (ketukan terus-menerus).
- **Sambungan musik.** Bagian akhir yang memudar dipotong, lalu 3 detik terakhir dilebur dengan bagian awal. Tidak ada jeda sunyi, tetapi ketukannya belum tentu pas.
- **`ui-klik` dan `eliminasi`.** Keduanya terukur sekitar -17 LUFS, di bawah target -14, karena bunyinya sangat pendek dan puncaknya sudah mentok.
