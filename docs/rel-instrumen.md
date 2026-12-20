# Rel Instrumen — peta sistem

> Waktu solat + sesi persekolahan dalam satu rel melekit, dua panel terapung, dan satu sumber keadaan.

![Peta sistem Rel Instrumen](./rel-instrumen.svg)

Peta di atas ialah versi visual penuh. Dokumen ini menerangkan bahagian yang sama dalam bentuk teks supaya mudah disemak semasa membangun.

---

## 1. Model mental dalam satu ayat

Rel ialah **instrumen** yang sentiasa hidup. Dua panel ialah **drawer** di bawahnya. Semua buka/tutup dikawal oleh **satu atribut** pada rel:

```html
<section data-prayerbar data-open="solat"> … </section>
```

| `data-open` | Keadaan |
|---|---|
| tiada | semua panel tertutup |
| `"solat"` | panel waktu solat terbuka |
| `"sesi"` | panel sesi persekolahan terbuka |

Tiada kelas `is-open` pada panel, tiada pemboleh ubah `terbuka` dalam dua modul berbeza. CSS hanya membaca `[data-open]`, dan `instrumen-bar.js` ialah satu-satunya penulis atribut itu.

---

## 2. Tiga lapisan

```mermaid
flowchart LR
  subgraph S["01 · SUMBER"]
    SJ["data/site.json"]
    JM["Jam Malaysia<br/>Asia/Kuala_Lumpur"]
    ES["e-Solat JAKIM<br/>zon SGR03"]
    FB["Fallback JSON<br/>2026 / 2027"]
    CA["Cache pelayar"]
  end
  subgraph E["02 · ENJIN"]
    C["components.js"]
    M["main.js"]
    P["masa-solat-ui.js"]
    SS["sesi-sekolah.js"]
    I["instrumen-bar.js"]
  end
  subgraph V["03 · PAPARAN"]
    BAR["Rel tertutup"]
    PS["Panel solat"]
    PE["Panel sesi"]
  end
  SJ --> C
  M --> C
  JM --> P
  JM --> SS
  ES --> P
  CA --> P
  FB --> P
  C --> P
  C --> SS
  C --> I
  P --> BAR
  P --> PS
  SS --> BAR
  SS --> PE
  I --> BAR
  I --> PS
  I --> PE
```

### 2.1 Sumber

| Sumber | Dipakai oleh | Peranan |
|---|---|---|
| `data/site.json` | `components.js` | Waktu sesi (`mula`, `tamat`), hari sesi, nota |
| Jam Malaysia (`Asia/Kuala_Lumpur`) | `masa-solat-ui.js`, `sesi-sekolah.js` | Asas semua kiraan status dan countdown |
| e-Solat JAKIM (zon `SGR03`) | `masa-solat-ui.js` | Sumber utama waktu solat |
| Cache pelayar | `masa-solat-ui.js` | Elak permintaan berulang; ada TTL |
| Fallback JSON 2026/2027 | `masa-solat-ui.js` | Jaring keselamatan apabila API gagal |

Waktu sesi **tidak** membuat permintaan rangkaian tambahan. `components.js` membacanya sekali daripada `site.json` dan menyuntiknya ke atribut rel:

```html
data-sesi-mula="14:30"
data-sesi-tamat="17:30"
data-sesi-hari="1,2,3,4,5"
```

### 2.2 Enjin

| Modul | Tugas | Tidak melakukan |
|---|---|---|
| `main.js` | Mulakan modul mengikut urutan; ralat satu modul tidak menghentikan yang lain | Mengira masa |
| `components.js` | Bina markup rel, dua toggle, dua panel; suntik konfigurasi sesi | Membuka/menutup panel |
| `masa-solat-ui.js` | Muat data, tentukan solat seterusnya, kira countdown setiap saat | Mengawal drawer |
| `sesi-sekolah.js` | Bina jadual 7 hari sekali, kira status sesi setiap 20 saat | Membuat rangkaian tambahan |
| `instrumen-bar.js` | Satu pengawal `data-open`, `aria-expanded`, `inert`, Escape, klik luar | Menulis kandungan waktu |

Urutan permulaan dalam `main.js`:

```text
tetapan → data-bind → header-footer → nav
→ instrumen-bar → masa-solat → sesi-sekolah → …
```

`instrumen-bar` dimulakan **sebelum** modul data supaya panel sudah mempunyai kontrak buka/tutup walaupun data waktu solat belum selesai dimuatkan.

### 2.3 Paparan

- **Rel tertutup** sentiasa kelihatan: jam semasa, solat seterusnya, countdown, dan status sesi.
- **Panel solat** ialah drawer 8 waktu (Imsak → Isyak) dengan sumber data dan butang semak semula.
- **Panel sesi** ialah drawer jadual mingguan 7 hari dengan strip status langsung.
- Panel berada `position:absolute; top:100%` di bawah rel. Ia tidak menolak kandungan halaman, jadi tiada layout shift.
- Panel tertutup: `visibility:hidden`, `opacity:0`, `translateY(-14px)`, `pointer-events:none`, dan `inert`.
- Panel aktif: `visibility:visible`, `opacity:1`, `translateY(0)`, `pointer-events:auto`, tanpa `inert`.

---

## 3. Keadaan panel

```mermaid
stateDiagram-v2
  [*] --> Tertutup
  Tertutup --> Solat: klik toggle solat
  Tertutup --> Sesi: klik toggle sesi
  Solat --> Tertutup: klik toggle sama / Esc / klik luar
  Sesi --> Tertutup: klik toggle sama / Esc / klik luar
  Solat --> Sesi: klik toggle sesi
  Sesi --> Solat: klik toggle solat
```

Setiap perubahan keadaan diselaraskan serentak:

| Kesan | Nilai |
|---|---|
| `data-open` | `solat` / `sesi` / tiada |
| `aria-expanded` | `true` pada toggle aktif, `false` pada yang lain |
| `inert` | panel yang tidak aktif |
| Label tindakan | “Buka butiran…” ↔ “Tutup butiran…” |
| Fokus | dipulihkan ke toggle selepas Escape |

Peraturan penting:

- Klik **di dalam** panel tidak menutup panel.
- Klik **di luar** rel menutup panel.
- Escape tidak menutup panel jika ada `dialog[open]` lain (contohnya carian atau chatbot).
- Panel tertutup tidak boleh difokus atau diklik kerana `inert` + `visibility:hidden`.
- Klik toggle lain terus menukar panel tanpa keadaan “tertutup” di tengah.

### Urutan satu klik

```mermaid
sequenceDiagram
  actor U as Pengguna
  participant T as Toggle
  participant I as instrumen-bar.js
  participant D as DOM
  participant C as CSS
  U->>T: klik
  T->>I: event click
  I->>I: aktif = "solat" | "sesi" | null
  I->>D: data-open, aria-expanded, inert
  D->>C: [data-open="solat"]
  C-->>U: opacity + translateY + visibility
```

---

## 4. Degupan waktu solat

```mermaid
flowchart TD
  A["Setiap 1 saat<br/>jam Malaysia"] --> B{"Minit berubah?"}
  B -- ya --> C["Render tarikh, jam, Hijrah"]
  C --> D["Tentukan solat seterusnya"]
  D --> E["Render nama, azan, sel aktif"]
  E --> F{"Selepas Isyak?"}
  F -- ya --> G["Muat jadual esok<br/>cache / fallback"]
  B -- tidak --> H["Kira countdown"]
  H --> I["Render 1j 26m 22s"]
```

### Rantaian data

```text
Cache pelayar → API e-Solat → cache luput → fallback JSON → ralat
```

- Cache mengelakkan permintaan berulang.
- Jika API gagal, cache lama masih boleh dipakai.
- Jika cache tiada, fallback JSON 2026/2027 menjadi jaring terakhir.
- Jika semua gagal: `data-state="error"`, waktu dipaparkan sebagai `—`, dan mesej ralat muncul.
- **Panel tidak auto-buka** semasa ralat; pengguna masih boleh membukanya dan menekan **Semak semula**.

| Keadaan | Maksud |
|---|---|
| `loading` | Data sedang dimuatkan; butang menjadi “Menyemak…” |
| `ok` | Data segar daripada API atau cache yang sah |
| `warning` | Data tersedia tetapi ada nota (contohnya cache luput/fallback) |
| `error` | Tiada data; panel kekal boleh dibuka, tiada waktu rekaan |

Selepas Isyak, jadual esok dimuatkan dari cache/fallback supaya countdown tidak terhenti pada tengah malam.

---

## 5. Degupan sesi persekolahan

```mermaid
flowchart LR
  A["Hari + minit<br/>waktu Malaysia"] --> B["Kira status"]
  B --> C["Teks status"]
  B --> D["Warna titik"]
  B --> E["Tanda hari ini"]
```

Jadual mingguan dibina **sekali** daripada konfigurasi `data-sesi-*`. Selepas itu, setiap 20 saat hanya teks dan atribut yang berubah — tiada DOM jadual dibina semula.

| Status | Syarat | Warna |
|---|---|---|
| `buka` | hari sesi dan `mula ≤ masa < tamat` | Zamrud |
| `sebelum` | hari sesi dan masa sebelum `mula` | Emas |
| `tamat` | hari sesi dan masa selepas `tamat` | Neutral |
| `cuti` | bukan hari sesi | Titik cincin kosong |

Untuk `tamat` dan `cuti`, modul mencari hari sesi seterusnya dalam tempoh 7 hari dan memaparkan “Esok 2:30 PM” atau “Isnin 2:30 PM”.

Hari ini ditanda dengan `.is-today` dan `aria-current="date"`. Jika hari ini bukan hari sesi, penanda kekal neutral — bukan hijau aktif.

---

## 6. Kenapa reka bentuk ini

1. **Satu sumber kebenaran.** Hanya `instrumen-bar.js` menulis `data-open`. Modul data tidak pernah membuka atau menutup panel.
2. **Progressive enhancement.** Markup asas sudah ada; JavaScript mengisi data. Jika satu modul gagal, modul lain terus berjalan.
3. **Data jujur.** Tiada waktu solat atau status sesi rekaan. Keadaan kosong/ralat ialah keadaan yang sah dan dipaparkan sebagai begitu.
4. **Aksesibel.** Toggle ialah `<button>` sebenar, ada `aria-expanded` dan `aria-controls`; panel tertutup `inert`; Escape memulihkan fokus; gerakan dihormati melalui `prefers-reduced-motion`.
5. **Ringan.** Satu interval 1 saat untuk solat, satu interval 20 saat untuk sesi, dan tiada rangkaian tambahan untuk sesi. Peralihan panel hanya menggerakkan `opacity` dan `transform`.
6. **Tidak mengganggu kandungan.** Panel terapung di bawah rel; tinggi rel kekal 48px dan halaman tidak melompat semasa panel dibuka.

---

## 7. Peta fail

| Fail | Peranan |
|---|---|
| `js/modules/components.js` | Markup rel, toggle, panel, dan `data-sesi-*` |
| `js/modules/instrumen-bar.js` | Pengawal keadaan buka/tutup |
| `js/modules/masa-solat-ui.js` | Data dan paparan waktu solat |
| `js/modules/sesi-sekolah.js` | Status dan jadual sesi |
| `js/main.js` | Urutan permulaan modul |
| `web-api-module/index.js` | Jam Malaysia + ringkasan hari ini |
| `web-api-module/modules/waktu-solat.js` | Rantaian cache → API → fallback |
| `css/masa-solat.css` | Rel, toggle, panel, grid waktu solat |
| `css/sesi-sekolah.css` | Segmen sesi, strip status, jadual minggu |
| `data/site.json` | Konfigurasi sesi sekolah |
| `data/motion.json` | Inventori gerakan rel dan sel |

---

## 8. Cara semak

1. Jalankan pelayan setempat dan buka halaman utama.
2. Uji: buka/tutup kedua panel, tukar panel, klik dalam panel, klik luar, Escape.
3. Semak `aria-expanded`, `inert`, dan fokus selepas Escape.
4. Uji lebar 320px, 390px, dan desktop; semak tiada limpahan mendatar.
5. Sekat rangkaian ke e-Solat/fallback untuk melihat keadaan ralat.
6. Uji tema gelap dan `prefers-reduced-motion: reduce`.
7. Jalankan `node tools/check-motion.mjs` dan `python tools/check-site.py`.
