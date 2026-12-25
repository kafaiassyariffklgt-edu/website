# 08 · Papan Komuniti Staf

Fail:

- `pages/papan.html` — UI Papan (berdiri sendiri, `noindex`).
- `js/papan.js` — logik klien.
- `css/papan.css` — gaya Papan.
- `papan-worker/worker.js` + `schema.sql` + `migrations/` — API, D1, KV.

## 1. Identiti

Papan ialah dinding komuniti dalaman untuk guru/staf KAFAI As-Syariff. Ia
bukan ruang murid dan bukan laman awam yang dipautkan dalam navigasi utama.
Pautan masuk melalui drop-down **Staff**:

- **Log masuk guru & admin** → `pages/papan.html?login=1`
- **Ruang guru** → `pages/papan.html`

Papan menggunakan estetika kertas krim dengan corak doodle dan kad pastel
ala Padlet. Ia sengaja berbeza daripada halaman awam yang lebih “aluminium”.

## 2. Susun atur UI

```text
┌ top bar ─────────────────────────────────────────────┐
│ jenama · medan nama · Pilihan · Log masuk / akaun     │
├ drawer / sisi ────────────┬ paparan utama ───────────┤
│ Saluran                   │ Dinding saluran          │
│   # Semua saluran         │ Kad post + komen/reaksi   │
│   # saluran lain          │ atau DM / ruang guru      │
│ Mesej                     │                           │
│   DM Guru A              │                           │
│ Ruang guru                │                           │
│ Admin (jika admin)        │                           │
└───────────────────────────┴───────────────────────────┘
                         [ + Post ]  ← butang terapung
```

Dialog utama:

- Log masuk.
- Tukar/tetapkan kata laluan (boleh dipaksa).
- Panduan pengguna.
- Urus pengguna (admin).
- Urus saluran (admin).
- Post baharu.
- Pilihan/drawer.
- Senarai ahli/DM.
- Masa program (pop-up kiraan masa dashboard milestone).

## 3. Keadaan akses

| Keadaan | Apa yang boleh dibuat |
|---|---|
| Pelawat tanpa sesi | Melihat papan awam (jika ada) dan butang log masuk; komuniti terkunci |
| Log masuk tanpa kata laluan sendiri | Hanya `/api/auth/me`, config, logout, password dan `GET /api/board`; sidebar/DM/ruang dikunci |
| Akaun disahkan | Semua ciri komuniti: saluran, post, komen, reaksi, DM, ruang guru, tambah/tanda senarai semak |
| Admin | Semua di atas + panel admin dan urus saluran |

Selepas log masuk pertama, dialog kata laluan **wajib** muncul dan tidak boleh
ditutup dengan Escape atau butang tutup. Komuniti dibuka hanya selepas kata
laluan sendiri disimpan.

## 4. Login dan reset

- Medan identiti: username atau e-mel.
- Kata laluan: kata laluan pertama daripada admin, atau kata laluan sendiri.
- Kali pertama: medan identiti menunjukkan contoh `ustaz-namaanda`; apabila
  pengguna menaip `ustazah-…`, pratonton bertukar kepada `ustazah-namaanda`.
- Tiada tab kod sekali guna dalam UI semasa. Kod masih wujud di API untuk
  aliran pentadbiran tertentu.
- Pautan **“Lupa kata laluan? Klik untuk reset password pada admin”** membuka
  WhatsApp admin: `https://wasap.my/60182150108` (018-215 0108).
- Admin boleh menetapkan semula akaun; semua sesi lama ditamatkan.

## 5. Ciri komuniti

- **Saluran** (`sections`) di bawah workspace (`utama` secara lalai; boleh
  ditentukan dengan `?w=`).
- **Post** teks + gambar (media disimpan dalam KV). Penulis boleh edit/padam
  post sendiri; admin boleh padam semua post.
- **Komen** pada post. Penulis boleh edit/padam komen sendiri; admin boleh
  padam semua komen.
- **Reaksi** daripada set tetap: 👍 ❤️ 😄 🎉 👏 🙏.
- **Dashboard milestone program** di atas paparan utama (semua pengguna):
  membaca `data/aktiviti.json` awam dan memaparkan program terdekat, kiraan
  masa yang dikemas kini setiap saat, laluan gaya kereta api dengan stesen
  tarikh program, garis masa (6 program akan datang) dan bar kemajuan yang
  bergerak dari program lepas ke program terdekat. Menekan kad, jam, stesen
  atau baris garis masa membuka pop-up `#masaProgramDialog` dengan kiraan
  hari/jam/minit/saat serta butiran tarikh, masa, lokasi dan kategori. Semua
  teks dibina dengan `textContent`.
- **Senarai semak persediaan** (`checklist_groups`, `checklist_items`) di bawah
  setiap saluran: seksyen bertajuk, item dengan kotak tick dan sub-item/nota
  persediaan satu aras. Guru yang log masuk dan sudah menetapkan kata laluan
  boleh tambah seksyen/item/sub-item dan menanda selesai; pencipta atau admin
  boleh tukar tajuk seksyen dan padam item. Tetamu hanya boleh melihat.
  Item yang ditanda menyimpan `done_by` dan `done_at`; padam adalah padam lembut.
  Memadam saluran turut membersihkan senarai semaknya.
- **DM** antara staf. Hanya penghantar boleh edit/padam DM; penerima tidak
  boleh edit, dan admin tidak boleh baca/padam DM.
- **Panggilan suara 1:1** dalam DM melalui LiveKit (token hanya untuk dua
  peserta perbualan).
- **Bilik suara berkumpulan** (gaya Clubhouse): hos membuka bilik, staf lain
  menyertai sebagai pendengar, angkat tangan untuk bercakap, dan hos boleh
  menaikkan/menurunkan speaker, mute, mengeluarkan peserta, mengunci dan
  menamatkan bilik. Keadaan signaling disimpan dalam D1; audio melalui LiveKit.
- **Ruang guru** untuk post peribadi. Penulis boleh edit/padam; pemilik ruang
  atau admin boleh padam.
- Kandungan yang diedit ditanda “(diedit)”. DM dan mesej ruang yang dipadam
  dipaparkan sebagai “Mesej dipadam”; post/komen yang dipadam tidak dipaparkan.
- **Panel admin**: cipta akaun, reset kata laluan, urus saluran (tambah, tukar
  nama, padam + bersihkan media dan senarai semak), semak status pengguna
  (Disahkan / Belum tetapkan).

## 6. Data dan keadaan klien

- Sesi disimpan dalam `localStorage` kunci `papan_session`.
- `API` menunjuk ke `http://127.0.0.1:8787` pada localhost/127.0.0.1, dan
  `https://papan-worker.asyariff-kafa.workers.dev` dalam produksi.
- Kandungan pengguna dipaparkan dengan `textContent`, bukan `innerHTML`.
- Data papan dimuat semula selepas tindakan tulis melalui `act()`.
- Semua nama dipaparkan sebagai `@username`; e-mel tidak dipaparkan.

## 7. Privasi

- Tiada e-mel, IC atau telefon staf dipaparkan dalam komuniti.
- `GET /api/community/people` hanya memulangkan `id`, `username`, `role`.
- Tiada data murid.
- Halaman `noindex`; jangan kongsi pautan di luar kumpulan staf.
- Media pengguna boleh dipadam oleh admin melalui pembersihan saluran.

## 8. Fail dan pemilik

| Perkara | Fail |
|---|---|
| Markup/dialog | `pages/papan.html` |
| Logik UI | `js/papan.js` |
| Gaya | `css/papan.css` |
| API/auth/DB | `papan-worker/worker.js` |
| Skema | `papan-worker/schema.sql` |
| Migrasi | `papan-worker/migrations/` |
| Konfigurasi deploy | `papan-worker/wrangler.toml` |

## 9. Ujian yang berkaitan

- `uji-default-pw-local.cjs` — API auth dan kata laluan.
- `uji-default-pw-ui.cjs` / `uji-login-ui.cjs` — UI log masuk dan dialog.
- `audit-papan.cjs` — limpahan, sasaran sentuh dan ralat konsol desktop/mudah alih.
- `tools/uji-edit-padam-papan.cjs` — API edit/padam: pemilikan, admin, DM,
  ruang guru, tetamu dan pembersihan media/reaksi (perlu Worker tempatan hidup).
- `tools/uji-panggilan-suara.cjs` — API panggilan 1:1 dan token LiveKit.
- `tools/uji-bilik-suara.cjs` - API bilik suara berkumpulan: peranan, token,
  tangan, promote/demote, mute, kunci, keluarkan dan tamatkan bilik.
- `tools/uji-senarai-semak-papan.cjs` - API senarai semak persediaan: cipta
  seksyen/item/sub-item, tick, keizinan pencipta/admin, had satu aras
  sub-item dan pembersihan apabila saluran dipadam (perlu Worker tempatan).

## 10. Had diketahui

- Tiada had kadar atau Turnstile lagi.
- Google Sign-In dikonfigurasi tetapi tidak aktif sehingga `GOOGLE_CLIENT_ID`
  dan `ADMIN_EMAILS` diisi.
- Kata laluan pertama dikongsi; pengguna wajib menukarnya selepas log masuk.
- Admin key membenarkan tindakan admin tanpa akaun pengguna, tetapi bukan akses
  DM/ruang peribadi.
