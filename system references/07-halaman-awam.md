# 07 · Halaman Awam

## 1. Inventori halaman

| Fail | Tajuk | Peranan | Robots |
|---|---|---|---|
| `index.html` | Laman Web Rasmi | Hero, sorotan program, program seterusnya, statistik | index |
| `pages/tentang.html` | Tentang Sekolah | Profil, sejarah, visi/misi, statistik, AJK terdahulu | index |
| `pages/kepimpinan.html` | Kepimpinan | Senarai jawatan daripada `data/kepimpinan.json` | index |
| `pages/kurikulum.html` | Kurikulum | Mata pelajaran, tahap, UPKK, sahsiah | index |
| `pages/program.html` | Program Sekolah | Kad program, penapis, butiran `?slug=` | index |
| `pages/takwim.html` | Takwim Persekolahan | Kalendar bulan, senarai, panel hari, penapis | index |
| `pages/pendaftaran.html` | Pendaftaran Murid | Panduan, dokumen, soalan lazim, WhatsApp | index |
| `pages/yuran.html` | Yuran Sekolah 2026 | Ringkasan A+B, jadual Pakej A/B, akaun Bank Islam, kaedah bayaran | index |
| `pages/pencapaian.html` | Pencapaian | Rekod pencapaian yang disahkan | index |
| `pages/kokurikulum.html` | Kokurikulum | Unit dan aktiviti kokurikulum | index |
| `pages/prasarana.html` | Prasarana | Kemudahan sekolah | index |
| `pages/bahan-bacaan.html` | Bahan Bacaan | Rujukan rasmi, rak buku PDF, AnyFlip | index |
| `pages/roda-nama.html` | Roda Nama | Alat cabutan rawak generik | index |
| `pages/jaringan.html` | Jaringan & Rujukan | Agensi, pautan, hubungan | index |
| `pages/berita.html` | Berita & Pengumuman | Indeks berita (kini kosong) | index |
| `pages/hubungi.html` | Hubungi Kami | Hubungan, peta, borang WhatsApp | index |
| `pages/tetapan.html` | Tetapan | Tema, saiz teks, gerakan, kontras, ketumpatan | **noindex** |
| `pages/papan.html` | Papan KAFA | Komuniti staf | **noindex** |
| `dev/motion-lab.html` | Makmal Gerak | Makmal gerakan dalaman | **noindex** |

Fail `kafai_as_syariff_studio_vektor_kesan_css_profesional.html` di akar ialah
studio vektor/eksperimen reka bentuk, bukan sebahagian daripada navigasi awam.

## 2. Anatomi halaman standard

```html
<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>… | KAFAI As-Syariff Telok Datok (BYT1005)</title>
  <meta name="description" content="…">
  <meta name="robots" content="index, follow">
  <meta name="theme-color" content="#137a4a">
  <link rel="icon" …>
  <link rel="canonical" href="https://kafaiassyariffklgt-edu.github.io/website/pages/…">
  <meta property="og:*" …>
  <link rel="stylesheet" href="../css/style.css">
  <script type="module" src="../js/main.js"></script>
</head>
<body class="page-…">
  <a class="skip-link" href="#main">Langkau ke kandungan</a>
  <div id="site-header"></div>
  <main id="main">
    <section class="page-hero">…</section>
    <section class="container section">…</section>
  </main>
  <div id="site-footer"></div>
</body>
</html>
```

Nota:

- `pages/papan.html` ialah pengecualian: ia memuatkan `css/papan.css` dan
  `js/papan.js` sahaja, bukan `style.css`/`main.js`.
- `pages/tetapan.html` memuatkan `main.js` tanpa skrip inline.
- `pages/yuran.html` mempunyai bahagian statik (ringkasan, jadual dan akaun
  bank) yang dijana daripada `data/yuran.json` oleh `node tools/bina-yuran.mjs`.
  Jangan sunting markup di antara penanda `<!-- statik:yuran-* -->` dengan
  tangan; ubah JSON dan jana semula.
- Skrip tema awal dimasukkan dalam `<head>` oleh `tools/tema-awal.js` semasa
  halaman dibina/dikemas kini.

## 3. Metadata dan penerbitan

- `data/site.json` status `rasmi` menentukan mod `check-site.py`.
- Halaman awam: `index, follow` + `canonical`.
- Halaman utiliti (`tetapan`, `papan`) dan `dev/`: `noindex`.
- `sitemap.xml` dan `robots.txt` dijana daripada `data/sitemap.json` melalui
  `node tools/bina-sitemap.mjs`.
- Halaman `noindex` dilangkau secara automatik daripada sitemap.
- OG image asas: `assets/img/og-sekolah.jpg` (1200×630).

Selepas menambah halaman:

1. Tambah fail HTML.
2. Tambah entri dalam `data/sitemap.json`.
3. Jalankan `node tools/bina-sitemap.mjs`.
4. Jalankan `python tools/check-site.py`.
5. Uji di desktop dan 390px.

## 4. Gaya halaman

- Setiap halaman dalam bermula dengan `.page-hero` + `.breadcrumb` + `<h1>`.
- Seksyen menggunakan `.container .section`.
- Gunakan `.section--alt` untuk jalur selang-seli.
- `.section--tight` untuk jarak lebih rapat.
- Jangan letak `<h1>` lebih daripada satu.
- Jangan guna `<div>` kosong untuk jarak; gunakan kelas susun atur.

## 5. Pautan dan aset

- Semua pautan relatif kepada halaman semasa atau akar projek mengikut
  konvensyen sedia ada. `check-site.py` mengesan pautan root mutlak yang salah.
- Imej mesti mempunyai `alt` (boleh kosong untuk hiasan).
- Fail media sebenar mesti ada; jangan rujuk fail yang tidak wujud.
- Jangan tambah `noindex` pada halaman awam tanpa sebab.

## 6. Data-binding

Halaman boleh menggunakan `data-bind="statistik.murid.jumlah"` untuk nilai
daripada `data/*.json`. Teks dalam HTML ialah nilai sandaran jika JavaScript
gagal. Jangan tulis nilai yang bercanggah dengan JSON.

## 7. Kandungan

- Tiada data murid.
- Nama guru hanya jika disahkan dalam data.
- Jangan reka yuran, tarikh pendaftaran atau pencapaian.
- Jika belum ada data, biarkan ruang kosong/keadaan “belum disahkan”.
- Bahasa Melayu, ringkas dan jelas.

## 8. Rujukan

- `02-peta-direktori-dan-fail.md`
- `05-susunan-css-dan-komponen.md`
- `11-data-json-dan-sumber-kebenaran.md`
- `19-tools-semakan-dan-audit.md`
