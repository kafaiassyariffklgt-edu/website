# Sistem UI/UX & Bahan Kawalan

Dokumen ini merekodkan kontrak reka bentuk yang dikongsi oleh semua halaman
KAFAI As-Syariff. Ia bersifat umum: tiada nama program, saluran atau halaman
tertentu ditanamkan dalam komponen. Halaman baharu hanya perlu menggunakan
token, kelas dan atribut `data-*` yang sama.

Fail berkaitan:

| Fail | Peranan |
|---|---|
| `css/variables.css` | Token warna, bahan, saiz kawalan dan tema |
| `css/layout.css` | Topbar, navigasi, carian, menu Staff dan footer |
| `css/components.css` | Butang, kad, medan, chip dan pautan hubungan |
| `js/modules/nav.js` | Kontrak menu mudah alih, submenu dan drop-down Staff |
| `js/modules/tetapan.js` | Suis paparan dan penanda bahagian aktif |
| `css/pilihan.css` | Gaya Pusat Tetapan |
| `tools/check-motion.mjs` | Fallback gerakan untuk setiap kelas beranimasi |
| `tools/check-site.py` | Integriti pautan, imej dan status penerbitan |

## 1. Lapisan token

`variables.css` menyusun token dalam empat lapisan:

1. **Mentah** `--ref-*` — nilai warna jenama. Komponen tidak merujuknya terus.
2. **Semantik** `--c-*` — latar, teks, garis dan jenama; berubah mengikut tema.
3. **Bahan** `--elev-*`, `--bevel*`, `--inset-*`, `--press`, `--sheen` — rasa
   fizikal objek: cahaya dari atas, bayang berlapis dan permukaan tenggelam.
4. **Alias lama** `--c-primary-dark` dan seumpamanya untuk modul CSS terdahulu.

Token bahan yang baharu:

| Token | Kegunaan |
|---|---|
| `--bevel` | Tepi kawalan pejal: sorotan atas + bayang bawah halus |
| `--bevel-strong` | Butang jenama atau kawalan yang perlu lebih tegas |
| `--inset-1` | Medan input dan permukaan tenggelam ringan |
| `--inset-2` | Trek suis atau kawalan segmen yang lebih dalam |
| `--press` | Bayang tekanan selepas butang ditekan |
| `--sheen` | Kilau menegak untuk permukaan bergradien |
| `--focus-ring` | Cincin fokus seragam untuk kawalan tersuai |
| `--control-h` | Ketinggian kawalan utama (44px) |
| `--control-h-sm` | Ketinggian kawalan sekunder (40px) |

Semua token bahan mempunyai nilai berbeza untuk tema gelap. Tema cerah, gelap,
kontras tinggi dan padat dikawal oleh atribut pada `<html>`:
`data-tema`, `data-kontras` dan `data-padat`.

## 2. Kontrak saiz sasaran

Sasaran sentuh dinilai mengikut konteks, bukan satu nombor untuk semua tempat:

| Konteks | Sasaran minimum | Contoh |
|---|---|---|
| Kawalan utama | 44 × 44px | Butang, suis, tab dialog, butang menu |
| Kawalan sekunder | 40px tinggi | Chip penapis, butang kecil, pautan kad |
| Baris padat | 32px tinggi | Pautan footer, tajuk takwim, pautan jadual |
| Visual kecil | 44px kawasan sentuh melalui `::after` | Ikon sosial, butang tutup carian |

Peraturan:

- Jika bulatan visual mesti kekal kecil, besarkan kawasan sentuh dengan
  pseudo-elemen `::after { inset: … }`, bukan dengan mengecilkan sasaran.
- Pautan inline dalam ayat dikecualikan seperti pengecualian WCAG 2.5.8; pautan
  kad, baris dan kawalan tetap mesti memenuhi saiz minimum.
- Elakkan `transition: all`. Gunakan `--t-*` dan `--ease-*` daripada
  `motion.css`, dan sediakan fallback `prefers-reduced-motion`.

## 3. Navigasi dan disclosure

- Setiap butang submenu mempunyai `aria-expanded` dan `aria-controls`.
  `nav.js` memberi id unik kepada submenu yang belum mempunyai id, jadi tiada
  id menu di-hardcode dalam HTML.
- Drop-down Staff ialah **disclosure**, bukan menu ARIA: butang menukar
  `aria-expanded`, panel mengandungi pautan biasa, dan `Escape` menutup serta
  memulangkan fokus kepada butang.
- Susunan `Escape`: submenu terbuka → drop-down Staff → menu mudah alih.
- Menu mudah alih ialah lapisan modal: `<main>`, footer dan skip-link menjadi
  `inert`, fokus terperangkap antara butang Menu dan pautan menu, dan keadaan
  dibersihkan apabila tetingkap kembali ke desktop.
- Apabila carian navbar dibuka, menu mudah alih, submenu dan Staff ditutup
  melalui peristiwa `kafai:carian-buka`; carian menghantar
  `kafai:carian-tutup` apabila ditutup.

## 4. Tetapan

- Suis menggunakan `role="switch"` dengan `aria-checked`, bukan
  `aria-pressed`. Nama boleh akses datang daripada `aria-labelledby`.
- Pilihan tema dan saiz teks ialah kumpulan butang togel dengan
  `aria-pressed`.
- Bar sisi Tetapan menandakan bahagian aktif dengan `aria-current="location"`,
  bukan `"true"`, kerana ia menunjukkan lokasi dalam halaman.
- Suis 52 × 44px: trek 32px dilukis oleh `::before`, jadi rupa kekal langsing
  tetapi sasaran sentuh memenuhi 44px.

## 5. Semakan automatik

- `python tools/check-site.py` — semua rujukan, `alt` imej, pautan root mutlak
  dan status `rasmi`.
- `node tools/check-motion.mjs` — setiap kelas beranimasi mempunyai fallback
  reduced-motion.
- Audit pelayar headless (di luar repo): 16 halaman awam × desktop 1440px dan
  mudah alih 390px. Setiap halaman mesti lulus tanpa ralat konsol, kegagalan
  rangkaian, limpahan mendatar, `alt` hilang, id pendua atau sasaran < 32px.
- Audit lebar perantaraan 881–1280px memastikan bar navigasi tidak melimpah
  apabila teks jenama atau anak panah submenu berubah.
- Audit Papan (dengan Worker setempat) merangkumi halaman awam dan dialog log
  masuk.

## 6. Senarai semak komponen baharu

1. Guna token semantik dan bahan; jangan tulis warna atau px mentah jika token
   sedia ada.
2. Beri keadaan melalui teks atau ARIA, bukan warna sahaja.
3. Pastikan sasaran sentuh mengikut jadual di atas.
4. Tambah `:focus-visible` yang kelihatan dan tidak dipotong bekas.
5. Jika beranimasi, tambah fallback reduced-motion.
6. Jika boleh dibuka/tutup, kekalkan `aria-expanded`, fokus dan `Escape`.
7. Jalankan `check-site`, `check-motion` dan audit pelayar sebelum menghantar.
