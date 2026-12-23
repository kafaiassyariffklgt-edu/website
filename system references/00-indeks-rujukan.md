# 00 · Indeks Rujukan Sistem

Dokumen ini ialah pintu masuk kepada set rujukan sistem dalam folder
`system references/`. Ia ditulis untuk dua pembaca:

- **Manusia** yang menyelenggara laman, Worker atau kandungan sekolah.
- **Ejen AI / model bahasa** yang perlu memahami repo ini sebelum mengubah kod,
  data atau dokumentasi.

Setiap dokumen menerangkan satu lapisan sistem. Kod dan data sebenar kekal
menjadi sumber kebenaran; dokumen ini menerangkan kontrak, sebab dan lokasi.

---

## 1. Cara membaca mengikut tugas

| Tugas | Baca dahulu | Kemudian |
|---|---|---|
| Memahami projek | `01-ringkasan-sistem.md` | `02-peta-direktori-dan-fail.md` |
| Mengubah UI/CSS | `03-dna-reka-lencana.md` | `04-sistem-token-css.md`, `05-susunan-css-dan-komponen.md` |
| Mengubah navigasi/header/footer | `06-navigasi-header-footer.md` | `21-aksesibiliti-prestasi-dan-kualiti.md` |
| Menambah/mengubah halaman | `07-halaman-awam.md` | `11-data-json-dan-sumber-kebenaran.md` |
| Kerja pada Papan komuniti | `08-papan-komuniti-staf.md` | `09-papan-worker-api-d1-kv.md`, `10-auth-keselamatan-dan-privasi.md` |
| Kerja pada Worker/API | `09-papan-worker-api-d1-kv.md` | `10-auth-keselamatan-dan-privasi.md`, `20-git-deploy-dan-aliran-kerja.md` |
| Mengubah data sekolah | `11-data-json-dan-sumber-kebenaran.md` | `19-tools-semakan-dan-audit.md` |
| Menambah modul JS | `12-modul-javascript.md` | `05-susunan-css-dan-komponen.md` |
| Kerja pada program/takwim | `13-program-berfasa.md` | `14-takwim-dan-program.md` |
| Kerja pada Roda Nama | `15-roda-nama.md` | `19-tools-semakan-dan-audit.md` |
| Kerja pada galeri/media/pustaka | `16-galeri-sorotan-media-dan-pustaka.md` | `05-susunan-css-dan-komponen.md` |
| Kerja pada chatbot/waktu solat | `17-chatbot-dan-web-api-module.md` | `18-rel-instrumen-dan-masa-solat.md` |
| Menyemak projek | `19-tools-semakan-dan-audit.md` | `20-git-deploy-dan-aliran-kerja.md` |
| Sebelum bertindak sebagai ejen | `22-panduan-agent-ai.md` | semua dokumen berkaitan tugas |

---

## 2. Senarai penuh dokumen

| Fail | Isi ringkas |
|---|---|
| `00-indeks-rujukan.md` | Indeks ini; cara membaca dan hierarki sumber |
| `01-ringkasan-sistem.md` | Gambaran besar, pengguna, runtime dan prinsip |
| `02-peta-direktori-dan-fail.md` | Peta folder, fail dan tempat kerja mengikut tugas |
| `03-dna-reka-lencana.md` | DNA visual “Lencana”: bahan, warna, tipografi, gerakan |
| `04-sistem-token-css.md` | Token CSS, tema, kontras, ketumpatan dan gerakan |
| `05-susunan-css-dan-komponen.md` | Susunan import CSS, peranan fail dan bahasa komponen |
| `06-navigasi-header-footer.md` | Topbar, navigasi, submenu, Staff, carian, menu mudah alih, footer |
| `07-halaman-awam.md` | Peranan setiap halaman HTML dan cara menambah halaman |
| `08-papan-komuniti-staf.md` | Papan komuniti staf: ciri, aliran, keadaan dan fail |
| `09-papan-worker-api-d1-kv.md` | Worker Papan, API, skema D1, KV media dan deploy |
| `10-auth-keselamatan-dan-privasi.md` | Identiti, kata laluan, sesi, reset, peranan dan privasi |
| `11-data-json-dan-sumber-kebenaran.md` | Semua fail JSON, bentuk data, penjana dan peraturan |
| `12-modul-javascript.md` | Peta modul JS, urutan permulaan dan konvensyen |
| `13-program-berfasa.md` | Sistem folder program dan kitaran hayat program |
| `14-takwim-dan-program.md` | Takwim persekolahan, penapis, fasa dan kiraan detik |
| `15-roda-nama.md` | Roda Nama: kontrak, keadaan, keadilan rawak dan API |
| `16-galeri-sorotan-media-dan-pustaka.md` | Galeri, sorotan, pentas 3D, pustaka PDF dan media |
| `17-chatbot-dan-web-api-module.md` | Chatbot AI, Worker NVIDIA dan modul masa/waktu solat |
| `18-rel-instrumen-dan-masa-solat.md` | Rel waktu solat/sesi/program dan rantaian fallback |
| `19-tools-semakan-dan-audit.md` | Alat bina, semak dan audit pelayar |
| `20-git-deploy-dan-aliran-kerja.md` | Git, GitHub Pages, Worker Cloudflare dan aliran kerja |
| `21-aksesibiliti-prestasi-dan-kualiti.md` | Aksesibiliti, reduced motion, prestasi dan piawaian ujian |
| `22-panduan-agent-ai.md` | Peraturan operasi untuk ejen AI dalam repo ini |

---

## 3. Hierarki sumber kebenaran

Apabila dua sumber bercanggah, ikut urutan ini:

1. **Kod dan data yang berjalan** (`js/`, `css/`, `data/`, `papan-worker/`).
2. **Fail konfigurasi dan skrip semakan** (`tools/`, `wrangler.toml`, `.gitignore`).
3. **Dokumen dalam `system references/`** (set ini).
4. **Dokumen lama dalam `docs/` dan `README.md`** (masih berguna, tetapi boleh
   ketinggalan zaman berbanding kod).

Jika anda menemui percanggahan, jangan teka: semak kod, betulkan dokumen yang
salah, dan catat perubahan dalam laporan kerja.

---

## 4. Peta dokumen sedia ada

Repo ini sudah mempunyai beberapa dokumen sebelum set rujukan ini. Ringkasannya:

| Dokumen sedia ada | Diringkaskan dalam |
|---|---|
| `README.md` | `01`, `02`, `11`, `19`, `20` |
| `docs/ui-ux-sistem.md` | `03`, `04`, `05`, `21` |
| `docs/roda-nama-ui-ux.md` | `15` |
| `docs/rel-instrumen.md` | `18` |
| `docs/pelan-telegram-pwa.md` | `17`, `20` |
| `docs/senarai-semak-data-sekolah.md` | `11` |
| `docs/arahan_gemini_cara_log_in_sistem.md` | `08`, `10` |
| `program/README.md` | `13` |
| `program/_templat/README.md` | `13` |
| `web-api-module/README.md` | `17` |
| `web-api-module/data/rujukan-2027/README.md` | `17` |
| `worker/README.md` | `17`, `20` |

Dokumen lama tidak dipadam. Set ini menjadi lapisan rujukan yang lebih lengkap
untuk ejen dan penyelenggara.

---

## 5. Konvensyen penulisan

- Semua laluan fail adalah relatif kepada akar repo
  `kafai-website/`.
- Bahasa Melayu digunakan untuk dokumentasi dan UI. Istilah teknikal Inggeris
  kekal apabila ia lebih tepat (contoh: *Worker*, *commit*, *fallback*).
- Jangan masukkan nilai rahsia (`.env`, token, kata laluan) dalam dokumen.
  Sebut **nama** rahsia sahaja, contoh `PAPAN_ADMIN_KEY`.
- Jangan masukkan data murid atau data peribadi guru.
- Contoh kod mestilah pendek dan betul; jangan reka API yang tidak wujud.
- Apabila menambah fail rujukan baharu, kemas kini jadual dalam dokumen ini.

---

## 6. Penyelenggaraan set ini

Set rujukan ini disimpan dalam `system references/` dan boleh dibaca oleh
sesiapa yang mempunyai akses kepada repo. Ia bukan laman awam yang dipautkan
dalam navigasi, tetapi fail statik tetap boleh diakses jika URL diketahui.
Oleh itu, **tiada rahsia atau data peribadi** boleh dimasukkan.

Semak semula dokumen ini apabila:

- menambah folder atau subsistem baharu;
- menukar kontrak API, auth atau data;
- menukar token reka bentuk atau breakpoint;
- menambah alat semakan atau ujian;
- memindahkan fail besar antara folder.
