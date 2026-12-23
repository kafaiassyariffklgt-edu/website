# Portal Sistem KAFAI untuk Google Apps Script

Folder ini mengandungi versi **Google Apps Script (GAS)** bagi portal pratonton
sistem. Ia boleh dihoskan sebagai HTML web app melalui `code.gs`.

```text
gas-portal/
  code.gs      doGet(), konfigurasi selamat, direktori staf terhad
  akses.html   Paparan ringkas guru/staf (lalai)
  index.html   Portal pratonton penuh (?view=portal)
  README.md    dokumen ini
```

## 1. Apa yang dibina

- `doGet()` menyajikan `akses.html` secara lalai; `?view=portal` menyajikan
  `index.html`.
- `akses.html` ialah paparan ringkas untuk guru: pilih nama, lihat username,
  salin username, buka Papan, atau WhatsApp admin untuk kata laluan.
- `getPortalConfig()` membaca tetapan paparan daripada **Script Properties**.
- `getStaffDirectory()` memuatkan nama/username/peranan daripada Google Sheet
  peribadi, **hanya jika** penonton dibenarkan.
- Portal penuh mengandungi tab Ringkasan, Papan, Takwim dan Audit, kawalan tema
  kontras/saiz teks, serta rel instrumen contoh.

### Dua paparan

| URL | Fail | Kegunaan |
|---|---|---|
| `/exec` | `akses.html` | Paparan ringkas guru: pilih nama → username → buka Papan |
| `/exec?view=portal` | `index.html` | Portal pratonton penuh sistem |

### Kata laluan

Halaman ini **tidak memaparkan kata laluan**, sama ada dalam HTML, JavaScript
atau Google Sheet yang dibaca. Kata laluan peribadi dihantar oleh admin melalui
WhatsApp peribadi. Jika guru lupa, admin perlu reset.

Sebabnya: HTML GAS dihantar kepada pelayar. Sesiapa yang membuka halaman atau
melihat sumber boleh membaca apa sahaja yang dimasukkan ke dalam HTML.

## 2. Apa yang TIDAK dibina

- Portal ini **bukan** sistem log masuk Papan dan tidak menggantikan
  `papan-worker`. Log masuk sebenar kekal di
  `https://kafaiassyariffklgt-edu.github.io/website/pages/papan.html?login=1`.
- Ia **tidak menyimpan kata laluan**. Tiada kata laluan staf dalam HTML, Sheet
  atau kod GAS.
- Ia tidak mempunyai pangkalan data, sesi atau had kadar.

## 3. Cipta projek

1. Buka [script.google.com](https://script.google.com) → **New project**.
2. Namakan projek, contoh `Portal Sistem KAFAI`.
3. Ganti kandungan `Code.gs` dengan `code.gs`.
4. Tambah fail HTML: **+ → HTML**, namakan `index`, kemudian tampal
   `index.html`.
5. Simpan.

## 4. Script Properties

Buka **Project Settings → Script properties** dan tambah:

| Kunci | Contoh | Wajib |
|---|---|---|
| `PORTAL_MONOGRAM` | `KAFAI` | Tidak |
| `PORTAL_TAJUK` | `Portal Sistem KAFA Integrasi As-Syariff` | Tidak |
| `PORTAL_SUBTAJUK` | `Telok Datok · Kod JAKIM BYT1005` | Tidak |
| `LOGIN_URL` | `https://kafaiassyariffklgt-edu.github.io/website/pages/papan.html?login=1` | Tidak |
| `ADMIN_WA` | `018-215 0108` | Tidak |
| `STAFF_SHEET_ID` | ID Google Sheet peribadi | Untuk direktori |
| `STAFF_SHEET_NAME` | `Staf` | Tidak |
| `ALLOWED_EMAILS` | `admin@contoh.my,guru@contoh.my` | Untuk direktori |

Jika `STAFF_SHEET_ID` atau `ALLOWED_EMAILS` tiada, UI kekal dalam mod demo dengan
data contoh. Tiada data sebenar dimuatkan.

## 5. Bentuk Google Sheet staf

Buat Sheet **peribadi** (tidak dikongsi awam) dengan lajur:

| nama | username | peranan |
|---|---|---|
| Ustaz Contoh | ustaz-contoh | guru |
| Ustazah Contoh | ustazah-contoh | guru |

**Jangan** masukkan kata laluan, nombor IC, nombor telefon atau e-mel staf.
`getStaffDirectory()` hanya membaca `nama`, `username` dan `peranan`; lajur lain
diabaikan.

## 6. Deploy

1. **Deploy → New deployment**.
2. Pilih **Web app**.
3. **Execute as:** Me.
4. **Who has access:** pilih yang paling terhad.
   - Untuk ujian sendiri: *Only myself*.
   - Untuk staf: *Anyone with Google account* + `ALLOWED_EMAILS`.
5. Klik **Deploy**, beri kebenaran Sheets jika diminta, salin URL web app.

URL berbentuk:

```text
https://script.google.com/macros/s/AKfycb.../exec
```

## 7. Keselamatan

- Jangan letakkan kata laluan atau kunci dalam HTML GAS. Kod HTML dihantar kepada pelayar.
- Jangan kongsi URL web app secara awam jika direktori staf digunakan.
- `ALLOWED_EMAILS` menyekat direktori, tetapi bukan pengganti kepada akaun Google yang selamat.
- Gunakan deployment terhad dan semak semula akses.
- Jika kredensial pernah dimasukkan ke dalam HTML GAS, anggap ia terdedah dan reset kata laluan berkenaan.
- Portal ini memaparkan nombor admin WhatsApp awam yang memang digunakan untuk bantuan.

## 8. Nota teknikal

- Tailwind Play CDN (`https://cdn.tailwindcss.com`) digunakan untuk utiliti layout.
  Jika CDN disekat pada rangkaian anda, gantikan dengan CSS tempatan.
- Google Fonts (Inter) dimuatkan melalui CDN.
- `google.script.run` hanya wujud apabila dibuka melalui URL GAS. Membuka
  `index.html` secara tempatan akan kekal dalam mod demo tanpa ralat.
- `navigator.clipboard` mungkin disekat dalam iframe GAS; butang salin mempunyai
  fallback `document.execCommand('copy')`.
- Had dan kuota GAS terpakai. Ini portal pratonton, bukan API produksi.

## 9. Semakan

- Buka URL web app dalam pelayar.
- Tukar tab, tema, kontras dan saiz teks.
- Buka/tutup rel instrumen.
- Cari staf, salin username, buka pautan log masuk.
- Salin mesej WhatsApp.
- Uji dalam telefon (390px).
- Jika direktori sebenar dikonfigurasi, pastikan akaun yang tidak dibenarkan tidak dapat melihat nama staf.
