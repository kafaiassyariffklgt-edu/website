# 11 · Data JSON dan Sumber Kebenaran

Folder `data/` menyimpan data awam dalam format JSON. Ia adalah sumber
kebenaran untuk nombor, teks dan senarai yang dipaparkan di banyak halaman.

## 1. Senarai fail

| Fail | Bentuk | Fungsi | Pengguna |
|---|---|---|---|
| `site.json` | objek | Organisasi, hubungan, media sosial, pautan lain, pengumuman, status | `components.js`, `check-site.py` |
| `sekolah.json` | objek | Profil sekolah: nama, kod, alamat, lokasi, visi/misi | Halaman, chatbot |
| `statistik.json` | objek | Statistik agregat murid/guru/kelas | Halaman utama, Tentang, chatbot |
| `kepimpinan.json` | objek | Senarai jawatan dan nama yang disahkan | Halaman Kepimpinan |
| `kurikulum.json` | objek | Mata pelajaran, tahap, UPKK, sahsiah, peperiksaan | Halaman Kurikulum |
| `yuran.json` | objek | Yuran Sekolah Tahun 2026: Pakej A/B, jumlah per tahun, akaun bank, kaedah bayaran | `bina-yuran.mjs`, halaman Yuran, chatbot |
| `aktiviti.json` | array | Semua program: tarikh, kategori, status, slug, folder | Program, Takwim, ticker, sorotan |
| `program.json` | array | Kalendar ringkas program | Rujukan/tooling |
| `cuti.json` | objek | Cuti persekolahan KPM mengikut sesi | Takwim, masa/dot |
| `berita.json` | array | Indeks berita (kini kosong) | Halaman Berita, ticker |
| `books.json` | objek | Kumpulan buku PDF untuk pustaka | Halaman Bahan Bacaan |
| `anyflip.json` | objek | Item AnyFlip | Halaman Bahan Bacaan |
| `chatbot.json` | objek | Nama bot, salam, menu soalan, endpoint | Widget chatbot, Telegram |
| `chatbot-kontekst.json` | objek | Pangkalan pengetahuan sekolah | Worker chatbot |
| `pangkalan-data.json` | objek | Gabungan data awam untuk alat carian bot | Worker chatbot (dijana) |
| `search-index.json` | array | Indeks carian halaman | Carian navbar |
| `sitemap.json` | objek | Senarai halaman untuk sitemap/robots | `bina-sitemap.mjs` |
| `motion.json` | objek | Inventori gerakan dan fallback | `check-motion.mjs`, makmal gerak |

Data tambahan di luar `data/`:

- `web-api-module/data/waktu-solat-fallback.json` (2026)
- `web-api-module/data/waktu-solat-fallback-2027.json`
- `web-api-module/data/rujukan-2027/*.json`

## 2. Bentuk data penting

### `site.json`

```json
{
  "organisasi": { "nama": "...", "nama_penuh": "...", "kod": "BYT1005", "cawangan": "..." },
  "hubungi": { "alamat": [], "telefon_pejabat": "...", "telefon": "...", "emel": "...", "sesi": {} },
  "media_sosial": { "facebook": { "url": "...", "label": "...", "ikon": "facebook" } },
  "pautan_lain": { "linktree": "...", "simpeni": "...", "portal_jais": "..." },
  "pengumuman": "...",
  "status": "rasmi"
}
```

`status: "rasmi"` menentukan mod semakan `check-site.py`.

### `aktiviti.json`

Array program. Medan biasa:

```json
{
  "id": 1,
  "slug": "raptai-khatam-2026",
  "tajuk": "Raptai Khatam",
  "tarikh": "2026-11-16",
  "tarikh_tamat": "2026-11-16",
  "kategori": "Majlis",
  "status": "disahkan",
  "status_program": "selesai",
  "ringkas": "...",
  "caption": "...",
  "masa": "...",
  "lokasi": "...",
  "folder": "raptai-khatam-2026"
}
```

`status` menentukan sama ada item dipaparkan; `folder` memautkan ke program
berfasa.

### `kepimpinan.json`

```json
{
  "sesi": "Sesi 2026",
  "dikemaskini": "16 November 2026",
  "sumber": "...",
  "jawatan": [{ "jawatan": "Guru Besar", "nama": "...", "status": "disahkan" }]
}
```

Hanya nama dengan `status: "disahkan"` dipaparkan. Yang belum disahkan
ditanda “Menunggu pengesahan”, bukan direka.

### `statistik.json`

Mengandungi angka agregat (murid, guru, kelas, tahun ditubuhkan, bangunan
sendiri, sesi, asrama). Nilai belum disahkan ditanda sebagai belum disahkan.

### `yuran.json`

Sumber kebenaran tunggal untuk halaman Yuran:

- `tahun`, `status` (`disahkan`), `dikemaskini`, `tajuk`, `sumber`, `skop`
- `tahun_tahun[]`: `{ kunci, label, singkatan }` — lajur Tahun 1 hingga 6
- `bahagian[]`: dua pakej (`pakej-a`, `pakej-b`) dengan `item[]` (`nilai` per
  `kunci` tahun; `null` bermaksud "–" pada poster) dan `jumlah` per tahun
- `jumlah_keseluruhan`: jumlah A+B per tahun
- `bayaran`: `kaedah[]`, `bank { nama, no_akaun, pemegang }`, `bukti`
- `catatan[]`: nota tambahan (contoh Mesyuarat Agung 25.07.2025)

`tools/bina-yuran.mjs` menyemak jumlah setiap pakej dan jumlah A+B sebelum
menjana jadual ke `pages/yuran.html`. Skop hanya Tahun 2026; jadual 2027 belum
diterbitkan dan tidak boleh direka.

## 3. Penjana dan pengesahan

| Arahan | Fungsi |
|---|---|
| `node tools/bina-konteks.mjs` | Kemas kini fakta terpilih dalam `chatbot-kontekst.json` |
| `node tools/bina-konteks.mjs --semak` | Semak sahaja |
| `node tools/bina-pangkalan-data.mjs` | Gabungkan data awam + program ke `pangkalan-data.json` |
| `node tools/bina-pangkalan-data.mjs --semak` | Semak sahaja |
| `node tools/bina-sitemap.mjs` | Jana `sitemap.xml` dan `robots.txt` |
| `node tools/bina-sitemap.mjs --semak` | Semak sahaja |
| `node tools/bina-yuran.mjs` | Jana jadual dan akaun bank dalam `pages/yuran.html` daripada `data/yuran.json` |
| `node tools/bina-yuran.mjs --semak` | Semak sahaja (gagal jika halaman lapuk) |
| `node tools/bina-statik.mjs` | Bina bahagian statik/program |
| `python tools/check-site.py` | Semak pautan, aset, JSON, import, metadata |

Jangan sunting fail janaan dengan tangan. Ubah sumber, kemudian jana semula.

## 4. Peraturan data

1. **Jangan reka data.** Jika tiada maklumat, biarkan kosong atau tandakan
   “belum disahkan”.
2. **Jangan masukkan data murid** atau data peribadi yang tidak dibenarkan.
3. **Kekalkan kunci yang stabil**; modul JS dan alat bergantung padanya.
4. **UTF-8** dan JSON yang sah (tiada koma terakhir).
5. **Tarikh** dalam bentuk `YYYY-MM-DD`; masa `HH:mm`.
6. **Slug** huruf kecil, nombor dan sempang sahaja.
7. **Satu nilai, satu tempat.** Jangan salin nombor yang sama ke lima fail.
8. **Kemas kini dokumentasi** jika bentuk data berubah.

## 5. Aliran kerja menukar nombor

```powershell
# 1. Ubah data/sekolah.json atau data/statistik.json
node tools/bina-konteks.mjs
node tools/bina-pangkalan-data.mjs
python tools/check-site.py
node tools/check-motion.mjs
```

Uji halaman yang memaparkan nilai berkenaan, kemudian commit.

## 6. Data yang masih belum disahkan

Senarai penuh ada dalam `docs/senarai-semak-data-sekolah.md`: tarikh
penubuhan, bangunan sendiri, visi/misi rasmi, waktu pejabat, yuran Tahun 2027,
status Tahfiz, takwim 2027, pencapaian UPKK dan senarai kemudahan. Yuran Tahun
2026 telah disahkan dalam `data/yuran.json`. Jangan isi dengan tekaan.
