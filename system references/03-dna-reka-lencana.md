# 03 · DNA Reka Bentuk “Lencana”

## 1. Idea pusat

Laman ini bukan templat korporat. Ia dibina seperti **lencana fizikal** sekolah:
tiga sayap warna jenama di atas permukaan neutral seperti kertas tebal dan
aluminium yang tenang. Warna jenama hanya muncul di tempat yang bermakna.

Tiga warna:

| Warna | Makna | Peranan |
|---|---|---|
| Zamrud | Ilmu | Aksen utama, butang, pautan, keadaan aktif |
| Emas | Cahaya | Penekanan, penanda, sorotan |
| Merah | Semangat | Amaran, bahaya, sangat sedikit |

Permukaan (kertas, aluminium, kaca) kekal neutral. Jangan mewarnakan seluruh
halaman dengan tiga warna itu.

## 2. Lima prinsip

1. **Objek fizikal, bukan widget abstrak.**
   Bayang berlapis, tepi bercahaya, permukaan tenggelam dan tekanan yang boleh
   dirasa. Gunakan token `--elev-*`, `--bevel*`, `--inset-*` dan `--press`.
2. **Satu aksen jenama.**
   Zamrud memimpin. Emas dan merah hanya sebagai penanda kecil, bukan latar
   besar.
3. **Boleh dipercayai secara teknikal.**
   Nombor sebenar, sumber data jelas, tiada data rekaan, status kosong
   dipaparkan dengan jujur.
4. **Tenang dan boleh diakses.**
   Fokus kelihatan, sasaran sentuh munasabah, isyarat teks/ARIA di samping
   warna, gerakan dihormati.
5. **Boleh diguna semula.**
   Komponen menggunakan `data-*` dan token, bukan id atau kandungan program
   tertentu.

## 3. Bahasa bahan

| Rasa | Cara capai |
|---|---|
| Kertas tebal | Latar lembut, kad putih, sudut bulat, bayang pendek |
| Aluminium | Gradien halus, tepi terang atas, garis rambut |
| Kaca | `backdrop-filter` pada header/panel, latar separa lut sinar |
| Terukir / tenggelam | `--inset-*` pada medan, trek suis, segmen |
| Timbul | `--bevel*` + `--elev-*` pada butang dan kad |
| Ditekan | `transform: scale()` kecil + `--press` |

Elakkan:
- Gradien neon atau warna pelangi.
- Bayang hitam pekat tanpa lapisan halus.
- Sudut tajam 0px kecuali elemen kecil seperti jalur.
- Kaca pada semua elemen; kaca hanya untuk lapisan terapung.

## 4. Tipografi

- Fon: `--font` (SF Pro/Inter/Segoe UI), `--font-head` untuk tajuk,
  `--font-arabic` untuk teks Arab, `--font-mono` untuk kod.
- Tajuk besar dan rapat (`letter-spacing` negatif).
- Teks badan 1rem–1.0625rem, line-height 1.6.
- Label kecil huruf besar dengan `letter-spacing` positif.
- Jangan guna lebih daripada 3 saiz dalam satu komponen.

## 5. Ruang, bentuk dan susun atur

- `--radius-sm` 8px, `--radius` 12px, `--radius-lg` 20px, `--radius-xl` 28px.
- `--space` 1rem; `--section-y` clamp untuk jarak seksyen.
- `--container` 1120px; `--pad-card` 1.5rem.
- Kekalkan grid 12 lajur dalam komponen takwim.
- Breakpoint utama: 1200, 1040, 960, 880, 820, 720, 620, 560, 520, 420.

## 6. Ikon

- Ikon garis ringkas, `stroke` 1.6–2, `currentColor`.
- Ikon hiasan mesti `aria-hidden="true"` dan `focusable="false"`.
- Butang ikon sahaja mesti ada `aria-label`.
- Jangan campur ikon berisi dan ikon garis dalam satu baris.

## 7. Gerakan

- Satu tindakan, satu gerakan.
- Hanya `transform` dan `opacity` untuk animasi murah.
- Token `--t-*` dan `--ease-*` daripada `css/motion.css`.
- `prefers-reduced-motion` dan kelas `reduce-motion` mesti mematikan gerakan.
- Jangan guna `transition: all`.

## 8. Nada penulisan

- Bahasa Melayu yang jelas, pendek dan hormat.
- Gunakan istilah sekolah yang betul: *ustaz*, *ustazah*, *murid*,
  *ibu bapa/penjaga*, *saluran*, *kata laluan*.
- Jangan guna ALL CAPS untuk ayat panjang.
- Ralat mesti memberitahu apa yang salah dan apa yang boleh dibuat.

## 9. Do / Don't

| Do | Don't |
|---|---|
| Guna token semantik dan bahan | Tulis `#0f7a4a` terus dalam komponen |
| Kekalkan satu aksen | Campur zamrud, emas, merah pada setiap kad |
| Uji 320–1440px | Anggap desktop sahaja |
| Beri isyarat teks/ARIA | Bergantung pada warna sahaja |
| Hormati reduced motion | Paksa animasi |
| Guna data sebenar | Reka yuran/tarikh/pencapaian |

## 10. Semakan visual pantas

1. Adakah komponen kelihatan seperti objek fizikal (bukan kotak rata)?
2. Adakah warna jenama hanya di tempat bermakna?
3. Bolehkah teks dibaca dalam tema cerah, gelap dan kontras tinggi?
4. Adakah butang/medan/suis cukup besar untuk disentuh?
5. Adakah fokus jelas apabila guna papan kekunci?
6. Adakah gerakan berhenti apabila reduced motion?

## 11. Rujukan

- `04-sistem-token-css.md` untuk token.
- `05-susunan-css-dan-komponen.md` untuk kelas komponen.
- `21-aksesibiliti-prestasi-dan-kualiti.md` untuk piawaian akses.
- `docs/ui-ux-sistem.md` untuk kontrak asal.
