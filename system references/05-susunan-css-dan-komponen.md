# 05 · Susunan CSS dan Komponen

## 1. Titik masuk

`css/style.css` mengimport modul mengikut urutan yang penting:

```css
@import "variables.css";   /* token dahulu */
@import "motion.css";      /* masa dan lengkung */
@import "base.css";        /* reset + elemen asas */
@import "layout.css";      /* bekas, topbar, nav, footer */
@import "components.css";  /* butang, kad, borang, chip */
@import "hero.css";
@import "masa-solat.css";
@import "sesi-sekolah.css";
@import "programbar.css";
@import "sorotan.css";
@import "aktiviti.css";
@import "rasmi.css";
@import "galeri.css";
@import "kepimpinan.css";
@import "library.css";
@import "mapbtn.css";
@import "kandungan.css";
@import "pilihan.css";
@import "chatbot.css";
@import "takwim.css";
@import "roda-nama.css";
@import "yuran.css";
@import "orientasi.css";
```

Urutan ini bermaksud:

- Token mesti dimuatkan sebelum apa-apa yang menggunakannya.
- `base.css` menetapkan elemen asas sebelum komponen.
- `orientasi.css` terakhir kerana ia menyesuaikan semula paparan landskap.
- Modul halaman tertentu (takwim, roda-nama) datang selepas komponen kongsi.

## 2. Peranan setiap fail

| Fail | Peranan | Kelas utama |
|---|---|---|
| `variables.css` | Token warna, bahan, saiz | `:root`, tema |
| `motion.css` | Durasi, lengkung, utiliti gerakan | `.m-tactile`, `.m-rise` |
| `base.css` | Reset, fon, elemen asas | `body`, `a`, `h1`, `.skip-link`, `.visually-hidden` |
| `layout.css` | Bekas, topbar, navigasi, carian, footer | `.container`, `.topbar`, `.mainnav`, `.nav`, `.site-footer` |
| `components.css` | Butang, kad, hero halaman, borang, chip, hubungan | `.btn`, `.card`, `.page-hero`, `.field`, `.chip` |
| `hero.css` | Hero utama dan pentas lencana 3D | `.hero-home`, `.hero-home__stage` |
| `masa-solat.css` | Rel instrumen: bahagian solat dan toggle | `.prayerbar`, `.prayerbar__toggle` |
| `sesi-sekolah.css` | Segmen sesi dan jadual mingguan | `.sessionbar` |
| `programbar.css` | Segmen program seterusnya | `.programbar` |
| `sorotan.css` | Slaid sorotan program | `.sorotan` |
| `aktiviti.css` | Kad program, slaid galeri, program berfasa | `.program-card`, `.slaid-galeri` |
| `rasmi.css` | Tambahan halaman rasmi | `.ref-card`, `.activity-card.is-nearest` |
| `galeri.css` | Karusel gambar halaman utama | `.galeri` |
| `kepimpinan.css` | Kad jawatan dan status | `.kepimpinan-*` |
| `library.css` | Rak buku dan pembaca PDF | `.bookshelf`, `.book-card`, `.book-overlay` |
| `mapbtn.css` | Butang peta dengan pratonton | `.btn-map` |
| `kandungan.css` | Jadual data, garis masa, grid kandungan | `.data-table`, `.table-wrap`, `.history-timeline` |
| `pilihan.css` | Pusat Tetapan | `.set`, `.set-nav`, `.set-switch` |
| `chatbot.css` | Widget chatbot terapung | `.asyabot`, `.asyabot-launcher` |
| `takwim.css` | Kalendar persekolahan | `.takwim-*` |
| `roda-nama.css` | Roda Nama | `.roda-*` |
| `yuran.css` | Halaman Yuran Sekolah 2026 | `.yuran-*` |
| `orientasi.css` | Penyesuaian landskap/tinggi rendah | media queries |
| `papan.css` | **Berdiri sendiri** untuk Papan staf | `.papan-*`, `.post`, `.side-*`, `.reaksi` |
| `style.css` | Titik masuk import sahaja | tiada kelas |

`css/vendor/flippy.css` ialah gaya enjin PDF pihak ketiga dan diimport oleh
`library.css`.

## 3. Bahasa komponen

- **Blok** `.nama-komponen`
- **Elemen** `.nama-komponen__bahagian`
- **Varian** `.nama-komponen--varian`
- **Keadaan** `.is-aktif`, `.is-buka`, `.is-current`, `.is-nearest`
- **Atribut keadaan** `[aria-expanded="true"]`, `[aria-pressed="true"]`,
  `[aria-checked="true"]`, `[data-open="solat"]`

Utamakan atribut ARIA untuk keadaan yang juga bermakna kepada pembaca skrin.
Jangan cipta kelas `is-*` yang menduplikasi atribut yang sama.

## 4. Sasaran sentuh

| Konteks | Saiz |
|---|---|
| Kawalan utama | 44 × 44px |
| Kawalan sekunder | 40px tinggi |
| Baris padat | 32px tinggi |
| Visual kecil | 44px kawasan sentuh melalui pseudo `::after` |

Jika bulatan visual mesti kecil (ikon sosial, butang tutup), besarkan kawasan
sentuh dengan `::after`, bukan dengan mengecilkan sasaran.

## 5. Breakpoint

Breakpoint digunakan mengikut komponen, bukan satu skala global:

```text
1200   teks jenama disembunyikan pada tablet
1040   navigasi lebih padat
960    anak panah submenu disembunyikan (hover/fokus masih berfungsi)
880    menu mudah alih mengambil alih
820    grid hubungan menjadi satu lajur
720    tarikh topbar disembunyikan
620    borang dua lajur menjadi satu
560    beberapa komponen padat
520    topbar/social diringkaskan
420    label kecil disembunyikan
```

Jangan ubah breakpoint tanpa menguji 881–1200px, bukan hanya 1440 dan 390.

## 6. Gerakan dan reduced motion

Setiap modul CSS yang mempunyai `transition` atau `animation` mesti mempunyai
fallback dalam `@media (prefers-reduced-motion: reduce)` atau kelas
`html.reduce-motion`. `tools/check-motion.mjs` menyemak inventori gerakan.
Jangan bergantung pada peraturan global sahaja jika modul anda menambah
animasi baharu.

## 7. Di mana menambah gaya

| Jenis perubahan | Fail |
|---|---|
| Token/warna | `variables.css` |
| Header/footer/nav | `layout.css` |
| Butang/kad/borang umum | `components.css` |
| Halaman tertentu | Modul halaman berkenaan |
| Papan staf | `papan.css` sahaja |
| Orientasi/landskap | `orientasi.css` |

Jangan tambah blok `<style>` besar dalam HTML. Jangan guna Tailwind atau
StyleX di laman utama; fail `kafai_as_syariff_studio_vektor_kesan_css_profesional.html`
ialah eksperimen berasingan yang menggunakan kelas utiliti, bukan sebahagian
daripada sistem laman.

## 8. Rujukan

- `04-sistem-token-css.md`
- `03-dna-reka-lencana.md`
- `21-aksesibiliti-prestasi-dan-kualiti.md`
