# 01 · Ringkasan Sistem

## 1. Apa itu projek ini

Laman web rasmi **KAFA Integrasi As-Syariff Telok Datok** (kod JAKIM
`BYT1005`), sebuah sekolah KAFA Integrasi di Telok Datok, Banting, Kuala
Langat, Selangor. Laman ini menerbitkan profil sekolah, kepimpinan,
kurikulum, program, takwim, pendaftaran, pencapaian, prasarana, bahan bacaan,
jaringan, berita dan hubungan.

Di samping laman awam, repo ini mengandungi dua sistem bersebelahan:

1. **ASY-SYARIFF BOT** — widget chatbot AI dan Worker Cloudflare untuk
   menjawab soalan berdasarkan data awam sekolah.
2. **Papan Komuniti Staf** — papan perbincangan dalaman untuk guru/staf
   (`pages/papan.html`) dengan Worker Cloudflare, D1 dan KV media.

## 2. Tiga runtime

```text
Pelayar
  ├── GitHub Pages            laman statik HTML/CSS/JS (tanpa build)
  ├── Cloudflare Worker       chatbot: /api/chat, /telegram/webhook, /health
  └── Cloudflare Worker       Papan: /api/*, /media/*  + D1 + KV
```

| Runtime | Lokasi | Peranan |
|---|---|---|
| Laman statik | GitHub Pages (`kafaiassyariffklgt-edu.github.io/website/`) | Semua halaman awam, aset, data JSON |
| Worker chatbot | `worker/` → `https://asyariff-bot.asyariff-kafa.workers.dev` | Proksi AI NVIDIA NIM, alat data, webhook Telegram |
| Worker Papan | `papan-worker/` → `https://papan-worker.asyariff-kafa.workers.dev` | Auth staf, komuniti, media, admin |

Laman statik tidak mempunyai pangkalan data. Semua keadaan dinamik berada dalam
Worker masing-masing.

## 3. Pengguna dan keperluan

| Pengguna | Keperluan utama |
|---|---|
| Ibu bapa / orang awam | Maklumat sekolah, pendaftaran, hubungan, program, takwim yang tepat |
| Guru / staf | Papan komuniti, saluran, DM, ruang guru, kata laluan sendiri |
| Admin sekolah | Cipta akaun, reset kata laluan, urus saluran, semak status pengguna |
| Penyelenggara / ejen AI | Kod yang konsisten, data satu sumber, semakan automatik, tiada rahsia bocor |

**Murid** bukan pengguna sistem ini. Tiada akaun murid, markah, kehadiran
atau rekod disiplin disimpan.

## 4. Keupayaan utama

- 17 halaman HTML awam/utiliti termasuk halaman utama dan Papan staf.
- Navigasi dikongsi, carian inline, ticker makluman, waktu solat dan sesi
  persekolahan dalam satu rel instrumen.
- Takwim persekolahan penuh dan halaman program berfasa.
- Galeri gambar, sorotan program, pentas 3D hero dan pustaka PDF.
- Roda Nama sebagai alat rawak generik.
- Pusat Tetapan Paparan (tema, saiz teks, gerakan, kontras, ketumpatan).
- Chatbot AI dengan pangkalan pengetahuan dan alat data awam.
- Papan komuniti staf dengan auth, saluran, post, komen, reaksi, DM dan
  ruang guru.

## 5. Aliran data utama

```text
data/*.json  ──►  js/modules/*  ──►  HTML halaman
     │                 │
     │                 └──►  worker/ (chatbot membaca data awam)
     │
     └──►  tools/bina-*  ──►  fail janaan (pangkalan-data, konteks, sitemap)

pages/papan.html  ──►  papan-worker/  ──►  D1 (teks) + KV (media)
```

Prinsip: **ubah data sekali**, bukan menyalin nilai ke banyak halaman.
HTML menyimpan nilai sandaran; JavaScript menggantikannya apabila data berjaya
dimuatkan.

## 6. Prinsip kejuruteraan

1. **Statik dahulu.** Tiada build step, tiada rangka kerja besar, tiada
   pangkalan data di pelayar.
2. **Tiada rahsia dalam klien.** Kunci API dan token hanya dalam Worker secret
   atau fail `.env`/`.dev.vars` yang tidak di-commit.
3. **Satu sumber kebenaran.** Data dalam `data/`, keadaan panel dalam satu
   atribut, gaya dalam token.
4. **Data jujur.** Ruang kosong kekal kosong; tiada waktu solat, yuran atau
   pencapaian direka.
5. **Progressive enhancement.** Markup berfungsi dahulu; JavaScript menambah.
6. **Aksesibel dan tenang.** Fokus kelihatan, sasaran sentuh munasabah,
   `prefers-reduced-motion` dihormati, warna bukan satu-satunya isyarat.
7. **Privasi sekolah.** Tiada data murid; data staf hanya yang dibenarkan.
8. **Bahasa Melayu.** UI, mesej ralat dan dokumentasi menggunakan BM yang
   konsisten.

## 7. Status semasa

| Perkara | Status |
|---|---|
| Laman awam | Rasmi, diterbitkan (`data/site.json` status `rasmi`) |
| Halaman utiliti | `pages/tetapan.html` dan `pages/papan.html` `noindex` |
| Chatbot web | Aktif dalam produksi |
| Bot Telegram | Belum diaktifkan (rahsia belum ditetapkan) |
| PWA kemaskini kandungan | Belum dibina; pelan dalam `docs/pelan-telegram-pwa.md` |
| Papan staf | Aktif; akaun dicipta admin; Google Sign-In menunggu konfigurasi |
| Murid / data peribadi | Tiada dalam laman awam |

## 8. Sempadan sistem

Termasuk dalam projek ini:

- Kod laman dalam repo `website`.
- Data awam sekolah.
- Konfigurasi Worker dalam `worker/` dan `papan-worker/`.
- Alat tempatan dalam `tools/`.

Tidak termasuk:

- Sistem SIMPENI/JAKIM atau pangkalan data murid.
- Akaun Google/Cloudflare/GitHub sendiri.
- Kandungan pihak ketiga (AnyFlip, Padlet, PDF luar).
- Aplikasi mudah alih asli.

## 9. Bacaan seterusnya

- Struktur fail: `02-peta-direktori-dan-fail.md`
- Reka bentuk: `03-dna-reka-lencana.md`
- Data: `11-data-json-dan-sumber-kebenaran.md`
- Papan dan auth: `08`, `09`, `10`
- Peraturan ejen: `22-panduan-agent-ai.md`
