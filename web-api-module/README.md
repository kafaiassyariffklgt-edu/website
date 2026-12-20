# Web API Module — masa, kalendar dan waktu solat

Modul ES (`type="module"`) tanpa kebergantungan luar untuk laman statik KAFAI As-Syariff
Telok Datok. Ia berfungsi pada `localhost` dan GitHub Pages dalam subfolder `/kafai-website/`.

## Sumber dan dasar

- **Masa Malaysia:** `Intl.DateTimeFormat` dengan `Asia/Kuala_Lumpur`; tiada rangkaian.
- **Gregorian:** jam peranti yang diformat dalam zon Malaysia.
- **Hijrah:** tarikh yang dihantar bersama jadual e-Solat; `Intl` hanya fallback anggaran.
- **Waktu solat:** API takwim [e-Solat JAKIM](https://www.e-solat.gov.my/) bagi hari
  semasa; fallback setempat 2026 (e-Solat JAKIM) dan 2027 (Takwim Waktu Solat Negeri
  Selangor 2027/1448–1449H, Jabatan Mufti Negeri Selangor, Daerah Kuala Langat).
- **Zon lalai:** `SGR03 — Klang, Kuala Langat`, berdasarkan senarai zon e-Solat.

Modul ini ialah **klien API dalam pelayar**, bukan pelayan REST. GitHub Pages tidak boleh
menjalankan endpoint sisi pelayan atau menyimpan rahsia.

## Penggunaan ringkas

```js
import {
  dapatkanRingkasanHariIni,
  mulakanJamMalaysia,
  tentukanSolatSeterusnya,
} from './web-api-module/index.js';

const ringkasan = await dapatkanRingkasanHariIni();
console.log(ringkasan.kalendar.hijrah.label);
console.log(ringkasan.waktuSolat.waktu.subuh);
console.log(
  tentukanSolatSeterusnya(ringkasan.waktuSolat.waktu, ringkasan.masa.masa)
);

const berhenti = mulakanJamMalaysia((masa) => {
  document.querySelector('#jam').textContent = masa.labelMasa;
});
// berhenti();
```

Nilai `masa` dan `waktuSolat.waktu` kekal sebagai `HH:mm`/`HH:mm:ss` supaya selamat untuk
pengiraan. Gunakan `formatMasa12Jam('13:00')` untuk paparan `1:00 PM`. Antara muka laman
menggunakan format 12 jam ini tetapi mengekalkan nilai 24 jam dalam atribut `datetime`.

`ringkasan.semakanMasa` membandingkan jam peranti dengan `serverTime` e-Solat apabila data
datang terus daripada API. Data cache/fallback tidak digunakan sebagai rujukan masa semasa.

Tiada permintaan rangkaian dibuat hanya dengan mengimport `index.js`. Permintaan e-Solat
berlaku apabila `dapatkanWaktuSolat()`, `dapatkanKalendarHariIni()` atau
`dapatkanRingkasanHariIni()` dipanggil.

## Urutan fallback

1. Cache segar dalam `localStorage` (lalai enam jam).
2. API e-Solat bagi hari semasa.
3. Cache hari sama yang telah luput, jika API gagal.
4. Fail fallback setempat mengikut tahun tarikh: `data/waktu-solat-fallback.json`
   (2026) atau `data/waktu-solat-fallback-2027.json` (2027) melalui peta `FALLBACK_URLS`.
5. Waktu solat ditanda tidak tersedia — waktu tidak pernah direka atau dianggarkan.

Tarikh Hijrah menggunakan `Intl` sebagai pilihan terakhir dan akan mempunyai
`anggaran: true`. Antara muka pengguna perlu memaparkan amarannya.

Rujukan lengkap 2027 (fardhu, sunat, Masihi, Hijrah, solat sunat khas dan snapshot
urgent) disimpan dalam `data/rujukan-2027/`. API pembacanya:

```js
import { dapatkanHariRujukan, muatRujukanTahun } from './web-api-module/index.js';

const rujukan = await muatRujukanTahun(2027);
const hari = await dapatkanHariRujukan(2027, '2027-03-10');
console.log(hari.waktu.zohor['24h'], hari.waktu_sunat.isyraq['24h']);
```

## Konfigurasi

```js
const hasil = await dapatkanRingkasanHariIni({
  konfigurasi: {
    zonMasa: 'Asia/Kuala_Lumpur',
    eSolat: {
      zon: 'SGR03',
      timeoutMs: 5000,
      cacheMs: 6 * 60 * 60 * 1000,
    },
  },
});
```

Gunakan `paksaSegar: true` untuk melangkau cache segar, atau `gunakanApi: false` untuk
ujian fallback sahaja. Jangan letakkan token API dalam konfigurasi ini kerana semua kod
dihantar kepada pelayar.

## Kemas kini fallback

Jana semula sekurang-kurangnya pada awal setiap tahun:

```powershell
node web-api-module/scripts/kemas-kini-fallback.mjs
```

Skrip mengambil jadual tahunan `SGR03`, mengesahkan sekurang-kurangnya 365 rekod, kemudian
menulis `data/waktu-solat-fallback.json`. Fail itu ialah data janaan dan tidak patut disunting
secara manual.

Bagi fallback daripada fail rujukan lengkap yang telah disimpan (contoh 2027):

```powershell
node web-api-module/scripts/jana-fallback-rujukan.mjs --tahun 2027
```

Skrip membaca `data/rujukan-2027/sgr03_2027_data.json`, menukar waktu fardhu dan Dhuha
kepada skema fallback 1, mengesahkan 365 hari, dan menulis
`data/waktu-solat-fallback-2027.json`. Jika Node.js belum mengesan modul ES secara
automatik (Node 18), tambah `--experimental-default-type=module` pada kedua-dua arahan.

## Ujian

```powershell
node --test web-api-module/tests/web-api-module.test.mjs
```

Pada Node 18, jalankan `node --experimental-default-type=module --test web-api-module/tests/web-api-module.test.mjs`.

Demo pelayar tersedia di `http://localhost:8081/dev/web-api-module.html` selepas menjalankan
`start.bat`.

Paparan produksi dikendalikan oleh `js/modules/masa-solat-ui.js`: dwikalendar pada topbar dan
bar waktu solat yang boleh dikembangkan di bawah navigasi pada setiap halaman.

## Privasi dan ketepatan

Permintaan API langsung mendedahkan alamat IP pelawat kepada pelayan e-Solat. Tiada nama,
e-mel atau data peribadi dihantar. API luar boleh berubah atau terhenti tanpa notis; sebab itu
modul mengekalkan cache dan jadual setempat. Label sumber dan mod (`api`, `cache`,
`cache-luput`, `fallback-json`) hendaklah dikekalkan pada paparan awam.
