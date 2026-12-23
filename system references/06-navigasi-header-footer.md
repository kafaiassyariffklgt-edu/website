# 06 · Navigasi, Header dan Footer

Fail utama:

- `js/modules/components.js` — membina markup topbar, navigasi, rel instrumen
  dan footer.
- `js/modules/nav.js` — menu mudah alih, submenu, drop-down Staff, fokus.
- `js/modules/search.js` — medan carian inline dan panel hasil.
- `css/layout.css` — gaya dan breakpoint.

## 1. Struktur markup

```html
<div id="site-header"></div>   <!-- diisi components.js -->
<main id="main">...</main>
<div id="site-footer"></div>   <!-- diisi components.js -->
```

Setiap halaman awam memuatkan `js/main.js` sebagai modul. `mountHeaderFooter()`
mengambil `data/site.json` dan menyuntik header/footer sebelum modul lain
bermula.

## 2. Topbar

Isi:

- Tarikh Masihi + Hijrah (`data-calendar-display`).
- Ticker makluman berita/program (`data-ticker`).
- Ikon media sosial dari `site.media_sosial`.

Butang ticker dan ikon sosial mempunyai sasaran visual kecil tetapi kawasan
sentuh 44px melalui pseudo `::after`. Jangan buang pseudo itu.

Pada skrin ≤520px, tarikh topbar dan tarikh/kategori ticker disembunyikan;
item sosial ketiga dan seterusnya disembunyikan.

## 3. Menu utama

`BASE_MENU` dalam `components.js` mengandungi 8 kategori:

```text
Utama · Tentang · Kepimpinan · Program · Pendaftaran · Bahan Bacaan · Jaringan · Berita
```

Item dengan `sub` dipaparkan sebagai **split button**:

```html
<div class="nav__split">
  <a href="...">Label</a>
  <button class="nav__caret-btn" aria-expanded="false"
          aria-label="Tunjuk submenu Label">…</button>
</div>
<ul class="sub">…</ul>
```

- Pautan label membawa terus ke halaman.
- Butang anak panah membuka submenu.
- Di desktop, hover dan `:focus-within` juga membuka submenu melalui CSS.
- `nav.js` memberi id unik kepada setiap `.sub` dan menetapkan
  `aria-controls` jika belum ada.
- Submenu mengandungi `sub__label` untuk kumpulan dan pautan biasa.

## 4. Drop-down Staff

Butang `#staff-toggle` mengawal panel `#staff-menu`.

Kandungan panel:

- **Log masuk guru & admin** → `pages/papan.html?login=1`
- **Ruang guru** → `pages/papan.html`

Kontrak:

- `aria-expanded` sentiasa sepadan dengan `.is-open`.
- `aria-controls="staff-menu"`.
- Escape menutup dan memulangkan fokus kepada butang.
- Klik di luar menutup.
- `focusout` hanya menutup apabila fokus benar-benar berpindah ke luar.
- Anak panah atas/bawah mengelilingi item di dalam panel.
- Panel bukan menu ARIA; ia disclosure dengan pautan biasa.

## 5. Carian navbar

Butang `#search-open` membuka borang `#nav-cari-form` dan panel
`#nav-cari-panel`.

- Semasa tertutup, borang dan panel `inert`.
- Semasa terbuka, `mainnav.is-carian` mengecilkan menu dan butang Staff.
- Input `#search-input` menerima fokus serta-merta.
- Escape menutup dan memulangkan fokus kepada butang carian.
- Klik di luar menutup tanpa merampas fokus.
- Panah bawah dari input pergi ke hasil pertama; panah atas kembali ke input.
- Pintasan: `/` atau `Ctrl/⌘ + K`.
- Indeks: `data/search-index.json` + `data/aktiviti.json`.
- Di telefon, jenama dan butang menu menjadi `inert` semasa carian terbuka.

## 6. Menu mudah alih (≤880px)

- Butang `#nav-toggle` membuka `#primary-nav` sebagai lapisan tetap.
- `body.nav-open` mengunci skrol.
- `<main>`, `#site-footer` dan `.skip-link` menjadi `inert`.
- Fokus terperangkap antara butang Menu dan pautan menu.
- Escape menutup dan memulangkan fokus.
- Menekan pautan menutup menu.
- Menukar saiz ke desktop membersihkan kelas, aria dan `inert`.
- Submenu di telefon hanya dibuka melalui butang anak panah (`.open`), bukan
  hover.

## 7. Footer

Empat lajur di desktop:

1. Jenama + ringkasan + pautan Linktree.
2. Pautan halaman.
3. Hubungi (alamat, telefon, e-mel, waktu) + peta.
4. Media sosial.

Bahagian bawah mengandungi hak cipta dan nota PDPA. Pautan footer mempunyai
sekurang-kurangnya 32px tinggi; butang sosial footer 44px.

## 8. Kontrak ARIA dan fokus

| Keadaan | Mesti benar |
|---|---|
| Submenu tertutup | `aria-expanded="false"`, `.sub` tidak kelihatan |
| Submenu terbuka | `aria-expanded="true"`, `.has-sub.open` |
| Staff tertutup | `aria-expanded="false"`, panel tidak kelihatan |
| Menu mudah alih terbuka | `aria-expanded="true"`, `body.nav-open`, halaman `inert` |
| Escape | Menutup lapisan teratas sahaja, kemudian memulangkan fokus |
| Klik luar | Menutup panel tanpa memindahkan fokus secara tidak dijangka |

Susunan Escape: submenu → Staff → menu mudah alih.

## 9. Breakpoint navigasi

| Lebar | Perubahan |
|---|---|
| >1200 | Nav penuh, teks jenama kelihatan |
| 881–1200 | Teks jenama disembunyikan |
| 881–960 | Anak panah submenu disembunyikan; hover/fokus masih membuka |
| ≤1040 | Padding dan saiz nav lebih padat |
| ≤880 | Menu mudah alih, butang 44px |
| ≤720 | Tarikh topbar disembunyikan |
| ≤520 | Topbar dan sosial diringkaskan |

## 10. Semakan manual

1. Buka halaman di 1440, 1000, 900 dan 390px.
2. Tab melalui semua pautan; fokus mesti kelihatan.
3. Buka/tutup submenu dengan klik dan papan kekunci.
4. Buka Staff, tekan Escape; fokus kembali ke butang.
5. Buka menu mudah alih; cuba Tab dari pautan terakhir.
6. Buka carian; tekan Escape; fokus kembali.
7. Semak tiada limpahan mendatar pada 881–1200px.
