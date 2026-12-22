# Roda Nama — Reka Bentuk UI/UX & Kontrak Komponen

Dokumen ini menerangkan keputusan reka bentuk, logik keadaan, keadilan rawak dan
kontrak penggunaan semula untuk alat **Roda Nama** (`pages/roda-nama.html`).
Alat ini bersifat umum: tiada nama, program atau senarai khusus yang
ditanamkan dalam JavaScript. Senarai lalai datang daripada `<textarea>` dalam
HTML, dan mana-mana halaman boleh memasang komponen ini dengan markup yang sama.

Fail berkaitan:

| Fail | Peranan |
|---|---|
| `pages/roda-nama.html` | Halaman alat, hero, jalur privasi dan markup komponen |
| `js/modules/roda-nama.js` | Enjin keadaan, kanvas fizikal, rawak adil, API awam |
| `css/roda-nama.css` | Gaya komponen ber-skop (tiada warna/px mentah) |
| `css/variables.css` | Token `--wheel-*` untuk bahan dan warna roda |
| `js/modules/components.js` | Entri menu “Roda Nama” di bawah Bahan Bacaan |
| `js/main.js` | Pendaftaran `initRodaNama` apabila `[data-roda-nama]` wujud |

---

## 1. Prinsip reka bentuk

1. **Objek fizikal, bukan widget abstrak.** Roda dilukis sebagai objek
   porselin/aluminium: bezel bertekstur, takik dial, alur gelap, kilau atas
   kiri, hab timbul dan penunjuk logam di atas. Bayang lantai dan pentas neutral
   meletakkannya “di atas meja”.
2. **Satu aksen jenama sahaja.** Tiga warna lencana KAFAI — zamrud, emas dan
   merah — muncul hanya pada sektor roda, tiga titik lencana pada bezel dan
   isyarat keadaan. Kad, butang dan tipografi kekal neutral.
3. **Boleh dipercayai secara teknikal.** Jalur spesifikasi hero menyatakan
   `1 / N`, `Rawak adil`, `Peranti sahaja`; panel “Logik & ketelusan cabutan”
   menerangkan kaedah tanpa menenggelamkan alat.
4. **Tenang dan boleh diakses.** Tiada gerakan hiasan yang berlebihan, tiada
   `transition: all`, fokus kelihatan, sasaran sentuh ≥ 44px, dan semua status
   mempunyai isyarat teks/aria di samping warna.
5. **Boleh diguna semula.** Komponen tidak bergantung pada `id` atau kandungan
   program. Semua pemilihan elemen menggunakan atribut `data-roda-*`, jadi
   beberapa instance boleh wujud pada satu halaman.

---

## 2. Bahasa visual roda

Kanvas menggunakan koordinat maya **1000 × 1000** dan diskalakan ke saiz piksel
sebenar (had DPR 2×, saiz piksel 480–1400px) supaya tajam pada skrin retina.

| Bahagian | Nilai maya | Butiran |
|---|---|---|
| Bingkai (rim) | jejari 474 | Gradien aluminium `--wheel-rim-*`, takik dial 72 garis (utama setiap 6), tiga titik lencana di dasar |
| Alur | jejari 426 | Garis gelap pemisah bezel dan muka |
| Muka roda | jejari 416 | Sektor berwarna, garis pemisah, bayang tepi + kilau atas kiri |
| Hab | jejari 82 | Gradien porselin, cincin alur, ikon anak panah putaran |
| Penunjuk | 500,10 → 500,134 | Segi tiga logam di atas dengan bayang dan tepi cerah |
| Label | jejari 388 | Teks kanan-ke-dalam, lebar maksimum 276, dipotong dengan `…` |

- **Warna sektor:** kitaran zamrud → emas → merah. Jika sektor terakhir bernilai
  hijau (contohnya 4, 7, 10 entri), ia ditukar ke emas supaya sektor pertama dan
  terakhir tidak berkongsi warna bertemu.
- **Dakwat label:** putih pada zamrud/merah, hijau gelap pada emas — dibaca
  daripada token `--wheel-*-ink`.
- **Label:** dipaparkan sehingga 48 entri. Saiz font dikira daripada sudut
  sektor (`0.62 × sudut × 250`, had 12–44px) dan di-cache sehingga senarai atau
  font berubah. Melebihi 48 entri, roda menjadi corak sinar berwarna tanpa
  label; kedudukan dan keputusan tetap tepat.
- **Tema gelap:** token `--wheel-*` kekal cerah dalam kedua-dua tema (seperti
  plak logo) supaya warna jenama kelihatan benar. Teks pada muka kosong
  menggunakan `--wheel-empty-ink` / `--wheel-empty-soft` yang kekal gelap.
- **Palet kanvas** dibaca melalui `getComputedStyle`, bukan nilai tersembunyi
  dalam JS; purata hex dalam JS hanyalah sandaran jika token tiada.
- **Keadaan kosong:** muka porselin dengan cincin putus-putus dan teks
  “Roda kosong / Tambah entri untuk mula”.
- **Pemenang:** sektor indeks pemenang mendapat lapisan kilau tambahan dan
  gerbang cerah pada rim; penunjuk atas berada di dalam sektor itu.

Token roda dalam `css/variables.css`:

```css
--wheel-emerald / -ink, --wheel-gold / -ink, --wheel-red / -ink,
--wheel-empty / -ink / -soft,
--wheel-rim-hi / rim / rim-mid / rim-lo / rim-edge,
--wheel-groove, --wheel-divider, --wheel-face-sheen / -shade,
--wheel-hub-hi / hub / hub-lo, --wheel-pointer / -hi / -edge,
--wheel-floor, --wheel-shadow
```

---

## 3. Susun atur & UX halaman

- **Hero editorial:** lencana tiga warna, tajuk, lead dan jalur spesifikasi tiga
  sel (`1 / N`, `Rawak adil`, `Peranti sahaja`) yang menjadi baris label/nilai
  pada skrin sempit.
- **Jalur privasi:** peringatan ringkas “Setempat & peribadi” sebelum alat.
- **Dua panel:** “Meja cabutan” (roda, bacaan keputusan, butang utama) dan
  “Kawalan senarai” (textarea, kiraan, alat, logik boleh lipat). Di bawah 920px
  panel disusun menegak dengan meja cabutan dahulu.
- **Pentas (`roda-stage`):** dulang neutral dengan bayang lantai dan sorotan
  halus; kanvas mengisi lebar sehingga 540px.
- **Bacaan keputusan (`roda-readout`):** kawasan `aria-live="polite"` dengan
  tiga baris — label keadaan, nilai utama, meta penjelasan.
- **Butang utama:** “Pusing roda” dengan petunjuk kekunci `Ctrl ↵` (disembunyi
  pada skrin sempit), butang “Buang pemenang” hanya kelihatan selepas keputusan,
  dan butang ikon skrin penuh 50 × 50px.
- **Alat senarai:** “Acak”, “Susun A–Z”, “Kosongkan” (tiga lajur; label sahaja
  di bawah 420px). “Kosongkan” memerlukan dua tekan dalam 3 saat dan menukar
  label kepada “Tekan sekali lagi” dengan kelas `.is-armed`.
- **Kiraan & simpanan:** lencana “N entri” dan penunjuk “Disimpan di peranti”.
  Jika storan dimatikan atau gagal, label bertukar kepada “Storan dimatikan”
  atau “Sesi ini sahaja” (titik kelabu).
- **Skrin penuh:** `.roda-app.is-fullscreen` (kelas yang sama untuk API natif
  dan fallback) menyembunyikan panel senarai, mengunci skrol badan dan
  memusatkan pentas sehingga 820px; kanvas dihadkan kepada `58vh`. Pada skrin
  rendah, kepala panel disembunyikan dan kanvas dikecilkan ke `50vh`.
- **Varian sistem:** `data-padat="ya"` merapatkan panel; `data-kontras="tinggi"`
  menguatkan sempadan alat/pil/kiraan; `prefers-reduced-motion` mematikan
  peralihan CSS komponen.

---

## 4. Kontrak markup & konfigurasi

Akar komponen ialah `[data-roda-nama]`. Konfigurasi dibaca sekali semasa
pemasangan:

| Atribut | Lalai | Had | Keterangan |
|---|---|---|---|
| `data-roda-storage-key` | `kafai:roda-nama:v2` | — | Kunci `localStorage`; nilai `none` (tidak kisah huruf besar/kecil) mematikan storan |
| `data-roda-min` | `2` | 2–50 | Bilangan entri minimum untuk memusing |
| `data-roda-max` | `500` | 2–2000, ≥ `min` | Had entri yang dibaca/dipaparkan |
| `data-roda-spin-ms` | `5200` | 1–20000 | Tempoh putaran (ms) |
| `data-roda-turns` | `7` | 2–30 | Pusingan penuh sebelum berhenti |

Nilai tidak sah atau tiada jatuh kepada lalai. Nilai integer di luar had
dipecahkan ke had terdekat. Konfigurasi terpapar sebagai `config` (beku) pada
API awam.

Hook dalaman (semua dipilih melalui `querySelector` dalam skop akar, bukan ID):

| Hook | Fungsi |
|---|---|
| `[data-roda-canvas]` | Kanvas roda 2D |
| `[data-roda-input]` | `<textarea>` senarai mentah |
| `[data-roda-count]` | Nombor kiraan entri |
| `[data-roda-state-label]` | Teks pil keadaan |
| `[data-roda-result-label]` | Label bacaan keputusan |
| `[data-roda-result]` | Nilai utama bacaan |
| `[data-roda-result-meta]` | Meta bacaan |
| `[data-roda-save-state]` + `[data-roda-save-label]` | Penunjuk simpanan |
| `[data-roda-action="spin\|remove\|fullscreen\|shuffle\|sort\|clear"]` | Butang tindakan |

Komponen menetapkan atribut `data-roda-state` dan `aria-busy` pada akar. Butang
“clear” menggunakan `<span>` dalam untuk label yang boleh ditukar; tanpa itu
butang itu sendiri digunakan.

Contoh pemasangan minimum:

```html
<div class="roda-app" data-roda-nama
     data-roda-storage-key="kafai:senarai-hadiah:v1"
     data-roda-min="2" data-roda-max="200"
     data-roda-spin-ms="4800" data-roda-turns="6">
  <section class="roda-panel roda-panel--stage">
    <!-- kepala panel dengan [data-roda-state-label] -->
    <div class="roda-stage">
      <canvas class="roda-canvas" data-roda-canvas width="800" height="800" role="img"
              aria-label="Roda cabutan"></canvas>
    </div>
    <div class="roda-readout" aria-live="polite" aria-atomic="true">
      <p class="roda-readout__label" data-roda-result-label>…</p>
      <p class="roda-readout__value" data-roda-result>…</p>
      <p class="roda-readout__meta" data-roda-result-meta>…</p>
    </div>
    <div class="roda-actions roda-actions--stage">
      <button type="button" class="btn roda-btn-spin" data-roda-action="spin">Pusing roda</button>
      <button type="button" class="btn btn--ghost roda-btn-remove" data-roda-action="remove" hidden>Buang pemenang</button>
      <button type="button" class="btn btn--ghost roda-btn-fullscreen" data-roda-action="fullscreen" aria-label="Skrin penuh">…</button>
    </div>
  </section>
  <section class="roda-panel roda-panel--list">
    <!-- [data-roda-count], textarea[data-roda-input], [data-roda-save-state],
         butang shuffle/sort/clear dan butiran logik -->
  </section>
</div>
```

Hanya `[data-roda-canvas]` dan `[data-roda-input]` wajib ada; hook paparan lain
diperiksa secara pilihan. Untuk memulakan secara manual daripada modul:

```js
import { initRodaNama } from '../js/modules/roda-nama.js';
const pengawal = initRodaNama(document);
// atau untuk satu bekas: initRodaNama(bekas)
```

`initRodaNama` mengembalikan array pengawal dan tidak memasang semula instance
yang sudah mempunyai `root.rodaNama`.

---

## 5. Mesin keadaan

```text
[empty] ──tambah──► [insufficient] ──tambah──► [ready] ──pusing()──► [spinning] ──selesai──► [decided]
   ▲                       ▲                      ▲                                               │
   └───────────────────────┴──────────────────────┴──── edit / acak / susun / buang / kosong ────┘
```

Mana-mana tindakan yang menulis semula senarai (edit, acak, susun, buang
pemenang, kosongkan) mengira semula keadaan asas daripada bilangan entri.

| Keadaan | Syarat | Butang Pusing | Buang pemenang | Acak / Susun / Kosongkan | Input |
|---|---|---|---|---|---|
| `empty` | 0 entri | disabled | tersembunyi | disabled | boleh edit |
| `insufficient` | 0 < entri < `min` | disabled | tersembunyi | aktif jika ≥ 2 | boleh edit |
| `ready` | entri ≥ `min` | aktif | tersembunyi | aktif | boleh edit |
| `spinning` | animasi berjalan | disabled | tersembunyi | disabled | `readOnly` |
| `decided` | ada `winner` | aktif | kelihatan | aktif | boleh edit |

Peraturan tambahan:

- `winner = { index, value, total }` disimpan sehingga senarai diedit, diacak,
  disusun, dikosongkan atau dibuang pemenang. Mengedit senarai semasa `decided`
  atau `ready` mengosongkan pemenang dan kembali ke `ready`/`insufficient`/`empty`.
- `removeWinner()` membuang entri pada `winner.index` sahaja (bukan mengikut
  nilai), kemudian menyimpan dan menetapkan semula keadaan.
- Butang “Kosongkan” di UI ialah pengesahan dua langkah (`clearArmed`, tamat
  selepas 3000ms). API `clear()` terus mengosongkan tanpa pengesahan.
- Selepas keputusan, jika fokus berada pada butang Pusing sebelum putaran, fokus
  dikembalikan kepadanya; selepas “Buang pemenang”, jika fokus berada pada
  butang itu, fokus beralih ke Pusing.
- Klik pada kanvas berfungsi sebagai Pusing apabila keadaan `ready` atau
  `decided`.

---

## 6. Keadilan & pemetaan sudut

### 6.1 Indeks pemenang tanpa bias

`crypto.getRandomValues(new Uint32Array(1))` menghasilkan integer 32-bit.
Untuk `n` entri:

```text
had = 2^32 − (2^32 mod n)
ulang sehingga nilai < had
indeks = nilai mod n
```

Sampel penolakan memastikan setiap indeks mempunyai kebarangkalian tepat `1/n`.
Tiada `Math.random()` digunakan. Jika rawak adil pelayar tiada, putaran dan acak
dibatalkan dengan mesej pada bacaan meta.

### 6.2 Putaran ke sektor pemenang

Kanvas menggunakan sudut piawai (0 = kanan, bertambah ikut jam). Penunjuk
berada di atas pada sudut `P = −π/2`.

```text
lebar  = 2π / n
jitter = (unitRaw() − 0.5) × lebar × 0.64      // ±0.32 lebar sektor
sasaran = P − (indeks + 0.5) × lebar + jitter   (mod 2π)
delta  = turns × 2π + ((sasaran − putaranSemasa) mod 2π)
```

- `unitRaw()` menggunakan satu lagi panggilan `getRandomValues` (32-bit / 2^32).
- Jitter mengekalkan penunjuk di dalam sektor pemenang (0.5 ± 0.32 lebar) pada
  kedua-dua penghujungnya, sambil mengelakkan berhenti tepat di tengah secara
  konsisten.
- Animasikan `putaran = mula + delta × (1 − (1 − p)^4)` dengan `p` masa
  berlalu / tempoh; ini memberi nyahpecutan *quart-out* dan berhenti tepat pada
  `sasaran`.
- Jika gerakan dikurangkan (kelas `reduce-motion` pada `<html>` atau
  `prefers-reduced-motion: reduce`), tempoh ialah 1ms tetapi pemenang dan sudut
  akhir yang sama dikira.
- Selepas putaran tamat, `rotation` dinormalkan ke `[0, 2π)`.

### 6.3 Acak & susun

- **Acak:** Fisher–Yates dari hujung ke permulaan; setiap `j = rawIndex(i + 1)`
  menggunakan sampel penolakan yang sama. Untuk `n` entri, sebanyak `n − 1`
  undian rawak adil dibuat.
- **Susun A–Z:** `localeCompare(b, 'ms', { numeric: true, sensitivity: 'base' })`
  supaya “Kumpulan 2” mendahului “Kumpulan 10”.

---

## 7. Storan & privasi

- Tiada rangkaian dihantar oleh komponen; semua pemprosesan berlaku di pelayar.
- Senarai disimpan dalam `localStorage` di bawah kunci yang dikonfigurasi.
  Semasa menaip, nilai mentah textarea disimpan supaya format dan baris kosong
  dikekalkan; tindakan senarai (set, tambah, acak, susun, buang, kosong)
  menyimpan senarai yang telah dinormalkan (satu entri setiap baris).
- Pada pemasangan, jika kunci wujud dalam storan, nilainya dimuatkan walaupun
  ia string kosong (`""`); kandungan lalai `<textarea>` hanya digunakan jika
  kunci tiada. Ini memastikan senarai yang sengaja dikosongkan tidak kembali
  kepada senarai templat.
- Entri dipangkas ruang hujung, baris kosong diabaikan, dan senarai dihadkan
  kepada `data-roda-max`.
- Jika `localStorage` melempar ralat, alat terus berfungsi untuk sesi itu dan
  penunjuk menunjukkan “Sesi ini sahaja”. Jika `data-roda-storage-key="none"`,
  penunjuk menunjukkan “Storan dimatikan”.

---

## 8. API awam & peristiwa

Setiap instance terdedah sebagai `root.rodaNama`:

| Ahli | Pulangan | Keterangan |
|---|---|---|
| `element` | `Element` | Akar komponen |
| `config` | objek beku | `{ storageKey, min, max, spinMs, turns }`; `storageKey` ialah `null` jika dimatikan |
| `getState()` | objek | `{ status, entries, count, winner, rotation, fullscreen, min, max }` (salinan) |
| `setItems(items, { simpan = true })` | `number` | Ganti senarai; `items` boleh array atau teks berbaris; pulangkan kiraan |
| `addItems(items, { simpan = true })` | `number` | Tambah di hujung (array atau teks berbaris); pulangkan kiraan |
| `spin()` | `boolean` | Mula putaran jika keadaan mengizinkan dan rawak adil pelayar tersedia |
| `removeWinner()` | `boolean` | Buang pemenang semasa jika keadaan `decided` |
| `shuffle()` | `boolean` | Acak dengan Fisher–Yates menggunakan rawak adil |
| `sort()` | `boolean` | Susun A–Z (numerik, asas) |
| `clear()` | `true` | Kosongkan senarai serta-merta |
| `toggleFullscreen()` | `void` | Masuk/keluar skrin penuh (natif atau fallback) |
| `destroy()` | `void` | Batal animasi/timer, buang pendengar, keluar skrin penuh, padam `root.rodaNama` |

Peristiwa `CustomEvent` (menggelembung) pada akar:

| Peristiwa | `detail` |
|---|---|
| `roda:change` | `{ entries, count }` — selepas sebarang perubahan senarai |
| `roda:spinstart` | `{ entries, count }` — sejurus selepas pemenang dipilih secara rawak adil, sebelum animasi |
| `roda:result` | `{ winner, index, total, chance, entries }` — selepas roda berhenti |

---

## 9. Papan kekunci, skrin penuh & aksesibiliti

- **Ctrl+Enter** (atau **Cmd+Enter**) memusing roda. Jika terdapat lebih daripada
  satu instance pada halaman, pintasan hanya aktif apabila fokus berada dalam
  instance berkenaan; dengan satu instance ia aktif di seluruh halaman. Tekanan
  berulang (`repeat`) diabaikan.
- **Escape** keluar daripada skrin penuh pseudo (fallback); skrin penuh natif
  dikendalikan pelayar dan diselaraskan melalui `fullscreenchange`.
- **Skrin penuh:** `requestFullscreen()` dipanggil pada akar; jika API tiada
  atau ditolak (contohnya tanpa gerak isyarat pengguna), kelas `.is-fullscreen`
  tetap digunakan sebagai fallback. Semasa aktif, `aria-pressed` dan label
  butang dikemas kini, badan dikunci dengan `.roda-fullscreen-lock`, dan API
  awam melaporkan `fullscreen: true`.
- **Kanvas:** `role="img"` dengan `aria-label` yang dibina semula setiap keadaan
  (bilangan entri, senarai ringkas sehingga 6 nama, pemenang semasa).
- **Bacaan keputusan:** `aria-live="polite"` + `aria-atomic="true"` mengumumkan
  peralihan “Cabutan berjalan / Memusing…” dan keputusan akhir.
- **Kunci semasa putaran:** butang dan textarea dinyahaktif/dibaca sahaja, dan
  `aria-busy="true"` pada akar.
- **Saiz & sentuhan:** butang utama 50px tinggi, alat 44px, butang skrin penuh
  50 × 50px; `:focus-visible` diwarisi daripada gaya asas laman.
- **Gerakan:** CSS komponen mematikan peralihan di bawah
  `prefers-reduced-motion`; JS memendekkan putaran kepada 1ms.
- **Kontras:** teks badan menggunakan token `--c-text*`; label roda dan muka
  kosong menggunakan dakwat khusus yang kekal gelap di atas porselin cerah.

---

## 10. Had & keputusan yang diketahui

- Label roda dipaparkan sehingga 48 entri; senarai lebih panjang (sehingga
  `data-roda-max`) masih boleh dipusing dan hasilnya tepat, tetapi tanpa label.
- Putaran menggunakan `requestAnimationFrame`; di latar belakang pelayar
  animasi dijeda dan disiapkan serta-merta apabila tab kembali kelihatan.
- Tiada sejarah pemenang disimpan; “Buang pemenang” terus membuang entri
  daripada senarai dan menyimpannya.
- Senarai tidak disegerakkan antara tab/peranti (tiada storan awan).

---

## 11. Semakan yang dijalankan

- `node --input-type=module --check` untuk `js/modules/roda-nama.js` dan
  `node --check` untuk `js/main.js`, `js/modules/components.js`.
- Harness Node tempatan (di luar repo) menguji: senarai lalai mengandungi 9 nama
  guru KAFAI As-Syariff, simpanan/muatan `localStorage` termasuk string kosong,
  pemenang deterministik dengan nilai RNG palsu, buang pemenang, acak menggunakan
  rawak adil (`n − 1` undian), susun A–Z numerik, pengesahan kosong dua langkah, keadaan
  `insufficient`, Ctrl+Enter, gerakan dikurangkan melalui media query dan kelas
  `reduce-motion`, skrin penuh natif/fallback/Escape, konfigurasi `none`/`max`,
  serta API awam.
- Semakan pelayar headless (Chrome CDP) pada 1440px, 820px dan 390px: tiada
  limpahan mendatar, roda dilukis tajam, keadaan kosong/sedia/keputusan/skrin
  penuh dan tema gelap diperiksa secara visual.
- `python tools/check-site.py` dan `node tools/check-motion.mjs` lulus.
