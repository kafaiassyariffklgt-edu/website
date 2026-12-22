const RESERVED = /admin|guru besar|pentadbir|ustaz|ustazah|cikgu/i;
const EMOJI = new Set(['👍', '❤️', '😄', '🎉', '👏', '🙏']);
const MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const MEDIA_MAX = 3 * 1024 * 1024;
const MEDIA_KEY = /^media\/\d{4}\/\d{2}\/[a-f0-9-]+\.(jpg|png|webp|gif)$/;
const clean = (v, max) => String(v ?? '').trim().slice(0, max);

// Fasa 2: ganti fungsi ini dengan pengesahan token Google.
function identify(req, env) {
  const key = req.headers.get('X-Admin-Key');
  return { isAdmin: Boolean(env.ADMIN_KEY) && key === env.ADMIN_KEY };
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGINS.split(',').includes(origin);
    const headers = {
      // Jangan pulangkan "null": asal fail:// juga bernilai "null" dan akan
      // dianggap dibenarkan oleh pelayar. Tiada header = pelayar menolak.
      ...(allowed ? { 'Access-Control-Allow-Origin': origin } : {}),
      'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key, X-Guest-Id',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      Vary: 'Origin',
    };
    const send = (data, status = 200) => Response.json(data, { status, headers });
    if (req.method === 'OPTIONS') return new Response(null, { headers });

    const url = new URL(req.url);
    const path = url.pathname;

    // Gambar disimpan dalam KV dan disajikan tanpa CORS (kunci rawak).
    if (req.method === 'GET' && path.startsWith('/media/')) {
      const key = path.slice('/media/'.length);
      if (!MEDIA_KEY.test(key)) return new Response('Tidak dibenarkan', { status: 400 });
      const obj = await env.MEDIA.getWithMetadata(key, 'arrayBuffer');
      if (!obj.value) return new Response('Tiada', { status: 404 });
      return new Response(obj.value, {
        headers: {
          'Content-Type': obj.metadata?.mime || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    const user = identify(req, env);
    const db = env.DB;
    const run = (sql, ...args) => db.prepare(sql).bind(...args).run();
    const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;

    try {
      if (req.method === 'GET' && path === '/api/board') {
        const w = clean(url.searchParams.get('w'), 60);
        const g = clean(url.searchParams.get('g'), 60);
        const workspace = await db.prepare('SELECT * FROM workspaces WHERE id = ?').bind(w).first();
        const show = user.isAdmin ? '' : "AND x.status = 'approved'";
        const sections = await all('SELECT * FROM sections WHERE workspace_id = ? ORDER BY position, title', w);
        const posts = await all(`SELECT x.id, x.section_id, x.author_name, x.body, x.media_key, x.status FROM posts x
          JOIN sections s ON s.id = x.section_id WHERE s.workspace_id = ? ${show} ORDER BY x.created_at DESC LIMIT 200`, w);
        const comments = await all(`SELECT x.id, x.post_id, x.author_name, x.body, x.status FROM comments x
          JOIN posts p ON p.id = x.post_id JOIN sections s ON s.id = p.section_id
          WHERE s.workspace_id = ? ${show} ORDER BY x.created_at LIMIT 500`, w);
        const reaksiPos = await all(`SELECT 'post' AS target_type, r.target_id, r.emoji, COUNT(*) AS n,
            SUM(CASE WHEN r.guest_id = ? THEN 1 ELSE 0 END) AS mine
          FROM reactions r JOIN posts p ON p.id = r.target_id JOIN sections s ON s.id = p.section_id
          WHERE r.target_type = 'post' AND s.workspace_id = ?
          GROUP BY r.target_id, r.emoji`, g, w);
        const reaksiKomen = await all(`SELECT 'comment' AS target_type, r.target_id, r.emoji, COUNT(*) AS n,
            SUM(CASE WHEN r.guest_id = ? THEN 1 ELSE 0 END) AS mine
          FROM reactions r JOIN comments c ON c.id = r.target_id JOIN posts p ON p.id = c.post_id
          JOIN sections s ON s.id = p.section_id
          WHERE r.target_type = 'comment' AND s.workspace_id = ?
          GROUP BY r.target_id, r.emoji`, g, w);
        return send({
          workspace, sections, posts, comments,
          reactions: [...reaksiPos, ...reaksiKomen],
          isAdmin: user.isAdmin,
        });
      }

      if (req.method !== 'POST' || !allowed) return send({ error: 'Tidak dibenarkan' }, 403);

      if (path === '/api/media') {
        const mime = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        const ext = MIME_EXT[mime];
        if (!ext) return send({ error: 'Jenis gambar tidak disokong (JPEG, PNG, WebP atau GIF)' }, 415);
        const buf = await req.arrayBuffer();
        if (!buf.byteLength) return send({ error: 'Fail kosong' }, 400);
        if (buf.byteLength > MEDIA_MAX) return send({ error: 'Gambar terlalu besar (maks 3 MB)' }, 413);
        const now = new Date();
        const key = `media/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
        await env.MEDIA.put(key, buf, {
          metadata: { mime, guest: clean(req.headers.get('x-guest-id'), 60) },
        });
        return send({ key, url: `/media/${key}` });
      }

      const d = await req.json();
      const id = crypto.randomUUID();

      if (path === '/api/react') {
        const targetType = d.target_type === 'comment' ? 'comment' : 'post';
        const targetId = clean(d.target_id, 60);
        const guest = clean(d.guest_id, 60);
        const emoji = String(d.emoji || '');
        if (!EMOJI.has(emoji) || !guest || !targetId) return send({ error: 'Reaksi tidak sah' }, 400);
        const table = targetType === 'post' ? 'posts' : 'comments';
        const target = await db.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(targetId).first();
        if (!target) return send({ error: 'Sasaran tiada' }, 404);
        const hasil = await run(
          'INSERT OR IGNORE INTO reactions (id, target_type, target_id, guest_id, emoji, created_at) VALUES (?,?,?,?,?,?)',
          id, targetType, targetId, guest, emoji, Date.now()
        );
        if (!hasil.meta.changes) {
          await run('DELETE FROM reactions WHERE target_type = ? AND target_id = ? AND guest_id = ? AND emoji = ?',
            targetType, targetId, guest, emoji);
          return send({ ok: true, reacted: false });
        }
        return send({ ok: true, reacted: true });
      }

      if (path === '/api/post' || path === '/api/comment') {
        const isPost = path === '/api/post';
        const table = isPost ? 'posts' : 'comments';
        const parentTable = isPost ? 'sections' : 'posts';
        const column = isPost ? 'section_id' : 'post_id';
        const name = clean(d.name, 40), body = clean(d.body, 2000), guest = clean(d.guest_id, 60);
        const mediaKey = isPost ? clean(d.media_key, 120) : '';
        const parent = await db.prepare(`SELECT id FROM ${parentTable} WHERE id = ?`).bind(clean(d[column], 60)).first();
        if (!name || !body || !guest || !parent) return send({ error: 'Maklumat tidak lengkap' }, 400);
        if (mediaKey && !MEDIA_KEY.test(mediaKey)) return send({ error: 'Gambar tidak sah' }, 400);
        if (!user.isAdmin && RESERVED.test(name)) return send({ error: 'Nama itu dikhaskan' }, 400);
        const [{ n }] = await all(`SELECT COUNT(*) AS n FROM ${table} WHERE status = 'pending'`);
        if (n >= 200) return send({ error: 'Terlalu banyak menunggu kelulusan' }, 429);
        if (isPost) {
          await run(`INSERT INTO ${table} (id, ${column}, author_name, guest_id, body, media_key, status, created_at) VALUES (?,?,?,?,?,?,?,?)`,
            id, parent.id, name, guest, body, mediaKey || null, user.isAdmin ? 'approved' : 'pending', Date.now());
        } else {
          await run(`INSERT INTO ${table} (id, ${column}, author_name, guest_id, body, status, created_at) VALUES (?,?,?,?,?,?,?)`,
            id, parent.id, name, guest, body, user.isAdmin ? 'approved' : 'pending', Date.now());
        }
        return send({ id });
      }

      if (!user.isAdmin) return send({ error: 'Admin sahaja' }, 401);
      if (path === '/api/admin/workspace') {
        await run('INSERT OR IGNORE INTO workspaces (id, title) VALUES (?,?)', clean(d.id, 60), clean(d.title, 80));
      } else if (path === '/api/admin/section') {
        await run('INSERT INTO sections (id, workspace_id, title) VALUES (?,?,?)', id, clean(d.workspace_id, 60), clean(d.title, 80));
      } else if (path === '/api/admin/moderate') {
        const table = d.type === 'comment' ? 'comments' : 'posts';
        if (d.action === 'approve') await run(`UPDATE ${table} SET status = 'approved' WHERE id = ?`, d.id);
        else if (d.action === 'delete') {
          if (table === 'posts') {
            const komen = await all('SELECT id FROM comments WHERE post_id = ?', d.id);
            for (const k of komen) await run("DELETE FROM reactions WHERE target_type = 'comment' AND target_id = ?", k.id);
            await run("DELETE FROM reactions WHERE target_type = 'post' AND target_id = ?", d.id);
            const media = await db.prepare('SELECT media_key FROM posts WHERE id = ?').bind(d.id).first();
            if (media?.media_key) await env.MEDIA.delete(media.media_key);
            await run('DELETE FROM comments WHERE post_id = ?', d.id);
          } else {
            await run("DELETE FROM reactions WHERE target_type = 'comment' AND target_id = ?", d.id);
          }
          await run(`DELETE FROM ${table} WHERE id = ?`, d.id);
        }
      } else return send({ error: 'Tiada' }, 404);
      return send({ ok: true });
    } catch (e) {
      console.error(e);
      return send({ error: 'Ralat pelayan' }, 500);
    }
  },
};
