// Ujian API senarai semak persediaan Papan (tempatan sahaja).
// Jalankan terhadap worker tempatan yang sudah hidup:
//   node tools/uji-senarai-semak-papan.cjs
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
    console.log('  GAGAL ' + nama + (butiran ? ' - ' + butiran : ''));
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
  return { token, username };
}

(async () => {
  console.log('Ujian senarai semak Papan: ' + API);
  if (!ADMIN_KEY || !PERTAMA) {
    console.error('Konfigurasi tempatan tidak lengkap (ADMIN_KEY / FIRST_LOGIN_PASSWORD).');
    process.exit(2);
  }

  const tag = Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
  const a = await logMasuk(await buatPengguna('uji-semak-a-' + tag));
  const b = await logMasuk(await buatPengguna('uji-semak-b-' + tag));
  const admin = await logMasuk(await buatPengguna('uji-semak-admin-' + tag, 'admin'));
  const guest = crypto.randomUUID();

  const boardAwal = await minta('/api/board?w=utama', { admin: true });
  if (!boardAwal.data?.workspace) {
    await minta('/api/admin/workspace', { method: 'POST', admin: true, body: { id: 'utama', title: 'Papan Utama' } });
  }
  const sec = await minta('/api/admin/section', {
    method: 'POST', admin: true, body: { workspace_id: 'utama', title: 'Ujian semak ' + tag },
  });
  const sectionId = sec.data?.id;

  const board = async (token, adminKey = false) =>
    (await minta('/api/board?w=utama&g=' + encodeURIComponent(guest), { token, admin: adminKey })).data;
  const cariGroup = (d, id) => (d?.checklist_groups || []).find((g) => g.id === id);
  const cariItem = (d, id) => (d?.checklist_items || []).find((i) => i.id === id);

  try {
    console.log('\n[1] Cipta seksyen, item dan sub-item');
    const guestCipta = await minta('/api/checklist/group', {
      method: 'POST', body: { section_id: sectionId, title: 'Cuba tetamu' },
    });
    semak('tetamu tidak boleh cipta seksyen (401)', guestCipta.status === 401, 'status ' + guestCipta.status);

    const g1 = await minta('/api/checklist/group', {
      method: 'POST', token: a.token, body: { section_id: sectionId, title: 'Dokumen & borang' },
    });
    semak('staf boleh cipta seksyen (200)', g1.status === 200 && Boolean(g1.data?.id), 'status ' + g1.status);
    const groupId = g1.data?.id;

    const item1 = await minta('/api/checklist/item', {
      method: 'POST', token: a.token, body: { group_id: groupId, title: 'Siapkan borang serahan yuran' },
    });
    semak('staf boleh tambah item (200)', item1.status === 200 && Boolean(item1.data?.id), 'status ' + item1.status);
    const itemId = item1.data?.id;

    const sub1 = await minta('/api/checklist/item', {
      method: 'POST', token: b.token,
      body: { group_id: groupId, parent_id: itemId, title: 'Nota: bawa fail resit 2026' },
    });
    semak('staf lain boleh tambah sub-item (200)', sub1.status === 200 && Boolean(sub1.data?.id), 'status ' + sub1.status);
    const subId = sub1.data?.id;

    const subNested = await minta('/api/checklist/item', {
      method: 'POST', token: b.token,
      body: { group_id: groupId, parent_id: subId, title: 'Sub-sub tidak dibenarkan' },
    });
    semak('sub-item tidak boleh bersarang (400)', subNested.status === 400, 'status ' + subNested.status);

    const boardGuest = await board();
    semak('board awam pulangkan checklist_groups/checklist_items',
      Array.isArray(boardGuest?.checklist_groups) && Array.isArray(boardGuest?.checklist_items));
    semak('seksyen & item kelihatan di board',
      Boolean(cariGroup(boardGuest, groupId)) && Boolean(cariItem(boardGuest, itemId)) && Boolean(cariItem(boardGuest, subId)));

    console.log('\n[2] Tanda selesai dan keizinan');
    const toggleB = await minta('/api/checklist/item/toggle', {
      method: 'POST', token: b.token, body: { id: itemId, done: true },
    });
    semak('staf boleh tanda selesai (200)', toggleB.status === 200 && toggleB.data?.done === true, 'status ' + toggleB.status);
    const selepasTanda = await board(a.token);
    const itemTanda = cariItem(selepasTanda, itemId);
    semak('status selesai + done_by disimpan',
      itemTanda?.done === true && itemTanda?.done_by === b.username && Number(itemTanda?.done_at) > 0,
      JSON.stringify(itemTanda));

    const toggleA = await minta('/api/checklist/item/toggle', {
      method: 'POST', token: a.token, body: { id: subId, done: true },
    });
    semak('sub-item boleh ditanda (200)', toggleA.status === 200 && toggleA.data?.done === true);

    const renameB = await minta('/api/checklist/group/rename', {
      method: 'POST', token: b.token, body: { id: groupId, title: 'Cuba tukar' },
    });
    semak('staf bukan pencipta tidak boleh tukar tajuk seksyen (403)', renameB.status === 403, 'status ' + renameB.status);
    const renameA = await minta('/api/checklist/group/rename', {
      method: 'POST', token: a.token, body: { id: groupId, title: 'Dokumen yuran & resit' },
    });
    semak('pencipta boleh tukar tajuk seksyen (200)', renameA.status === 200, 'status ' + renameA.status);

    const deleteItemB = await minta('/api/checklist/item/delete', {
      method: 'POST', token: b.token, body: { id: itemId },
    });
    semak('staf bukan pencipta tidak boleh padam item (403)', deleteItemB.status === 403, 'status ' + deleteItemB.status);
    const deleteSubB = await minta('/api/checklist/item/delete', {
      method: 'POST', token: b.token, body: { id: subId },
    });
    semak('pencipta sub-item boleh padam sub-item sendiri (200)', deleteSubB.status === 200, 'status ' + deleteSubB.status);
    const selepasPadamSub = await board(a.token);
    semak('sub-item dipadam tidak dipaparkan', !cariItem(selepasPadamSub, subId));

    console.log('\n[3] Admin dan pembersihan saluran');
    const adminTukar = await minta('/api/checklist/group/rename', {
      method: 'POST', token: admin.token, body: { id: groupId, title: 'Dokumen yuran 2027' },
    });
    semak('admin boleh tukar tajuk seksyen (200)', adminTukar.status === 200, 'status ' + adminTukar.status);

    const padamGroup = await minta('/api/checklist/group/delete', {
      method: 'POST', token: admin.token, body: { id: groupId },
    });
    semak('admin boleh padam seksyen (200)', padamGroup.status === 200, 'status ' + padamGroup.status);
    const selepasPadamGroup = await board(a.token);
    semak('seksyen & item dipadam tidak dipaparkan',
      !cariGroup(selepasPadamGroup, groupId) && !cariItem(selepasPadamGroup, itemId));

    const g2 = await minta('/api/checklist/group', {
      method: 'POST', token: a.token, body: { section_id: sectionId, title: 'Persediaan bilik' },
    });
    const g2Id = g2.data?.id;
    const i2 = await minta('/api/checklist/item', {
      method: 'POST', token: a.token, body: { group_id: g2Id, title: 'Susun meja' },
    });
    semak('seksyen kedua dicipta untuk ujian cleanup', g2.status === 200 && i2.status === 200);
  } finally {
    if (sectionId) await minta('/api/admin/section/delete', { method: 'POST', admin: true, body: { id: sectionId } });
    if (sectionId) {
      const selepas = await board(null, true);
      const sisa = (selepas?.checklist_groups || []).filter((g) => g.section_id === sectionId);
      semak('padam saluran membersihkan senarai semak', sisa.length === 0, 'sisa ' + sisa.length);
    }
  }

  console.log(`\nKeputusan: ${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal ? 1 : 0);
})().catch((e) => {
  console.error('Ujian terhenti: ' + e.message);
  process.exit(1);
});
