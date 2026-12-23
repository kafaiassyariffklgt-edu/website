# 10 · Auth, Keselamatan dan Privasi

Sumber pelaksanaan: `papan-worker/worker.js`, `papan-worker/schema.sql`.

## 1. Model identiti

| Entiti | Maksud |
|---|---|
| `users` | Akaun staf: e-mel, username, nama, peranan, aktif |
| `sessions` | Sesi log masuk: token hash, luput, batal |
| `login_codes` | Kod sekali guna: hash, luput, digunakan |
| Admin key | Kunci kongsi untuk tindakan admin tanpa akaun |
| Google Sign-In | Pilihan masa depan apabila `GOOGLE_CLIENT_ID` diisi |

Peranan: `guru` atau `admin`. `active = 1` bermaksud akaun boleh digunakan.
Tiada pendaftaran sendiri; akaun dicipta admin.

## 2. Kaedah log masuk

| Kaedah | Keadaan | Nota |
|---|---|---|
| Username/e-mel + kata laluan | Aktif | UI utama Papan |
| Kod sekali guna | API masih ada | UI semasa tidak menawarkan tab kod |
| Google | Tidak aktif | Perlu Client ID dan `ADMIN_EMAILS` |
| Admin key | Aktif | Header `X-Admin-Key`; bukan sesi pengguna |

## 3. Kata laluan pertama

- Sumber: Worker secret `FIRST_LOGIN_PASSWORD` (min 8 aksara).
- Akaun yang belum menetapkan kata laluan sendiri boleh log masuk dengan kata laluan ini.
- Selepas log masuk, `must_set_password = true`.
- Pengguna hanya boleh akses laluan terhad sehingga kata laluan sendiri disimpan.
- Dialog UI wajib dan tidak boleh ditutup dengan Escape.
- Selepas disimpan, akaun dianggap disahkan (`has_password = true`).

## 4. Penyimpanan kata laluan

- Algoritma: PBKDF2-SHA256.
- Iterasi: 100,000.
- Garam: rawak, disimpan dalam `password_salt`.
- Panjang: 8–128 aksara.
- `password_hash` dan `password_salt` sahaja yang disimpan; tiada kata laluan teks penuh.
- `password_updated_at` merekod masa perubahan terakhir.

## 5. Sesi dan kod

| Perkara | Nilai |
|---|---|
| Token sesi | Rawak 32 bait, dihantar sebagai Bearer |
| Penyimpanan | `SHA-256(token)` dalam `sessions.token_hash` |
| Tempoh sesi | 30 hari |
| Kod sekali guna | 10 aksara, abjad tanpa aksara mengelirukan |
| Penyimpanan kod | Hash dalam `login_codes.code_hash` |
| Tempoh kod | 7 hari, sekali guna |

Reset akaun oleh admin:

1. Kata laluan dikosongkan.
2. Semua sesi aktif dibatalkan (`revoked_at`).
3. Semua kod lama ditandakan digunakan.
4. Kod baharu dijana.

## 6. Admin

- Admin key membenarkan penciptaan akaun, reset, urus saluran dan moderasi.
- Akaun dengan `role = admin` juga mendapat akses admin selepas log masuk.
- Admin boleh padam post/komen semua pengguna; edit tetap terhad kepada penulis.
- Admin **tidak** boleh membaca atau memadam DM orang lain, termasuk melalui
  admin key. Hanya penghantar boleh edit/padam DM sendiri.
- Admin key **tidak** memberi akses kepada DM atau ruang peribadi pengguna.
- Jangan kongsikan admin key melalui WhatsApp atau commit.

## 7. CORS dan had

- `ALLOWED_ORIGINS` menghadkan asal yang dibenarkan (GitHub Pages dan localhost).
- Saiz badan dan media dihadkan oleh kod.
- **Belum ada** had kadar log masuk atau Turnstile. Ini risiko yang diketahui.
- Jangan tambah rahsia dalam `data/chatbot.json` atau mana-mana fail JS pelayar.

## 8. Privasi

Prinsip:

1. **Tiada data murid** dalam repo awam: nama, IC, markah, kehadiran, disiplin.
2. **Data staf minimum**: nama dan jawatan yang telah disahkan untuk halaman
   kepimpinan; e-mel/telefon staf tidak disiarkan.
3. **Komuniti staf**: papar `@username` sahaja; API orang hanya memulangkan
   `id`, `username`, `role`.
4. **Halaman sensitif** `noindex` (`papan.html`, `tetapan.html`).
5. **Media pengguna** hanya untuk staf; jangan muat naik dokumen peribadi.
6. **Log dan ralat** tidak boleh mencetak token, kata laluan atau e-mel penuh.

## 9. Rahsia

Disimpan dalam:

- `.env` (tempatan; tidak di-commit).
- `papan-worker/.dev.vars` (tempatan; tidak di-commit).
- Cloudflare Worker secret (produksi).

Nama rahsia yang terlibat: `PAPAN_ADMIN_KEY`/`ADMIN_KEY`, `FIRST_LOGIN_PASSWORD`,
`GITHUB_TOKEN`, `NVIDIA_API_KEY`, `BEARER_TOKEN`.

Peraturan:

- Jangan cetak nilai rahsia dalam jawapan, log atau dokumentasi.
- Jangan masukkan rahsia dalam URL, HTML atau JS pelayar.
- Jika rahsia terdedah, jana semula dan kemas kini semua tempat.
- `push.js` membaca `.env`; jangan jalankan pada repo yang tidak dikawal.

## 10. Senarai semak sebelum deploy

- [ ] `python tools/check-site.py` lulus.
- [ ] `node tools/check-motion.mjs` lulus.
- [ ] Ujian auth tempatan lulus.
- [ ] `git status` tidak menunjukkan `.env`, `.dev.vars` atau fail peribadi.
- [ ] Secret production dikemas kini jika kod memerlukan.
- [ ] Migrasi D1 telah digunakan jika skema berubah.
- [ ] Ujian pelayar desktop/mudah alih lulus.
- [ ] Data ujian dibersihkan.

## 11. Rujukan

- `08-papan-komuniti-staf.md`
- `09-papan-worker-api-d1-kv.md`
- `20-git-deploy-dan-aliran-kerja.md`
- `21-aksesibiliti-prestasi-dan-kualiti.md`
