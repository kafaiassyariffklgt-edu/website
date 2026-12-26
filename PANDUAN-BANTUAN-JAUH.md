# Panduan Bantuan Jauh (Tailscale + OpenCode)

Guna **hanya bila ada masalah / perlukan bantuan developer**. Untuk kemas kini program
biasa, guru & GPK guna `kemas-kini-program.html` sendiri — **tak perlu fail ini**.

## Untuk guru / staf (di PC sekolah)
1. Buka **Tailscale** → log masuk dengan **akaun Gmail yang SAMA** dengan developer.
2. Pastikan status **Connected**.
3. *Double-click* **`bantuan-jauh.bat`** dalam folder projek.
   - Skrip ini mulakan pelayan laman (`127.0.0.1:6573`) dan OpenCode **hanya pada IP Tailscale** (`http://<IP>:4096`).
   - IP itu **tidak terdedah ke internet awam** — hanya peranti dalam tailnet akaun yang sama.
4. Ambil screenshot / hantar IP itu (`100.x.y.z`) kepada developer melalui WhatsApp.
5. Selepas bantuan selesai: **tutup tetingkap** itu, atau jalankan `start.bat --stop`.

## Untuk developer (dari telefon)
1. Buka **Tailscale** pada telefon (akaun Gmail sama) → pilih peranti guru → **Connected**.
2. Capai `http://<IP-Tailscale>:4096` (API/web OpenCode) atau guna **Tailscale SSH** ke peranti itu.
3. Jalankan bantuan/agentic AI terus pada folder projek (`C:\Users\rafee\Downloads\KAFA\RASMI\kafai-website-2027\...`).
4. Sahkan perubahan, kemudian minta guru tutup tetingkap bantuan.

## Kenapa Tailscale, bukan Cloudflare Quick Tunnel
- Quick Tunnel memberi URL **awam rawak** yang sesiapa boleh cuba (perlu token).
- Tailscale kekal **peribadi**, terikat pada akaun Gmail yang sama, tanpa kad kredit, tanpa pendedahan awam.

## Nota keselamatan
- Jangan kongsi IP Tailscale di kumpulan awam.
- Jangan biarkan `bantuan-jauh.bat` berjalan berterusan selepas selesai.
- `GITHUB_TOKEN`, `.env`, `papan_session` kekal peribadi & diabaikan git.
