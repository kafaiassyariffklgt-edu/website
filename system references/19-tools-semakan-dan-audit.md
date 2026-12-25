# 19 · Alat, Semakan dan Audit

Folder `tools/` mengandungi pelayan tempatan, penjana data dan semakan kualiti.
Tiada kebergantungan luar yang besar; kesemuanya Node/Python biasa.

## 1. Senarai alat

| Alat | Fungsi |
|---|---|
| `serve.mjs` | Pelayan statik tempatan (port lalai 8081), sokongan Range untuk PDF, sekatan fail peribadi |
| `chat-proxy.mjs` | Proksi chatbot tempatan ke NVIDIA NIM (port lalai 8787) |
| `check-site.py` | Semakan integriti laman |
| `check-motion.mjs` | Semakan inventori gerakan dan fallback |
| `bina-sitemap.mjs` | Jana `sitemap.xml` + `robots.txt` daripada `data/sitemap.json` |
| `bina-pangkalan-data.mjs` | Gabungkan data awam untuk chatbot |
| `bina-konteks.mjs` | Kemas kini fakta terpilih chatbot |
| `bina-statik.mjs` | Bina bahagian statik/program |
| `bina-yuran.mjs` | Bina jadual dan akaun bank halaman Yuran daripada `data/yuran.json` + semakan jumlah |
| `program.mjs` | Alat bantu program |
| `tema-awal.js` | Skrip tema awal dalam `<head>` |
| `apply-galeri.ps1` | Ganti bahagian galeri dalam HTML |
| `galeri-bahagian.html` | Serpihan markup galeri |

## 2. `check-site.py`

Semak:

- Sama ada semua pautan dalam HTML wujud.
- Aset (`src`, `href`, CSS `url()`) wujud.
- Anchor `#id` wujud pada halaman sasaran.
- JSON dalam `data/` dan `program/` sah.
- `@import` CSS dan import JS dapat diselesaikan.
- Metadata robots mengikut status `data/site.json` (`rasmi`).
- Tiada id pendua dalam satu halaman.
- Tiada rujukan kepada pangkalan data peribadi (contoh `kafa-db.json`).
- Tiada corak nombor kad pengenalan.
- Tiada sisa jenama PERKIM.
- Halaman `noindex` (`papan`, `tetapan`) hanya diberi amaran, bukan ralat.

```powershell
python tools/check-site.py
```

Kod keluar bukan sifar jika ada ralat. Amaran tidak menggagalkan semakan.

## 3. `check-motion.mjs`

- Membaca `data/motion.json` dan modul CSS.
- Memastikan setiap kelas beranimasi mempunyai fallback
  `prefers-reduced-motion` / `reduce-motion`.
- Melaporkan kelas tanpa rujukan (amaran, bukan ralat).

```powershell
node tools/check-motion.mjs
```

## 4. Penjana dan mod `--semak`

```powershell
node tools/bina-sitemap.mjs
node tools/bina-sitemap.mjs --semak
node tools/bina-pangkalan-data.mjs
node tools/bina-pangkalan-data.mjs --semak
node tools/bina-konteks.mjs
node tools/bina-konteks.mjs --semak
node tools/bina-statik.mjs
node tools/bina-yuran.mjs
node tools/bina-yuran.mjs --semak
```

Mod `--semak` tidak menulis fail; ia keluar dengan kod 1 jika fail janaan tidak
selaras. Jalankan penjana selepas menukar data sumber.

## 5. Pelayan tempatan

```powershell
node tools/serve.mjs           # http://127.0.0.1:8081/
node tools/serve.mjs 6573      # port lain
```

Pelayan menyekat fail peribadi seperti `.env`, `kafa-db.json`, `status.txt` dan
folder laporan. Ia menyokong Range untuk pembaca PDF.

## 6. Audit pelayar (harness di luar repo)

Harness CDP ini digunakan semasa pembangunan dan disimpan di luar repo:

| Harness | Skop | Kriteria lulus |
|---|---|---|
| `audit-ui.cjs` | 16 halaman awam × 1440/390 | 0 ralat konsol, 0 rangkaian gagal, 0 limpahan, 0 `alt` hilang, 0 id pendua, 0 sasaran <32px |
| `audit-width.cjs` | Halaman utama 881–1280px | Tiada limpahan nav/halaman |
| `audit-papan.cjs` | Papan staf + dialog log masuk | Sama seperti audit UI, desktop/mudah alih |
| `uji-nav-ui.cjs` | Navigasi, Staff, submenu, carian, menu mudah alih, suis Tetapan | Semua interaksi dan ARIA lulus |
| `uji-login-ui.cjs` | Dialog log masuk Papan | Tiada tab kod, sampel username dinamik, pautan reset |
| `uji-default-pw-local.cjs` | API auth tempatan | 32 semakan |
| `uji-default-pw-ui.cjs` | Aliran UI Papan | 22 semakan |
| `tools/uji-senarai-semak-papan.cjs` | API senarai semak persediaan Papan | 20 semakan; perlu Worker tempatan |

Nota: harness menggunakan Chrome headless pada port debug berbeza dan pelayan
statik tempatan. Jalankan `node tools/serve.mjs` dan Worker tempatan dahulu jika
diperlukan.

## 7. Semakan minimum sebelum hantar

```powershell
python tools/check-site.py
node tools/check-motion.mjs
node tools/bina-sitemap.mjs --semak
node tools/bina-pangkalan-data.mjs --semak
node tools/bina-yuran.mjs --semak
node --check js/main.js
```

Tambah audit pelayar untuk perubahan UI, dan ujian API/UI untuk perubahan Papan.

## 8. Bila semakan gagal

1. Baca mesej dengan teliti; ia menyebut fail dan baris.
2. Betulkan punca, bukan menyembunyikan amaran.
3. Jika data janaan tidak selaras, jalankan penjana yang betul.
4. Jika pautan/anchor tiada, betulkan HTML atau data.
5. Jangan tambah pengecualian baharu tanpa sebab.
6. Ulang semakan sehingga lulus.

## 9. Rujukan

- `11-data-json-dan-sumber-kebenaran.md`
- `20-git-deploy-dan-aliran-kerja.md`
- `21-aksesibiliti-prestasi-dan-kualiti.md`
