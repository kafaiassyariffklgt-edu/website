# 15 · Roda Nama

Dokumen penuh: `docs/roda-nama-ui-ux.md`. Ini ringkasan untuk ejen.

## 1. Tujuan

Alat cabutan rawak generik. Tiada nama, program atau senarai khusus ditanam
dalam JavaScript. Senarai lalai datang daripada `<textarea>` dalam HTML, dan
mana-mana halaman boleh memasang komponen yang sama.

Fail:

| Fail | Peranan |
|---|---|
| `pages/roda-nama.html` | Halaman, hero, markup komponen |
| `js/modules/roda-nama.js` | Enjin keadaan, kanvas, rawak adil, API awam |
| `css/roda-nama.css` | Gaya ber-skop komponen |
| `css/variables.css` | Token `--wheel-*` |
| `js/modules/components.js` | Entri menu “Roda Nama” |
| `js/main.js` | Memulakan `initRodaNama` apabila `[data-roda-nama]` wujud |

## 2. Prinsip

1. Objek fizikal: roda porselin/aluminium, bezel, takik dial, hab, penunjuk logam.
2. Satu aksen jenama: tiga warna lencana hanya pada sektor roda, titik bezel dan isyarat keadaan.
3. Boleh dipercayai: `1 / N`, “Rawak adil”, “Peranti sahaja”.
4. Tenang dan aksesibel: fokus kelihatan, sasaran ≥44px, status teks/ARIA.
5. Boleh diguna semula: semua pemilihan melalui `data-roda-*`, bukan id.

## 3. Konfigurasi

Akar: `[data-roda-nama]`.

| Atribut | Lalai | Had |
|---|---|---|
| `data-roda-storage-key` | `kafai:roda-nama:v2` | `none` mematikan storan |
| `data-roda-min` | `2` | 2–50 |
| `data-roda-max` | `500` | 2–2000 |
| `data-roda-spin-ms` | `5200` | 1–20000 |
| `data-roda-turns` | `7` | 2–30 |

Hook dalaman: `[data-roda-canvas]`, `[data-roda-input]`, `[data-roda-count]`,
`[data-roda-state-label]`, `[data-roda-result-label]`, `[data-roda-result]`,
`[data-roda-result-meta]`, `[data-roda-save-state]`, `[data-roda-save-label]`,
`[data-roda-action="spin|remove|fullscreen|shuffle|sort|clear"]`.

## 4. Keadaan

```text
[empty] → [insufficient] → [ready] → [spinning] → [decided]
   ↑            ↑              ↑                       │
   └────────────┴──────────────┴── edit/acak/susun/buang/kosong
```

| Keadaan | Syarat | Pusing | Buang pemenang |
|---|---|---|---|
| `empty` | 0 entri | disabled | tersembunyi |
| `insufficient` | 0 < entri < min | disabled | tersembunyi |
| `ready` | entri ≥ min | aktif | tersembunyi |
| `spinning` | animasi | disabled | tersembunyi |
| `decided` | ada pemenang | aktif | kelihatan |

## 5. Keadilan rawak

- `crypto.getRandomValues(new Uint32Array(1))`.
- Sampel penolakan: `had = 2^32 − (2^32 mod n)`, ulang sehingga nilai < had,
  indeks = nilai mod n.
- Tiada `Math.random()`.
- Jika rawak adil tiada, putaran dibatalkan dengan mesej.
- Animasikan nyahpecutan quart-out ke sasaran dengan jitter dalam sektor pemenang.

## 6. Storan dan API

- `localStorage` di bawah kunci yang dikonfigurasi.
- Jika storan gagal: “Sesi ini sahaja”; jika dimatikan: “Storan dimatikan”.
- API awam `root.rodaNama`: `element`, `config`, `getState`, `setItems`,
  `addItems`, `spin`, `removeWinner`, `shuffle`, `sort`, `clear`,
  `toggleFullscreen`, `destroy`.
- Peristiwa: `roda:change`, `roda:spinstart`, `roda:result`.

## 7. Aksesibiliti

- Kanvas `role="img"` dengan label yang dikemas kini.
- Bacaan keputusan `aria-live="polite"` + `aria-atomic="true"`.
- Ctrl/Cmd+Enter memusing.
- Escape keluar skrin penuh pseudo.
- Butang utama 50px, alat 44px, skrin penuh 50×50px.
- `prefers-reduced-motion`: putaran 1ms tetapi keputusan sama.

## 8. Had diketahui

- Label dipaparkan sehingga 48 entri; lebih panjang masih boleh dipusing.
- Tiada sejarah pemenang.
- Senarai tidak disegerakkan antara peranti.
- Animasi dijeda di latar belakang dan disiapkan apabila tab kembali.

## 9. Semakan

- Uji kosong, cukup, putaran, keputusan, buang, acak, susun, kosongkan,
  skrin penuh, tema gelap dan reduced motion.
- Uji 390px dan desktop; tiada limpahan.
- Jalankan `python tools/check-site.py` dan `node tools/check-motion.mjs`.
