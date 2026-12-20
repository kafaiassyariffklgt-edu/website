# Templat Program Baharu

Salin folder ini kepada `program/<slug>/` (huruf kecil, guna sempang), kemudian
ganti semua nilai contoh. Jangan simpan folder `_templat` sebagai program sebenar.

Langkah penuh dan penjelasan setiap medan ada dalam [`../README.md`](../README.md).

Ringkasan:

1. `program.json` — identiti, tarikh, lokasi, peserta, slot, tindakan, tentatif.
2. `semasa.json` — biarkan `kemas_kini: []` sebelum program bermula.
3. `laporan.json` — biarkan `status: "belum"` sehingga program tamat.
4. Daftarkan program dalam `data/aktiviti.json` dengan `"folder": "<slug>"`.
5. Jalankan `node tools/bina-statik.mjs` dan `python tools/check-site.py`.
