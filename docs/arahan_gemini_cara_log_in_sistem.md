# Arahan Gemini: Cara Log Masuk Sistem Papan Staf

Dokumen ini mengandungi dua prompt siap salin untuk diberikan kepada Gemini:

1. **Prompt teks** — menghasilkan mesej WhatsApp beremoji yang kemas.
2. **Prompt visual** — menghasilkan poster ringkas untuk dilampirkan bersama
   mesej tersebut.

Kedua-dua prompt menggunakan fakta sistem yang sama. Ganti
`[KATA LALUAN STAF]` dengan kata laluan peribadi staf yang berkenaan **secara
peribadi**, bukan dalam kumpulan. Jangan simpan kata laluan sebenar dalam
dokumen ini atau dalam repo.

> **Penting:** setiap staf mempunyai kata laluan peribadi sendiri. Jangan
> senaraikan semua kata laluan dalam satu mesej kumpulan. Hantar kredensial
> individu melalui WhatsApp peribadi, dan simpan rekod admin di luar repo
> (contohnya fail peribadi yang diabaikan git).

## Konteks sistem (rujukan, jangan ubah)

- Nama: **Papan Komuniti Staf**, KAFA Integrasi As-Syariff Telok Datok.
- Pautan log masuk:
  `https://kafaiassyariffklgt-edu.github.io/website/pages/papan.html?login=1`
- Username: berasaskan nama, contoh `ustaz-namaanda` atau `ustazah-namaanda`.
  Setiap staf menggunakan username sendiri.
- Kata laluan: kata laluan peribadi setiap staf. Ia diberikan oleh admin
  secara peribadi dan tidak dipaparkan di laman.
- Semua akaun staf kini aktif dan telah mempunyai kata laluan peribadi.
  Sistem tidak lagi memaksa tukar kata laluan secara automatik; staf
  digalakkan menukarnya sendiri selepas log masuk.
- Lupa kata laluan: pautan reset pada dialog log masuk, atau WhatsApp admin
  **018-215 0108**.
- Papan ini khusus staf, tidak diindeks dan tidak untuk dikongsi di luar
  kumpulan staf.
- Tiada pendaftaran sendiri; akaun dicipta oleh admin.
- Dialog log masuk mempunyai medan username, medan kata laluan dan pautan
  reset. Tiada tab kod sekali guna.

---

## Prompt 1 — Mesej WhatsApp

Salin blok di bawah ke Gemini. Isi `[KATA LALUAN STAF]` hanya jika mesej itu
dihantar secara peribadi; untuk mesej kumpulan, gantikan dengan arahan
“hubungi admin untuk kata laluan anda”.

```text
Anda ialah penulis komunikasi sekolah. Tulis SATU mesej WhatsApp dalam Bahasa Melayu yang kemas untuk semua guru/staf KAFA Integrasi As-Syariff Telok Datok.

Tujuan: maklumkan bahawa Papan Komuniti Staf boleh digunakan dan minta mereka log masuk menggunakan pautan yang diberi.

FAKTA YANG WAJIB DIGUNAKAN (jangan reka URL, username atau fungsi lain):
- Pautan log masuk: https://kafaiassyariffklgt-edu.github.io/website/pages/papan.html?login=1
- Masukkan username, kemudian kata laluan peribadi yang diberikan admin.
- Format username: ustaz-namaanda atau ustazah-namaanda (contoh sahaja; gunakan username sendiri).
- Jika belum menerima kata laluan, hubungi admin secara peribadi. Jangan minta kata laluan dalam kumpulan.
- Selepas log masuk, digalakkan tukar kata laluan di menu akaun.
- Jika lupa kata laluan: tekan pautan "Lupa kata laluan? Klik untuk reset password pada admin" pada dialog log masuk, atau WhatsApp admin di 018-215 0108.
- Papan ini khusus untuk staf dan tidak diindeks. Jangan kongsi pautan atau kata laluan di luar kumpulan staf.
- Akaun dicipta oleh admin sahaja; tiada pendaftaran sendiri.

FUNGSI YANG ADA SEKARANG (ringkaskan sahaja):
- Dinding komuniti bergaya Padlet: tulis post, muat naik gambar, komen dan beri reaksi (👍 ❤️ 😄 🎉 👏 🙏).
- Saluran topik untuk perbincangan.
- Ruang guru.
- Mesej peribadi (DM) antara staf.
- Panel admin: cipta akaun, set semula kata laluan, urus saluran dan semak status pengguna.
- Tetapan akaun: tukar kata laluan sendiri.

GAYA:
- Mesra, jelas, profesional dan ringkas.
- Emoji sederhana dan relevan (contoh 📌 🔑 ✅ 💬 🖼️ 🛡️), bukan berlebihan.
- Baris pendek, bullet, dan tebal untuk langkah penting.
- Jangan sertakan e-mel staf, nombor IC, nombor telefon peribadi atau senarai kata laluan.
- Jangan sebut kunci admin atau kod sekali guna.

STRUKTUR MESEJ:
1. Pembuka ringkas dan tujuan.
2. Pautan log masuk.
3. Langkah: buka pautan → masukkan username → masukkan kata laluan peribadi → tukar kata laluan sendiri.
4. Senarai fungsi (5–6 bullet).
5. Bantuan / lupa kata laluan.
6. Penutup ringkas.

Hasilkan hanya mesej WhatsApp akhir yang sedia disalin. Selepas versi penuh, tambah label "Versi pendek:" dan berikan versi 3–5 baris untuk kumpulan yang lebih ringkas.
```

---

## Prompt 2A — Poster visual (imej)

Salin blok di bawah ke Gemini. Poster ini melengkapkan teks WhatsApp; ia tidak
mengulang semua butiran dan tidak memaparkan kata laluan.

```text
Anda ialah pereka grafik editorial yang bekerja untuk sekolah. Hasilkan SATU poster visual ringkas untuk WhatsApp, saiz 1080 × 1350 piksel (potret 4:5), untuk guru/staf KAFA Integrasi As-Syariff Telok Datok.

TUJUAN: poster ini akan dihantar bersama mesej WhatsApp sebagai lampiran. Ia mesti mudah dibaca pada telefon, padat, dan tidak mengulang semua ayat dalam mesej.

KONSEP: "Papan Komuniti Staf" seperti sekeping kertas kabinet fail yang bersih dan hangat, bukan poster korporat. Rasa fizikal: kertas krim, kad bulat, bayang lembut, satu aksen zamrud. Emas dan merah hanya sebagai jalur kecil tiga warna lencana.

PALET:
- Latar: krim hangat #FBF7EF dengan tekstur kertas sangat halus.
- Dakwat: #2B2B33; teks sekunder: #6B6B76.
- Aksen utama: zamrud #0F7A4A; aksen lembut: #E3F3EA.
- Emas #F4C400 dan merah #E5301F hanya pada jalur/penanda kecil.

TEKS YANG MESTI TEPAT (gunakan hanya teks ini; jangan tambah ayat lain):
- Tajuk besar: "Papan Komuniti Staf"
- Subjudul: "KAFA Integrasi As-Syariff · Telok Datok"
- Label langkah: "Cara log masuk"
- Langkah 1: "Buka pautan di WhatsApp"
- Langkah 2: "Masukkan username"
- Langkah 3: "Masukkan kata laluan"
- Langkah 4: "Tukar kata laluan"
- Label fungsi: "Boleh guna sekarang"
- Fungsi: "Dinding & post", "Saluran", "DM staf", "Ruang guru"
- Jalur bawah: "Lupa kata laluan? WhatsApp admin 018-215 0108"
- Penutup kecil: "Khas staf · jangan kongsi pautan"

SUSUN ATUR:
- Margin selamat 72 piksel di semua sisi.
- Bahagian atas: monogram bulatan zamrud kecil dengan teks "KAFAI" (jangan cuba melukis logo sekolah yang sebenar).
- Tajuk besar dan subjudul.
- Satu kad putih besar dengan 4 langkah bernombor; setiap langkah ada ikon garis ringkas.
- Satu baris 4 cip fungsi dengan ikon garis ringkas.
- Jalur bantuan di bawah, kemudian penutup kecil.
- Banyak ruang kosong; maksimum 6 elemen visual utama.

IKON: garis ringkas 2px, sudut bulat, satu warna dakwat. Contoh: anak panah pautan, topeng/ID, kunci, pensel kunci, dinding nota, tanda pagar saluran, gelembung mesej, pintu ruang.

ELAKKAN:
- Jangan masukkan kata laluan, e-mel, nombor IC atau nombor telefon staf.
- Jangan lukis kod QR palsu.
- Jangan guna gambar stok, wajah manusia, gradien neon atau efek 3D berat.
- Jangan guna lebih daripada tiga warna aksen.
- Jangan letak teks kecil yang tidak boleh dibaca pada skrin telefon.

KUALITI: teks tajam dan tepat, ejaan Bahasa Melayu betul, kontras tinggi, rata dan minimalis. Jika enjin imej tidak dapat mengeja teks dengan tepat, tukar kepada output SVG yang menggunakan teks sebenar dan beritahu saya.
```

---

## Prompt 2B — Alternatif SVG (teks tajam)

Gunakan prompt ini jika mahu hasil yang boleh diedit dan tiada teks yang rosak.
Simpan sebagai `papan-login-poster.svg` selepas dijana.

```text
Hasilkan SATU fail SVG 1080 × 1350 untuk poster WhatsApp staf KAFA Integrasi As-Syariff Telok Datok. Output hanya kod SVG lengkap dalam satu blok kod, tanpa penjelasan.

Gaya: minimalis, kertas krim #FBF7EF, kad putih #FFFFFF, dakwat #2B2B33, teks sekunder #6B6B76, aksen zamrud #0F7A4A, aksen lembut #E3F3EA. Jalur tiga warna nipis di bahagian atas: #0F7A4A, #F4C400, #E5301F.

Kandungan teks tepat:
- "Papan Komuniti Staf" (tajuk besar)
- "KAFA Integrasi As-Syariff · Telok Datok"
- "Cara log masuk"
- "1  Buka pautan di WhatsApp"
- "2  Masukkan username"
- "3  Masukkan kata laluan"
- "4  Tukar kata laluan"
- "Boleh guna sekarang"
- "Dinding & post" · "Saluran" · "DM staf" · "Ruang guru"
- "Lupa kata laluan? WhatsApp admin 018-215 0108"
- "Khas staf · jangan kongsi pautan"

Susun atur:
- margin 72px; tajuk di atas; kad putih besar dengan 4 baris langkah bernombor; baris cip fungsi; jalur bantuan.
- Bulatan kecil zamrud dengan teks "KAFAI" di kiri atas. Jangan cuba melukis logo sebenar.
- Gunakan font-family: Inter, "Segoe UI", Arial, sans-serif.
- Saiz teks: tajuk 76px, subjudul 30px, label 26px, langkah 32px, cip 24px, jalur bantuan 26px, penutup 22px.
- Ikon garis ringkas melalui <path> dengan stroke 2, fill none, stroke-linecap round.
- Semua teks mesti berada dalam <text>, bukan ditukar kepada laluan.
- Jangan masukkan kata laluan, e-mel, IC atau nombor telefon staf. Hanya nombor admin 018-215 0108 yang dibenarkan.
- Tiada skrip, tiada imej luar, tiada kod QR.
```

---

## Senarai semak sebelum dihantar

- [ ] `[KATA LALUAN STAF]` diganti hanya dalam mesej peribadi, bukan kumpulan.
- [ ] Tiada senarai kata laluan dalam mesej kumpulan, poster atau repo.
- [ ] Pautan tepat: `.../website/pages/papan.html?login=1`
- [ ] Nombor admin tepat: **018-215 0108**.
- [ ] Ejaan: *KAFA Integrasi As-Syariff*, *Telok Datok*, *ustaz*, *ustazah*.
- [ ] Tiada e-mel, nombor IC atau nombor telefon peribadi staf dalam teks atau visual.
- [ ] Visual dihantar bersama mesej WhatsApp sebagai caption, bukan berasingan.
- [ ] Peringatan “tukar kata laluan” dan “jangan kongsi di luar staf” ada.
- [ ] Rekod kredensial admin disimpan di luar repo (fail peribadi yang diabaikan git).
