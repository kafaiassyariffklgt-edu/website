# 14 · Takwim dan Program

## 1. Takwim Persekolahan

Fail utama:

- `pages/takwim.html`
- `js/modules/takwim.js`
- `css/takwim.css`
- `data/aktiviti.json`, `data/site.json`, `data/cuti.json`

### Sumber data

| Sumber | Digunakan untuk |
|---|---|
| `data/aktiviti.json` | Semua program (status bukan `ditarik`, ada `tarikh`) |
| `data/site.json` | Jadual sesi persekolahan (`hubungi.sesi`) |
| `data/cuti.json` | Cuti persekolahan KPM |
| `web-api-module` | Masa Malaysia, hari ini dan kiraan detik |

### Paparan

1. **Kalendar bulanan** (Isnin–Ahad): hari persekolahan, hujung minggu, hari
   ini, hari dipilih dan penanda fasa setiap program.
2. **Panel hari dipilih** + senarai program bulan yang dipaparkan.
3. **Jalur 12 bulan** untuk lompat pantas dalam tahun yang sama.
4. **Jadual penuh program** (dijana `tools/bina-statik.mjs`) sebagai paparan
   ikut tahun (cth. 2027, 2026; tahun terkini dipilih secara lalai), disusun
   dari Januari hingga Disember dalam setiap tahun, dengan penapis tahun, fasa
   dan kategori. Tanpa JavaScript, jadual statik memaparkan semua tahun
   (tahun terkini dahulu) dengan susunan bulan menaik.
5. **Kiraan detik langsung** ke program seterusnya (disahkan, belum tamat).

### Elemen/data hook utama

```text
[data-takwim]                    akar
[data-takwim-grid]               grid kalendar
[data-takwim-prev/next]          bulan sebelumnya/seterusnya
[data-takwim-bulan/tahun]        label
[data-takwim-bulan-pil]          jalur 12 bulan
[data-takwim-pilihan-tarikh]     penapis tarikh
[data-takwim-pilihan-status]     penapis status
[data-takwim-pilihan-senarai]    paparan senarai/jadual
[data-takwim-senarai-bulan]      senarai program bulan
[data-takwim-tahun-jadual]       penapis tahun jadual
[data-takwim-fasa]               penapis fasa
[data-takwim-kategori]           penapis kategori
[data-takwim-jadual]             jadual penuh
[data-takwim-seterusnya-*]       hero program seterusnya
[data-takwim-stat="*"]           statistik
[data-takwim-cuti]               cuti
```

### Fasa program

```text
akan-datang          hari ini < tarikh mula
sedang-berlangsung   tarikh mula ≤ hari ini ≤ tarikh tamat
selepas              hari ini > tarikh tamat
```

### Interaksi

- Butang bulan menggunakan `aria-pressed`.
- Hari dipilih ditanda dan dikemas kini dalam panel.
- Butang sebelum/seterusnya mesti ada label yang jelas.
- Jadual boleh ditapis mengikut tahun, fasa dan kategori tanpa memuat semula halaman.
- Menukar tahun mengekalkan penapis fasa dan kategori sedia ada; susunan tahun
  sentiasa Januari hingga Disember.
- Keadaan kosong mesti dipaparkan dengan teks, bukan grid kosong.

### Gaya

`takwim.css` menganggap kalendar sebagai papan porselin/aluminium: sel hari
seperti kunci fizikal, jalur tiga warna lencana pada sentuhan penting, kaca dan
bayang berlapis. Grid 12 lajur digunakan untuk bulan.

Pada skrin sempit, jalur bulan dan jadual boleh menatal secara mendatar di
dalam bekasnya sendiri; halaman tidak boleh melimpah.

## 2. Halaman Program

Fail:

- `pages/program.html`
- `js/modules/aktiviti.js`
- `css/aktiviti.css`
- `program/<slug>/`
- `data/aktiviti.json`

Ciri:

- Kad program dengan status fasa dan kategori.
- Penapis kategori (chip).
- Butiran program melalui `?slug=`.
- Program terdekat ditanda.
- Pautan ke folder program dan bahan luaran.

## 3. Program Seterusnya

`js/modules/program-countdown.js` mengisi segmen ketiga rel instrumen:

- Sumber: `data/aktiviti.json`, hanya `status: "disahkan"`, bukan `ditarik`,
  dan belum tamat.
- Memaparkan tajuk, tarikh dan kiraan detik.
- Panel menyenaraikan program akan datang.
- Keadaan kosong: teks “Tiada program akan datang direkodkan”, bukan data
  rekaan.

## 4. Semakan

1. Buka Takwim di desktop dan 390px.
2. Tukar bulan, pilih hari, tukar tahun jadual, tapis fasa/kategori.
3. Pastikan program hari ini dan cuti ditanda betul.
4. Pastikan tiada limpahan mendatar halaman.
5. Uji dengan data kosong atau rangkaian gagal; mesej ralat mesti jelas.
6. Jalankan `python tools/check-site.py`.

## 5. Rujukan

- `13-program-berfasa.md`
- `18-rel-instrumen-dan-masa-solat.md`
- `11-data-json-dan-sumber-kebenaran.md`
