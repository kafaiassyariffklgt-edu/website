# 22 · Panduan untuk Ejen AI

Dokumen ini ialah manual operasi untuk ejen AI yang bekerja dalam repo ini.
Ia menerangkan cara memuatkan konteks, peraturan yang tidak boleh dilanggar dan
apa yang dimaksudkan dengan “siap”.

## 1. Sebelum mula

Muatkan konteks mengikut urutan:

1. `01-ringkasan-sistem.md`
2. `02-peta-direktori-dan-fail.md`
3. Dokumen berkaitan tugas (lihat jadual dalam `00-indeks-rujukan.md`)
4. `22-panduan-agent-ai.md` (dokumen ini)

Kemudian semak fail sebenar yang akan diubah. Jangan bergantung pada dokumen
sahaja; kod dan data semasa mengalahkan dokumen lama.

## 2. Peraturan tidak boleh dilanggar

1. **Jangan dedahkan rahsia.** Jangan cetak, commit atau salin `.env`,
   `.dev.vars`, `PAPAN_ADMIN_KEY`, `FIRST_LOGIN_PASSWORD`, token GitHub,
   NVIDIA atau MCP.
2. **Jangan sentuh data murid.** Tiada nama, IC, markah, kehadiran atau
   disiplin dalam repo awam atau jawapan.
3. **Jangan reka data.** Jika tiada maklumat, tandakan belum disahkan.
4. **Jangan ubah fail janaan dengan tangan.** Jana semula daripada sumber.
5. **Jangan ubah fail vendor.** Kemas kini melalui versi asal.
6. **Kekalkan Bahasa Melayu** untuk UI dan dokumen.
7. **Guna token dan corak sedia ada**; jangan tambah rangka kerja CSS/JS baharu.
8. **Jangan hardcode** nama program, id atau kandungan khusus dalam komponen generik.
9. **Jangan buang kerja pengguna.** Semak `git status` dan `git diff` dahulu.
10. **Uji sebelum lapor siap.**

## 3. Aliran kerja

```text
1. Fahami tugas
2. Cari fail berkaitan (grep/glob/read)
3. Baca konteks yang cukup
4. Rancang perubahan kecil yang konsisten
5. Edit dengan alat edit/write
6. Jalankan semakan:
   - node --check untuk JS
   - python tools/check-site.py
   - node tools/check-motion.mjs
   - penjana --semak jika data berubah
   - audit pelayar jika UI berubah
7. Uji aliran dalam pelayar jika perlu
8. Lapur: apa berubah, fail, ujian, risiko
```

Jangan buat perubahan besar yang tidak diminta. Jangan refactor seluruh fail
hanya untuk menukar satu teks.

## 4. Di mana mengedit

| Perubahan | Fail |
|---|---|
| Teks/nombor sekolah | `data/*.json` |
| Warna/ruang/token | `css/variables.css` |
| Header/footer/menu | `js/modules/components.js`, `css/layout.css` |
| Interaksi nav | `js/modules/nav.js` |
| Halaman | `pages/*.html` |
| Komponen umum | `css/components.css` |
| Gaya halaman | Modul CSS berkenaan |
| Papan | `pages/papan.html`, `js/papan.js`, `css/papan.css` |
| API Papan | `papan-worker/worker.js`, migrasi |
| Chatbot | `worker/`, `js/modules/chatbot/`, data chatbot |
| Waktu solat | `web-api-module/`, `js/modules/masa-solat-ui.js` |
| Alat/semakan | `tools/` |

## 5. Jangan mengedit

- `js/vendor/**`, `css/vendor/**` (kecuali kemas kini versi).
- `sitemap.xml`, `robots.txt` (jana semula).
- `data/pangkalan-data.json` (jana semula).
- Bahagian janaan `data/chatbot-kontekst.json`.
- `web-api-module/data/waktu-solat-fallback*.json`.
- Fail peribadi di akar.
- `node_modules/`, `.wrangler/`, `.git/`.

## 6. Arahan yang biasa digunakan

```powershell
node tools/serve.mjs
python tools/check-site.py
node tools/check-motion.mjs
node tools/bina-sitemap.mjs --semak
node tools/bina-pangkalan-data.mjs --semak
node --check js/main.js
```

## 7. Definisi “siap”

- Perubahan dibuat pada fail yang betul.
- Tiada ralat sintaks.
- Semakan projek lulus (atau amaran sedia ada dijelaskan).
- Audit pelayar lulus untuk perubahan UI.
- Ujian API/UI lulus untuk perubahan Papan.
- Tiada rahsia atau data peribadi dalam diff.
- Ringkasan akhir menyatakan fail, ujian dan apa yang belum dibuat.

## 8. Tanda bahaya

Berhenti dan semak semula jika:

- Anda akan menjalankan `git add -A` tanpa melihat status.
- Anda akan memadam fail yang tidak anda cipta.
- Anda menemui `.env` atau token dalam output.
- Data yang anda perlukan tiada dan anda terdorong untuk “mengisi” dengan tekaan.
- Satu perubahan memerlukan edit pada 10+ fail yang tidak berkaitan.
- Ujian gagal dan penyelesaiannya ialah melonggarkan ujian.
- Anda tidak pasti sama ada fail itu janaan atau manual.

## 9. Ketidakpastian

- Jika tugasan samar, tanya satu soalan yang jelas atau buat andaian minimum
  yang boleh diterbalikkan, dan nyatakan andaian itu.
- Jika dua sumber bercanggah, ikut kod/data, betulkan dokumen.
- Jika perubahan melibatkan rahsia, pengguna, atau produksi, minta pengesahan
  sebelum bertindak.

## 10. Gaya komunikasi

- Jawab dalam Bahasa Melayu yang ringkas dan profesional.
- Sebut laluan fail yang berubah.
- Jangan tampal rahsia atau data peribadi.
- Akhiri dengan status: siap, sebahagian, atau belum.

## 11. Senarai semak pantas

- [ ] Konteks dimuatkan
- [ ] `git status` disemak
- [ ] Fail yang betul dibaca
- [ ] Perubahan kecil dan konsisten
- [ ] `node --check` / `check-site` / `check-motion`
- [ ] Audit pelayar (jika UI)
- [ ] Ujian Papan (jika berkaitan)
- [ ] Tiada rahsia/PII
- [ ] Ringkasan akhir
