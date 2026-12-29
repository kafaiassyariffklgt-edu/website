# 09 · Papan Worker: API, D1 dan KV

Folder: `papan-worker/`

## 1. Runtime dan binding

Worker Cloudflare bernama `papan-worker`:

`https://papan-worker.asyariff-kafa.workers.dev`

Binding (`wrangler.toml`):

| Binding | Jenis | Nilai/nota |
|---|---|---|
| `DB` | D1 | `papan-db` (`7be7c897-9d96-40e1-87f2-3d7751e85aef`) |
| `MEDIA` | KV | `papan-media` (`0f4879aaec8b4666897d9cbbb375ffba`) |
| `ALLOWED_ORIGINS` | var | GitHub Pages + localhost |
| `GOOGLE_CLIENT_ID` | var | Kosong sehingga dikonfigurasi |
| `ADMIN_EMAILS` | var | Kosong sehingga dikonfigurasi |
| `ADMIN_KEY` | secret | Kunci admin (API `X-Admin-Key`) |
| `FIRST_LOGIN_PASSWORD` | secret | Kata laluan pertama (min 8 aksara) |
| `LIVEKIT_URL` | secret | URL LiveKit untuk panggilan dan bilik suara |
| `LIVEKIT_API_KEY` | secret | Kunci API LiveKit (JWT) |
| `LIVEKIT_API_SECRET` | secret | Rahsia HMAC token LiveKit |
| `GITHUB_TOKEN` | secret | Token GitHub untuk status Actions dan `repository_dispatch` terbit program |

**Jangan** masukkan nilai rahsia dalam dokumen, kod atau commit.

## 2. Kitaran permintaan

```text
Request
  → CORS / OPTIONS
  → had saiz badan
  → laluan
  → pengesahan (sesi Bearer atau X-Admin-Key)
  → pengawal MUST_SET_PASSWORD
  → pengendali
  → JSON { ... } atau { error, code }
```

- Sesi: `Authorization: Bearer <token>`.
- Admin: `X-Admin-Key: <ADMIN_KEY>`.
- Pengguna tanpa kata laluan sendiri hanya dibenarkan:
  `/api/auth/me`, `/api/auth/config`, `/api/auth/logout`,
  `/api/auth/password`, dan `GET /api/board`.
- Laluan lain memulangkan `403 { code: "MUST_SET_PASSWORD" }`.

## 3. API utama

### Papan dan media

| Kaedah | Laluan | Fungsi |
|---|---|---|
| GET | `/api/board` | Workspace, saluran, post, komen, reaksi, `checklist_groups`, `checklist_items` |
| GET | `/media/<key>` | Baca media dari KV |
| POST | `/api/post` | Cipta post |
| POST | `/api/post/edit` | Edit post sendiri |
| POST | `/api/post/delete` | Padam post (penulis/admin) |
| POST | `/api/comment` | Cipta komen |
| POST | `/api/comment/edit` | Edit komen sendiri |
| POST | `/api/comment/delete` | Padam komen (penulis/admin) |
| POST | `/api/react` | Tambah/buang reaksi |
| POST | `/api/media` | Muat naik gambar ke KV |

### Auth

| Kaedah | Laluan | Fungsi |
|---|---|---|
| GET | `/api/auth/config` | Konfigurasi awam (`google_client_id`, `first_login_enabled`) |
| GET | `/api/auth/me` | Sesi semasa |
| POST | `/api/auth/password-login` | Log masuk username/e-mel + kata laluan |
| POST | `/api/auth/code` | Log masuk kod sekali guna (API) |
| POST | `/api/auth/password` | Tetapkan kata laluan sendiri |
| POST | `/api/auth/logout` | Tamatkan sesi |
| POST | `/api/auth/google` | Log masuk Google (jika dikonfigurasi) |

### Komuniti

| Kaedah | Laluan | Fungsi |
|---|---|---|
| GET | `/api/community/people` | `{ id, username, role }` sahaja |
| GET | `/api/dm/threads` | Senarai perbualan DM |
| GET | `/api/dm?user=` | Mesej dengan seorang pengguna |
| POST | `/api/dm` | Hantar DM |
| POST | `/api/dm/edit` | Edit DM sendiri (penghantar sahaja) |
| POST | `/api/dm/delete` | Padam lembut DM sendiri (penghantar sahaja) |
| GET | `/api/room?user=` | Ruang peribadi |
| POST | `/api/room` | Tulis dalam ruang |
| POST | `/api/room/edit` | Edit mesej ruang sendiri |
| POST | `/api/room/delete` | Padam mesej ruang (penulis/pemilik ruang/admin) |

### Bilik suara berkumpulan (LiveKit)

| Kaedah | Laluan | Fungsi |
|---|---|---|
| GET | `/api/voice/rooms` | Senarai bilik suara aktif + kiraan speaker/pendengar |
| GET | `/api/voice/room?id=` | Keadaan bilik + peserta (polling 4s) |
| POST | `/api/voice/room` | Cipta bilik (pencipta = hos) |
| POST | `/api/voice/join` | Sertai sebagai pendengar (hos kekal hos) |
| POST | `/api/voice/leave` | Keluar; hos keluar menamatkan bilik |
| POST | `/api/voice/hand` | Angkat/turun tangan |
| POST | `/api/voice/role` | Hos naik/turun speaker (`speaker`/`listener`) |
| POST | `/api/voice/mute` | Hos mute peserta; peserta mute diri |
| POST | `/api/voice/remove` | Hos keluarkan peserta |
| POST | `/api/voice/lock` | Hos kunci/buka bilik |
| POST | `/api/voice/end` | Hos tamatkan bilik |
| POST | `/api/voice/token` | Token LiveKit: peserta aktif sahaja; listener `canPublish=false` |

Semua laluan bilik suara memerlukan sesi pengguna yang disahkan. Semakan hos,
speaker dan pendengar dibuat di pelayan daripada baris `voice_participants`,
bukan daripada nilai yang dihantar klien.

### Senarai semak persediaan

| Kaedah | Laluan | Fungsi |
|---|---|---|
| POST | `/api/checklist/group` | Cipta seksyen bertajuk dalam saluran (`section_id`, `title`) |
| POST | `/api/checklist/group/rename` | Tukar tajuk seksyen (pencipta/admin) |
| POST | `/api/checklist/group/delete` | Padam lembut seksyen + item (pencipta/admin) |
| POST | `/api/checklist/item` | Tambah item (`group_id`, `title`) atau sub-item (`parent_id`, satu aras) |
| POST | `/api/checklist/item/toggle` | Tanda selesai/batal (`id`, `done`); simpan `done_by`/`done_at` |
| POST | `/api/checklist/item/delete` | Padam lembut item + sub-item (pencipta/admin) |

Semua laluan tulis senarai semak memerlukan sesi pengguna yang sudah
menetapkan kata laluan sendiri, atau `X-Admin-Key`. Tetamu tanpa sesi mendapat
`401`. Item tidak boleh bersarang melebihi satu aras sub-item. Had: 100 seksyen
setiap saluran dan 300 item setiap seksyen.

### Admin

| Kaedah | Laluan | Fungsi |
|---|---|---|
| GET | `/api/admin/users` | Senarai pengguna (tanpa e-mel) |
| POST | `/api/admin/user` | Cipta akaun / reset kata laluan |
| POST | `/api/admin/workspace` | Cipta workspace |
| POST | `/api/admin/section` | Cipta saluran |
| POST | `/api/admin/section/rename` | Tukar nama saluran |
| POST | `/api/admin/section/delete` | Padam saluran + media berkaitan |
| POST | `/api/admin/moderate` | Moderasi kandungan |

`POST /api/admin/user` memerlukan `email`, `username`, `name` (pilihan) dan
`role` (`guru` atau `admin`). Ia memulangkan `code` sekali guna. Jika akaun
sudah wujud dengan e-mel dan username yang sama, ia **reset**: kata laluan
dikosongkan, sesi lama dibatalkan dan kod lama dibatalkan.

### Program (draf & terbit)

| Kaedah | Laluan | Fungsi |
|---|---|---|
| GET | `/api/program/status` | Status run terakhir workflow GitHub Actions “Terbit Program” |
| GET | `/api/program/draft` | Senarai 50 draf program terkini (`payload` sebagai array) |
| POST | `/api/program/draft` | Simpan draf: `{ payload: [...], nota? }`; setiap baris perlu `tarikh` (YYYY-MM-DD) dan `tajuk` |
| POST | `/api/program/terbit` | Hantar `repository_dispatch` (`terbit-program`) ke GitHub; hanya admin/GPK atau `X-Admin-Key` |

Medan baris draf yang disimpan: `tarikh`, `tajuk`, `kategori`, `kumpulan`,
`status`, `ringkas`, `sumber`, `slug`. `slug` dikekalkan untuk kemas kini
program sedia ada; slug kosong bermaksud program baharu (dijana semasa terbit).
Penerbitan sebenar dibuat oleh workflow `.github/workflows/terbit-program.yml`
melalui `tools/terbit-program.mjs` (upsert/gabung dengan data sedia ada).

## 4. Skema D1

```text
workspaces(id, title)
sections(id, workspace_id, title, position)
  └── posts(id, section_id, author_name, guest_id, user_id, body,
            media_key, status, created_at, edited_at, deleted_at, deleted_by)
        ├── comments(id, post_id, author_name, guest_id, user_id, body,
        │              status, created_at, edited_at, deleted_at, deleted_by)
        └── reactions(id, target_type, target_id, guest_id, emoji, created_at)

users(id, email UNIQUE, username UNIQUE, name, role, active, created_at,
      password_hash, password_salt, password_updated_at)
sessions(id, user_id, token_hash UNIQUE, created_at, expires_at, revoked_at)
login_codes(id, user_id, code_hash, created_at, expires_at, used_at)

direct_messages(id, sender_id, recipient_id, body, created_at, read_at,
                media_key, media_mime, media_durasi, edited_at, deleted_at, deleted_by)
room_posts(id, owner_id, author_id, body, created_at, edited_at, deleted_at, deleted_by)
calls(room PK, caller_id, callee_id, status, created_at, updated_at)
voice_rooms(id, title, host_id, status, locked, created_at, ended_at)
voice_participants(id, room_id, user_id, role, hand_raised, muted,
                   joined_at, last_seen_at, left_at, UNIQUE(room_id, user_id))
```

Jadual senarai semak (migrasi `011-checklist.sql`):

```text
checklist_groups(id, section_id, title, created_by, created_at, deleted_at)
checklist_items(id, group_id, parent_id, title, done, done_by, done_at,
                created_by, created_at, deleted_at)
```

`parent_id` kosong untuk item utama dan merujuk item utama dalam `group_id`
yang sama untuk sub-item (satu aras sahaja).

Jadual draf program (migrasi `012-program-drafts.sql`):

```text
program_drafts(id, status, payload, nota, created_by, created_at,
               updated_at, reviewed_by, reviewed_at)
```

`status` ialah `draf` atau `diterbitkan`; `payload` menyimpan array JSON baris
program.

Nota:

- Tiada kunci asing dinyatakan dalam skema; integriti dikendalikan oleh kod.
- `reactions` mempunyai kekangan unik `(target_type, target_id, guest_id, emoji)`.
- Indeks: reaksi mengikut sasaran, sesi mengikut pengguna, kod mengikut
  pengguna, DM mengikut pasangan/penerima, ruang mengikut pemilik.
- Edit/padam ialah padam lembut: `deleted_at` menandakan kandungan tersembunyi,
  `body` dikosongkan, media KV dan reaksi berkaitan dipadam. DM dan ruang
  yang dipadam dipaparkan sebagai “Mesej dipadam”; post/komen tidak dipaparkan.
- Pemilikan disemak di pelayan: post/komen oleh penulis (atau `guest_id` untuk
  tetamu), admin boleh padam; DM hanya penghantar (admin tidak boleh baca/padam);
  ruang oleh penulis, pemilik ruang atau admin.
- Senarai semak: semua guru disahkan boleh tambah dan tick; tukar tajuk/padam
  seksyen atau item hanya pencipta atau admin. Padam saluran memadamkan
  `checklist_items` dan `checklist_groups` saluran itu.

## 5. Migrasi

```text
002-media-reactions.sql
003-auth.sql
004-community.sql
005-password.sql
006-session-audit.sql
007-voice-dm.sql
008-calls.sql
009-edit-delete.sql
010-voice-rooms.sql
011-checklist.sql
012-program-drafts.sql
```

Gunakan:

```powershell
npx wrangler d1 migrations apply papan-db --local
npx wrangler d1 migrations apply papan-db --remote
```

`001` ialah skema asas dalam `schema.sql` (workspace, saluran, post, komen,
reaksi). Jangan sunting migrasi yang sudah digunakan; tambah fail baharu.

## 6. Media KV

- Hanya `image/jpeg`, `image/png`, `image/webp`, `image/gif`.
- Had 3 MB.
- Kunci: `media/YYYY/MM/<uuid>.<ext>`.
- Bila saluran dipadam, media post dalam saluran itu dipadam dari KV.
- Bila post bergambar atau DM voice note dipadam, media KV berkaitan juga
  dipadam dan tidak lagi disajikan.
- Jangan simpan dokumen peribadi atau data murid.

## 7. Deploy dan ujian tempatan

```powershell
cd papan-worker
npx wrangler dev --port 8787      # tempatan, guna .dev.vars
npx wrangler deploy              # produksi
npx wrangler tail                # log produksi
```

Semak:

```powershell
Invoke-RestMethod http://127.0.0.1:8787/api/auth/config
Invoke-RestMethod https://papan-worker.asyariff-kafa.workers.dev/api/auth/config
```

Selepas deploy, uji aliran log masuk dalam pelayar dan jalankan audit Papan.

## 8. Had dan risiko

- Tiada had kadar atau Turnstile.
- CORS bergantung kepada `ALLOWED_ORIGINS`.
- Admin key ialah kunci kongsi, bukan akaun.
- Google login tidak aktif sehingga dikonfigurasi.
- D1 dan KV ialah perkhidmatan produksi; ujian mesti membersihkan data ujian.
