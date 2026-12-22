# Sistem Program Berfasa — KAFAI As-Syariff Telok Datok

Setiap program mempunyai **satu folder** di bawah `program/<slug>/` yang menyimpan
kandungan penuh mengikut kitaran hayat:

```
akan datang (persediaan)  →  sedang berlangsung (laporan semasa)  →  selepas program (laporan & penilaian)
```

Halaman `pages/program.html` membaca folder ini secara automatik. Fasa program
ditentukan daripada tarikh hari ini (zona `Asia/Kuala_Lumpur`) dan julat tarikh
program; tiada data rekaan diisi untuk fasa yang belum berlaku.

## Struktur folder

```
program/
  README.md                 ← dokumen ini
  _templat/                 ← salinan asas untuk program baharu
    program.json
    semasa.json
    laporan.json
  <slug>/
    program.json            ← identiti, tentatif, peserta, tindakan wajib
    semasa.json             ← kemas kini semasa program berlangsung
    laporan.json            ← laporan akhir: hasil/dapatan, dokumentasi, rumusan, kelebihan, penambahbaikan
```

### `program.json`

Medan utama (rujukan penuh: `_templat/program.json`):

| Medan | Fungsi |
|---|---|
| `slug`, `tajuk`, `kategori`, `ringkas` | Mesti selari dengan entri dalam `data/aktiviti.json` |
| `tarikh_mula`, `tarikh_tamat` | Julat tarikh `YYYY-MM-DD`; menentukan fasa automatik |
| `masa`, `lokasi` | Dipaparkan pada kad dan fakta program (mesti selari dengan `data/aktiviti.json`) |
| `pengenalan` | Perenggan pembuka bahagian persediaan |
| `peserta` | `{ jumlah, ringkas, senarai: [{ nama, jawatan }] }` |
| `tindakan` | Senarai tindakan wajib / makluman penting |
| `slot` | Senarai slot utama `{ no, tajuk, catatan? }` |
| `tentatif` | Senarai hari `{ hari, tarikh, tajuk, item: [{ masa?, slot?, tajuk, butiran?, jenis? }] }` |
| `nota` | Nota privasi / makluman awam (pilihan) |
| `sumber` | Sumber tentatif atau dokumen rujukan |
| `gambar` | Senarai gambar kad program `{ src, alt, kapsyen? }` (laluan dari akar laman) |
| `pautan` | Senarai pautan bahan luaran `{ label, url, keterangan? }` (cth. Padlet) |

### `semasa.json` (fasa sedang berlangsung)

| Medan | Fungsi |
|---|---|
| `status` | `belum_mula` · `aktif` · `selesai` |
| `dikemaskini` | Tarikh kemas kini terakhir |
| `ringkasan` | Ringkasan pendek status semasa |
| `catatan` | Ayat penerangan apabila belum ada kemas kini |
| `kemas_kini` | Senarai `{ masa, tajuk, teks, slot? }` — terbaharu dahulu |
| `slot` | Status setiap slot: `{ no, status: "dijadualkan" \| "semasa" \| "selesai" \| "ditunda", catatan }` |

### `laporan.json` (fasa selepas program)

`status`: `belum` · `draf` · `disahkan`.

| Seksyen | Medan | Kandungan |
|---|---|---|
| 01 Laporan & hasil | `laporan.ringkasan`, `laporan.metrik`, `laporan.hasil`, `laporan.dapatan` | Ringkasan pelaksanaan, angka utama (`{ label, nilai }`), hasil dan dapatan |
| 02 Dokumentasi | `dokumentasi.ringkasan`, `dokumentasi.gambar` | Galeri gambar WebP `{ src, alt, kapsyen }` atau video WebM `{ src, poster, jenis: "video", alt, kapsyen }` (laluan dari akar laman, cth. `assets/img/...`) |
| 03 Rumusan | `rumusan.perenggan`, `rumusan.petikan` | Perenggan rumusan dan petikan `{ teks, oleh }` |
| 04 Kelebihan | `kelebihan` | Senarai kekuatan program (teks atau `{ tajuk, huraian }`) |
| 05 Penambahbaikan | `penambahbaikan` | Senarai cadangan penambahbaikan (teks atau `{ tajuk, huraian }`) |
| Tindakan susulan | `tindakan_susulan` | Senarai tindakan selepas program (pilihan) |

## Menambah program baharu

1. Salin `program/_templat/` kepada `program/<slug>/`. Guna huruf kecil dan sempang.
2. Isi `program.json`, `semasa.json` dan `laporan.json`. Biarkan bahagian yang belum
   berlaku kosong — UI akan memaparkan keadaan "belum tersedia" secara automatik.
3. Tambah entri dalam `data/aktiviti.json` dengan `slug`, `tajuk`, `tarikh`,
   `tarikh_tamat` (jika lebih sehari), `kategori`, `status`, `status_program`
   (pilihan: `selesai` untuk menamatkan fasa lebih awal), `ringkas`, `masa`,
   `lokasi`, `caption` dan `"folder": "<slug>"`.
4. Jalankan:

```bash
node tools/bina-statik.mjs
python tools/check-site.py
node tools/check-motion.mjs
```

`tools/check-site.py` akan mengesahkan fail JSON program dan memastikan medan
kongruen dengan `data/aktiviti.json`.

## Fasa automatik

| Fasa | Syarat | Dipaparkan |
|---|---|---|
| `akan-datang` | `hari_ini < tarikh_mula` | Persediaan, tentatif, tindakan wajib; seksyen semasa & selepas program bertanda belum tersedia |
| `sedang-berlangsung` | `tarikh_mula ≤ hari_ini ≤ tarikh_tamat` | Kemas kini semasa dan status slot |
| `selepas` | `hari_ini > tarikh_tamat` | Laporan, dokumentasi, rumusan, kelebihan dan penambahbaikan |

Medan pilihan `status_program: "selesai"` dalam `data/aktiviti.json` atau
`program.json` menetapkan fasa kepada `selepas` walaupun `tarikh_tamat` belum
berlalu, contohnya selepas majlis bersurai pada hari terakhir program.

## Privasi & kandungan

- Tiada nama murid, nombor kad pengenalan, markah, kehadiran atau rekod disiplin murid.
- Status kehadiran atau cuti guru tidak disiarkan; rujuk pejabat sekolah.
- Jangan masukkan nota dalaman atau data peribadi ke dalam folder `program/` kerana
  semua fail di bawah folder ini boleh dibaca awam apabila laman diterbitkan.
