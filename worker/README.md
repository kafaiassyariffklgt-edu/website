# ASY-SYARIFF BOT — Worker NVIDIA + Telegram

Modul chatbot untuk laman statik KAFAI As-Syariff. Kunci API NVIDIA hanya
disimpan di pelayan (Cloudflare Worker), tidak pernah dihantar ke pelayar.

## Seni bina

```text
Pelayar (GitHub Pages)
   └── widget ASY-SYARIFF BOT
         └── POST /api/chat  ──┐
                               ├── Cloudflare Worker ── NVIDIA NIM
Telegram (webhook)             │        ├── data/chatbot-kontekst.json
   └── POST /telegram/webhook ─┘        └── data/pangkalan-data.json (alat data)
```

| Fail | Fungsi |
|---|---|
| `worker/prompt.mjs` | Prompt sistem, had token dan pengesahan mesej |
| `worker/chat-core.mjs` | Panggilan NVIDIA, streaming dan perataan konteks |
| `worker/alat-data.mjs` | Toolkit alat `senarai_data`, `cari_data`, `baca_data` |
| `worker/chat-alat.mjs` | Gelung tool-calling dan pengekodan SSE dikongsi |
| `worker/nvidia-chat-worker.js` | Laluan `/api/chat`, `/telegram/webhook`, `/health` |
| `worker/wrangler.toml` | Konfigurasi deploy Cloudflare |
| `tools/chat-proxy.mjs` | Proksi tempatan untuk pembangunan |
| `data/chatbot.json` | Nama, salam, endpoint dan **menu soalan** |
| `data/chatbot-kontekst.json` | Pangkalan pengetahuan sekolah |
| `data/pangkalan-data.json` | Gabungan data awam untuk alat carian (dijana) |

## 1. Jalankan secara tempatan

Dua terminal:

```powershell
node tools/serve.mjs
```

```powershell
node tools/bina-pangkalan-data.mjs
```

```powershell
node tools/chat-proxy.mjs
```

Buka `http://127.0.0.1:8081/`. Butang **ASY-SYARIFF BOT** muncul di bawah kanan.
Jalankan semula `bina-pangkalan-data.mjs` setiap kali data awam atau fail program
berubah supaya alat `cari_data`/`baca_data` nampak kandungan terkini.
Endpoint tempatan sudah ditetapkan dalam `data/chatbot.json`:

```json
"localhost": "http://127.0.0.1:8787/api/chat"
```

Kunci dibaca daripada `.env`:

```dotenv
NVIDIA_API_KEY=nvapi-...
NVIDIA_MODEL=qwen/qwen4-35b-a3b
CHAT_PROXY_PORT=8787
```

Semak proksi:

```powershell
Invoke-RestMethod http://127.0.0.1:8787/health
```

## 2. Deploy Worker ke Cloudflare

Dari folder `worker/`:

```powershell
npx wrangler login
npx wrangler whoami
npx wrangler secret put NVIDIA_API_KEY
npx wrangler deploy
```

> **Penting:** pastikan `npx wrangler whoami` menunjukkan akaun Cloudflare yang
> memiliki subdomain `asyariff-kafa.workers.dev` (Worker produksi `asyariff-bot`).
> Jika anda log masuk dengan akaun lain, `wrangler deploy` akan mencipta Worker
> baharu di URL berbeza dan bukan mengemas kini produksi. Jalankan
> `npx wrangler logout` sebelum `npx wrangler login` untuk menukar akaun.
> `NVIDIA_API_KEY` hanya perlu ditetapkan sekali; rahsia sedia ada dikekalkan
> merentas deploy.

Sebelum deploy, edit `wrangler.toml`:

```toml
SITE_ORIGIN = "https://<akaun>.github.io/<repo>"
ALLOWED_ORIGINS = "https://<akaun>.github.io"
```

`SITE_ORIGIN` mesti boleh diakses secara awam kerana Worker mengambil
`data/chatbot.json`, `data/chatbot-kontekst.json` dan `data/pangkalan-data.json`
daripadanya setiap lima minit. Pastikan ketiga-tiga fail sudah di-push ke laman
sebelum deploy Worker; jika `pangkalan-data.json` tiada, chatbot masih menjawab
menggunakan konteks statik tanpa alat data.

Selepas deploy, salin URL Worker ke `data/chatbot.json`:

```json
"produksi": "https://asyariff-bot.<subdomain>.workers.dev/api/chat"
```

Uji:

```powershell
Invoke-RestMethod https://asyariff-bot.<subdomain>.workers.dev/health
```

## 3. Sambungan Telegram

### 3.1 Cipta bot

1. Buka Telegram, cari **@BotFather**.
2. Hantar `/newbot`.
3. Pilih nama paparan (contoh: `ASY-SYARIFF BOT`) dan username yang berakhir
   dengan `bot` (contoh: `asyariff_kafai_bot`).
4. Simpan token daripada BotFather.

### 3.2 Tetapkan rahsia Worker

Jana rahsia webhook:

```powershell
[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLower()
```

Kemudian:

```powershell
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler deploy
```

### 3.3 Daftar webhook

```powershell
$TOKEN  = "<token BotFather>"
$SECRET = "<rahsia yang dijana tadi>"
$URL    = "https://asyariff-bot.<subdomain>.workers.dev/telegram/webhook"

Invoke-RestMethod "https://api.telegram.org/bot$TOKEN/setWebhook" -Method Post -Body @{
  url                  = $URL
  secret_token         = $SECRET
  allowed_updates      = '["message","callback_query"]'
}
```

Semak:

```powershell
Invoke-RestMethod "https://api.telegram.org/bot$TOKEN/getWebhookInfo"
```

### 3.4 Arahan bot

| Arahan | Fungsi |
|---|---|
| `/start` | Salam + menu soalan |
| `/menu` | Papar semula menu |
| `/reset` | Kosongkan sejarah perbualan |
| `/help` | Bantuan dan nombor telefon sekolah |

Menu Telegram dibaca daripada `data/chatbot.json` yang sama dengan widget web.
Tambah atau buang item dalam array `menu`; kedua-dua saluran akan mengikut
selepas cache lima minit tamat.

### 3.5 Pilihan

Hadkan kepada chat ID tertentu:

```toml
TELEGRAM_ALLOWED_CHAT_IDS = "123456789,987654321"
```

Simpan sejarah merentas isolate Worker (disyorkan untuk produksi):

```powershell
npx wrangler kv namespace create CHAT_KV
```

Kemudian buka komen `[kv_namespaces]` dalam `wrangler.toml` dan masukkan `id`.

## 4. Tambah atau buang menu

Edit sahaja `data/chatbot.json`:

```json
{
  "id": "yuran",
  "label": "Yuran & pendaftaran",
  "soalan": "Apakah yuran dan cara mendaftar?"
}
```

- `label` dipaparkan pada butang.
- `soalan` dihantar kepada AI apabila butang ditekan.
- `id` mesti unik dan pendek (had `callback_data` Telegram: 64 bait).
- Jika `menu` kosong, bahagian menu disembunyikan.

Jawapan bergantung pada `data/chatbot-kontekst.json` serta alat data awam
(`senarai_data`, `cari_data`, `baca_data`) yang membaca `data/pangkalan-data.json`.
Tools hanya tersedia apabila pangkalan data dimuatkan. Jika fakta tiada dalam
kedua-duanya, bot diarahkan berkata maklumat belum disahkan dan merujuk kepada sekolah.

## 5. Keselamatan dan kos

- **Jangan** letak `NVIDIA_API_KEY` dalam HTML/JS atau `data/chatbot.json`.
- Kunci yang pernah ditampal dalam sembang atau commit mesti dijana semula.
- Worker menyekat saiz badan, bilangan mesej, panjang konteks dan kadar permintaan.
- `ALLOWED_ORIGINS` menghalang laman lain menggunakan proksi anda.
- Sejarah Telegram disimpan satu jam sahaja dan tidak menyimpan data murid.
- Untuk kos, pantau penggunaan di NVIDIA dan hadkan `max_tokens` dalam
  `worker/prompt.mjs` jika perlu.

## 6. Penyelesaian masalah

| Gejala | Semakan |
|---|---|
| Butang muncul, jawapan gagal | Proksi/Worker tidak berjalan atau endpoint salah |
| `401`/`403` | Kunci NVIDIA salah, tamat, atau tiada akses model |
| `429` | Had kadar NVIDIA atau had Worker dicapai |
| CORS | `ALLOWED_ORIGINS` mesti mengandungi origin laman |
| Telegram senyap | `getWebhookInfo`, `wrangler tail`, semak secret token |
| Data lama | Cache lima minit; tunggu atau deploy semula |

Log produksi:

```powershell
npx wrangler tail
```
