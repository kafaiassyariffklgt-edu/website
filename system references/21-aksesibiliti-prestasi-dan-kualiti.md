# 21 · Aksesibiliti, Prestasi dan Kualiti

## 1. Prinsip aksesibiliti

- HTML semantik dahulu: `button`, `a`, `nav`, `main`, `dialog`, `label`.
- Setiap kawalan boleh dicapai dan digunakan dengan papan kekunci.
- Fokus sentiasa kelihatan (`:focus-visible`, outline 3px).
- Keadaan diumumkan melalui teks/ARIA, bukan warna sahaja.
- Gerakan dihormati.
- Sasaran sentuh munasabah.
- Bahasa halaman: `<html lang="ms">`.

## 2. Sasaran sentuh

| Konteks | Saiz minimum |
|---|---|
| Kawalan utama | 44 × 44px |
| Kawalan sekunder | 40px tinggi |
| Baris padat | 32px tinggi |
| Visual kecil | 44px kawasan sentuh melalui `::after` |

Contoh pelaksanaan:
- Ikon sosial 32px + pseudo 44px.
- Butang ticker 32px + pseudo.
- Butang tutup carian 32px + pseudo.
- Suis Tetapan 52×44px dengan trek 32px melalui `::before`.
- Titik galeri 36×44px.
- Pautan footer dan tajuk takwim sekurang-kurangnya 32px tinggi.

Pautan inline dalam ayat dikecualikan seperti pengecualian WCAG 2.5.8.

## 3. Kontrak ARIA

| Komponen | Atribut |
|---|---|
| Submenu/disclosure | `aria-expanded`, `aria-controls` |
| Suis Tetapan | `role="switch"`, `aria-checked`, `aria-labelledby` |
| Kumpulan tema/saiz | `aria-pressed` |
| Bar sisi Tetapan | `aria-current="location"` |
| Dialog | `<dialog>`, `aria-labelledby`, fokus awal |
| Status dinamik | `role="status"`, `aria-live="polite"` |
| Ralat borang | `role="alert"` |
| Panel tertutup | `inert` + `hidden`/`visibility` |
| Hari takwim hari ini | `aria-current="date"` |
| Halaman semasa nav | `aria-current="page"` |

Jangan letak `aria-pressed` pada `role="switch"`; gunakan `aria-checked`.

## 4. Pengurusan fokus

- Dialog: fokus masuk ke medan pertama; Escape menutup (kecuali dialog wajib).
- Drop-down Staff: Escape memulangkan fokus ke butang.
- Submenu: Escape menutup dan memulangkan fokus ke butang anak panah.
- Menu mudah alih: fokus terperangkap; Escape memulangkan fokus ke butang Menu.
- Carian: Escape memulangkan fokus ke butang carian.
- Klik luar tidak sepatutnya memindahkan fokus secara mengejut.

## 5. Gerakan

- `css/motion.css` menyediakan token dan fallback global.
- Setiap modul mesti ada fallback sendiri jika ia menambah animasi.
- `html.reduce-motion` (pilihan pengguna) dan
  `@media (prefers-reduced-motion: reduce)` (sistem) dihormati.
- Jangan guna `transition: all`.
- Animasi hanya `transform` dan `opacity` untuk prestasi.

## 6. Kontras

- Teks badan menggunakan `--c-text`/`--c-text-soft` pada permukaan.
- Jangan letak teks putih pada emas muda tanpa semakan.
- Tema `data-kontras="tinggi"` menguatkan garis dan teks sekunder.
- Warna jenama bukan satu-satunya isyarat.

## 7. Prestasi

| Keputusan | Sebab |
|---|---|
| Tiada build step | Mudah diterbitkan, tiada bundler |
| Modul ES terus | Pelayar moden menyokong |
| Fon tempatan (`woff2`) | Tiada permintaan pihak ketiga |
| Enjin PDF lazy | Halaman pantas dibuka |
| `loading="lazy"` untuk media bawah lipatan | Kurangkan muat awal |
| WebP/WebM | Saiz lebih kecil |
| Cache localStorage untuk solat | Kurang permintaan API |
| CSS modular | Setiap halaman hanya memuatkan `style.css` dan modul berkaitan |
| Tiada rangka kerja besar | Saiz kecil dan mudah diaudit |

Elakkan menambah kebergantungan besar, video autoplay berat atau animasi yang
menggunakan `layout`/`paint` berulang.

## 8. Piawaian ujian

Audit pelayar mesti lulus:

- 0 ralat konsol.
- 0 permintaan rangkaian gagal.
- 0 limpahan mendatar halaman.
- 0 `<img>` tanpa `alt`.
- 0 id pendua.
- 0 sasaran <32px (kecuali pautan inline/prosa yang dikecualikan).
- `h1` tepat satu setiap halaman.
- Tiada elemen tidak berlabel.

Ujian interaksi:

- Nav, Staff, submenu, carian, menu mudah alih.
- Suis Tetapan dan `aria-checked`.
- Dialog log masuk Papan.
- Tiada overflow pada 881–1280px.

## 9. Matriks ujian manual

| Lebar | Perkara |
|---|---|
| 320/390 | Telefon: menu, takwim, kad, dialog |
| 768 | Tablet |
| 881–960 | Nav padat |
| 1000–1200 | Nav tablet/desktop kecil |
| 1440 | Desktop |
| Tema gelap | Semua halaman utama |
| Reduced motion | Galeri, hero, rel, Roda |
| Papan kekunci sahaja | Nav, carian, dialog, Tetapan |

## 10. Jurang yang diketahui

- Tiada had kadar atau Turnstile pada Papan.
- Google Sign-In belum aktif.
- Bot Telegram belum diaktifkan.
- PWA admin belum dibina.
- Sesetengah data sekolah masih belum disahkan.

## 11. Rujukan

- `03-dna-reka-lencana.md`
- `19-tools-semakan-dan-audit.md`
- `docs/ui-ux-sistem.md`
