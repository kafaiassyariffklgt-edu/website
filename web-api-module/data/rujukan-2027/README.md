# Rujukan API Waktu Solat SGR03 2027

Fail dalam folder ini ialah salinan rujukan lengkap tahun 2027 (1448–1449H) bagi
zon **SGR03 — Klang, Kuala Langat, Selangor**, disediakan untuk sistem laman
KAFAI As-Syariff Telok Datok.

## Sumber

- **Sumber data:** Takwim Waktu Solat Negeri Selangor 2027/1448-1449H,
  Jabatan Mufti Negeri Selangor (Daerah Kuala Langat).
- **Salinan asal:** folder projek `API waktu solat SGR03 2027` (di luar repo laman).
- **Tarikh salinan:** 19 Disember 2026.

## Fail

| Fail | Kandungan |
| --- | --- |
| `sgr03_2027_data.json` | Rujukan lengkap 365 hari: waktu fardhu, waktu sunat (Isyraq, Dhuha, sepertiga malam terakhir, rawatib), tarikh Masihi/Hijrah, solat sunat khas (Tarawih, Aidilfitri, Aidiladha) dan snapshot papan notis urgent. |
| `masihi_2027_data.json` | Rujukan kalendar Masihi 2027 mengikut bulan dan hari. |
| `hijri_2027_data.json` | Rujukan kalendar Hijrah 1448–1449H yang bertindih dengan tahun 2027 Masihi. |

## Penggunaan dalam laman

- `web-api-module/data/waktu-solat-fallback-2027.json` dijana daripada
  `sgr03_2027_data.json` menggunakan:
  ```bash
  node --experimental-default-type=module web-api-module/scripts/jana-fallback-rujukan.mjs --tahun 2027
  ```
  (Pada Node.js yang mengesan ESM secara automatik, flag tersebut boleh ditinggalkan.)
- Modul `web-api-module` memilih fail fallback mengikut tahun tarikh yang diminta
  melalui `FALLBACK_URLS` dalam `web-api-module/config.js`.
- Rujukan lengkap boleh dibaca oleh aplikasi melalui
  `muatRujukanTahun(2027)` atau `dapatkanHariRujukan(2027, '2027-03-10')`
  daripada `web-api-module/index.js`.

## Nota ketepatan

- Tarikh 1 Ramadhan, 1 Syawal dan 10 Zulhijjah tertakluk kepada pengisytiharan
  Penyimpan Mohor Besar Raja-Raja.
- Waktu solat hari raya dalam data rujukan ialah tetapan contoh (08:30/08:00)
  dan bukan daripada PDF takwim; semak dengan pengumuman rasmi.
- Jangan sunting fail fallback janaan secara manual; kemas kini data rujukan
  terlebih dahulu jika takwim rasmi berubah.
