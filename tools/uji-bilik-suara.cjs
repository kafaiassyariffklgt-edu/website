// Ujian API bilik suara berkumpulan Papan (LiveKit).
// Jalankan terhadap worker tempatan yang sudah hidup:
//   node tools/uji-bilik-suara.cjs
// Pilihan: PAPAN_API=http://127.0.0.1:8787
// Membaca papan-worker/.dev.vars untuk kunci admin, kata laluan pertama dan
// kunci LiveKit; TIADA nilai rahsia dicetak. Setiap jalan guna tag unik dan
// menamatkan bilik ujiannya di akhir.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const API = process.env.PAPAN_API || 'http://127.0.0.1:8787';
const ORIGIN = process.env.PAPAN_ORIGIN || 'http://127.0.0.1:6573';
const AKAR = path.resolve(__dirname, '..');

function bacaDevVars() {
  const fail = path.join(AKAR, 'papan-worker', '.dev.vars');
  const out = {};
  for (const baris of fs.readFileSync(fail, 'utf8').split(/\r?\n/)) {
    const m = /^([A-Za-z0-9_]+)\s*=\s*(.*)$/.exec(baris.trim());
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

const rahsia = bacaDevVars();
const ADMIN_KEY = rahsia.ADMIN_KEY;
const PERTAMA = rahsia.FIRST_LOGIN_PASSWORD;
const LK_KEY = rahsia.LIVEKIT_API_KEY;
const LK_SECRET = rahsia.LIVEKIT_API_SECRET;

let lulus = 0;
let gagal = 0;

function semak(nama, syarat, butiran = '') {
  if (syarat) {
    lulus += 1;
    console.log('  OK   ' + nama);
  } else {
    gagal += 1;
    console.log('  GAGAL ' + nama + (butiran ? ' — ' + butiran : ''));
  }
}

async function minta(laluan, { method = 'GET', body, token, admin = false } = {}) {
  const headers = { Origin: ORIGIN };
  if (admin) headers['X-Admin-Key'] = ADMIN_KEY;
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + laluan, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

function bahagianJWT(token) {
  const [h, p, s] = String(token || '').split('.');
  const baca = (x) => JSON.parse(Buffer.from(x.replaceAll('-', '+').replaceAll('_', '/'), 'base64').toString('utf8'));
  return { header: baca(h), payload: baca(p), sig: s, data: h + '.' + p };
}

function tandatanganSah(jwt) {
  return crypto.createHmac('sha256', LK_SECRET).update(jwt.data).digest('base64url') === jwt.sig;
}

async function buatPengguna(username, role = 'guru') {
  const r = await minta('/api/admin/user', {
    method: 'POST',
    admin: true,
    body: { email: `${username}@contoh.invalid`, username, name: username, role },
  });
  if (r.status !== 200) throw new Error('Gagal buat pengguna: ' + (r.data?.error || r.status));
  return username;
}

async function logMasuk(username) {
  const r = await minta('/api/auth/password-login', {
    method: 'POST',
    body: { identifier: username, password: PERTAMA },
  });
  if (r.status !== 200) throw new Error('Gagal log masuk: ' + (r.data?.error || r.status));
  const token = r.data.token;
  const pw = 'Uji-' + crypto.randomBytes(9).toString('base64url');
  const set = await minta('/api/auth/password', { method: 'POST', token, body: { password: pw } });
  if (set.status !== 200) throw new Error('Gagal set kata laluan: ' + (set.data?.error || set.status));
  const me = await minta('/api/auth/me', { token });
  return { token, id: me.data?.user?.id, username };
}

(async () => {
  console.log('Ujian bilik suara Papan: ' + API);
  if (!ADMIN_KEY || !PERTAMA || !LK_KEY || !LK_SECRET) {
    console.error('Konfigurasi tempatan tidak lengkap (ADMIN_KEY / FIRST_LOGIN_PASSWORD / LIVEKIT_*).');
    process.exit(2);
  }

  const tag = Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
  const hos = await logMasuk(await buatPengguna('uji-voice-hos-' + tag));
  const pendengar = await logMasuk(await buatPengguna('uji-voice-dengar-' + tag));
  const luar = await logMasuk(await buatPengguna('uji-voice-luar-' + tag));

  let roomId = '';
  try {
    console.log('\n[1] Cipta bilik');
    {
      const r = await minta('/api/voice/room', {
        method: 'POST', token: hos.token, body: { title: 'Ujian bilik suara ' + tag },
      });
      semak('hos mencipta bilik (200)', r.status === 200, 'status ' + r.status);
      roomId = r.data?.room?.id || '';
      semak('hos ialah peserta host', r.data?.room?.me?.role === 'host' && r.data?.room?.me?.is_host === true);
      semak('bilik bermula live dan terbuka', r.data?.room?.status === 'live' && r.data?.room?.locked === false);
      const senarai = await minta('/api/voice/rooms', { token: pendengar.token });
      semak('bilik muncul dalam senarai aktif', (senarai.data?.rooms || []).some((b) => b.id === roomId));
      const tanpa = await minta('/api/voice/room?id=' + encodeURIComponent(roomId));
      semak('tanpa log masuk tidak boleh baca bilik (401)', tanpa.status === 401, 'status ' + tanpa.status);
    }

    console.log('\n[2] Sertai sebagai pendengar dan token');
    {
      const j = await minta('/api/voice/join', { method: 'POST', token: pendengar.token, body: { room_id: roomId } });
      semak('pendengar menyertai (200)', j.status === 200, 'status ' + j.status);
      semak('peranan awal ialah listener', j.data?.room?.me?.role === 'listener');

      const t = await minta('/api/voice/token', { method: 'POST', token: pendengar.token, body: { room_id: roomId } });
      semak('pendengar mendapat token (200)', t.status === 200, 'status ' + t.status);
      const jwt = bahagianJWT(t.data?.token);
      semak('JWT header alg=HS256', jwt.header.alg === 'HS256');
      semak('JWT iss = API key LiveKit', jwt.payload.iss === LK_KEY);
      semak('JWT sub = id pendengar', jwt.payload.sub === pendengar.id);
      semak('JWT bilik = voice-<id>', jwt.payload.video?.room === 'voice-' + roomId);
      semak('JWT pendengar canPublish=false', jwt.payload.video?.canPublish === false);
      semak('JWT pendengar canSubscribe=true', jwt.payload.video?.canSubscribe === true);
      semak('JWT pendengar canPublishData=false', jwt.payload.video?.canPublishData === false);
      semak('JWT tempoh 60 minit', jwt.payload.exp - jwt.payload.nbf === 3600);
      semak('tandatangan JWT sah (HMAC)', tandatanganSah(jwt));
      semak('token tidak mengandungi API secret', !String(t.data?.token || '').includes(LK_SECRET));
    }

    console.log('\n[3] Peserta luar');
    {
      const t = await minta('/api/voice/token', { method: 'POST', token: luar.token, body: { room_id: roomId } });
      semak('bukan peserta tidak boleh dapat token (403)', t.status === 403, 'status ' + t.status);
      const peranan = await minta('/api/voice/role', {
        method: 'POST', token: luar.token, body: { room_id: roomId, user_id: hos.id, role: 'listener' },
      });
      semak('bukan hos tidak boleh ubah peranan (403)', peranan.status === 403, 'status ' + peranan.status);
      const tamat = await minta('/api/voice/end', { method: 'POST', token: luar.token, body: { room_id: roomId } });
      semak('bukan hos tidak boleh tamatkan bilik (403)', tamat.status === 403, 'status ' + tamat.status);
      const kunci = await minta('/api/voice/lock', { method: 'POST', token: luar.token, body: { room_id: roomId, locked: true } });
      semak('bukan hos tidak boleh kunci bilik (403)', kunci.status === 403, 'status ' + kunci.status);
    }

    console.log('\n[4] Angkat tangan');
    {
      const h = await minta('/api/voice/hand', { method: 'POST', token: pendengar.token, body: { room_id: roomId, raised: true } });
      semak('pendengar angkat tangan (200)', h.status === 200 && h.data?.hand_raised === true);
      const st = await minta('/api/voice/room?id=' + encodeURIComponent(roomId), { token: hos.token });
      const p = (st.data?.room?.participants || []).find((x) => x.user_id === pendengar.id);
      semak('hos nampak tangan diangkat', p?.hand_raised === true);
    }

    console.log('\n[5] Naikkan speaker');
    {
      const naik = await minta('/api/voice/role', {
        method: 'POST', token: hos.token, body: { room_id: roomId, user_id: pendengar.id, role: 'speaker' },
      });
      semak('hos naikkan pendengar jadi speaker (200)', naik.status === 200 && naik.data?.role === 'speaker');
      const st = await minta('/api/voice/room?id=' + encodeURIComponent(roomId), { token: pendengar.token });
      semak('peranan speaker dalam keadaan bilik', st.data?.room?.me?.role === 'speaker');
      semak('tangan diturunkan selepas naik', st.data?.room?.me?.hand_raised === false);
      const t = await minta('/api/voice/token', { method: 'POST', token: pendengar.token, body: { room_id: roomId } });
      const jwt = bahagianJWT(t.data?.token);
      semak('JWT speaker canPublish=true', jwt.payload.video?.canPublish === true);
      semak('JWT speaker canPublishData=true', jwt.payload.video?.canPublishData === true);
    }

    console.log('\n[6] Mute oleh hos');
    {
      const m = await minta('/api/voice/mute', {
        method: 'POST', token: hos.token, body: { room_id: roomId, user_id: pendengar.id, muted: true },
      });
      semak('hos menyenyapkan speaker (200)', m.status === 200 && m.data?.muted === true);
      const st = await minta('/api/voice/room?id=' + encodeURIComponent(roomId), { token: pendengar.token });
      semak('keadaan muted disimpan', st.data?.room?.me?.muted === true);
      const m2 = await minta('/api/voice/mute', {
        method: 'POST', token: pendengar.token, body: { room_id: roomId, muted: false },
      });
      semak('peserta boleh buka mute sendiri (200)', m2.status === 200 && m2.data?.muted === false);
      const m3 = await minta('/api/voice/mute', {
        method: 'POST', token: pendengar.token, body: { room_id: roomId, user_id: hos.id, muted: true },
      });
      semak('speaker tidak boleh mute hos (403)', m3.status === 403, 'status ' + m3.status);
    }

    console.log('\n[7] Kunci bilik');
    {
      const k = await minta('/api/voice/lock', { method: 'POST', token: hos.token, body: { room_id: roomId, locked: true } });
      semak('hos mengunci bilik (200)', k.status === 200 && k.data?.locked === true);
      const j = await minta('/api/voice/join', { method: 'POST', token: luar.token, body: { room_id: roomId } });
      semak('peserta baharu ditolak bila dikunci (403)', j.status === 403, 'status ' + j.status);
      await minta('/api/voice/lock', { method: 'POST', token: hos.token, body: { room_id: roomId, locked: false } });
    }

    console.log('\n[8] Keluarkan peserta');
    {
      const r = await minta('/api/voice/remove', {
        method: 'POST', token: hos.token, body: { room_id: roomId, user_id: pendengar.id },
      });
      semak('hos keluarkan speaker (200)', r.status === 200, 'status ' + r.status);
      const t = await minta('/api/voice/token', { method: 'POST', token: pendengar.token, body: { room_id: roomId } });
      semak('peserta dikeluarkan tidak boleh dapat token (403)', t.status === 403, 'status ' + t.status);
      const st = await minta('/api/voice/room?id=' + encodeURIComponent(roomId), { token: pendengar.token });
      semak('me tiada selepas dikeluarkan', st.data?.room?.me === null);

      const j = await minta('/api/voice/join', { method: 'POST', token: pendengar.token, body: { room_id: roomId } });
      semak('sertai semula bermula sebagai pendengar', j.status === 200 && j.data?.room?.me?.role === 'listener');
    }

    console.log('\n[9] Tamatkan bilik');
    {
      const tamat = await minta('/api/voice/end', { method: 'POST', token: hos.token, body: { room_id: roomId } });
      semak('hos tamatkan bilik (200)', tamat.status === 200, 'status ' + tamat.status);
      const t = await minta('/api/voice/token', { method: 'POST', token: hos.token, body: { room_id: roomId } });
      semak('token ditolak selepas tamat (403)', t.status === 403, 'status ' + t.status);
      const j = await minta('/api/voice/join', { method: 'POST', token: luar.token, body: { room_id: roomId } });
      semak('sertai ditolak selepas tamat (410)', j.status === 410, 'status ' + j.status);
      const senarai = await minta('/api/voice/rooms', { token: hos.token });
      semak('bilik tamat tiada dalam senarai aktif', !(senarai.data?.rooms || []).some((b) => b.id === roomId));
    }
  } finally {
    if (roomId) {
      await minta('/api/voice/end', { method: 'POST', token: hos.token, body: { room_id: roomId } });
    }
  }

  console.log(`\nKeputusan: ${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})().catch((e) => {
  console.error('Ujian terhenti: ' + e.message);
  process.exit(1);
});
