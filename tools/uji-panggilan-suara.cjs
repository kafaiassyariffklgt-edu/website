// Ujian API panggilan suara Papan (token LiveKit + isyarat ring/terima/tamat).
// Jalankan terhadap worker tempatan yang sudah hidup:
//   node uji-panggilan-suara.cjs
// Pilihan: PAPAN_API=http://127.0.0.1:8788
// Membaca papan-worker/.dev.vars untuk kunci admin, kata laluan pertama dan
// kunci LiveKit; TIADA nilai rahsia dicetak.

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
const dibuat = [];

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

async function buatPengguna(username, email) {
  const r = await minta('/api/admin/user', {
    method: 'POST',
    admin: true,
    body: { email, username, name: username, role: 'guru' },
  });
  if (r.status !== 200) throw new Error('Gagal buat pengguna: ' + (r.data?.error || r.status));
  dibuat.push(username);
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
  console.log('Ujian panggilan suara: ' + API);
  if (!ADMIN_KEY || !PERTAMA || !LK_KEY || !LK_SECRET) {
    console.error('Konfigurasi tempatan tidak lengkap (ADMIN_KEY / FIRST_LOGIN_PASSWORD / LIVEKIT_*).');
    process.exit(2);
  }

  const tag = Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
  const a = await logMasuk(await buatPengguna('uji-call-a-' + tag, `uji-call-a-${tag}@contoh.invalid`));
  const b = await logMasuk(await buatPengguna('uji-call-b-' + tag, `uji-call-b-${tag}@contoh.invalid`));
  const c = await logMasuk(await buatPengguna('uji-call-c-' + tag, `uji-call-c-${tag}@contoh.invalid`));

  console.log('\n[1] Tanpa log masuk');
  {
    const r = await minta('/api/call/token', { method: 'POST', body: { to: b.username } });
    semak('token ditolak tanpa log masuk (401)', r.status === 401, 'status ' + r.status);
  }

  console.log('\n[2] Dua peserta DM');
  let tokenA = null;
  let tokenB = null;
  {
    const ra = await minta('/api/call/token', { method: 'POST', token: a.token, body: { to: b.username } });
    const rb = await minta('/api/call/token', { method: 'POST', token: b.token, body: { to: a.username } });
    semak('A mendapat token (200)', ra.status === 200, 'status ' + ra.status);
    semak('B mendapat token (200)', rb.status === 200, 'status ' + rb.status);
    semak('A dan B mendapat nama bilik sama', ra.data?.room === rb.data?.room);
    semak('bilik berawalan dm-', String(ra.data?.room || '').startsWith('dm-'));

    tokenA = bahagianJWT(ra.data?.token);
    tokenB = bahagianJWT(rb.data?.token);
    semak('JWT header alg=HS256', tokenA.header.alg === 'HS256');
    semak('JWT iss = API key LiveKit', tokenA.payload.iss === LK_KEY);
    semak('JWT sub = id pengguna A', tokenA.payload.sub === a.id);
    semak('JWT B sub = id pengguna B', tokenB.payload.sub === b.id);
    semak('JWT nbf/exp = 60 minit', tokenA.payload.exp - tokenA.payload.nbf === 3600);
    semak('JWT grant: roomJoin', tokenA.payload.video?.roomJoin === true);
    semak('JWT grant: canPublish', tokenA.payload.video?.canPublish === true);
    semak('JWT grant: canSubscribe', tokenA.payload.video?.canSubscribe === true);
    semak('JWT grant: canPublishData', tokenA.payload.video?.canPublishData === true);
    semak('JWT grant: room sama dengan bilik', tokenA.payload.video?.room === ra.data?.room);
    semak('tandatangan JWT A sah (HMAC)', tandatanganSah(tokenA));
    semak('tandatangan JWT B sah (HMAC)', tandatanganSah(tokenB));
    semak('token tidak mengandungi API secret', !ra.data?.token?.includes(LK_SECRET));
  }

  console.log('\n[3] Pengguna ketiga');
  {
    const rc = await minta('/api/call/token', { method: 'POST', token: c.token, body: { to: a.username } });
    const jwtC = bahagianJWT(rc.data?.token);
    semak('C boleh dapat token untuk dirinya (200)', rc.status === 200, 'status ' + rc.status);
    semak('C tidak mendapat bilik A-B', jwtC.payload.video?.room !== tokenA.payload.video?.room);
    semak('bilik C mengandungi id C', String(jwtC.payload.video?.room || '').includes(c.id));

    const rd = await minta('/api/call/token', { method: 'POST', token: c.token, body: { to: b.username } });
    semak('C meminta B tetap bukan bilik A-B', bahagianJWT(rd.data?.token).payload.video?.room !== tokenA.payload.video?.room);
  }

  console.log('\n[4] Kes invalid');
  {
    const r1 = await minta('/api/call/token', { method: 'POST', token: a.token, body: { to: a.username } });
    semak('panggil diri sendiri ditolak (400)', r1.status === 400, 'status ' + r1.status);
    const r2 = await minta('/api/call/token', { method: 'POST', token: a.token, body: { to: 'tiada-pengguna-' + tag } });
    semak('sasaran tidak wujud ditolak (404)', r2.status === 404, 'status ' + r2.status);
  }

  console.log('\n[5] Isyarat ring / terima / tamat');
  {
    const ring = await minta('/api/call', { method: 'POST', token: a.token, body: { to: b.username, action: 'ring' } });
    semak('A mula dering (200)', ring.status === 200 && ring.data?.status === 'ringing');
    const stB = await minta('/api/call?u=' + encodeURIComponent(a.username), { token: b.token });
    semak('B nampak dering masuk', stB.data?.status === 'ringing' && stB.data?.caller === false && stB.data?.from === a.username);
    const stA = await minta('/api/call?u=' + encodeURIComponent(b.username), { token: a.token });
    semak('A nampak status pemanggil', stA.data?.status === 'ringing' && stA.data?.caller === true);
    const tolak = await minta('/api/call', { method: 'POST', token: a.token, body: { to: b.username, action: 'accept' } });
    semak('pemanggil tidak boleh terima sendiri (403)', tolak.status === 403, 'status ' + tolak.status);
    const terima = await minta('/api/call', { method: 'POST', token: b.token, body: { to: a.username, action: 'accept' } });
    semak('B terima (200)', terima.status === 200 && terima.data?.status === 'accepted');
    const stA2 = await minta('/api/call?u=' + encodeURIComponent(b.username), { token: a.token });
    semak('A nampak status diterima', stA2.data?.status === 'accepted');
    const tamat = await minta('/api/call', { method: 'POST', token: b.token, body: { to: a.username, action: 'end' } });
    semak('B tamatkan (200)', tamat.status === 200 && tamat.data?.status === 'ended');
    const stA3 = await minta('/api/call?u=' + encodeURIComponent(b.username), { token: a.token });
    semak('A nampak status tamat', stA3.data?.status === 'ended');
  }

  console.log(`\nKeputusan: ${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})().catch((e) => {
  console.error('Ujian terhenti: ' + e.message);
  process.exit(1);
});
