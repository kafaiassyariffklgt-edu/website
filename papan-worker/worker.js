const RESERVED = /admin|guru besar|pentadbir|ustaz|ustazah|cikgu/i;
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
      'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      Vary: 'Origin',
    };
    const send = (data, status = 200) => Response.json(data, { status, headers });
    if (req.method === 'OPTIONS') return new Response(null, { headers });

    const url = new URL(req.url);
    const path = url.pathname;
    const user = identify(req, env);
    const db = env.DB;
    const run = (sql, ...args) => db.prepare(sql).bind(...args).run();
    const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;

    try {
      if (req.method === 'GET' && path === '/api/board') {
        const w = url.searchParams.get('w') || '';
        const workspace = await db.prepare('SELECT * FROM workspaces WHERE id = ?').bind(w).first();
        const show = user.isAdmin ? '' : "AND x.status = 'approved'";
        const sections = await all('SELECT * FROM sections WHERE workspace_id = ? ORDER BY position, title', w);
        const posts = await all(`SELECT x.id, x.section_id, x.author_name, x.body, x.status FROM posts x
          JOIN sections s ON s.id = x.section_id WHERE s.workspace_id = ? ${show} ORDER BY x.created_at DESC LIMIT 200`, w);
        const comments = await all(`SELECT x.id, x.post_id, x.author_name, x.body, x.status FROM comments x
          JOIN posts p ON p.id = x.post_id JOIN sections s ON s.id = p.section_id
          WHERE s.workspace_id = ? ${show} ORDER BY x.created_at LIMIT 500`, w);
        return send({ workspace, sections, posts, comments, isAdmin: user.isAdmin });
      }

      if (req.method !== 'POST' || !allowed) return send({ error: 'Tidak dibenarkan' }, 403);
      const d = await req.json();
      const id = crypto.randomUUID();

      if (path === '/api/post' || path === '/api/comment') {
        const isPost = path === '/api/post';
        const table = isPost ? 'posts' : 'comments';
        const parentTable = isPost ? 'sections' : 'posts';
        const column = isPost ? 'section_id' : 'post_id';
        const name = clean(d.name, 40), body = clean(d.body, 2000), guest = clean(d.guest_id, 60);
        const parent = await db.prepare(`SELECT id FROM ${parentTable} WHERE id = ?`).bind(clean(d[column], 60)).first();
        if (!name || !body || !guest || !parent) return send({ error: 'Maklumat tidak lengkap' }, 400);
        if (!user.isAdmin && RESERVED.test(name)) return send({ error: 'Nama itu dikhaskan' }, 400);
        const [{ n }] = await all(`SELECT COUNT(*) AS n FROM ${table} WHERE status = 'pending'`);
        if (n >= 200) return send({ error: 'Terlalu banyak menunggu kelulusan' }, 429);
        await run(`INSERT INTO ${table} (id, ${column}, author_name, guest_id, body, status, created_at) VALUES (?,?,?,?,?,?,?)`,
          id, parent.id, name, guest, body, user.isAdmin ? 'approved' : 'pending', Date.now());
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
          if (table === 'posts') await run('DELETE FROM comments WHERE post_id = ?', d.id);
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
