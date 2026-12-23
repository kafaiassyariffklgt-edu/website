# 18 · Rel Instrumen dan Waktu Solat

Dokumen penuh: `docs/rel-instrumen.md`. Ini ringkasan kontrak.

## 1. Model mental

Rel ialah instrumen yang sentiasa hidup. Dua panel ialah drawer di bawahnya.
Semua buka/tutup dikawal oleh **satu atribut** pada rel:

```html
<section data-prayerbar data-open="solat">…</section>
```

| `data-open` | Keadaan |
|---|---|
| tiada | semua panel tertutup |
| `"solat"` | panel waktu solat terbuka |
| `"sesi"` | panel sesi persekolahan terbuka |
| `"program"` | panel program seterusnya terbuka |

Tiada kelas `is-open` pada panel dan tiada pemboleh ubah `terbuka` dalam dua
modul berbeza. `js/modules/instrumen-bar.js` ialah satu-satunya penulis
atribut itu.

## 2. Tiga lapisan

```text
SUMBER      data/site.json · jam Malaysia · e-Solat JAKIM · fallback JSON · cache
   ↓
ENJIN       components.js · main.js · masa-solat-ui.js · sesi-sekolah.js
            · program-countdown.js · instrumen-bar.js
   ↓
PAPARAN     rel tertutup · panel solat · panel sesi · panel program
```

### Modul

| Modul | Tugas | Tidak melakukan |
|---|---|---|
| `main.js` | Mulakan modul mengikut urutan | Mengira masa |
| `components.js` | Bina markup rel, toggle, panel; suntik `data-sesi-*` | Membuka/menutup panel |
| `masa-solat-ui.js` | Muat data, tentukan solat seterusnya, kira countdown | Mengawal drawer |
| `sesi-sekolah.js` | Bina jadual 7 hari, kira status setiap 20 saat | Rangkaian tambahan |
| `program-countdown.js` | Segmen program seterusnya | Membuka panel |
| `instrumen-bar.js` | Satu pengawal `data-open`, `aria-expanded`, `inert`, Escape, klik luar | Menulis kandungan waktu |

## 3. Keadaan panel

```text
Tertutup → Solat → Tertutup
Tertutup → Sesi  → Tertutup
Tertutup → Program → Tertutup
Solat ↔ Sesi ↔ Program (terus bertukar)
```

Setiap perubahan diselaraskan serentak:

| Kesan | Nilai |
|---|---|
| `data-open` | `solat` / `sesi` / `program` / tiada |
| `aria-expanded` | `true` pada toggle aktif, `false` yang lain |
| `inert` | panel yang tidak aktif |
| Label tindakan | “Buka butiran…” ↔ “Tutup butiran…” |
| Fokus | dipulihkan ke toggle selepas Escape |

Peraturan:

- Klik dalam panel tidak menutup.
- Klik luar rel menutup.
- Escape tidak menutup jika ada `dialog[open]` lain.
- Panel tertutup tidak boleh difokus (`inert` + `visibility:hidden`).
- Toggle lain terus menukar panel.

## 4. Waktu solat

Rantaian data:

```text
cache → API e-Solat → cache luput → fallback JSON → ralat
```

| Keadaan | Maksud |
|---|---|
| `loading` | Sedang memuatkan |
| `ok` | Data segar |
| `warning` | Data ada tetapi cache luput/fallback |
| `error` | Tiada data; waktu `—`, tiada rekaan |

Panel tidak auto-buka semasa ralat. Pengguna boleh membuka dan menekan
**Semak semula**. Selepas Isyak, jadual esok dimuatkan supaya countdown tidak
terhenti.

## 5. Sesi persekolahan

| Status | Syarat | Warna |
|---|---|---|
| `buka` | hari sesi dan mula ≤ masa < tamat | Zamrud |
| `sebelum` | hari sesi dan masa sebelum mula | Emas |
| `tamat` | hari sesi dan masa selepas tamat | Neutral |
| `cuti` | bukan hari sesi | Titik cincin kosong |

Hari ini ditanda `.is-today` dan `aria-current="date"`. Jika hari ini bukan hari
sesi, penanda kekal neutral.

## 6. Program seterusnya

Segmen ketiga memaparkan program disahkan yang belum tamat. Ia membaca
`data/aktiviti.json` dan menggunakan masa Malaysia. Keadaan kosong mesti jujur.

## 7. Fail

| Fail | Peranan |
|---|---|
| `js/modules/components.js` | Markup rel dan `data-sesi-*` |
| `js/modules/instrumen-bar.js` | Pengawal keadaan |
| `js/modules/masa-solat-ui.js` | Data dan paparan solat |
| `js/modules/sesi-sekolah.js` | Status dan jadual sesi |
| `js/modules/program-countdown.js` | Segmen program |
| `web-api-module/` | Jam, kalendar, solat |
| `css/masa-solat.css` | Rel dan panel solat |
| `css/sesi-sekolah.css` | Segmen sesi |
| `css/programbar.css` | Segmen program |
| `data/site.json` | Konfigurasi sesi |
| `data/motion.json` | Inventori gerakan |

## 8. Cara semak

1. Buka halaman utama.
2. Buka/tutup ketiga-tiga panel; tukar antara panel.
3. Klik dalam panel, klik luar, tekan Escape.
4. Semak `aria-expanded`, `inert` dan fokus.
5. Uji 320px, 390px dan desktop; tiada limpahan.
6. Sekat rangkaian untuk melihat keadaan ralat/fallback.
7. Uji tema gelap dan reduced motion.
8. Jalankan `node tools/check-motion.mjs` dan `python tools/check-site.py`.
