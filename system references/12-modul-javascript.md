# 12 · Modul JavaScript

Titik masuk: `js/main.js` (modul ES, tiada build step).

## 1. Corak permulaan

```js
document.addEventListener('DOMContentLoaded', async () => {
  await jalankan('tetapan', initTetapan);
  await jalankan('data-bind', initDataBind);
  await jalankan('header-footer', mountHeaderFooter);
  await jalankan('nav', initNav);
  // ...
  await jikaWujud('#takwim', 'takwim', initTakwim);
});
```

- `jalankan(nama, fungsi)` menangkap ralat supaya satu modul gagal tidak
  menghentikan modul lain.
- `jikaWujud(pemilih, nama, fungsi)` memulakan modul halaman tertentu hanya jika
  elemen sasarannya wujud.
- `document.documentElement.classList.add('js-ready')` membolehkan CSS
  meningkatkan paparan apabila JS tersedia.
- Semua modul menggunakan `querySelector` dengan `?.` dan `return` awal jika
  elemen tiada.

## 2. Urutan permulaan (ringkas)

```text
tetapan → data-bind → galeri (jika ada) → header-footer → nav
→ instrumen-bar → masa-solat → sesi-sekolah → program-seterusnya
→ carian → borang → butang-peta → ticker → sorotan → chatbot
→ stage / kepimpinan / berita / aktiviti / program-seterusnya-list
→ takwim / roda-nama / perpustakaan (jika elemen wujud)
```

`instrumen-bar` dimulakan sebelum modul data supaya panel mempunyai kontrak
buka/tutup walaupun data solat belum selesai dimuatkan.

## 3. Peta modul

### Teras dan kongsi

| Modul | Peranan |
|---|---|
| `main.js` | Titik masuk; urutan dan pengasingan ralat |
| `paths.js` | Asas URL untuk akar domain atau subfolder GitHub Pages |
| `modules/utils.js` | Pembantu kecil: `esc`, `getJSON`, format tarikh |
| `modules/components.js` | Topbar, navigasi, rel instrumen, footer |
| `modules/nav.js` | Menu mudah alih, submenu, Staff, fokus, `inert` |
| `modules/search.js` | Carian inline navbar |
| `modules/ticker.js` | Pemutar makluman topbar |
| `modules/data-bind.js` | Isi `data-bind` daripada JSON |
| `modules/tetapan.js` | Pusat Tetapan dan localStorage |

### Kandungan dan halaman

| Modul | Peranan |
|---|---|
| `modules/aktiviti.js` | Kad program berfasa dan butiran program |
| `modules/berita.js` | Indeks berita |
| `modules/kepimpinan.js` | Senarai jawatan disahkan |
| `modules/program-countdown.js` | Segmen “Program seterusnya” |
| `modules/takwim.js` | Kalendar, panel hari, senarai, penapis, kiraan detik |
| `modules/forms.js` | Borang pertanyaan → WhatsApp |
| `modules/mapbtn.js` | Butang peta + pratonton |
| `modules/anyflip.js` | Pemapar penerbitan AnyFlip |
| `modules/galeri.js` | Karusel gambar halaman utama |
| `modules/sorotan.js` | Slaid sorotan program |
| `modules/stage.js` | Pentas 3D hero dan butang jeda video |
| `modules/roda-nama.js` | Enjin Roda Nama |

### Instrumen masa

| Modul | Peranan |
|---|---|
| `modules/instrumen-bar.js` | Satu pengawal `data-open`, `aria-expanded`, `inert`, Escape |
| `modules/masa-solat-ui.js` | Data dan paparan waktu solat |
| `modules/sesi-sekolah.js` | Status dan jadual sesi mingguan |

### Pustaka

| Modul | Peranan |
|---|---|
| `modules/library/library.js` | Rak buku, muat lazy enjin, pembaca penuh |
| `modules/library/engine-flippy.js` | Adapter enjin flipbook |

### Chatbot

| Modul | Peranan |
|---|---|
| `modules/chatbot/api.js` | Konfigurasi, endpoint, SSE |
| `modules/chatbot/render.js` | Render jawapan dengan selamat |
| `modules/chatbot/index.js` | Widget, menu, keadaan perbualan |

### Berdiri sendiri

| Modul | Peranan |
|---|---|
| `papan.js` | Papan komuniti staf; tidak menggunakan `main.js` |

## 4. Vendor

- `js/vendor/flippy/` — enjin flipbook PDF (MIT).
- `js/vendor/pdfjs/` — PDF.js dan worker (Apache-2.0).
- Fail vendor tidak boleh disunting sesuka hati; kemas kini melalui versi asal.

## 5. Konvensyen

- ES modules dengan `import`/`export`.
- Tiada bundler, tiada `require`.
- Jangan masukkan rahsia dalam JS pelayar.
- Untuk kandungan pengguna, gunakan `textContent`/`createTextNode`; jangan
  `innerHTML` dengan teks pengguna.
- Bersihkan pendengar dan timer jika modul menyokong `destroy`.
- Hormati `prefers-reduced-motion` dan kelas `reduce-motion`.
- Elakkan kebergantungan luar yang besar.

## 6. Menambah modul baharu

1. Cipta fail dalam `js/modules/`.
2. Eksport `initNama()`.
3. Semak elemen sasaran dan `return` awal.
4. Import dalam `main.js`.
5. Panggil dengan `jikaWujud('[data-nama]', 'nama', initNama)` jika khusus halaman.
6. Tambah gaya dalam modul CSS berkaitan.
7. Uji dengan `node --check` dan audit pelayar.

## 7. Rujukan

- `05-susunan-css-dan-komponen.md`
- `06-navigasi-header-footer.md`
- `18-rel-instrumen-dan-masa-solat.md`
- `22-panduan-agent-ai.md`
