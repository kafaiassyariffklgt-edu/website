# 16 · Galeri, Sorotan, Media dan Pustaka

## 1. Galeri gambar halaman utama

Fail: `js/modules/galeri.js`, `css/galeri.css`, markup dalam `index.html`.

- Tanpa JavaScript: trek gambar ialah bekas gelongsor mendatar dengan
  `scroll-snap`. Semua gambar boleh dilihat dengan menatal.
- Dengan JavaScript (`.is-enhanced`): butang sebelumnya/seterusnya, titik
  navigasi, butang jeda dan putaran automatik.
- Titik navigasi menggunakan `aria-current`; butang main/jeda menggunakan
  `aria-pressed`.
- Butang nav 44px desktop; 44px mudah alih selepas kemas kini.
- `prefers-reduced-motion` menghentikan autoplay dan peralihan.
- `alt` gambar wajib; `alt=""` hanya jika hiasan.

## 2. Sorotan program

Fail: `js/modules/sorotan.js`, `css/sorotan.css`, markup `index.html`.

- Tiga kad bertindan; kad hadapan bergerak keluar untuk mendedahkan kad di
  belakang.
- Keterangan gambar dan butiran program dipaparkan di bawah.
- Butang buka/tutup butiran menggunakan `aria-expanded` dan `inert` pada panel
  tertutup; label bertukar “Butiran program” ↔ “Sembunyikan butiran”.
- Kawalan sebelumnya/seterusnya, main/jeda dan kelajuan menggunakan saiz
  sasaran yang munasabah (44px selepas kemas kini).
- Sorotan dipilih automatik: SEMUA program `disahkan` dengan tarikh sah
  (bukan had 10) daripada `data/aktiviti.json` (tarikh mula menurun, kemudian
  tarikh tamat dan id). Tiada penanda manual `sorotan` diperlukan. `senaraiSorotan`
  disalin di `tools/program.mjs` dan `js/modules/sorotan.js` — mesti kekal sepadan.
- `index.html` statik dijana oleh `tools/program.mjs` (contohnya 01 / 21):
  - plat nombor urutan `.sorotan__seq` (`data-sorotan-seq`) di sebelah label
    `Sorotan program`, dan `data-sorotan-total` di kepala indeks;
  - **rel indeks fizikal** `<ol class="sorotan__rail" data-sorotan-rail>` di
    bawah dua lajur: setiap `<li>` mengandungi `<a class="sorotan__card">`
    (stub tarikh hari/bulan/tahun bergaris putus-putus, tag kategori, tajuk
    dua baris, nombor `01`) dengan `data-sorotan-item="slug"`; item aktif
    menggunakan `aria-current="true"`.
  - Tanpa JavaScript, setiap kad ialah pautan terus ke butiran program
    (`pages/program.html?slug=…`). Dengan JavaScript, klik biasa (tanpa
    Ctrl/Meta/Shift/Alt atau klik tengah) menukar sorotan di tempat, pager
    mengitar semua program (21) dan menatal rel kepada kad aktif (melompat
    serta-merta jika reduced motion). Klik dengan kekunci pengubah dibiarkan
    membuka pautan.
  - Jika rel statik tidak sepadan dengan data semasa, `js/modules/sorotan.js`
    membina semula kad daripada data yang sama.
- Program tanpa gambar menggunakan poster tipografi `.sorotan__poster`:
  bingkai cetak inset (`::before`), tekstur kertas halus (`::after`), nombor
  siri `01 / 21` di kaki poster, dan jenama daripada `data/site.json`
  (`organisasi.nama_singkat`, dihantar melalui `data-sorotan-brand` pada
  `<section>`). Markup penjana dan `createPoster` dalam JS mesti sepadan.
- `node tools/program.mjs bina` menyelaraskan bahagian sorotan statik dengan
  data semasa; `semak` gagal jika tidak selaras.
- Reduced motion mematikan autoplay/peralihan dan tatal licin rel.

## 3. Pentas 3D hero

Fail: `js/modules/stage.js`, `css/hero.css`.

- Lencana 3D/video di atas pentas putih.
- Condong mengikut penuding (rasa fizikal) pada peranti dengan penuding halus.
- Butang jeda/main video.
- Jika autoplay disekat, poster pegun kekal.
- Reduced motion mematikan condong dan animasi.
- Jangan bergantung pada video sahaja; sentiasa ada poster dan `alt`.

## 4. Pustaka PDF

Fail: `js/modules/library/library.js`,
`js/modules/library/engine-flippy.js`, `css/library.css`,
`js/vendor/flippy/`, `js/vendor/pdfjs/`, `data/books.json`.

- `#bookshelf` memaparkan buku mengikut kumpulan.
- Enjin flipbook dimuatkan secara lazy (dynamic import) supaya halaman pantas.
- PDF.js (1.7 MB) hanya dimuatkan apabila buku pertama dibuka.
- Pembaca skrin penuh dengan navigasi halaman, zum dan tutup.
- Pelayan tempatan/produksi mesti menyokong HTTP Range untuk PDF besar.
- `books.json` sengaja kosong jika tiada bahan awam yang disahkan; jangan isi
  dengan buku rekaan.

## 5. AnyFlip

Fail: `js/modules/anyflip.js`, `data/anyflip.json`, `css/aktiviti.css`.

- Kad penerbitan AnyFlip daripada data JSON.
- Pautan membuka sumber asal di tab baharu dengan
  `rel="noopener noreferrer"`.
- Tiada kandungan pihak ketiga disalin ke dalam repo.

## 6. Piawaian media

| Jenis | Format | Keperluan |
|---|---|---|
| Gambar | WebP (utama), JPEG/PNG jika perlu | `alt`, `width`, `height`, `loading="lazy"` untuk bawah lipatan |
| Video | WebM VP9/Opus | `poster`, `controls` atau butang, teks alternatif |
| OG image | JPEG 1200×630 | `og:image`, `og:image:alt` |
| Ikon/logo | SVG atau PNG/WebP | Latar telus jika sesuai |
| Laporan program | WebP/WebM | Kapsyen dan alt |

Peraturan:

- Jangan simpan fail media besar yang tidak digunakan.
- Laluan media relatif kepada halaman atau akar projek mengikut konvensyen.
- Jangan gunakan imej stok untuk menggantikan gambar sekolah sebenar.
- Wajah murid memerlukan kebenaran ibu bapa.
- `check-site.py` mengesan `<img>` tanpa `alt` dan fail yang tidak wujud.

## 7. Reduced motion

Setiap komponen di atas mesti mematuhi:

```css
@media (prefers-reduced-motion: reduce) { … }
html.reduce-motion … { … }
```

`tools/check-motion.mjs` menyemak inventori `data/motion.json` dan fallback.
Jangan tambah animasi tanpa kemas kini inventori jika ia kelas baharu.

## 8. Semakan

1. Uji tanpa JS (galeri masih boleh ditatal).
2. Uji autoplay dan jeda.
3. Uji keyboard: Tab, Enter/Space, Escape.
4. Uji 390px dan desktop.
5. Uji tema gelap dan reduced motion.
6. Buka satu buku PDF; pastikan halaman dimuatkan dan boleh ditutup.
7. Jalankan `python tools/check-site.py` dan `node tools/check-motion.mjs`.

## 9. Rujukan

- `05-susunan-css-dan-komponen.md`
- `12-modul-javascript.md`
- `21-aksesibiliti-prestasi-dan-kualiti.md`
