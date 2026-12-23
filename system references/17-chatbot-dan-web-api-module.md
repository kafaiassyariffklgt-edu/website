# 17 · Chatbot dan Web API Module

## 1. Chatbot ASY-SYARIFF BOT

### Seni bina

```text
Pelayar (GitHub Pages)
   └── widget chatbot ── POST /api/chat ──┐
                                          ├── Cloudflare Worker
Telegram (webhook)                        │      ├── NVIDIA NIM
   └── POST /telegram/webhook ────────────┘      ├── data/chatbot-kontekst.json
                                                └── data/pangkalan-data.json
```

### Fail

| Fail | Fungsi |
|---|---|
| `js/modules/chatbot/index.js` | Widget, menu, keadaan perbualan |
| `js/modules/chatbot/api.js` | Konfigurasi, endpoint, SSE |
| `js/modules/chatbot/render.js` | Render jawapan tidak dipercayai dengan selamat |
| `css/chatbot.css` | Gaya launcher dan panel |
| `data/chatbot.json` | Nama, salam, menu, endpoint tempatan/produksi |
| `data/chatbot-kontekst.json` | Pangkalan pengetahuan sekolah |
| `data/pangkalan-data.json` | Gabungan data awam untuk alat carian (dijana) |
| `worker/prompt.mjs` | Prompt sistem, had token, pengesahan mesej |
| `worker/chat-core.mjs` | Panggilan NVIDIA, streaming, konteks |
| `worker/chat-alat.mjs` | Gelung tool-calling dan SSE |
| `worker/alat-data.mjs` | Alat `senarai_data`, `cari_data`, `baca_data` |
| `worker/nvidia-chat-worker.js` | Laluan Worker |
| `worker/wrangler.toml` | Deploy |
| `tools/chat-proxy.mjs` | Proksi tempatan |

### Laluan Worker

| Laluan | Fungsi |
|---|---|
| `POST /api/chat` | Proksi streaming untuk widget |
| `POST /telegram/webhook` | Webhook Telegram (belum diaktifkan) |
| `GET /health` | Semakan konfigurasi |

### Prinsip keselamatan

- `NVIDIA_API_KEY` hanya dalam `.env` atau Worker secret. Jangan letak dalam
  HTML/JS/JSON.
- `ALLOWED_ORIGINS` menghadkan asal.
- Had saiz badan, bilangan mesej, panjang konteks dan kadar.
- Jawapan model dianggap tidak dipercayai; `render.js` hanya membenarkan
  pautan yang selamat dan menulis teks melalui `textContent`.
- Jika fakta tiada dalam konteks/alat, bot berkata belum disahkan dan merujuk
  sekolah.

### Tempatan

```powershell
node tools/serve.mjs          # laman
node tools/chat-proxy.mjs     # proksi chatbot
```

Kedua-dua proksi chatbot dan Worker Papan menggunakan port 8787 secara lalai.
Jalankan satu pada satu masa, atau tukar port salah satu.

### Produksi

Worker: `https://asyariff-bot.asyariff-kafa.workers.dev`.

---

## 2. Web API Module

Folder: `web-api-module/`. Modul ES tanpa kebergantungan luar untuk masa,
kalendar dan waktu solat.

### Prinsip

- Masa Malaysia melalui `Intl.DateTimeFormat` dengan `Asia/Kuala_Lumpur`.
- Waktu solat daripada e-Solat JAKIM, zon `SGR03` (Klang, Kuala Langat).
- Fallback setempat 2026 dan 2027 daripada data rujukan rasmi.
- Tiada rahsia; ini klien API dalam pelayar, bukan pelayan REST.

### Fallback waktu solat

```text
cache segar localStorage (6 jam)
  → API e-Solat
    → cache luput (jika API gagal)
      → fail fallback tahun berkenaan
        → waktu tidak tersedia (tidak direka)
```

Label sumber (`api`, `cache`, `cache-luput`, `fallback-json`) mesti kekal pada
paparan awam. Jangan anggar waktu solat yang tiada.

### Fail utama

| Fail | Peranan |
|---|---|
| `index.js` | API awam (`dapatkanRingkasanHariIni`, `mulakanJamMalaysia`, …) |
| `config.js` | Zon, e-Solat, fallback URLs |
| `core/api-client.js` | Permintaan HTTP + timeout |
| `core/cache.js` | Cache localStorage |
| `core/validators.js` | Pengesahan data |
| `modules/masa-malaysia.js` | Jam Malaysia |
| `modules/kalendar.js` | Kalendar Masihi/Hijrah |
| `modules/waktu-solat.js` | Rantaian solat |
| `providers/esolat.js` | API JAKIM |
| `providers/fallback-local.js` | Fallback tahunan |
| `providers/rujukan-lokal.js` | Rujukan 2027 penuh |
| `data/waktu-solat-fallback*.json` | Jadual janaan |
| `data/rujukan-2027/` | Salinan rujukan 2027 |
| `scripts/kemas-kini-fallback.mjs` | Jana fallback tahunan |
| `scripts/jana-fallback-rujukan.mjs` | Jana fallback daripada rujukan |
| `tests/web-api-module.test.mjs` | Ujian Node |

### Ujian

```powershell
node --test web-api-module/tests/web-api-module.test.mjs
```

### Nota ketepatan

- Tarikh 1 Ramadan, 1 Syawal dan 10 Zulhijjah tertakluk kepada pengisytiharan
  rasmi.
- Waktu solat hari raya dalam data rujukan ialah tetapan contoh; semak dengan
  pengumuman rasmi.
- Jangan sunting fail fallback janaan secara manual.

## 3. Integrasi dengan laman

`js/modules/masa-solat-ui.js` menggunakan modul ini untuk topbar dan rel
instrumen. `js/modules/sesi-sekolah.js` menggunakan masa Malaysia untuk status
sesi. Lihat `18-rel-instrumen-dan-masa-solat.md`.

## 4. Rujukan

- `worker/README.md`
- `web-api-module/README.md`
- `web-api-module/data/rujukan-2027/README.md`
- `docs/pelan-telegram-pwa.md`
