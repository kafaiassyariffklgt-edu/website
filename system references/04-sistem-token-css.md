# 04 · Sistem Token CSS

Sumber: `css/variables.css` dan `css/motion.css`.

## 1. Empat lapisan token

`variables.css` menyusun token dalam empat lapisan:

1. **Mentah** `--ref-*` — nilai warna jenama. Komponen tidak merujuknya terus.
2. **Semantik** `--c-*` — latar, teks, garis, jenama; berubah mengikut tema.
3. **Bahan** `--elev-*`, `--bevel*`, `--inset-*`, `--press`, `--sheen` — rasa
   fizikal objek.
4. **Alias lama** `--c-primary-dark`, `--c-brand`, `--c-masthead-bg` dan
   seumpamanya untuk modul CSS terdahulu.

Peraturan: komponen menggunakan lapisan 2 dan 3. Jangan guna `--ref-*` kecuali
di dalam `variables.css` atau komponen jenama yang memang merujuk warna asal.

## 2. Token semantik utama

| Token | Cerah | Fungsi |
|---|---|---|
| `--c-bg` | `#f5f5f7` | Latar halaman |
| `--c-bg-alt` | `#eceeed` | Jalur selang-seli / topbar |
| `--c-surface` | `#ffffff` | Kad, panel, medan |
| `--c-surface-2` | `#fbfbfd` | Permukaan sekunder |
| `--c-surface-glass` | putih 72% | Kaca header/panel |
| `--c-text` | `#1d1d1f` | Teks utama |
| `--c-text-soft` | `#5f6368` | Teks sekunder |
| `--c-text-faint` | `#86868b` | Label kecil |
| `--c-border` | hijau-hitam 10% | Garis biasa |
| `--c-border-strong` | 22% | Garis tegas |
| `--c-hairline` | 7% | Garis rambut |
| `--c-primary` | `#0f7a4a` | Isian butang / aksen |
| `--c-primary-hover` | `#0a6039` | Hover |
| `--c-primary-light` | `#17935a` | Gradien / aksen terang |
| `--c-primary-ink` | `#0a6039` | Teks beraksen / pautan |
| `--c-primary-soft` | `#eaf6ef` | Latar aksen lembut |
| `--c-on-primary` | putih | Teks atas isian jenama |
| `--c-gold` | `#f4c400` | Penekanan |
| `--c-gold-ink` | `#a87f00` | Teks emas |
| `--c-red` | `#e5301f` | Bahaya/amaran |
| `--c-focus` | `#0071e3` | Cincin fokus |
| `--c-footer-bg` | `#0d1511` | Footer |
| `--c-on-dark` | `#eef6f1` | Teks atas gelap |

## 3. Token bahan

| Token | Kegunaan |
|---|---|
| `--hi` | Sorotan atas 1px untuk panel terapung |
| `--bevel` | Tepi kawalan pejal: sorotan atas + bayang bawah |
| `--bevel-strong` | Butang jenama atau kawalan yang lebih tegas |
| `--inset-1` | Medan input dan permukaan tenggelam ringan |
| `--inset-2` | Trek suis / kawalan segmen yang lebih dalam |
| `--press` | Bayang tekanan selepas ditekan |
| `--sheen` | Kilau menegak untuk permukaan bergradien |
| `--focus-ring` | Cincin fokus seragam |
| `--elev-1/2/3` | Bayang berlapis (rendah → tinggi) |
| `--shadow`, `--shadow-lg` | Alias `--elev-2`, `--elev-3` |
| `--ring` | Garis 1px keliling |
| `--control-h` | 44px (sasaran utama) |
| `--control-h-sm` | 40px (sasaran sekunder) |
| `--tap` | 44px |

## 4. Tipografi, bentuk dan susun atur

| Kumpulan | Token |
|---|---|
| Fon | `--font`, `--font-head`, `--font-arabic`, `--font-mono` |
| Saiz | `--fs-base`, `--fs-h1`, `--fs-h2`, `--fs-h3`, `--fs-small` |
| Huruf | `--track-tight` |
| Sudut | `--radius-sm`, `--radius`, `--radius-lg`, `--radius-xl` |
| Bekas | `--container`, `--space`, `--section-y`, `--pad-card` |
| Ketinggian | `--topbar-h`, `--nav-h`, `--prayerbar-h`, `--header-h` |
| Lapisan | `--z-header`, `--z-overlay` |

`--header-h` = `--nav-h` + `--prayerbar-h`. Nilai ini digunakan untuk
`scroll-margin-top` anchor dan `sticky` bar sisi Tetapan.

## 5. Tema

| Keadaan | Cara | Nota |
|---|---|---|
| Cerah (lalai) | `:root` | `color-scheme: light dark` |
| Gelap ikut sistem | `@media (prefers-color-scheme: dark)` + `:root:not([data-tema="cerah"])` | Satu blok override |
| Gelap dipaksa | `:root[data-tema="gelap"]` | Blok override kedua, kandungan sama |
| Cerah dipaksa | `:root[data-tema="cerah"]` | Hanya `color-scheme: light` |
| Kontras tinggi | `:root[data-kontras="tinggi"]` | Menguatkan teks dan garis |
| Padat | `:root[data-padat="ya"]` | Kurangkan `--section-y`, `--pad-card`, `--nav-h` |

**Amaran penyelenggaraan:** nilai tema gelap ditulis dua kali (media query dan
`[data-tema="gelap"]`). Setiap token gelap baharu mesti ditambah pada
**kedua-dua** blok.

## 6. Gerakan

`css/motion.css` menyediakan:

- Durasi asas: `--dur-instant`, `--dur-fast`, `--dur-base`, `--dur-slow`.
- Faktor `--motion-move` (0 apabila reduced motion).
- Durasi terbitan: `--t-press`, `--t-hover`, `--t-base`, `--t-panel`,
  `--t-color`.
- Lengkung: `--ease-out`, `--ease-in-out`, `--ease-press`.
- Jarak: `--press-scale`, `--press-scale-sm`, `--lift-y`, `--slide-x`.

Jangan tulis `transition: all`. Gunakan sifat tertentu dan token masa.

## 7. Menambah token baharu

1. Tentukan lapisan: mentah, semantik atau bahan.
2. Tambah dalam `:root`.
3. Jika ia berubah mengikut tema gelap, tambah dalam **kedua-dua** blok gelap.
4. Jika ia berkaitan kontras atau ketumpatan, tambah dalam blok berkenaan.
5. Guna sekurang-kurangnya sekali; token yang tidak digunakan ialah hutang.
6. Jalankan `python tools/check-site.py` dan audit pelayar.

## 8. Pengecualian: Papan

`pages/papan.html` memuatkan **hanya** `css/papan.css` dan `js/papan.js`. Ia
tidak mengimport `css/style.css`. Oleh itu Papan mempunyai palet sendiri
`--p-*` (kertas krim, dakwat, zamrud, emas, merah) dan token jarak sendiri.
Jangan andaikan token `--c-*` tersedia di Papan; sebaliknya kekalkan konsistensi
visual secara manual dan gunakan `--p-*`.

## 9. Rujukan

- `03-dna-reka-lencana.md`
- `05-susunan-css-dan-komponen.md`
- `21-aksesibiliti-prestasi-dan-kualiti.md`
