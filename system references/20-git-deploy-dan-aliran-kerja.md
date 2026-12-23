# 20 · Git, Deploy dan Aliran Kerja

## 1. Repo dan hos

| Perkara | Nilai |
|---|---|
| Repo | `kafaiassyariffklgt-edu/website` |
| Branch | `main` |
| Hos laman | GitHub Pages |
| URL | `https://kafaiassyariffklgt-edu.github.io/website/` |
| Build | Tiada; fail statik terus diterbitkan |
| `.nojekyll` | Ada, supaya folder bermula dengan `_` tidak diabaikan |

Laman mesti berfungsi di akar domain **dan** subfolder. `js/paths.js`
mengendalikan asas URL; jangan tulis `/website/` secara tetap dalam kod.

## 2. Aliran kerja tempatan

```powershell
# 1. Jalankan pelayan
node tools/serve.mjs            # http://127.0.0.1:8081/

# 2. Buat perubahan
# 3. Semak
python tools/check-site.py
node tools/check-motion.mjs
node tools/bina-sitemap.mjs --semak
node tools/bina-pangkalan-data.mjs --semak

# 4. Audit pelayar untuk perubahan UI
# 5. Commit + push
cmd /c "echo. | push.bat Mesej commit"
```

## 3. `push.js` / `push.bat`

`push.bat` memanggil `push.js`. Ia:

1. Membaca `.env` (`GITHUB_TOKEN`, `GITHUB_USER`, `GITHUB_REPO`, `GITHUB_BRANCH`,
   `GIT_NAME`, `GIT_EMAIL`).
2. Memastikan `.env`, `kafa-db.json` dan `*.db.json` diabaikan.
3. Menetapkan remote dengan token melalui header HTTP (token tidak disimpan
   dalam `.git/config`).
4. Menjalankan `git add -A`.
5. Commit dengan mesej daripada argumen (atau mesej masa lalai).
6. Push ke `origin main`.

**Amaran:** `git add -A` akan memasukkan **semua** fail yang belum di-commit,
termasuk kerja separuh siap. Semak `git status` dahulu. Jika mahu commit
sebahagian sahaja, gunakan `git add <fail>` dan `git commit` manual, kemudian
push.

## 4. Konvensyen commit

Mesej dalam Bahasa Melayu, ringkas dan menerangkan perubahan:

```text
Tambah kata laluan pertama dan panduan pengguna Papan
Kemas UI/UX: sasaran sentuh, bahan kawalan dan ARIA navigasi
Betulkan pautan takwim pada skrin mudah alih
```

Elakkan mesej seperti “update”, “fix”, “test”.

## 5. Deploy Cloudflare Worker

### Chatbot

```powershell
cd worker
npx wrangler whoami
npx wrangler secret list
npx wrangler deploy
npx wrangler tail
```

### Papan komuniti

```powershell
cd papan-worker
npx wrangler whoami
npx wrangler secret put FIRST_LOGIN_PASSWORD
npx wrangler secret put ADMIN_KEY
npx wrangler deploy
npx wrangler tail
```

Selepas deploy, uji `/api/auth/config` dan aliran log masuk dalam pelayar.

## 6. Persekitaran

| Persekitaran | Laman | Worker |
|---|---|---|
| Tempatan | `http://127.0.0.1:8081/` atau port lain | `http://127.0.0.1:8787` |
| Produksi web | GitHub Pages | — |
| Produksi chatbot | GitHub Pages | `asyariff-bot.asyariff-kafa.workers.dev` |
| Produksi Papan | GitHub Pages | `papan-worker.asyariff-kafa.workers.dev` |

Nota port: proksi chatbot dan Worker Papan kedua-duanya menggunakan 8787 secara
lalai. Jalankan satu pada satu masa atau tukar port.

## 7. Rahsia

Jangan sekali-kali commit:

- `.env`, `.dev.vars`
- `PAPAN_ADMIN_KEY`, `FIRST_LOGIN_PASSWORD`
- `GITHUB_TOKEN`, `NVIDIA_API_KEY`, `BEARER_TOKEN`
- `mcp-connection.txt`
- fail pangkalan data peribadi

Gunakan `git status` dan `git diff --cached` sebelum commit. Jika rahsia
terdedah, jana semula dan kemas kini semua tempat.

## 8. Semakan selepas push

1. Tunggu GitHub Pages siap (biasanya ~1 minit).
2. Buka URL produksi dengan cache-buster.
3. Sahkan teks/CSS/JS baharu muncul.
4. Uji satu aliran utama (carian, takwim, Papan).
5. Jika Worker berubah, uji endpoint produksi.

## 9. Rollback

- Laman: revert commit (`git revert <sha>`) dan push semula.
- Worker: deploy versi sebelumnya atau revert kod dan deploy.
- Data D1: buat sandaran sebelum migrasi; pemulihan D1 memerlukan prosedur
  Cloudflare.

## 10. Fail peribadi di akar

Fail seperti `status.txt`, `Guru dan Murid terkini.txt`, `_laporan/` dan
`server.log` ialah nota tempatan. Jangan masukkan dalam dokumentasi awam atau
commit.
