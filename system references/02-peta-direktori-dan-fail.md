# 02 · Peta Direktori dan Fail

Semua laluan adalah relatif kepada akar repo:

```text
C:\Users\rafee\Downloads\KAFA\RASMI\kafai-website-2027\kafai-website-2027\kafai-website\
```

## 1. Struktur peringkat atas

```text
kafai-website/
  index.html                  Halaman utama
  pages/                      Halaman dalam + Papan staf
  css/                        Sistem gaya modular
  js/                         Modul ES pelayar
  data/                       Data awam JSON
  assets/                     Lencana, gambar, poster, fon
  program/                    Satu folder bagi setiap program
  web-api-module/             Modul masa, kalendar dan waktu solat
  worker/                     Worker chatbot NVIDIA + Telegram
  papan-worker/               Worker Papan komuniti + D1 + KV
  tools/                      Pelayan, penjana dan semakan
  dev/                        Makmal gerakan dalaman (noindex)
  docs/                       Dokumen projek sedia ada
  gas-portal/                 Portal pratonton Google Apps Script
  system references/          Set rujukan ini
  sitemap.xml, robots.txt     Fail janaan penerbitan
  README.md                   Gambaran projek
  push.js, push.bat           Aliran kerja push sedia ada
  start.bat, start.sh         Skrip pelayan tempatan
```

Folder lain seperti `.git/`, `.wrangler/`, `.pawprints/`, `node_modules/` dan
fail peribadi di akar **bukan** kandungan projek yang diterbitkan.

## 2. Peranan setiap folder

| Folder | Isi | Siapa yang menyentuhnya |
|---|---|---|
| `pages/` | 16 halaman HTML dalam + `papan.html` | Penyunting kandungan, pembangun UI |
| `css/` | 24 modul CSS + `style.css` | Pereka/pembangun UI |
| `js/` | `main.js`, `paths.js`, `papan.js`, `modules/`, `vendor/` | Pembangun frontend |
| `data/` | Fail JSON awam (termasuk `yuran.json`) | Pentadbir data sekolah |
| `assets/` | Imej, SVG, fon, media | Pereka/pentadbir media |
| `program/` | Folder program berfasa + templat | Penyelaras program |
| `web-api-module/` | Klien masa/kalendar/solat | Pembangun masa & solat |
| `worker/` | Worker chatbot dan Telegram | Pembangun backend |
| `papan-worker/` | Worker komuniti, skema D1, migrasi | Pembangun backend |
| `tools/` | Skrip bina, semak, audit | Penyelenggara |
| `dev/` | Makmal gerakan dalaman | Pereka gerakan |
| `docs/` | Dokumen projek asal | Penyelenggara |
| `gas-portal/` | Portal pratonton Google Apps Script (`code.gs`, `index.html`) | Pembangun GAS |

## 3. Fail penting mengikut tugas

| Jika anda perlu… | Mulakan di |
|---|---|
| Menukar teks/nombor sekolah | `data/site.json`, `data/sekolah.json`, `data/statistik.json` |
| Menambah halaman | `pages/`, `data/sitemap.json`, `tools/bina-sitemap.mjs` |
| Menukar warna/token | `css/variables.css` |
| Menukar header/footer | `js/modules/components.js`, `css/layout.css` |
| Menukar menu/navigasi | `js/modules/components.js`, `js/modules/nav.js` |
| Menukar carian | `js/modules/search.js`, `css/layout.css` |
| Menambah program | `program/<slug>/`, `data/aktiviti.json` |
| Menukar takwim | `js/modules/takwim.js`, `css/takwim.css`, `data/aktiviti.json` |
| Menukar Papan UI | `pages/papan.html`, `js/papan.js`, `css/papan.css` |
| Menukar Papan API/DB | `papan-worker/worker.js`, `papan-worker/schema.sql`, `papan-worker/migrations/` |
| Menukar chatbot | `worker/`, `data/chatbot*.json`, `data/pangkalan-data.json` |
| Menukar waktu solat | `web-api-module/`, `js/modules/masa-solat-ui.js` |
| Menjalankan semakan | `tools/check-site.py`, `tools/check-motion.mjs` |

## 4. Konvensyen nama

- Fail HTML dan CSS: huruf kecil, sempang (`bahan-bacaan.html`,
  `masa-solat.css`).
- Modul JS: camelCase atau nama pendek (`program-countdown.js`,
  `data-bind.js`).
- Folder program: slug huruf kecil dan sempang (`raptai-khatam-2026`).
- Kelas CSS: blok `__elemen`, pengubah `--varian`, keadaan `is-*`
  (contoh `.program-card.is-nearest`).
- Atribut data: `data-<domain>-<bahagian>` (contoh `data-takwim-jadual`,
  `data-roda-action`).
- Token CSS: `--c-*` semantik, `--elev-*`/`--bevel*` bahan, `--t-*` masa.

## 5. Fail peribadi dan tidak diterbitkan

Fail berikut wujud di mesin pembangun tetapi **tidak boleh** dimasukkan ke
dalam commit atau dihantar kepada pelanggan:

```text
.env                  token GitHub/NVIDIA/Admin/Papan
.dev.vars             rahsia Worker tempatan
mcp-connection.txt    URL + token MCP
status.txt            status kerja dalaman
Guru dan Murid terkini.txt
_laporan/             laporan dalaman
server.log, .server.pid
.wrangler/, .pawprints/
kafa-db.json, *.db.json
```

`.gitignore` dan `push.js` menjaga sebahagian daripadanya. Jangan bergantung
kepada itu sahaja: semak `git status` sebelum commit.

## 6. Fail janaan

Fail berikut dijana semula oleh alat; jangan sunting dengan tangan:

- `sitemap.xml`, `robots.txt` — daripada `data/sitemap.json` melalui
  `node tools/bina-sitemap.mjs`.
- `data/pangkalan-data.json` — daripada data awam dan fail program melalui
  `node tools/bina-pangkalan-data.mjs`.
- `data/chatbot-kontekst.json` (bahagian fakta terpilih) — melalui
  `node tools/bina-konteks.mjs`.
- `web-api-module/data/waktu-solat-fallback*.json` — melalui skrip dalam
  `web-api-module/scripts/`.

`data/search-index.json` dan bahagian statik lain boleh dijana oleh
`tools/bina-statik.mjs`; bahagian yuran dijana oleh `tools/bina-yuran.mjs`.
Semak sebelum menyunting manual.

## 7. Saiz dan skala

Repo ini kecil dan tiada `node_modules` yang di-commit. Elakkan menambah
kebergantungan pihak ketiga yang besar. Enjin PDF (`pdf.js`, `flippy-pdf`)
disimpan dalam `js/vendor/` dan dimuatkan secara lazy.

## 8. Bacaan seterusnya

- Peranan setiap halaman: `07-halaman-awam.md`
- Peranan setiap modul JS: `12-modul-javascript.md`
- Peranan setiap fail CSS: `05-susunan-css-dan-komponen.md`
- Sebelum mengubah fail: `22-panduan-agent-ai.md`
