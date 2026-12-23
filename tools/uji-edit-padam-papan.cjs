// Ujian API edit dan padam kandungan Papan (tempatan sahaja).
// Jalankan terhadap worker tempatan yang sudah hidup:
//   node tools/uji-edit-padam-papan.cjs
// Pilihan: PAPAN_API=http://127.0.0.1:8787
// Membaca papan-worker/.dev.vars untuk kunci admin dan kata laluan pertama.
// TIADA nilai rahsia dicetak. Setiap jalan guna tag unik dan memadam saluran
// ujiannya di akhir supaya data ujian tidak terkumpul.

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

async function muatNaikGambar() {
  // PNG 1x1 yang sah; Worker hanya menyemak MIME dan saiz.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  );
  const res = await fetch(API + '/api/media', {
    method: 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'image/png' },
    body: png,
  });
  const data = await res.json().catch(() => null);
  if (res.status !== 200) throw new Error('Gagal muat naik gambar: ' + (data?.error || res.status));
  return data.key;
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
  console.log('Ujian edit/padam Papan: ' + API);
  if (!ADMIN_KEY || !PERTAMA) {
    console.error('Konfigurasi tempatan tidak lengkap (ADMIN_KEY / FIRST_LOGIN_PASSWORD).');
    process.exit(2);
  }

  const tag = Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
  const a = await logMasuk(await buatPengguna('uji-edit-a-' + tag));
  const b = await logMasuk(await buatPengguna('uji-edit-b-' + tag));
  const c = await logMasuk(await buatPengguna('uji-edit-c-' + tag));
  const admin = await logMasuk(await buatPengguna('uji-edit-admin-' + tag, 'admin'));
  const guest = crypto.randomUUID();

  // Sediakan workspace + saluran ujian dalam D1 tempatan.
  const boardAwal = await minta('/api/board?w=utama', { admin: true });
  if (!boardAwal.data?.workspace) {
    await minta('/api/admin/workspace', { method: 'POST', admin: true, body: { id: 'utama', title: 'Papan Utama' } });
  }
  const sec = await minta('/api/admin/section', {
    method: 'POST', admin: true, body: { workspace_id: 'utama', title: 'Ujian edit ' + tag },
  });
  const sectionId = sec.data?.id;

  const board = async (token) => (await minta('/api/board?w=utama&g=' + encodeURIComponent(guest), { token })).data;
  const cariPost = async (token, id) => (await board(token))?.posts?.find((p) => p.id === id);
  const cariKomen = async (token, id) => (await board(token))?.comments?.find((k) => k.id === id);
  const reaksiUntuk = async (token, id) => (await board(token))?.reactions?.filter((r) => r.target_id === id) || [];

  const post = async (token, body, media_key = '') => minta('/api/post', {
    method: 'POST', token, body: { name: 'x', guest_id: guest, body, media_key, section_id: sectionId },
  });

  try {
    console.log('\n[1] Post: pemilik, orang lain dan admin');
    const mediaKey = await muatNaikGambar();
    const p1 = (await post(a.token, 'Post asal A', mediaKey)).data.id;
    await minta('/api/admin/moderate', { method: 'POST', token: admin.token, body: { type: 'post', id: p1, action: 'approve' } });
    await minta('/api/react', { method: 'POST', body: { target_type: 'post', target_id: p1, guest_id: guest, emoji: '👍' } });
    const k0 = (await minta('/api/comment', {
      method: 'POST', token: a.token, body: { name: 'x', guest_id: guest, body: 'Komen pada post A', post_id: p1 },
    })).data.id;
    await minta('/api/react', { method: 'POST', body: { target_type: 'comment', target_id: k0, guest_id: guest, emoji: '👏' } });
    semak('reaksi post wujud sebelum padam', (await reaksiUntuk(admin.token, p1)).length === 1);

    const beEdit = await minta('/api/post/edit', { method: 'POST', token: b.token, body: { id: p1, body: 'Cuba B' } });
    semak('B tidak boleh edit post A (403)', beEdit.status === 403, 'status ' + beEdit.status);
    const bePadam = await minta('/api/post/delete', { method: 'POST', token: b.token, body: { id: p1 } });
    semak('B tidak boleh padam post A (403)', bePadam.status === 403, 'status ' + bePadam.status);

    const flagA = await cariPost(a.token, p1);
    semak('A nampak can_edit/can_delete', flagA?.can_edit === true && flagA?.can_delete === true);
    const flagB = await cariPost(b.token, p1);
    semak('B nampak can_edit/can_delete palsu', flagB?.can_edit === false && flagB?.can_delete === false);

    const editA = await minta('/api/post/edit', { method: 'POST', token: a.token, body: { id: p1, body: 'Post asal A (edit)' } });
    semak('A boleh edit post sendiri (200)', editA.status === 200, 'status ' + editA.status);
    const selepasEdit = await cariPost(a.token, p1);
    semak('body dikemas kini', selepasEdit?.body === 'Post asal A (edit)');
    semak('edited_at diisi', Number(selepasEdit?.edited_at) > 0);

    const padamA = await minta('/api/post/delete', { method: 'POST', token: a.token, body: { id: p1 } });
    semak('A boleh padam post sendiri (200)', padamA.status === 200, 'status ' + padamA.status);
    semak('post dipadam tidak dipaparkan', !(await cariPost(admin.token, p1)));
    semak('komen pada post dipadam turut tersembunyi', !(await cariKomen(admin.token, k0)));
    semak('reaksi komen pada post dipadam dibersihkan', (await reaksiUntuk(admin.token, k0)).length === 0);
    semak('reaksi post dipadam dibersihkan', (await reaksiUntuk(admin.token, p1)).length === 0);
    const mediaSelepas = await fetch(API + '/media/' + mediaKey);
    semak('media KV post dipadam (404)', mediaSelepas.status === 404, 'status ' + mediaSelepas.status);

    const addReaksiPadam = await minta('/api/react', {
      method: 'POST', body: { target_type: 'post', target_id: p1, guest_id: guest, emoji: '❤️' },
    });
    semak('tidak boleh reaksi pada post dipadam (404)', addReaksiPadam.status === 404, 'status ' + addReaksiPadam.status);

    const p2 = (await post(a.token, 'Post untuk admin padam')).data.id;
    const adminPadam = await minta('/api/post/delete', { method: 'POST', token: admin.token, body: { id: p2 } });
    semak('admin boleh padam post guru (200)', adminPadam.status === 200, 'status ' + adminPadam.status);
    semak('post admin padam tidak dipaparkan', !(await cariPost(admin.token, p2)));

    const p4 = (await post(b.token, 'Post untuk admin key')).data.id;
    const adminKeyEdit = await minta('/api/post/edit', { method: 'POST', admin: true, body: { id: p4, body: 'Cuba admin key' } });
    semak('admin key tidak boleh edit post (403)', adminKeyEdit.status === 403, 'status ' + adminKeyEdit.status);
    const adminKeyPadam = await minta('/api/post/delete', { method: 'POST', admin: true, body: { id: p4 } });
    semak('admin key boleh padam post (200)', adminKeyPadam.status === 200, 'status ' + adminKeyPadam.status);

    console.log('\n[2] Komen: pemilik, orang lain dan admin');
    const p3 = (await post(b.token, 'Post B untuk komen')).data.id;
    const adminEditB = await minta('/api/post/edit', { method: 'POST', token: admin.token, body: { id: p3, body: 'Admin cuba' } });
    semak('admin tidak boleh edit post orang lain (403)', adminEditB.status === 403, 'status ' + adminEditB.status);
    const k1 = (await minta('/api/comment', {
      method: 'POST', token: a.token, body: { name: 'x', guest_id: guest, body: 'Komen A', post_id: p3 },
    })).data.id;
    const kEditB = await minta('/api/comment/edit', { method: 'POST', token: b.token, body: { id: k1, body: 'Cuba B' } });
    semak('B tidak boleh edit komen A (403)', kEditB.status === 403, 'status ' + kEditB.status);
    const kPadamB = await minta('/api/comment/delete', { method: 'POST', token: b.token, body: { id: k1 } });
    semak('B tidak boleh padam komen A (403)', kPadamB.status === 403, 'status ' + kPadamB.status);
    const kEditA = await minta('/api/comment/edit', { method: 'POST', token: a.token, body: { id: k1, body: 'Komen A (edit)' } });
    semak('A boleh edit komen sendiri (200)', kEditA.status === 200, 'status ' + kEditA.status);
    await minta('/api/react', { method: 'POST', body: { target_type: 'comment', target_id: k1, guest_id: guest, emoji: '🎉' } });
    const kPadamAdmin = await minta('/api/comment/delete', { method: 'POST', token: admin.token, body: { id: k1 } });
    semak('admin boleh padam komen (200)', kPadamAdmin.status === 200, 'status ' + kPadamAdmin.status);
    semak('komen dipadam tidak dipaparkan', !(await cariKomen(admin.token, k1)));
    semak('reaksi komen dipadam dibersihkan', (await reaksiUntuk(admin.token, k1)).length === 0);

    console.log('\n[3] DM: hanya penghantar');
    const dm1 = (await minta('/api/dm', { method: 'POST', token: a.token, body: { to: b.username, body: 'DM asal A' } })).data.id;
    const dmEditB = await minta('/api/dm/edit', { method: 'POST', token: b.token, body: { id: dm1, body: 'Cuba B' } });
    semak('penerima tidak boleh edit DM (403)', dmEditB.status === 403, 'status ' + dmEditB.status);
    const dmPadamB = await minta('/api/dm/delete', { method: 'POST', token: b.token, body: { id: dm1 } });
    semak('penerima tidak boleh padam DM (403)', dmPadamB.status === 403, 'status ' + dmPadamB.status);
    const dmPadamAdmin = await minta('/api/dm/delete', { method: 'POST', token: admin.token, body: { id: dm1 } });
    semak('admin lain tidak boleh padam DM (403)', dmPadamAdmin.status === 403, 'status ' + dmPadamAdmin.status);
    const dmAdminKey = await minta('/api/dm?u=' + encodeURIComponent(b.username), { admin: true });
    semak('admin key tidak boleh baca DM (401)', dmAdminKey.status === 401, 'status ' + dmAdminKey.status);

    const dmEditA = await minta('/api/dm/edit', { method: 'POST', token: a.token, body: { id: dm1, body: 'DM asal A (edit)' } });
    semak('penghantar boleh edit DM (200)', dmEditA.status === 200, 'status ' + dmEditA.status);
    const bLihat = (await minta('/api/dm?u=' + encodeURIComponent(a.username), { token: b.token })).data.messages.find((m) => m.id === dm1);
    semak('penerima nampak body edited + tanda edited', bLihat?.body === 'DM asal A (edit)' && bLihat?.edited === true);
    semak('penerima tiada can_edit/can_delete', bLihat?.can_edit === false && bLihat?.can_delete === false);

    const dmPadamA = await minta('/api/dm/delete', { method: 'POST', token: a.token, body: { id: dm1 } });
    semak('penghantar boleh padam DM (200)', dmPadamA.status === 200, 'status ' + dmPadamA.status);
    const bSelepas = (await minta('/api/dm?u=' + encodeURIComponent(a.username), { token: b.token })).data.messages.find((m) => m.id === dm1);
    semak('penerima nampak keadaan dipadam', bSelepas?.deleted === true && bSelepas?.body === '');
    const dmPadamLagi = await minta('/api/dm/delete', { method: 'POST', token: a.token, body: { id: dm1 } });
    semak('DM yang sudah dipadam tidak boleh dipadam lagi (404)', dmPadamLagi.status === 404, 'status ' + dmPadamLagi.status);

    const audioRes = await fetch(API + '/api/dm/audio', {
      method: 'POST',
      headers: { Origin: ORIGIN, Authorization: 'Bearer ' + a.token, 'Content-Type': 'audio/webm' },
      body: Buffer.from('ujian-audio'),
    });
    const audio = await audioRes.json();
    const dm2 = (await minta('/api/dm', {
      method: 'POST', token: a.token, body: { to: b.username, body: '', media_key: audio.key, media_durasi: 3 },
    })).data.id;
    await minta('/api/dm/delete', { method: 'POST', token: a.token, body: { id: dm2 } });
    const audioSelepas = await minta('/api/dm/media?id=' + encodeURIComponent(dm2), { token: b.token });
    semak('media DM tidak lagi disajikan selepas padam (404)', audioSelepas.status === 404, 'status ' + audioSelepas.status);

    console.log('\n[4] Ruang guru: penulis, pemilik ruang dan admin');
    const tulisRuang = async (token, body) => (await minta('/api/room', {
      method: 'POST', token, body: { owner: b.username, body },
    })).data.id;
    const r1 = await tulisRuang(a.token, 'Ruang asal A');
    const rEditPemilik = await minta('/api/room/edit', { method: 'POST', token: b.token, body: { id: r1, body: 'Cuba pemilik' } });
    semak('pemilik ruang tidak boleh edit mesej orang lain (403)', rEditPemilik.status === 403, 'status ' + rEditPemilik.status);
    const rEditA = await minta('/api/room/edit', { method: 'POST', token: a.token, body: { id: r1, body: 'Ruang asal A (edit)' } });
    semak('penulis boleh edit mesej ruang (200)', rEditA.status === 200, 'status ' + rEditA.status);
    const rPadamPemilik = await minta('/api/room/delete', { method: 'POST', token: b.token, body: { id: r1 } });
    semak('pemilik ruang boleh padam mesej (200)', rPadamPemilik.status === 200, 'status ' + rPadamPemilik.status);
    const ruangB = (await minta('/api/room?u=' + encodeURIComponent(b.username), { token: b.token })).data.posts.find((p) => p.id === r1);
    semak('mesej ruang dipadam jadi placeholder', ruangB?.deleted === true && ruangB?.body === '');

    const r2 = await tulisRuang(a.token, 'Ruang untuk admin padam');
    const rPadamAdmin = await minta('/api/room/delete', { method: 'POST', token: admin.token, body: { id: r2 } });
    semak('admin boleh padam mesej ruang (200)', rPadamAdmin.status === 200, 'status ' + rPadamAdmin.status);

    const r3 = await tulisRuang(a.token, 'Ruang untuk orang lain');
    const rPadamC = await minta('/api/room/delete', { method: 'POST', token: c.token, body: { id: r3 } });
    semak('guru lain tidak boleh padam mesej ruang (403)', rPadamC.status === 403, 'status ' + rPadamC.status);
    const rPadamA = await minta('/api/room/delete', { method: 'POST', token: a.token, body: { id: r3 } });
    semak('penulis boleh padam mesej ruang sendiri (200)', rPadamA.status === 200, 'status ' + rPadamA.status);

    console.log('\n[5] Tetamu tanpa akaun');
    const guest2 = crypto.randomUUID();
    const gPost = (await minta('/api/post', {
      method: 'POST', body: { name: 'Tetamu Ujian', guest_id: guest, body: 'Post tetamu', section_id: sectionId },
    })).data.id;
    const gEditLain = await minta('/api/post/edit', { method: 'POST', body: { id: gPost, guest_id: guest2, body: 'Cuba tetamu lain' } });
    semak('tetamu lain tidak boleh edit post tetamu (403)', gEditLain.status === 403, 'status ' + gEditLain.status);
    const gEdit = await minta('/api/post/edit', { method: 'POST', body: { id: gPost, guest_id: guest, body: 'Post tetamu (edit)' } });
    semak('tetamu pemilik boleh edit post sendiri (200)', gEdit.status === 200, 'status ' + gEdit.status);
    const gPadamAdmin = await minta('/api/post/delete', { method: 'POST', token: admin.token, body: { id: gPost } });
    semak('admin boleh padam post tetamu (200)', gPadamAdmin.status === 200, 'status ' + gPadamAdmin.status);
  } finally {
    if (sectionId) await minta('/api/admin/section/delete', { method: 'POST', admin: true, body: { id: sectionId } });
  }

  console.log(`\nKeputusan: ${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})().catch((e) => {
  console.error('Ujian terhenti: ' + e.message);
  process.exit(1);
});
