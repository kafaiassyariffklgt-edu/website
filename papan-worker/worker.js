import { htmlMonitor } from './monitor-page.mjs';
import { htmlProgramFlow } from './program-flow.mjs';
const RESERVED = /admin|guru besar|pentadbir|ustaz|ustazah|cikgu/i;
const EMOJI = new Set(['👍', '❤️', '😄', '🎉', '👏', '🙏']);
const MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const MEDIA_MAX = 3 * 1024 * 1024;
const MEDIA_KEY = /^media\/\d{4}\/\d{2}\/[a-f0-9-]+\.(jpg|png|webp|gif)$/;
const AUDIO_MIME_EXT = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3' };
const AUDIO_MAX = 2 * 1024 * 1024;
const DM_AUDIO_KEY = /^media\/dm\/\d{4}\/\d{2}\/[a-f0-9-]+\.(webm|m4a|ogg|mp3)$/;
const SESI_HARI = 30;
const KOD_HARI = 7;
const PBKDF2_ITER = 100000;
const KATA_MIN = 8;
const KATA_MAX = 128;
const clean = (v, max) => String(v ?? '').trim().slice(0, max);

/* ---------- Auth: token, hash dan sesi ---------- */

const enc = new TextEncoder();

function b64urlDariBytes(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function tokenRaw(bait = 32) {
  const b = new Uint8Array(bait);
  crypto.getRandomValues(b);
  return b64urlDariBytes(b);
}

function kodRaw() {
  const abjad = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = new Uint8Array(10);
  crypto.getRandomValues(b);
  return [...b].map((x) => abjad[x % abjad.length]).join('');
}

async function hashHex(teks) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(teks));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function hexDariBytes(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashKataLaluan(kata, salt) {
  const kunci = await crypto.subtle.importKey('raw', enc.encode(kata), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: dariB64url(salt), iterations: PBKDF2_ITER, hash: 'SHA-256' },
    kunci,
    256
  );
  return hexDariBytes(bits);
}

async function samaRahsia(a, b) {
  const [ha, hb] = await Promise.all([hashHex(a), hashHex(b)]);
  let beza = 0;
  for (let i = 0; i < ha.length; i += 1) beza |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return beza === 0;
}

function rahsiaPertama(env) {
  const s = String(env.FIRST_LOGIN_PASSWORD || '');
  return s.length >= 8 ? s : '';
}

/** Status rekod sesi untuk paparan admin/pengguna. */
function statusSesi(row, sekarang = Date.now()) {
  if (row.revoked_at) {
    if (row.ended_reason === 'reset') return 'reset';
    if (row.ended_reason === 'logout') return 'keluar';
    return 'ditamatkan';
  }
  if (row.expires_at && row.expires_at <= sekarang) return 'luput';
  return 'aktif';
}

function ringkasanSesi(list) {
  const aktif = list.filter((s) => s.status === 'aktif').length;
  return { semua: list.length, aktif, tamat: list.length - aktif };
}

async function sesiDaripadaReq(req, env) {
  const padanan = /^Bearer\s+(.+)$/i.exec(req.headers.get('Authorization') || '');
  const token = padanan?.[1]?.trim();
  if (!token) return null;
  const row = await env.DB.prepare(`SELECT s.id AS sesi_id, s.created_at AS sesi_created,
      s.last_seen_at, s.expires_at, s.revoked_at,
      u.id, u.email, u.username, u.name, u.role, u.active, u.password_hash
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?`).bind(await hashHex(token)).first();
  const sekarang = Date.now();
  if (!row || row.revoked_at || row.expires_at < sekarang || !row.active) return null;

  // "Akhir aktif" ditulis maksimum sekali setiap 5 minit supaya setiap
  // permintaan tidak menghasilkan tulisan D1.
  const akhirAktif = row.last_seen_at || sekarang;
  if (!row.last_seen_at || sekarang - row.last_seen_at > 5 * 60 * 1000) {
    await env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?')
      .bind(sekarang, row.sesi_id)
      .run();
  }

  return {
    sesiId: row.sesi_id,
    created_at: row.sesi_created,
    last_seen_at: akhirAktif,
    user: {
      id: row.id,
      email: row.email,
      username: row.username,
      name: row.name,
      role: row.role,
      has_password: Boolean(row.password_hash),
      must_set_password: !row.password_hash,
    },
  };
}

async function identify(req, env) {
  const key = req.headers.get('X-Admin-Key');
  if (env.ADMIN_KEY && key === env.ADMIN_KEY) return { isAdmin: true, user: null, sesi: null };
  const sesi = await sesiDaripadaReq(req, env);
  if (!sesi) return { isAdmin: false, user: null, sesi: null };
  return { isAdmin: sesi.user.role === 'admin', user: sesi.user, sesi };
}

/* ---------- Pemilikan dan padam lembut kandungan ---------- */

/**
 * Pemilik kandungan: pengguna yang log masuk (user_id) atau tetamu yang
 * mencipta kandungan tanpa akaun (guest_id). Admin bukan pemilik kandungan.
 */
function milikPenulis(user, row, guest) {
  if (user.user) return row.user_id === user.user.id;
  if (user.isAdmin) return false;
  return Boolean(guest) && !row.user_id && row.guest_id === guest;
}

function idPelaku(user) {
  if (user.user) return user.user.id;
  if (user.isAdmin) return 'admin-key';
  return 'guest';
}

async function padamKomen(db, id, oleh) {
  const row = await db.prepare('SELECT id FROM comments WHERE id = ? AND deleted_at IS NULL').bind(id).first();
  if (!row) return false;
  await db.prepare("DELETE FROM reactions WHERE target_type = 'comment' AND target_id = ?").bind(id).run();
  await db.prepare('UPDATE comments SET body = ?, deleted_at = ?, deleted_by = ? WHERE id = ?')
    .bind('', Date.now(), oleh, id).run();
  return true;
}

async function padamPost(db, env, id, oleh) {
  const post = await db.prepare('SELECT id, media_key FROM posts WHERE id = ? AND deleted_at IS NULL').bind(id).first();
  if (!post) return false;
  const komen = (await db.prepare('SELECT id FROM comments WHERE post_id = ? AND deleted_at IS NULL')
    .bind(id).all()).results;
  for (const k of komen) await padamKomen(db, k.id, oleh);
  await db.prepare("DELETE FROM reactions WHERE target_type = 'post' AND target_id = ?").bind(id).run();
  if (post.media_key) await env.MEDIA.delete(post.media_key);
  await db.prepare("UPDATE posts SET body = '', media_key = NULL, deleted_at = ?, deleted_by = ? WHERE id = ?")
    .bind(Date.now(), oleh, id).run();
  return true;
}

/* ---------- Panggilan suara 1:1 (LiveKit) ---------- */

const PANGGILAN_LUPUT = 2 * 60 * 1000; // isyarat lama dianggap tiada
const TOKEN_PANGGILAN_SAAT = 60 * 60; // 60 minit

/** Nama bilik yang sama untuk kedua-dua peserta DM, tanpa mengira siapa memanggil. */
function bilikDM(a, b) {
  return 'dm-' + [a, b].sort().join('-');
}

function b64urlJson(obj) {
  return b64urlDariBytes(enc.encode(JSON.stringify(obj)));
}

function livekitSedia(env) {
  return Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
}

/** JWT HS256 untuk LiveKit: iss=API key, sub=id pengguna, grant bilik. */
async function tokenLiveKit(env, user, room, { canPublish = true } = {}) {
  const sekarang = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    iss: env.LIVEKIT_API_KEY,
    sub: user.id,
    name: user.name || user.username,
    nbf: sekarang,
    exp: sekarang + TOKEN_PANGGILAN_SAAT,
    video: {
      room,
      roomJoin: true,
      canPublish,
      canSubscribe: true,
      canPublishData: canPublish,
    },
  };
  const data = b64urlJson(header) + '.' + b64urlJson(payload);
  const kunci = await crypto.subtle.importKey('raw', enc.encode(env.LIVEKIT_API_SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', kunci, enc.encode(data));
  return data + '.' + b64urlDariBytes(sig);
}

async function penggunaAktif(db, ref) {
  return db.prepare(`SELECT id, username FROM users
    WHERE active = 1 AND (id = ? OR username = ?)`).bind(ref, ref).first();
}

/* ---------- Bilik suara berkumpulan (LiveKit) ---------- */

const SUARA_LUSUH_MS = 90 * 1000; // tiada denyut selama ini = dianggap keluar
const SUARA_DENYUT_MS = 20 * 1000; // had tulis last_seen
const SUARA_MAKS_PESERTA = 50;
const SUARA_TAJUK_MAKS = 80;

function namaBilikSuara(id) {
  return 'voice-' + id;
}

/** Baris peserta aktif: belum keluar dan denyut belum luput. */
async function pesertaSuaraAktif(db, roomId, userId, sekarang = Date.now()) {
  return db.prepare(`SELECT * FROM voice_participants
    WHERE room_id = ? AND user_id = ? AND left_at IS NULL AND last_seen_at >= ?`)
    .bind(roomId, userId, sekarang - SUARA_LUSUH_MS).first();
}

/** Tulis denyut peserta, maksimum sekali setiap SUARA_DENYUT_MS. */
async function denyutPesertaSuara(db, roomId, userId, sekarang) {
  await db.prepare(`UPDATE voice_participants SET last_seen_at = ?
    WHERE room_id = ? AND user_id = ? AND left_at IS NULL AND last_seen_at < ?`)
    .bind(sekarang, roomId, userId, sekarang - SUARA_DENYUT_MS).run();
}

async function bilikSuara(db, roomId) {
  return db.prepare(`SELECT r.*, u.username AS host_username
    FROM voice_rooms r JOIN users u ON u.id = r.host_id WHERE r.id = ?`).bind(roomId).first();
}

/** Keadaan bilik untuk dipaparkan. Hanya username staf, tiada e-mel. */
async function keadaanBilikSuara(db, roomId, viewerId, sekarang = Date.now()) {
  const bilik = await bilikSuara(db, roomId);
  if (!bilik) return null;
  const rows = (await db.prepare(`SELECT p.user_id, p.role, p.hand_raised, p.muted, p.joined_at,
      u.username
    FROM voice_participants p JOIN users u ON u.id = p.user_id
    WHERE p.room_id = ? AND p.left_at IS NULL AND p.last_seen_at >= ?
    ORDER BY CASE p.role WHEN 'host' THEN 0 WHEN 'speaker' THEN 1 ELSE 2 END, p.joined_at`)
    .bind(roomId, sekarang - SUARA_LUSUH_MS).all()).results;
  const peserta = rows.map((r) => ({
    user_id: r.user_id,
    username: r.username,
    role: r.role,
    hand_raised: Boolean(r.hand_raised),
    muted: Boolean(r.muted),
    joined_at: r.joined_at,
    is_host: r.user_id === bilik.host_id,
  }));
  return {
    id: bilik.id,
    title: bilik.title,
    host: { id: bilik.host_id, username: bilik.host_username },
    status: bilik.status,
    locked: Boolean(bilik.locked),
    created_at: bilik.created_at,
    ended_at: bilik.ended_at,
    participants: peserta,
    me: peserta.find((p) => p.user_id === viewerId) || null,
  };
}

/** Peserta aktif dalam bilik lain (satu bilik pada satu masa). */
async function bilikLainPeserta(db, userId, kecualiId, sekarang) {
  return db.prepare(`SELECT room_id FROM voice_participants
    WHERE user_id = ? AND room_id <> ? AND left_at IS NULL AND last_seen_at >= ?
    LIMIT 1`).bind(userId, kecualiId, sekarang - SUARA_LUSUH_MS).first();
}

/* ---------- Google ID token (fasa 2, bila GOOGLE_CLIENT_ID diisi) ---------- */

let googleKeys = null;

function dariB64url(teks) {
  const s = String(teks).replaceAll('-', '+').replaceAll('_', '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) b[i] = bin.charCodeAt(i);
  return b;
}

async function sahkanGoogle(credential, clientId) {
  const bahagian = String(credential || '').split('.');
  if (bahagian.length !== 3) throw new Error('Token Google tidak sah');
  const [h, p, s] = bahagian;
  const header = JSON.parse(new TextDecoder().decode(dariB64url(h)));
  const payload = JSON.parse(new TextDecoder().decode(dariB64url(p)));
  if (payload.aud !== clientId) throw new Error('Client ID tidak sepadan');
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(payload.iss)) throw new Error('Issuer tidak sah');
  if (!payload.exp || payload.exp * 1000 < Date.now()) throw new Error('Token Google luput');
  if (payload.email_verified !== true) throw new Error('E-mel Google belum disahkan');

  if (!googleKeys || googleKeys.exp < Date.now()) {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    const data = await res.json();
    googleKeys = { keys: data.keys, exp: Date.now() + 3600 * 1000 };
  }
  const jwk = googleKeys.keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('Kunci Google tidak ditemui');
  const key = await crypto.subtle.importKey('jwk', jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const sah = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, dariB64url(s), enc.encode(`${h}.${p}`));
  if (!sah) throw new Error('Tandatangan token Google tidak sah');
  return payload;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGINS.split(',').includes(origin);
    const headers = {
      // Jangan pulangkan "null": asal fail:// juga bernilai "null" dan akan
      // dianggap dibenarkan oleh pelayar. Tiada header = pelayar menolak.
      ...(allowed ? { 'Access-Control-Allow-Origin': origin } : {}),
      'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key, X-Guest-Id, Authorization',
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

    // Monitor Sistem: kandungan hanya dipulangkan jika sesi/admin sah di server.
    if (req.method === 'GET' && (path === '/monitor' || path === '/program-flow')) {
      const papan = await identify(req, env);
      const dibenarkan = papan.isAdmin || Boolean(papan.user);
      if (!dibenarkan) {
        return new Response('Akses ditolak. Log masuk sebagai staf/admin Papan KAFA.', {
          status: 401,
          headers: {
            ...headers,
            'content-type': 'text/plain; charset=utf-8',
            'cache-control': 'no-store'
          }
        });
      }
      const html = path === '/monitor'
        ? await htmlMonitor(papan.user, papan.isAdmin || papan.user?.role === 'admin')
        : htmlProgramFlow(papan.user, papan.isAdmin || papan.user?.role === 'admin');
      return new Response(html, {
        status: 200,
        headers: {
          ...headers,
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'x-frame-options': 'DENY',
          'referrer-policy': 'no-referrer'
        }
      });
    }

    const user = await identify(req, env);
    const db = env.DB;
    const run = (sql, ...args) => db.prepare(sql).bind(...args).run();
    const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;

    try {
      // Pengguna yang belum menetapkan kata laluan sendiri hanya boleh melihat papan,
      // menetapkan kata laluan dan log keluar. Ciri komuniti lain dikunci sehingga selesai.
      const perluTukar = Boolean(user.user?.must_set_password);
      const dibenarSemasaTukar = path === '/api/auth/me' || path === '/api/auth/config' ||
        path === '/api/auth/logout' || path === '/api/auth/password' ||
        path === '/api/auth/sessions' ||
        (req.method === 'GET' && path === '/api/board');
      if (perluTukar && !dibenarSemasaTukar) {
        return send({ error: 'Sila tetapkan kata laluan anda dahulu.', code: 'MUST_SET_PASSWORD' }, 403);
      }

      if (req.method === 'GET' && path === '/api/board') {
        const w = clean(url.searchParams.get('w'), 60);
        const g = clean(url.searchParams.get('g'), 60);
        const workspace = await db.prepare('SELECT * FROM workspaces WHERE id = ?').bind(w).first();
        const show = user.isAdmin ? '' : "AND x.status = 'approved'";
        const sections = await all('SELECT * FROM sections WHERE workspace_id = ? ORDER BY position, title', w);
        const posts = await all(`SELECT x.id, x.section_id, x.author_name, x.body, x.media_key, x.status, x.created_at,
            x.user_id, x.guest_id, x.edited_at
          FROM posts x JOIN sections s ON s.id = x.section_id
          WHERE s.workspace_id = ? AND x.deleted_at IS NULL ${show} ORDER BY x.created_at DESC LIMIT 200`, w);
        const comments = await all(`SELECT x.id, x.post_id, x.author_name, x.body, x.status, x.created_at,
            x.user_id, x.guest_id, x.edited_at
          FROM comments x JOIN posts p ON p.id = x.post_id JOIN sections s ON s.id = p.section_id
          WHERE s.workspace_id = ? AND x.deleted_at IS NULL ${show} ORDER BY x.created_at LIMIT 500`, w);
        const reaksiPos = await all(`SELECT 'post' AS target_type, r.target_id, r.emoji, COUNT(*) AS n,
            SUM(CASE WHEN r.guest_id = ? THEN 1 ELSE 0 END) AS mine
          FROM reactions r JOIN posts p ON p.id = r.target_id JOIN sections s ON s.id = p.section_id
          WHERE r.target_type = 'post' AND p.deleted_at IS NULL AND s.workspace_id = ?
          GROUP BY r.target_id, r.emoji`, g, w);
        const reaksiKomen = await all(`SELECT 'comment' AS target_type, r.target_id, r.emoji, COUNT(*) AS n,
            SUM(CASE WHEN r.guest_id = ? THEN 1 ELSE 0 END) AS mine
          FROM reactions r JOIN comments c ON c.id = r.target_id JOIN posts p ON p.id = c.post_id
          JOIN sections s ON s.id = p.section_id
          WHERE r.target_type = 'comment' AND c.deleted_at IS NULL AND s.workspace_id = ?
          GROUP BY r.target_id, r.emoji`, g, w);
        let checklistGroups = [];
        let checklistItems = [];
        try {
          checklistGroups = await all(`SELECT g.id, g.section_id, g.title, g.created_by, g.created_at
            FROM checklist_groups g JOIN sections s ON s.id = g.section_id
            WHERE s.workspace_id = ? AND g.deleted_at IS NULL
            ORDER BY g.created_at, g.id LIMIT 500`, w);
          checklistItems = await all(`SELECT i.id, i.group_id, i.parent_id, i.title, i.done, i.done_by,
              i.done_at, i.created_by, i.created_at
            FROM checklist_items i JOIN checklist_groups g ON g.id = i.group_id
            JOIN sections s ON s.id = g.section_id
            WHERE s.workspace_id = ? AND i.deleted_at IS NULL AND g.deleted_at IS NULL
            ORDER BY i.created_at, i.id LIMIT 1500`, w);
        } catch (e) {
          // Skema belum dimigrasi: papan asas tetap berfungsi.
          console.error('checklist:', e);
        }
        const petaKandungan = (row) => ({
          ...row,
          can_edit: milikPenulis(user, row, g),
          can_delete: milikPenulis(user, row, g) || user.isAdmin,
        });
        return send({
          workspace, sections,
          posts: posts.map((r) => {
            const { user_id, guest_id, ...p } = petaKandungan(r);
            return p;
          }),
          comments: comments.map((r) => {
            const { user_id, guest_id, ...k } = petaKandungan(r);
            return k;
          }),
          reactions: [...reaksiPos, ...reaksiKomen],
          checklist_groups: checklistGroups,
          checklist_items: checklistItems.map((r) => ({ ...r, done: Boolean(r.done) })),
          isAdmin: user.isAdmin,
        });
      }

      if (req.method === 'GET' && path === '/api/auth/me') {
        const sesi = await sesiDaripadaReq(req, env);
        if (!sesi) return send({ error: 'Tiada sesi' }, 401);
        return send({ user: sesi.user });
      }

      if (req.method === 'GET' && path === '/api/auth/sessions') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const rows = await all(`SELECT id, created_at, last_seen_at, expires_at, revoked_at, ended_reason
          FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`, user.user.id);
        const sekarang = Date.now();
        const sessions = rows.map((r) => ({
          created_at: r.created_at,
          last_seen_at: r.last_seen_at,
          expires_at: r.expires_at,
          revoked_at: r.revoked_at,
          ended_reason: r.ended_reason || null,
          status: statusSesi(r, sekarang),
          is_current: r.id === user.sesi?.sesiId,
        }));
        return send({ sessions, ringkasan: ringkasanSesi(sessions) });
      }

      if (req.method === 'GET' && path === '/api/auth/config') {
        return send({
          google_client_id: env.GOOGLE_CLIENT_ID || '',
          first_login_enabled: Boolean(rahsiaPertama(env)),
        });
      }

      if (req.method === 'GET' && path === '/api/admin/users') {
        if (!user.isAdmin) return send({ error: 'Admin sahaja' }, 401);
        const rows = await all(`SELECT id, username, name, role, active, created_at, password_updated_at,
            (password_hash IS NOT NULL) AS has_password
          FROM users ORDER BY created_at DESC LIMIT 300`);
        return send({
          users: rows.map((r) => ({
            id: r.id,
            username: r.username,
            name: r.name,
            role: r.role,
            active: Boolean(r.active),
            has_password: Boolean(r.has_password),
            password_updated_at: r.password_updated_at,
          })),
        });
      }

      if (req.method === 'GET' && path === '/api/admin/sessions') {
        if (!user.isAdmin) return send({ error: 'Admin sahaja' }, 401);
        const username = clean(url.searchParams.get('username'), 40).toLowerCase();
        const rows = await all(`SELECT s.id, s.created_at, s.last_seen_at, s.expires_at,
            s.revoked_at, s.ended_reason, u.username, u.name, u.role
          FROM sessions s JOIN users u ON u.id = s.user_id
          ${username ? 'WHERE u.username = ?' : ''}
          ORDER BY s.created_at DESC LIMIT 300`, ...(username ? [username] : []));
        const sekarang = Date.now();
        const sessions = rows.map((r) => ({
          username: r.username,
          name: r.name,
          role: r.role,
          created_at: r.created_at,
          last_seen_at: r.last_seen_at,
          expires_at: r.expires_at,
          revoked_at: r.revoked_at,
          ended_reason: r.ended_reason || null,
          status: statusSesi(r, sekarang),
        }));
        return send({ sessions, ringkasan: ringkasanSesi(sessions) });
      }

      /* ---------- Komuniti: senarai ahli, DM dan ruang peribadi ---------- */

      if (req.method === 'GET' && path === '/api/community/people') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const people = await all('SELECT id, username, role FROM users WHERE active = 1 ORDER BY username LIMIT 300');
        return send({ people, me: user.user.id });
      }

      if (req.method === 'GET' && path === '/api/dm/threads') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const me = user.user.id;
        const rows = await all(`SELECT dm.id, dm.sender_id, dm.recipient_id, dm.body, dm.media_mime, dm.created_at, dm.read_at,
            dm.deleted_at, su.username AS sender_username, ru.username AS recipient_username
          FROM direct_messages dm
          JOIN users su ON su.id = dm.sender_id
          JOIN users ru ON ru.id = dm.recipient_id
          WHERE dm.sender_id = ? OR dm.recipient_id = ?
          ORDER BY dm.created_at ASC LIMIT 1000`, me, me);
        const peta = new Map();
        for (const r of rows) {
          const lainId = r.sender_id === me ? r.recipient_id : r.sender_id;
          const lain = r.sender_id === me
            ? { id: r.recipient_id, username: r.recipient_username }
            : { id: r.sender_id, username: r.sender_username };
          let t = peta.get(lainId);
          if (!t) {
            t = { other: lain, last_body: '', last_at: 0, unread: 0 };
            peta.set(lainId, t);
          }
          t.other = lain;
          t.last_body = r.deleted_at
            ? 'Mesej dipadam'
            : (r.body ? String(r.body).slice(0, 90) : (r.media_mime ? '🎤 Voice note' : ''));
          t.last_at = r.created_at;
          if (r.recipient_id === me && !r.read_at) t.unread += 1;
        }
        const threads = [...peta.values()].sort((a, b) => b.last_at - a.last_at);
        return send({ threads });
      }

      if (req.method === 'GET' && path === '/api/dm') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const me = user.user.id;
        const ref = clean(url.searchParams.get('u'), 60).toLowerCase();
        if (!ref) return send({ error: 'Pengguna diperlukan' }, 400);
        const other = await db.prepare(`SELECT id, username, role FROM users
          WHERE active = 1 AND (id = ? OR username = ?)`).bind(ref, ref).first();
        if (!other) return send({ error: 'Pengguna tiada' }, 404);
        if (other.id === me) return send({ error: 'Anda tidak boleh menghantar mesej kepada diri sendiri' }, 400);
        const rows = await all(`SELECT id, sender_id, body, media_mime, media_durasi, created_at, edited_at, deleted_at
          FROM direct_messages
          WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
          ORDER BY created_at ASC LIMIT 500`, me, other.id, other.id, me);
        await run('UPDATE direct_messages SET read_at = ? WHERE recipient_id = ? AND sender_id = ? AND read_at IS NULL',
          Date.now(), me, other.id);
        return send({
          other,
          messages: rows.map((r) => {
            const mine = r.sender_id === me;
            const dipadam = Boolean(r.deleted_at);
            return {
              id: r.id,
              body: dipadam ? '' : r.body,
              created_at: r.created_at,
              mine,
              edited: Boolean(r.edited_at) && !dipadam,
              deleted: dipadam,
              has_media: !dipadam && Boolean(r.media_mime),
              media_mime: dipadam ? '' : (r.media_mime || ''),
              media_durasi: dipadam ? 0 : (Number(r.media_durasi) || 0),
              can_edit: mine && !dipadam && Boolean(r.body),
              can_delete: mine && !dipadam,
            };
          }),
        });
      }

      if (req.method === 'GET' && path === '/api/dm/media') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const dmId = clean(url.searchParams.get('id'), 60);
        const row = await db.prepare('SELECT sender_id, recipient_id, media_key, media_mime FROM direct_messages WHERE id = ? AND deleted_at IS NULL')
          .bind(dmId).first();
        if (!row || !row.media_key) return send({ error: 'Media tiada' }, 404);
        if (row.sender_id !== user.user.id && row.recipient_id !== user.user.id) {
          return send({ error: 'Tidak dibenarkan' }, 403);
        }
        const obj = await env.MEDIA.getWithMetadata(row.media_key, 'arrayBuffer');
        if (!obj.value) return send({ error: 'Media tiada' }, 404);
        return new Response(obj.value, {
          headers: {
            ...headers,
            'Content-Type': row.media_mime || obj.metadata?.mime || 'application/octet-stream',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }

      if (req.method === 'GET' && path === '/api/room') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const me = user.user.id;
        const ref = clean(url.searchParams.get('u'), 60).toLowerCase();
        let owner;
        if (!ref || ref === 'me' || ref === user.user.username.toLowerCase()) {
          owner = await db.prepare('SELECT id, username, role FROM users WHERE id = ? AND active = 1').bind(me).first();
        } else {
          owner = await db.prepare(`SELECT id, username, role FROM users
            WHERE active = 1 AND (id = ? OR username = ?)`).bind(ref, ref).first();
        }
        if (!owner) return send({ error: 'Ruang tidak ditemui' }, 404);
        const rows = await all(`SELECT rp.id, rp.owner_id, rp.author_id, rp.body, rp.created_at, rp.edited_at,
            rp.deleted_at, u.username AS author_username
          FROM room_posts rp JOIN users u ON u.id = rp.author_id
          WHERE rp.owner_id = ? ORDER BY rp.created_at ASC LIMIT 500`, owner.id);
        const posts = rows.map((r) => {
          const dipadam = Boolean(r.deleted_at);
          return {
            id: r.id,
            body: dipadam ? '' : r.body,
            created_at: r.created_at,
            author_username: r.author_username,
            edited: Boolean(r.edited_at) && !dipadam,
            deleted: dipadam,
            can_edit: !dipadam && r.author_id === me,
            can_delete: !dipadam && (user.isAdmin || r.author_id === me || r.owner_id === me),
          };
        });
        return send({ owner, posts });
      }

      if (req.method === 'GET' && path === '/api/call') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const ref = clean(url.searchParams.get('u'), 60).toLowerCase();
        if (!ref) return send({ error: 'Pengguna diperlukan' }, 400);
        const other = await penggunaAktif(db, ref);
        if (!other) return send({ error: 'Pengguna tiada' }, 404);
        const room = bilikDM(user.user.id, other.id);
        const row = await db.prepare(`SELECT c.status, c.caller_id, c.callee_id, c.created_at, c.updated_at,
            cu.username AS caller_username, du.username AS callee_username
          FROM calls c
          JOIN users cu ON cu.id = c.caller_id
          JOIN users du ON du.id = c.callee_id
          WHERE c.room = ?`).bind(room).first();
        if (!row) return send({ status: 'idle' });
        if (Date.now() - row.updated_at > PANGGILAN_LUPUT) {
          await run('DELETE FROM calls WHERE room = ?', room);
          return send({ status: 'idle' });
        }
        return send({
          status: row.status,
          from: row.caller_username,
          to: row.callee_username,
          caller: row.caller_id === user.user.id,
          at: row.created_at,
        });
      }

      /* ---------- Bilik suara berkumpulan: baca ---------- */

      if (req.method === 'GET' && path === '/api/voice/rooms') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const sekarang = Date.now();
        const lusuh = sekarang - SUARA_LUSUH_MS;
        const rows = await all(`SELECT r.id, r.title, r.host_id, r.locked, r.created_at,
            u.username AS host_username,
            (SELECT COUNT(*) FROM voice_participants p
              WHERE p.room_id = r.id AND p.left_at IS NULL AND p.last_seen_at >= ?
                AND p.role IN ('host','speaker')) AS speakers,
            (SELECT COUNT(*) FROM voice_participants p
              WHERE p.room_id = r.id AND p.left_at IS NULL AND p.last_seen_at >= ?
                AND p.role = 'listener') AS listeners
          FROM voice_rooms r JOIN users u ON u.id = r.host_id
          WHERE r.status = 'live' ORDER BY r.created_at DESC LIMIT 50`, lusuh, lusuh);
        return send({
          rooms: rows.map((r) => ({
            id: r.id,
            title: r.title,
            host: { id: r.host_id, username: r.host_username },
            locked: Boolean(r.locked),
            created_at: r.created_at,
            speakers: Number(r.speakers) || 0,
            listeners: Number(r.listeners) || 0,
          })),
        });
      }

      if (req.method === 'GET' && path === '/api/voice/room') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const roomId = clean(url.searchParams.get('id'), 60);
        if (!roomId) return send({ error: 'ID bilik diperlukan' }, 400);
        const sekarang = Date.now();
        await denyutPesertaSuara(db, roomId, user.user.id, sekarang);
        const bilik = await keadaanBilikSuara(db, roomId, user.user.id, sekarang);
        if (!bilik) return send({ error: 'Bilik tidak ditemui' }, 404);
        return send({ room: bilik });
      }

      if ((req.method !== 'POST' && path !== '/api/program/draft' && path !== '/api/program/status') || !allowed) return send({ error: 'Tidak dibenarkan' }, 403);

      if (path === '/api/auth/logout') {
        const sesi = await sesiDaripadaReq(req, env);
        if (sesi) {
          await run('UPDATE sessions SET revoked_at = ?, ended_reason = ? WHERE id = ? AND revoked_at IS NULL',
            Date.now(), 'logout', sesi.sesiId);
        }
        return send({ ok: true });
      }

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

      if (path === '/api/dm/audio') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const mime = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        const ext = AUDIO_MIME_EXT[mime];
        if (!ext) return send({ error: 'Jenis audio tidak disokong' }, 415);
        const buf = await req.arrayBuffer();
        if (!buf.byteLength) return send({ error: 'Audio kosong' }, 400);
        if (buf.byteLength > AUDIO_MAX) return send({ error: 'Audio terlalu besar (maks 2 MB)' }, 413);
        const now = new Date();
        const key = `media/dm/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
        await env.MEDIA.put(key, buf, { metadata: { mime, uploader: user.user.id } });
        return send({ key, mime });
      }

      const d = await req.json().catch(() => ({}));
      const id = crypto.randomUUID();

        /* ---------- Draf & terbitan program (guru / GPK) ---------- */
        if (req.method === 'GET' && path === '/api/program/status') {
          if (!user.isAdmin && !user.user) return send({ error: 'Log masuk diperlukan' }, 401);
          try {
            const gh = await fetch('https://api.github.com/repos/kafaiassyariffklgt-edu/website/actions/runs?per_page=5', {
              headers: { Authorization: 'Bearer ' + (env.GITHUB_TOKEN || ''), Accept: 'application/vnd.github+json', 'User-Agent': 'kafai-papan-worker' }
            });
            if (!gh.ok) return send({ error: 'GitHub tidak dapat dicapai (' + gh.status + ')' }, 502);
            const data = await gh.json();
            const run = ((data.workflow_runs || []).find((r) => r.name === 'Terbit Program') || null);
            return send({ run: run ? { status: run.status, conclusion: run.conclusion, html_url: run.html_url, created_at: run.created_at, id: run.id } : null });
          } catch {
            return send({ error: 'Gagal menyemak status Actions' }, 502);
          }
        }

        if (path === '/api/program/draft') {
          if (!user.isAdmin && !user.user) return send({ error: 'Log masuk diperlukan' }, 401);
          const siapa = user.user ? user.user.username : 'admin-key';
          if (req.method === 'GET') {
            const rows = await all('SELECT id, status, payload, nota, created_by, created_at, updated_at, reviewed_by, reviewed_at FROM program_drafts ORDER BY created_at DESC LIMIT 50');
            return send({ drafts: rows.map((r) => ({ ...r, payload: JSON.parse(r.payload || '[]') })) });
          }
          if (req.method === 'POST') {
            const p = Array.isArray(d.payload) ? d.payload : [];
            if (!p.length || p.length > 200) return send({ error: 'Senarai program kosong atau terlalu panjang' }, 400);
            const rows = p.map((x) => ({
              tarikh: clean(x.tarikh, 10), tajuk: clean(x.tajuk, 160),
              kategori: clean(x.kategori, 80), kumpulan: clean(x.kumpulan, 80),
              status: clean(x.status, 40) || 'disahkan', ringkas: clean(x.ringkas, 500),
              sumber: clean(x.sumber, 200) || 'Input staf (laporan/pengesahan).',
              slug: clean(x.slug, 100)
            })).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.tarikh) && x.tajuk);
            if (!rows.length) return send({ error: 'Tiada program sah. Tarikh (YYYY-MM-DD) dan tajuk wajib.' }, 400);
            const id = crypto.randomUUID(), now = Date.now();
            await run('INSERT INTO program_drafts (id, status, payload, nota, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?)',
              id, 'draf', JSON.stringify(rows), clean(d.nota, 300), siapa, now, now);
            return send({ ok: true, id, bilangan: rows.length });
          }
        }

        if (req.method === 'POST' && path === '/api/program/terbit') {
          if (!user.isAdmin && !user.user) return send({ error: 'Log masuk diperlukan' }, 401);
          const boleh = user.isAdmin || Boolean(user.user && user.user.role === 'admin');
          if (!boleh) return send({ error: 'Hanya GPK/admin boleh menerbitkan program' }, 403);
          const oleh = user.user ? user.user.username : 'admin-key';
          let payload = Array.isArray(d.payload) ? d.payload : null;
          let nota = clean(d.nota, 300);
          let draftId = clean(d.draft_id, 80);
          if (draftId) {
            const row = await db.prepare('SELECT * FROM program_drafts WHERE id = ?').bind(draftId).first();
            if (!row) return send({ error: 'Draf tiada' }, 404);
            if (!payload) payload = JSON.parse(row.payload || '[]');
            if (!nota) nota = row.nota || '';
          }
          if (!Array.isArray(payload) || !payload.length) return send({ error: 'Tiada program untuk diterbitkan' }, 400);
          const gh = await fetch('https://api.github.com/repos/kafaiassyariffklgt-edu/website/dispatches', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + (env.GITHUB_TOKEN || ''),
              Accept: 'application/vnd.github+json',
              'Content-Type': 'application/json',
              'User-Agent': 'kafai-papan-worker'
            },
            body: JSON.stringify({ event_type: 'terbit-program', client_payload: { payload, nota, oleh } })
          });
          if (!gh.ok) return send({ error: 'Gagal menghantar ke GitHub Actions (' + gh.status + ')' }, 502);
          if (draftId) await run("UPDATE program_drafts SET status = 'diterbitkan', reviewed_by = ?, reviewed_at = ? WHERE id = ?", oleh, Date.now(), draftId);
          return send({ ok: true, status: 202, mesej: 'GitHub Actions sedang menjana dan menerbitkan program.' });
        }

      if (path === '/api/auth/code') {
        const kenal = clean(d.identifier, 120).toLowerCase();
        const kod = clean(d.code, 24).toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!kenal || !kod) return send({ error: 'ID dan kod diperlukan' }, 400);
        const u = await db.prepare('SELECT * FROM users WHERE lower(email) = ? OR username = ?').bind(kenal, kenal).first();
        if (!u || !u.active) return send({ error: 'ID atau kod tidak sah' }, 401);
        const c = await db.prepare(`SELECT * FROM login_codes
          WHERE user_id = ? AND code_hash = ? AND used_at IS NULL AND expires_at > ?
          ORDER BY created_at DESC LIMIT 1`).bind(u.id, await hashHex(`${u.id}:${kod}`), Date.now()).first();
        if (!c) return send({ error: 'ID atau kod tidak sah' }, 401);
        await run('UPDATE login_codes SET used_at = ? WHERE id = ?', Date.now(), c.id);
        const token = tokenRaw();
        await run('INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES (?,?,?,?,?)',
          crypto.randomUUID(), u.id, await hashHex(token), Date.now(), Date.now() + SESI_HARI * 86400000);
        return send({
          token,
          user: {
            id: u.id, username: u.username, name: u.name, role: u.role,
            has_password: Boolean(u.password_hash), must_set_password: !u.password_hash,
          },
        });
      }

      if (path === '/api/auth/password-login') {
        const kenal = clean(d.identifier, 120).toLowerCase();
        const kata = String(d.password ?? '');
        if (!kenal || !kata) return send({ error: 'ID dan kata laluan diperlukan' }, 400);
        const u = await db.prepare('SELECT * FROM users WHERE lower(email) = ? OR username = ?').bind(kenal, kenal).first();
        if (!u || !u.active) return send({ error: 'ID atau kata laluan tidak sah' }, 401);
        if (kata.length > KATA_MAX) return send({ error: 'ID atau kata laluan tidak sah' }, 401);
        let sah = false;
        if (u.password_hash && u.password_salt) {
          const hash = await hashKataLaluan(kata, u.password_salt);
          sah = hash === u.password_hash;
        } else {
          // Akaun baharu / selepas reset: kata laluan pertama (default) daripada Worker secret.
          const pertama = rahsiaPertama(env);
          if (!pertama) {
            return send({ error: 'Akaun belum menetapkan kata laluan. Sila log masuk guna kod sekali guna daripada admin.' }, 401);
          }
          sah = await samaRahsia(kata, pertama);
        }
        if (!sah) return send({ error: 'ID atau kata laluan tidak sah' }, 401);
        const token = tokenRaw();
        await run('INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES (?,?,?,?,?)',
          crypto.randomUUID(), u.id, await hashHex(token), Date.now(), Date.now() + SESI_HARI * 86400000);
        return send({
          token,
          user: {
            id: u.id, username: u.username, name: u.name, role: u.role,
            has_password: Boolean(u.password_hash), must_set_password: !u.password_hash,
          },
        });
      }

      if (path === '/api/auth/password') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const kata = String(d.password ?? '');
        if (kata.length < KATA_MIN) return send({ error: 'Kata laluan mesti sekurang-kurangnya 8 aksara' }, 400);
        if (kata.length > KATA_MAX) return send({ error: 'Kata laluan terlalu panjang (maks 128 aksara)' }, 400);
        const salt = tokenRaw(16);
        const hash = await hashKataLaluan(kata, salt);
        const now = Date.now();
        await run('UPDATE users SET password_hash = ?, password_salt = ?, password_updated_at = ? WHERE id = ?',
          hash, salt, now, user.user.id);
        await run('UPDATE login_codes SET used_at = ? WHERE user_id = ? AND used_at IS NULL', now, user.user.id);
        return send({ ok: true, has_password: true, must_set_password: false });
      }

      if (path === '/api/auth/google') {
        if (!env.GOOGLE_CLIENT_ID) return send({ error: 'Login Google belum dikonfigurasi' }, 400);
        if (!d.credential) return send({ error: 'Token Google tiada' }, 400);
        let payload;
        try {
          payload = await sahkanGoogle(d.credential, env.GOOGLE_CLIENT_ID);
        } catch (e) {
          console.error(e);
          return send({ error: e.message || 'Token Google tidak sah' }, 401);
        }
        if (!payload.sub) return send({ error: 'Token Google tidak sah' }, 401);
        const email = String(payload.email || '').toLowerCase();
        if (!email) return send({ error: 'E-mel Google tiada' }, 400);
        let u = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
        if (!u) {
          const asas = email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(0, 28) || 'guru';
          let username = asas;
          for (let n = 2; await db.prepare('SELECT id FROM users WHERE username = ?').bind(username).first(); n += 1) {
            username = `${asas}-${n}`;
          }
          const emailAdmin = String(env.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
          const role = emailAdmin.includes(email) ? 'admin' : 'guru';
          u = { id: crypto.randomUUID(), username, name: payload.name || username, role };
          await run('INSERT INTO users (id, email, username, name, role, active, created_at) VALUES (?,?,?,?,?,1,?)',
            u.id, email, username, u.name, role, Date.now());
        } else if (!u.active) {
          return send({ error: 'Akaun tidak aktif' }, 403);
        }
        const token = tokenRaw();
        await run('INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES (?,?,?,?,?)',
          crypto.randomUUID(), u.id, await hashHex(token), Date.now(), Date.now() + SESI_HARI * 86400000);
        return send({
          token,
          user: {
            id: u.id, username: u.username, name: u.name, role: u.role,
            has_password: Boolean(u.password_hash), must_set_password: !u.password_hash,
          },
        });
      }

      if (path === '/api/call/token') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        if (!livekitSedia(env)) return send({ error: 'Panggilan suara belum dikonfigurasi' }, 503);
        const ref = clean(d.to, 60).toLowerCase();
        if (!ref) return send({ error: 'Pengguna diperlukan' }, 400);
        const other = await penggunaAktif(db, ref);
        if (!other) return send({ error: 'Pengguna tiada' }, 404);
        if (other.id === user.user.id) return send({ error: 'Anda tidak boleh memanggil diri sendiri' }, 400);
        const room = bilikDM(user.user.id, other.id);
        const token = await tokenLiveKit(env, user.user, room);
        return send({ url: env.LIVEKIT_URL, room, token, other: { id: other.id, username: other.username } });
      }

      if (path === '/api/call') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const ref = clean(d.to, 60).toLowerCase();
        const action = String(d.action || '');
        if (!ref) return send({ error: 'Pengguna diperlukan' }, 400);
        const other = await penggunaAktif(db, ref);
        if (!other) return send({ error: 'Pengguna tiada' }, 404);
        if (other.id === user.user.id) return send({ error: 'Anda tidak boleh memanggil diri sendiri' }, 400);
        const me = user.user.id;
        const room = bilikDM(me, other.id);
        const sekarang = Date.now();
        if (action === 'ring') {
          await run(`INSERT INTO calls (room, caller_id, callee_id, status, created_at, updated_at)
            VALUES (?,?,?,?,?,?)
            ON CONFLICT(room) DO UPDATE SET caller_id = excluded.caller_id, callee_id = excluded.callee_id,
              status = 'ringing', created_at = excluded.created_at, updated_at = excluded.updated_at`,
            room, me, other.id, 'ringing', sekarang, sekarang);
          return send({ ok: true, status: 'ringing', room });
        }
        if (!['accept', 'reject', 'end'].includes(action)) return send({ error: 'Tindakan tidak sah' }, 400);
        const row = await db.prepare('SELECT caller_id, callee_id, status FROM calls WHERE room = ?').bind(room).first();
        if (!row) return send({ ok: true, status: 'idle' });
        if (row.caller_id !== me && row.callee_id !== me) return send({ error: 'Tidak dibenarkan' }, 403);
        if (action === 'accept' && row.callee_id !== me) return send({ error: 'Hanya penerima boleh menerima' }, 403);
        const status = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'ended';
        await run('UPDATE calls SET status = ?, updated_at = ? WHERE room = ?', status, sekarang, room);
        return send({ ok: true, status });
      }

      /* ---------- Bilik suara berkumpulan: tindakan ---------- */

      if (path === '/api/voice/room') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        if (!livekitSedia(env)) return send({ error: 'Bilik suara belum dikonfigurasi' }, 503);
        const tajuk = clean(d.title, SUARA_TAJUK_MAKS);
        if (!tajuk) return send({ error: 'Tajuk bilik diperlukan' }, 400);
        const sekarang = Date.now();
        const lain = await db.prepare(`SELECT room_id FROM voice_participants
          WHERE user_id = ? AND left_at IS NULL AND last_seen_at >= ? LIMIT 1`)
          .bind(user.user.id, sekarang - SUARA_LUSUH_MS).first();
        if (lain) {
          return send({ error: 'Anda sudah berada dalam bilik suara lain. Keluar dahulu.', code: 'SUDAH_DALAM_BILIK', room_id: lain.room_id }, 409);
        }
        const roomId = crypto.randomUUID();
        await run(`INSERT INTO voice_rooms (id, title, host_id, status, locked, created_at)
          VALUES (?,?,?,?,0,?)`, roomId, tajuk, user.user.id, 'live', sekarang);
        await run(`INSERT INTO voice_participants
          (id, room_id, user_id, role, hand_raised, muted, joined_at, last_seen_at)
          VALUES (?,?,?,?,0,0,?,?)`, crypto.randomUUID(), roomId, user.user.id, 'host', sekarang, sekarang);
        return send({ room: await keadaanBilikSuara(db, roomId, user.user.id, sekarang) });
      }

      if (path === '/api/voice/join') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        if (!livekitSedia(env)) return send({ error: 'Bilik suara belum dikonfigurasi' }, 503);
        const roomId = clean(d.room_id, 60);
        if (!roomId) return send({ error: 'ID bilik diperlukan' }, 400);
        const bilik = await bilikSuara(db, roomId);
        if (!bilik) return send({ error: 'Bilik tidak ditemui' }, 404);
        if (bilik.status !== 'live') return send({ error: 'Bilik suara telah tamat' }, 410);
        const sekarang = Date.now();
        const sedia = await pesertaSuaraAktif(db, roomId, user.user.id, sekarang);
        if (sedia) {
          await run('UPDATE voice_participants SET last_seen_at = ? WHERE id = ?', sekarang, sedia.id);
          return send({ room: await keadaanBilikSuara(db, roomId, user.user.id, sekarang) });
        }
        if (bilik.locked && bilik.host_id !== user.user.id) {
          return send({ error: 'Bilik suara dikunci oleh hos' }, 403);
        }
        const lain = await bilikLainPeserta(db, user.user.id, roomId, sekarang);
        if (lain) {
          return send({ error: 'Anda sudah berada dalam bilik suara lain. Keluar dahulu.', code: 'SUDAH_DALAM_BILIK', room_id: lain.room_id }, 409);
        }
        const { n } = await db.prepare(`SELECT COUNT(*) AS n FROM voice_participants
          WHERE room_id = ? AND left_at IS NULL AND last_seen_at >= ?`)
          .bind(roomId, sekarang - SUARA_LUSUH_MS).first();
        if (Number(n) >= SUARA_MAKS_PESERTA) return send({ error: 'Bilik suara penuh' }, 429);
        const peranan = bilik.host_id === user.user.id ? 'host' : 'listener';
        await run(`INSERT INTO voice_participants
          (id, room_id, user_id, role, hand_raised, muted, joined_at, last_seen_at)
          VALUES (?,?,?,?,0,0,?,?)
          ON CONFLICT(room_id, user_id) DO UPDATE SET role = excluded.role,
            hand_raised = 0, muted = 0, joined_at = excluded.joined_at,
            last_seen_at = excluded.last_seen_at, left_at = NULL`,
          crypto.randomUUID(), roomId, user.user.id, peranan, sekarang, sekarang);
        return send({ room: await keadaanBilikSuara(db, roomId, user.user.id, sekarang) });
      }

      if (path === '/api/voice/leave') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const roomId = clean(d.room_id, 60);
        if (!roomId) return send({ error: 'ID bilik diperlukan' }, 400);
        const bilik = await bilikSuara(db, roomId);
        const sekarang = Date.now();
        await run('UPDATE voice_participants SET left_at = ? WHERE room_id = ? AND user_id = ? AND left_at IS NULL',
          sekarang, roomId, user.user.id);
        let tamat = false;
        if (bilik && bilik.host_id === user.user.id && bilik.status === 'live') {
          await run("UPDATE voice_rooms SET status = 'ended', ended_at = ? WHERE id = ?", sekarang, roomId);
          await run('UPDATE voice_participants SET left_at = ? WHERE room_id = ? AND left_at IS NULL', sekarang, roomId);
          tamat = true;
        }
        return send({ ok: true, ended: tamat });
      }

      if (path === '/api/voice/hand') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const roomId = clean(d.room_id, 60);
        const sekarang = Date.now();
        const p = roomId ? await pesertaSuaraAktif(db, roomId, user.user.id, sekarang) : null;
        if (!p) return send({ error: 'Anda bukan peserta bilik ini' }, 403);
        const naik = d.raised ? 1 : 0;
        await run('UPDATE voice_participants SET hand_raised = ?, last_seen_at = ? WHERE id = ?', naik, sekarang, p.id);
        return send({ ok: true, hand_raised: Boolean(naik) });
      }

      if (path === '/api/voice/role') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const roomId = clean(d.room_id, 60);
        const targetId = clean(d.user_id, 60);
        const role = d.role === 'speaker' ? 'speaker' : d.role === 'listener' ? 'listener' : '';
        if (!roomId || !targetId || !role) return send({ error: 'Maklumat tidak lengkap' }, 400);
        const bilik = await bilikSuara(db, roomId);
        if (!bilik) return send({ error: 'Bilik tidak ditemui' }, 404);
        if (bilik.host_id !== user.user.id) return send({ error: 'Hanya hos boleh mengubah peranan' }, 403);
        if (targetId === bilik.host_id) return send({ error: 'Peranan hos tidak boleh diubah' }, 400);
        const sekarang = Date.now();
        const target = await pesertaSuaraAktif(db, roomId, targetId, sekarang);
        if (!target) return send({ error: 'Peserta tidak ditemui' }, 404);
        await run('UPDATE voice_participants SET role = ?, hand_raised = 0, muted = ? WHERE id = ?',
          role, role === 'speaker' ? target.muted : 0, target.id);
        return send({ ok: true, role });
      }

      if (path === '/api/voice/mute') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const roomId = clean(d.room_id, 60);
        const targetId = clean(d.user_id, 60) || user.user.id;
        if (!roomId) return send({ error: 'ID bilik diperlukan' }, 400);
        const bilik = await bilikSuara(db, roomId);
        if (!bilik) return send({ error: 'Bilik tidak ditemui' }, 404);
        const isHost = bilik.host_id === user.user.id;
        if (!isHost && targetId !== user.user.id) return send({ error: 'Tidak dibenarkan' }, 403);
        const sekarang = Date.now();
        const target = await pesertaSuaraAktif(db, roomId, targetId, sekarang);
        if (!target) return send({ error: 'Peserta tidak ditemui' }, 404);
        const muted = d.muted ? 1 : 0;
        await run('UPDATE voice_participants SET muted = ? WHERE id = ?', muted, target.id);
        return send({ ok: true, muted: Boolean(muted) });
      }

      if (path === '/api/voice/remove') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const roomId = clean(d.room_id, 60);
        const targetId = clean(d.user_id, 60);
        if (!roomId || !targetId) return send({ error: 'Maklumat tidak lengkap' }, 400);
        const bilik = await bilikSuara(db, roomId);
        if (!bilik) return send({ error: 'Bilik tidak ditemui' }, 404);
        if (bilik.host_id !== user.user.id) return send({ error: 'Hanya hos boleh mengeluarkan peserta' }, 403);
        if (targetId === bilik.host_id) return send({ error: 'Hos tidak boleh dikeluarkan' }, 400);
        const sekarang = Date.now();
        const target = await pesertaSuaraAktif(db, roomId, targetId, sekarang);
        if (!target) return send({ error: 'Peserta tidak ditemui' }, 404);
        await run('UPDATE voice_participants SET left_at = ? WHERE id = ?', sekarang, target.id);
        return send({ ok: true });
      }

      if (path === '/api/voice/lock') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const roomId = clean(d.room_id, 60);
        if (!roomId) return send({ error: 'ID bilik diperlukan' }, 400);
        const bilik = await bilikSuara(db, roomId);
        if (!bilik) return send({ error: 'Bilik tidak ditemui' }, 404);
        if (bilik.host_id !== user.user.id) return send({ error: 'Hanya hos boleh mengunci bilik' }, 403);
        const locked = d.locked ? 1 : 0;
        await run('UPDATE voice_rooms SET locked = ? WHERE id = ?', locked, roomId);
        return send({ ok: true, locked: Boolean(locked) });
      }

      if (path === '/api/voice/end') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const roomId = clean(d.room_id, 60);
        if (!roomId) return send({ error: 'ID bilik diperlukan' }, 400);
        const bilik = await bilikSuara(db, roomId);
        if (!bilik) return send({ error: 'Bilik tidak ditemui' }, 404);
        if (bilik.host_id !== user.user.id) return send({ error: 'Hanya hos boleh menamatkan bilik' }, 403);
        const sekarang = Date.now();
        await run("UPDATE voice_rooms SET status = 'ended', ended_at = ? WHERE id = ? AND status = 'live'", sekarang, roomId);
        await run('UPDATE voice_participants SET left_at = ? WHERE room_id = ? AND left_at IS NULL', sekarang, roomId);
        return send({ ok: true });
      }

      if (path === '/api/voice/token') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        if (!livekitSedia(env)) return send({ error: 'Bilik suara belum dikonfigurasi' }, 503);
        const roomId = clean(d.room_id, 60);
        if (!roomId) return send({ error: 'ID bilik diperlukan' }, 400);
        const bilik = await bilikSuara(db, roomId);
        if (!bilik || bilik.status !== 'live') return send({ error: 'Bilik suara tidak aktif' }, 403);
        const sekarang = Date.now();
        const p = await pesertaSuaraAktif(db, roomId, user.user.id, sekarang);
        if (!p) return send({ error: 'Anda bukan peserta bilik ini' }, 403);
        await run('UPDATE voice_participants SET last_seen_at = ? WHERE id = ?', sekarang, p.id);
        // Hos/speaker boleh terbit; pendengar hanya subscribe. Mute hos ialah
        // kawalan sosial di klien kerana grant LiveKit tidak boleh diubah
        // selepas peserta bersambung.
        const bolehTerbit = p.role === 'host' || p.role === 'speaker';
        const token = await tokenLiveKit(env, user.user, namaBilikSuara(bilik.id), { canPublish: bolehTerbit });
        return send({
          url: env.LIVEKIT_URL,
          room: namaBilikSuara(bilik.id),
          token,
          role: p.role,
          muted: Boolean(p.muted),
        });
      }

      if (path === '/api/dm/edit' || path === '/api/dm/delete') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const dmId = clean(d.id, 60);
        if (!dmId) return send({ error: 'ID diperlukan' }, 400);
        const row = await db.prepare('SELECT id, sender_id, media_key, deleted_at FROM direct_messages WHERE id = ?')
          .bind(dmId).first();
        if (!row || row.deleted_at) return send({ error: 'Mesej tiada' }, 404);
        // Hanya penghantar boleh edit/padam. Penerima dan admin lain tidak.
        if (row.sender_id !== user.user.id) return send({ error: 'Tidak dibenarkan' }, 403);
        if (path === '/api/dm/edit') {
          const body = clean(d.body, 2000);
          if (!body) return send({ error: 'Mesej diperlukan' }, 400);
          const now = Date.now();
          await run('UPDATE direct_messages SET body = ?, edited_at = ? WHERE id = ?', body, now, dmId);
          return send({ ok: true, edited_at: now });
        }
        if (row.media_key) await env.MEDIA.delete(row.media_key);
        await run(`UPDATE direct_messages SET body = '', media_key = NULL, media_mime = NULL,
          media_durasi = NULL, deleted_at = ?, deleted_by = ? WHERE id = ?`,
          Date.now(), user.user.id, dmId);
        return send({ ok: true });
      }

      if (path === '/api/dm') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const me = user.user.id;
        const ref = clean(d.to, 60).toLowerCase();
        const body = clean(d.body, 2000);
        const mediaKey = clean(d.media_key, 200);
        if (!ref || (!body && !mediaKey)) return send({ error: 'Mesej tidak lengkap' }, 400);
        const other = await db.prepare(`SELECT id, username FROM users
          WHERE active = 1 AND (id = ? OR username = ?)`).bind(ref, ref).first();
        if (!other) return send({ error: 'Pengguna tiada' }, 404);
        if (other.id === me) return send({ error: 'Anda tidak boleh menghantar mesej kepada diri sendiri' }, 400);

        let mediaMime = '';
        let mediaDurasi = 0;
        if (mediaKey) {
          if (!DM_AUDIO_KEY.test(mediaKey)) return send({ error: 'Media tidak sah' }, 400);
          const obj = await env.MEDIA.getWithMetadata(mediaKey, 'arrayBuffer');
          if (!obj.value || obj.metadata?.uploader !== me) return send({ error: 'Media tidak ditemui' }, 404);
          mediaMime = String(obj.metadata?.mime || '');
          if (!Object.hasOwn(AUDIO_MIME_EXT, mediaMime)) return send({ error: 'Jenis audio tidak disokong' }, 415);
          mediaDurasi = Math.min(120, Math.max(0, Math.round(Number(d.media_durasi) || 0)));
        }

        const now = Date.now();
        await run(`INSERT INTO direct_messages
          (id, sender_id, recipient_id, body, media_key, media_mime, media_durasi, created_at)
          VALUES (?,?,?,?,?,?,?,?)`,
          id, me, other.id, body, mediaKey || null, mediaMime || null, mediaDurasi, now);
        return send({ id, created_at: now, has_media: Boolean(mediaKey) });
      }

      if (path === '/api/room') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const me = user.user.id;
        const ref = clean(d.owner, 60).toLowerCase();
        const body = clean(d.body, 2000);
        if (!ref || !body) return send({ error: 'Mesej tidak lengkap' }, 400);
        let owner;
        if (ref === 'me' || ref === user.user.username.toLowerCase()) {
          owner = await db.prepare('SELECT id FROM users WHERE id = ? AND active = 1').bind(me).first();
        } else {
          owner = await db.prepare(`SELECT id FROM users
            WHERE active = 1 AND (id = ? OR username = ?)`).bind(ref, ref).first();
        }
        if (!owner) return send({ error: 'Ruang tidak ditemui' }, 404);
        const now = Date.now();
        await run('INSERT INTO room_posts (id, owner_id, author_id, body, created_at) VALUES (?,?,?,?,?)',
          id, owner.id, me, body, now);
        return send({ id, created_at: now });
      }

      if (path === '/api/room/edit') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const postId = clean(d.id, 60);
        const body = clean(d.body, 2000);
        if (!postId || !body) return send({ error: 'Mesej diperlukan' }, 400);
        const row = await db.prepare('SELECT id, author_id, deleted_at FROM room_posts WHERE id = ?').bind(postId).first();
        if (!row || row.deleted_at) return send({ error: 'Mesej tiada' }, 404);
        if (row.author_id !== user.user.id) return send({ error: 'Tidak dibenarkan' }, 403);
        const now = Date.now();
        await run('UPDATE room_posts SET body = ?, edited_at = ? WHERE id = ?', body, now, postId);
        return send({ ok: true, edited_at: now });
      }

      if (path === '/api/room/delete') {
        if (!user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const postId = clean(d.id, 60);
        const row = await db.prepare('SELECT id, owner_id, author_id, deleted_at FROM room_posts WHERE id = ?').bind(postId).first();
        if (!row || row.deleted_at) return send({ error: 'Mesej tiada' }, 404);
        if (!(user.isAdmin || row.owner_id === user.user.id || row.author_id === user.user.id)) {
          return send({ error: 'Tidak dibenarkan' }, 403);
        }
        await run("UPDATE room_posts SET body = '', deleted_at = ?, deleted_by = ? WHERE id = ?",
          Date.now(), user.user.id, postId);
        return send({ ok: true });
      }

      if (path === '/api/react') {
        const targetType = d.target_type === 'comment' ? 'comment' : 'post';
        const targetId = clean(d.target_id, 60);
        const guest = clean(d.guest_id, 60);
        const emoji = String(d.emoji || '');
        if (!EMOJI.has(emoji) || !guest || !targetId) return send({ error: 'Reaksi tidak sah' }, 400);
        const table = targetType === 'post' ? 'posts' : 'comments';
        const target = await db.prepare(`SELECT id FROM ${table} WHERE id = ? AND deleted_at IS NULL`).bind(targetId).first();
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
        const nama = user.user ? user.user.username : clean(d.name, 40);
        const userId = user.user ? user.user.id : null;
        const body = clean(d.body, 2000), guest = clean(d.guest_id, 60);
        const mediaKey = isPost ? clean(d.media_key, 120) : '';
        const parent = await db.prepare(`SELECT id FROM ${parentTable} WHERE id = ? ${isPost ? '' : 'AND deleted_at IS NULL'}`)
          .bind(clean(d[column], 60)).first();
        if (!nama || !body || !guest || !parent) return send({ error: 'Maklumat tidak lengkap' }, 400);
        if (mediaKey && !MEDIA_KEY.test(mediaKey)) return send({ error: 'Gambar tidak sah' }, 400);
        if (!user.user && !user.isAdmin && RESERVED.test(nama)) return send({ error: 'Nama itu dikhaskan' }, 400);
        const [{ n }] = await all(`SELECT COUNT(*) AS n FROM ${table} WHERE status = 'pending'`);
        if (n >= 200) return send({ error: 'Terlalu banyak menunggu kelulusan' }, 429);
        if (isPost) {
          await run(`INSERT INTO posts (id, section_id, author_name, guest_id, user_id, body, media_key, status, created_at)
            VALUES (?,?,?,?,?,?,?,?,?)`,
            id, parent.id, nama, guest, userId, body, mediaKey || null, user.isAdmin ? 'approved' : 'pending', Date.now());
        } else {
          await run(`INSERT INTO comments (id, post_id, author_name, guest_id, user_id, body, status, created_at)
            VALUES (?,?,?,?,?,?,?,?)`,
            id, parent.id, nama, guest, userId, body, user.isAdmin ? 'approved' : 'pending', Date.now());
        }
        return send({ id });
      }

      if (path === '/api/post/edit' || path === '/api/comment/edit' ||
          path === '/api/post/delete' || path === '/api/comment/delete') {
        const isPost = path.startsWith('/api/post');
        const table = isPost ? 'posts' : 'comments';
        const edit = path.endsWith('/edit');
        const kandunganId = clean(d.id, 60);
        if (!kandunganId) return send({ error: 'ID diperlukan' }, 400);
        const row = await db.prepare(`SELECT id, user_id, guest_id, deleted_at FROM ${table} WHERE id = ?`)
          .bind(kandunganId).first();
        if (!row || row.deleted_at) return send({ error: 'Mesej tiada' }, 404);
        const pemilik = milikPenulis(user, row, clean(d.guest_id, 60));
        if (edit) {
          const body = clean(d.body, 2000);
          if (!body) return send({ error: 'Mesej diperlukan' }, 400);
          if (!pemilik) return send({ error: 'Tidak dibenarkan' }, 403);
          const now = Date.now();
          await run(`UPDATE ${table} SET body = ?, edited_at = ? WHERE id = ?`, body, now, kandunganId);
          return send({ ok: true, edited_at: now });
        }
        if (!(pemilik || user.isAdmin)) return send({ error: 'Tidak dibenarkan' }, 403);
        const ok = isPost
          ? await padamPost(db, env, kandunganId, idPelaku(user))
          : await padamKomen(db, kandunganId, idPelaku(user));
        if (!ok) return send({ error: 'Mesej tiada' }, 404);
        return send({ ok: true });
      }

      /* ---------- Senarai semak persediaan (staf disahkan / admin) ---------- */

      if (path.startsWith('/api/checklist/')) {
        if (!user.isAdmin && !user.user) return send({ error: 'Log masuk diperlukan' }, 401);
        const namaPelaku = user.user ? user.user.username : 'admin';
        const bolehPadamSemak = (baris) =>
          user.isAdmin || (user.user && baris.created_by === user.user.username);

        if (path === '/api/checklist/group') {
          const sectionId = clean(d.section_id, 60);
          const title = clean(d.title, 120);
          if (!sectionId || !title) return send({ error: 'Saluran dan tajuk seksyen diperlukan' }, 400);
          const section = await db.prepare('SELECT id FROM sections WHERE id = ?').bind(sectionId).first();
          if (!section) return send({ error: 'Saluran tiada' }, 404);
          const { n } = await db.prepare('SELECT COUNT(*) AS n FROM checklist_groups WHERE section_id = ? AND deleted_at IS NULL')
            .bind(sectionId).first();
          if (Number(n) >= 100) return send({ error: 'Terlalu banyak seksyen senarai semak' }, 400);
          await run('INSERT INTO checklist_groups (id, section_id, title, created_by, created_at) VALUES (?,?,?,?,?)',
            id, sectionId, title, namaPelaku, Date.now());
          return send({ ok: true, id });
        }

        if (path === '/api/checklist/group/rename') {
          const groupId = clean(d.id, 60);
          const title = clean(d.title, 120);
          if (!groupId || !title) return send({ error: 'Tajuk seksyen diperlukan' }, 400);
          const group = await db.prepare('SELECT id, created_by FROM checklist_groups WHERE id = ? AND deleted_at IS NULL')
            .bind(groupId).first();
          if (!group) return send({ error: 'Seksyen tiada' }, 404);
          if (!bolehPadamSemak(group)) return send({ error: 'Tidak dibenarkan' }, 403);
          await run('UPDATE checklist_groups SET title = ? WHERE id = ?', title, groupId);
          return send({ ok: true });
        }

        if (path === '/api/checklist/group/delete') {
          const groupId = clean(d.id, 60);
          const group = await db.prepare('SELECT id, created_by FROM checklist_groups WHERE id = ? AND deleted_at IS NULL')
            .bind(groupId).first();
          if (!group) return send({ error: 'Seksyen tiada' }, 404);
          if (!bolehPadamSemak(group)) return send({ error: 'Tidak dibenarkan' }, 403);
          const now = Date.now();
          await run('UPDATE checklist_items SET deleted_at = ? WHERE group_id = ? AND deleted_at IS NULL', now, groupId);
          await run('UPDATE checklist_groups SET deleted_at = ? WHERE id = ?', now, groupId);
          return send({ ok: true });
        }

        if (path === '/api/checklist/item') {
          const groupId = clean(d.group_id, 60);
          const parentId = clean(d.parent_id, 60) || null;
          const title = clean(d.title, 200);
          if (!groupId || !title) return send({ error: 'Seksyen dan teks item diperlukan' }, 400);
          const group = await db.prepare(`SELECT g.id FROM checklist_groups g
            JOIN sections s ON s.id = g.section_id
            WHERE g.id = ? AND g.deleted_at IS NULL`).bind(groupId).first();
          if (!group) return send({ error: 'Seksyen tiada' }, 404);
          if (parentId) {
            const parent = await db.prepare(`SELECT id, group_id, parent_id FROM checklist_items
              WHERE id = ? AND deleted_at IS NULL`).bind(parentId).first();
            if (!parent || parent.group_id !== groupId || parent.parent_id) {
              return send({ error: 'Sub-item mesti di bawah item utama dalam seksyen yang sama' }, 400);
            }
          }
          const { n } = await db.prepare('SELECT COUNT(*) AS n FROM checklist_items WHERE group_id = ? AND deleted_at IS NULL')
            .bind(groupId).first();
          if (Number(n) >= 300) return send({ error: 'Senarai semak terlalu panjang' }, 400);
          const newId = crypto.randomUUID();
          await run(`INSERT INTO checklist_items
            (id, group_id, parent_id, title, created_by, created_at) VALUES (?,?,?,?,?,?)`,
          newId, groupId, parentId, title, namaPelaku, Date.now());
          return send({ ok: true, id: newId });
        }

        if (path === '/api/checklist/item/toggle') {
          const itemId = clean(d.id, 60);
          if (!itemId) return send({ error: 'ID item diperlukan' }, 400);
          const item = await db.prepare(`SELECT i.id FROM checklist_items i
            JOIN checklist_groups g ON g.id = i.group_id
            WHERE i.id = ? AND i.deleted_at IS NULL AND g.deleted_at IS NULL`).bind(itemId).first();
          if (!item) return send({ error: 'Item tiada' }, 404);
          const done = d.done === true || d.done === 1 || d.done === 'true' ? 1 : 0;
          const now = done ? Date.now() : null;
          await run('UPDATE checklist_items SET done = ?, done_by = ?, done_at = ? WHERE id = ?',
            done, done ? namaPelaku : null, now, itemId);
          return send({ ok: true, id: itemId, done: Boolean(done), done_by: done ? namaPelaku : null, done_at: now });
        }

        if (path === '/api/checklist/item/delete') {
          const itemId = clean(d.id, 60);
          const item = await db.prepare(`SELECT i.id, i.group_id, i.created_by FROM checklist_items i
            JOIN checklist_groups g ON g.id = i.group_id
            WHERE i.id = ? AND i.deleted_at IS NULL AND g.deleted_at IS NULL`).bind(itemId).first();
          if (!item) return send({ error: 'Item tiada' }, 404);
          if (!bolehPadamSemak(item)) return send({ error: 'Tidak dibenarkan' }, 403);
          const now = Date.now();
          await run('UPDATE checklist_items SET deleted_at = ? WHERE group_id = ? AND parent_id = ? AND deleted_at IS NULL',
            now, item.group_id, itemId);
          await run('UPDATE checklist_items SET deleted_at = ? WHERE id = ?', now, itemId);
          return send({ ok: true });
        }
      }

      if (!user.isAdmin) return send({ error: 'Admin sahaja' }, 401);
      if (path === '/api/admin/workspace') {
        await run('INSERT OR IGNORE INTO workspaces (id, title) VALUES (?,?)', clean(d.id, 60), clean(d.title, 80));
      } else if (path === '/api/admin/section') {
        await run('INSERT INTO sections (id, workspace_id, title) VALUES (?,?,?)', id, clean(d.workspace_id, 60), clean(d.title, 80));
        return send({ ok: true, id });
      } else if (path === '/api/admin/section/rename') {
        const secId = clean(d.id, 60);
        const title = clean(d.title, 80);
        if (!secId || !title) return send({ error: 'Nama saluran diperlukan' }, 400);
        const hasil = await run('UPDATE sections SET title = ? WHERE id = ?', title, secId);
        if (!hasil.meta.changes) return send({ error: 'Saluran tiada' }, 404);
      } else if (path === '/api/admin/section/delete') {
        const secId = clean(d.id, 60);
        const sec = await db.prepare('SELECT id FROM sections WHERE id = ?').bind(secId).first();
        if (!sec) return send({ error: 'Saluran tiada' }, 404);
        const posts = await all('SELECT id, media_key FROM posts WHERE section_id = ?', secId);
        for (const p of posts) {
          const komen = await all('SELECT id FROM comments WHERE post_id = ?', p.id);
          for (const k of komen) await run("DELETE FROM reactions WHERE target_type = 'comment' AND target_id = ?", k.id);
          await run("DELETE FROM reactions WHERE target_type = 'post' AND target_id = ?", p.id);
          if (p.media_key) await env.MEDIA.delete(p.media_key);
        }
        await run('DELETE FROM comments WHERE post_id IN (SELECT id FROM posts WHERE section_id = ?)', secId);
        await run('DELETE FROM posts WHERE section_id = ?', secId);
        try {
          await run('DELETE FROM checklist_items WHERE group_id IN (SELECT id FROM checklist_groups WHERE section_id = ?)', secId);
          await run('DELETE FROM checklist_groups WHERE section_id = ?', secId);
        } catch (e) {
          // Skema belum dimigrasi: padam saluran asas tetap diteruskan.
          console.error('checklist cleanup:', e);
        }
        await run('DELETE FROM sections WHERE id = ?', secId);
      } else if (path === '/api/admin/user') {
        const email = clean(d.email, 120).toLowerCase();
        const username = clean(d.username, 40).toLowerCase();
        const name = clean(d.name, 80) || username;
        const role = d.role === 'admin' ? 'admin' : 'guru';
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)) {
          return send({ error: 'E-mel atau username tidak sah' }, 400);
        }
        let u = await db.prepare('SELECT * FROM users WHERE email = ? OR username = ?').bind(email, username).first();
        const sekarang = Date.now();
        if (u) {
          if (u.email !== email || u.username !== username) return send({ error: 'E-mel atau username sudah digunakan' }, 409);
          // Jana kod untuk pengguna sedia ada = reset kata laluan + tamatkan sesi lama.
          await run(`UPDATE users SET name = ?, role = ?, active = 1,
            password_hash = NULL, password_salt = NULL, password_updated_at = NULL WHERE id = ?`, name, role, u.id);
          await run('UPDATE sessions SET revoked_at = ?, ended_reason = ? WHERE user_id = ? AND revoked_at IS NULL',
            sekarang, 'reset', u.id);
          await run('UPDATE login_codes SET used_at = ? WHERE user_id = ? AND used_at IS NULL', sekarang, u.id);
        } else {
          u = { id: crypto.randomUUID() };
          await run('INSERT INTO users (id, email, username, name, role, active, created_at) VALUES (?,?,?,?,?,1,?)',
            u.id, email, username, name, role, sekarang);
        }
        const kod = kodRaw();
        const luput = sekarang + KOD_HARI * 86400000;
        await run('INSERT INTO login_codes (id, user_id, code_hash, created_at, expires_at) VALUES (?,?,?,?,?)',
          crypto.randomUUID(), u.id, await hashHex(`${u.id}:${kod}`), sekarang, luput);
        return send({ user: { username, name, role }, code: kod, expires_at: luput });
      } else if (path === '/api/admin/moderate') {
        const idKandungan = clean(d.id, 60);
        if (!idKandungan) return send({ error: 'ID diperlukan' }, 400);
        if (d.action === 'approve') {
          const table = d.type === 'comment' ? 'comments' : 'posts';
          await run(`UPDATE ${table} SET status = 'approved' WHERE id = ? AND deleted_at IS NULL`, idKandungan);
        } else if (d.action === 'delete') {
          const ok = d.type === 'comment'
            ? await padamKomen(db, idKandungan, idPelaku(user))
            : await padamPost(db, env, idKandungan, idPelaku(user));
          if (!ok) return send({ error: 'Mesej tiada' }, 404);
        } else return send({ error: 'Tindakan tidak sah' }, 400);
      } else return send({ error: 'Tiada' }, 404);
      return send({ ok: true });
    } catch (e) {
      console.error(e);
      return send({ error: e.message && /token|google|client|issuer|e-mel/i.test(e.message) ? e.message : 'Ralat pelayan' }, 500);
    }
  },
};
