# 13 · Program Berfasa

Sumber penuh: `program/README.md` dan `program/_templat/README.md`.

## 1. Konsep

Setiap program mempunyai satu folder di bawah `program/<slug>/` yang menyimpan
kandungan sepanjang kitaran hayat:

```text
akan datang (persediaan)
   → sedang berlangsung (laporan semasa)
      → selepas program (laporan dan penilaian)
```

Fasa ditentukan daripada tarikh hari ini (zon `Asia/Kuala_Lumpur`) dan julat
tarikh program. Tiada data rekaan diisi untuk fasa yang belum berlaku.

## 2. Struktur folder

```text
program/
  README.md
  _templat/
    program.json
    semasa.json
    laporan.json
  <slug>/
    program.json
    semasa.json
    laporan.json
```

Semua fail di bawah `program/` boleh dibaca awam apabila laman diterbitkan.
Jangan simpan nota dalaman atau data peribadi di sini.

## 3. `program.json`

| Medan | Fungsi |
|---|---|
| `slug`, `tajuk`, `kategori`, `ringkas` | Mesti selari dengan `data/aktiviti.json` |
| `tarikh_mula`, `tarikh_tamat` | Julat `YYYY-MM-DD`; menentukan fasa |
| `masa`, `lokasi` | Dipaparkan pada kad dan fakta |
| `pengenalan` | Perenggan pembuka |
| `peserta` | `{ jumlah, ringkas, senarai: [{ nama, jawatan }] }` |
| `tindakan` | Tindakan wajib / makluman |
| `slot` | Slot utama `{ no, tajuk, catatan? }` |
| `tentatif` | Hari dan item `{ masa?, slot?, tajuk, butiran?, jenis? }` |
| `nota` | Nota privasi / makluman awam |
| `sumber` | Sumber tentatif atau dokumen rujukan |
| `gambar` | `{ src, alt, kapsyen? }` |
| `pautan` | `{ label, url, keterangan? }` (contoh Padlet) |

## 4. `semasa.json`

Untuk fasa sedang berlangsung:

| Medan | Fungsi |
|---|---|
| `status` | `belum_mula`, `aktif`, `selesai` |
| `dikemaskini` | Tarikh kemas kini |
| `ringkasan` | Ringkasan pendek |
| `catatan` | Penerangan jika belum ada kemas kini |
| `kemas_kini` | `{ masa, tajuk, teks, slot? }`, terbaharu dahulu |
| `slot` | `{ no, status: dijadualkan/semasa/selesai/ditunda, catatan }` |

## 5. `laporan.json`

`status`: `belum`, `draf` atau `disahkan`.

| Seksyen | Medan |
|---|---|
| Laporan & hasil | `laporan.ringkasan`, `metrik`, `hasil`, `dapatan` |
| Dokumentasi | `dokumentasi.gambar` (WebP / video WebM dengan poster) |
| Rumusan | `rumusan.perenggan`, `rumusan.petikan` |
| Kelebihan | `kelebihan` |
| Penambahbaikan | `penambahbaikan` |
| Tindakan susulan | `tindakan_susulan` |

## 6. Fasa automatik

| Fasa | Syarat | Dipaparkan |
|---|---|---|
| `akan-datang` | hari ini < tarikh mula | Persediaan, tentatif, tindakan |
| `sedang-berlangsung` | dalam julat tarikh | Kemas kini semasa, status slot |
| `selepas` | hari ini > tarikh tamat | Laporan, dokumentasi, rumusan |

`status_program: "selesai"` dalam `data/aktiviti.json` atau `program.json`
menamatkan fasa lebih awal.

## 7. Menambah program

1. Salin `program/_templat/` ke `program/<slug>/` (huruf kecil, sempang).
2. Isi `program.json`, `semasa.json`, `laporan.json`. Biarkan bahagian yang
   belum berlaku kosong.
3. Tambah entri dalam `data/aktiviti.json` dengan `slug`, `tajuk`, `tarikh`,
   `tarikh_tamat` (jika perlu), `kategori`, `status`, `status_program`
   (pilihan), `ringkas`, `masa`, `lokasi`, `caption` dan `"folder": "<slug>"`.
4. Jalankan:

```powershell
node tools/program.mjs bina --tanpa-semak
python tools/check-site.py
node tools/check-motion.mjs
```

Cara lebih mudah:

- Tempatan: `node tools/program.mjs tambah ...` mencipta folder
  `program/<slug>/` + 3 fail JSON + entri `data/aktiviti.json` secara automatik.
- Papan KAFA (`/program-flow`): draf program baharu atau kemas kini program
  sedia ada diterbitkan melalui “Terbit satu klik”; workflow
  `.github/workflows/terbit-program.yml` menjalankan `tools/terbit-program.mjs`
  yang mencipta folder bagi program baharu dan menyelaraskan `program.json`
  sedia ada sebelum menjana & menyemak laman.

`check-site.py` mengesahkan JSON program dan medan yang mesti selari dengan
`data/aktiviti.json`.

## 8. Paparan

- `pages/program.html` membaca folder secara automatik.
- Kad program dalam `index.html` dan `pages/program.html`.
- Butiran melalui `?slug=<slug>`.
- Fasa menentukan seksyen yang dipaparkan.
- Media dokumentasi mesti WebP/WebM dengan `alt` dan kapsyen.

## 9. Privasi

- Tiada nama murid, IC, markah, kehadiran atau disiplin.
- Status kehadiran/cuti guru tidak disiarkan.
- Jangan masukkan nota dalaman dalam folder program kerana ia awam.
- Gambar dengan wajah murid memerlukan kebenaran ibu bapa.

## 10. Folder semasa

Repo mempunyai satu folder program bagi setiap entri `data/aktiviti.json`
(lebih 180 program; contoh `raptai-khatam-2026`, `lawatan-2026`, `hkm-2026`)
dan satu `_templat`. Jangan anggap `_templat` sebagai program sebenar.
