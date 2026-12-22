// Papan perbincangan KAFAI As-Syariff Telok Datok - fasa 1.
// Semua kandungan pengguna dipaparkan dengan textContent (bukan innerHTML).

const TEMPATAN = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
const API = TEMPATAN
  ? 'http://127.0.0.1:8787'
  : 'https://papan-worker.asyariff-kafa.workers.dev';
const W = new URLSearchParams(location.search).get('w') || 'utama';
const EMOJI = ['👍', '❤️', '😄', '🎉', '👏', '🙏'];
const $ = (id) => document.getElementById(id);
const read = (s, k) => { try { return s.getItem(k) || ''; } catch { return ''; } };
const save = (s, k, v) => { try { s.setItem(k, v); } catch {} };

const guest = read(localStorage, 'papan_guest') || crypto.randomUUID();
save(localStorage, 'papan_guest', guest);
$('name').value = read(localStorage, 'papan_name');
$('name').oninput = () => save(localStorage, 'papan_name', $('name').value);
let adminKey = read(sessionStorage, 'papan_admin');
let sesi = null;
let sessionToken = read(localStorage, 'papan_session');
let googleDimuat = false;

async function api(path, data) {
  const headers = {};
  if (adminKey) headers['X-Admin-Key'] = adminKey;
  if (sessionToken) headers.Authorization = 'Bearer ' + sessionToken;
  if (data) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { headers, method: data ? 'POST' : 'GET', body: data && JSON.stringify(data) });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error);
  return out;
}

async function muatSesi() {
  if (!sessionToken) return;
  try {
    sesi = (await api('/api/auth/me')).user;
  } catch {
    sessionToken = '';
    save(localStorage, 'papan_session', '');
    sesi = null;
  }
}

function kemasUI() {
  const masuk = Boolean(sesi);
  $('userChip').hidden = !masuk;
  if (masuk) $('userChip').textContent = '@' + sesi.username + (sesi.role === 'admin' ? ' · admin' : '');
  $('loginBtn').hidden = masuk;
  $('logoutBtn').hidden = !masuk;
  $('name').closest('label').hidden = masuk;
}

async function loginGoogle(res) {
  $('loginMsg').textContent = '';
  try {
    const d = await api('/api/auth/google', { credential: res.credential });
    sessionToken = d.token;
    save(localStorage, 'papan_session', sessionToken);
    sesi = d.user;
    $('loginDialog').close();
    kemasUI();
    await load();
  } catch (err) {
    $('loginMsg').textContent = err.message;
  }
}

async function mulakanGoogle() {
  if (googleDimuat) return;
  googleDimuat = true;
  let clientId = '';
  try {
    clientId = (await fetch(API + '/api/auth/config').then((r) => r.json())).google_client_id || '';
  } catch {
    return;
  }
  if (!clientId) return;
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.async = true;
  s.defer = true;
  s.onload = () => {
    if (!window.google?.accounts?.id) return;
    google.accounts.id.initialize({
      client_id: clientId,
      callback: loginGoogle,
      auto_select: false,
      ux_mode: 'popup',
    });
    google.accounts.id.renderButton($('googleBtn'), {
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      shape: 'pill',
      width: 260,
      locale: 'ms',
    });
    $('googleWrap').hidden = false;
  };
  document.head.append(s);
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function buangKataNama(nama) {
  return String(nama || '')
    .trim()
    .split(/\s+/)
    .filter((k) => k && !/^(bin|binti|bt|a\/l)$/i.test(k));
}

function singkatan(nama) {
  const kata = buangKataNama(nama);
  if (!kata.length) return '?';
  if (kata.length === 1) return kata[0].slice(0, 2).toUpperCase();
  return kata.slice(0, 2).map((k) => k[0]).join('').toUpperCase();
}

function warnaNama(nama) {
  let h = 0;
  for (const c of String(nama || '')) h = (h * 31 + c.charCodeAt(0)) % 360;
  return { latar: `hsl(${h} 58% 90%)`, teks: `hsl(${h} 45% 28%)` };
}

function avatar(nama, kecil = false) {
  const a = el('span', 'avatar' + (kecil ? ' avatar--sm' : ''), singkatan(nama));
  a.setAttribute('aria-hidden', 'true');
  const w = warnaNama(nama);
  a.style.background = w.latar;
  a.style.color = w.teks;
  return a;
}

const AKSEN = [
  { latar: '#d9f2e4', teks: '#166a46' },
  { latar: '#fff0b8', teks: '#7a5a00' },
  { latar: '#ffe1d6', teks: '#a63c22' },
  { latar: '#dcecff', teks: '#245a96' },
  { latar: '#efe4ff', teks: '#5c3a8c' },
  { latar: '#ffe0ec', teks: '#9c2f58' },
];

/* ---------- Gambar ---------- */

async function sediaGambar(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Pilih fail gambar.');
  const bitmap = await createImageBitmap(file);
  const skala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * skala));
  const h = Math.max(1, Math.round(bitmap.height * skala));
  const kanvas = document.createElement('canvas');
  kanvas.width = w;
  kanvas.height = h;
  kanvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
  if (bitmap.close) bitmap.close();
  const blob = await new Promise((res) => kanvas.toBlob(res, 'image/webp', 0.82));
  if (blob) return blob;
  return new Promise((res) => kanvas.toBlob(res, 'image/jpeg', 0.85));
}

async function muatNaikGambar(blob) {
  const res = await fetch(API + '/api/media', {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'image/jpeg', 'X-Guest-Id': guest },
    body: blob,
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error || 'Gagal memuat naik gambar.');
  return out.key;
}

/* ---------- Reaksi ---------- */

function barReaksi(jenis, item, semua) {
  const kotak = el('span', 'reaksi');
  for (const r of semua.filter((x) => x.target_type === jenis && x.target_id === item.id)) {
    const saya = Number(r.mine) > 0;
    const b = el('button', 'reaksi__btn' + (saya ? ' is-mine' : ''), `${r.emoji} ${r.n}`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(saya));
    b.title = saya ? 'Tarik balik reaksi' : 'Beri reaksi';
    b.onclick = () => act(() => api('/api/react', { target_type: jenis, target_id: item.id, guest_id: guest, emoji: r.emoji }));
    kotak.append(b);
  }

  const tambah = el('button', 'reaksi__btn reaksi__tambah', '+');
  tambah.type = 'button';
  tambah.setAttribute('aria-label', 'Tambah reaksi');
  tambah.setAttribute('aria-expanded', 'false');
  const pilihan = el('span', 'reaksi__pilihan');
  pilihan.hidden = true;
  for (const e of EMOJI) {
    const b = el('button', 'reaksi__emoji', e);
    b.type = 'button';
    b.setAttribute('aria-label', 'Reaksi ' + e);
    b.onclick = () => act(() => api('/api/react', { target_type: jenis, target_id: item.id, guest_id: guest, emoji: e }));
    pilihan.append(b);
  }
  tambah.onclick = () => {
    pilihan.hidden = !pilihan.hidden;
    tambah.setAttribute('aria-expanded', String(!pilihan.hidden));
  };
  kotak.append(tambah, pilihan);
  return kotak;
}

/* ---------- Kad ---------- */

function butangAdmin(jenis, item) {
  const kotak = el('span', 'post__actions');
  for (const [tindakan, label, kelas] of [['approve', 'Lulus', ''], ['delete', 'Padam', 'mini-btn--danger']]) {
    if (tindakan === 'approve' && item.status === 'approved') continue;
    const b = el('button', 'mini-btn' + (kelas ? ' ' + kelas : ''), label);
    b.type = 'button';
    b.onclick = () => act(() => api('/api/admin/moderate', { type: jenis, id: item.id, action: tindakan }));
    kotak.append(b);
  }
  return kotak;
}

function borang(placeholder, hantar, label = 'Hantar', padat = false) {
  const f = el('form', 'composer' + (padat ? ' composer--compact' : ''));
  const ta = el('textarea');
  ta.placeholder = placeholder;
  ta.maxLength = 2000;
  ta.rows = padat ? 2 : 3;
  ta.setAttribute('aria-label', placeholder);

  let mediaKey = '';
  let preview = null;
  let pilih = null;
  if (!padat) {
    const bar = el('div', 'composer__media');
    const fail = el('input');
    fail.type = 'file';
    fail.accept = 'image/*';
    fail.hidden = true;
    pilih = el('button', 'mini-btn', '📷 Gambar');
    pilih.type = 'button';
    preview = el('span', 'composer__preview');
    pilih.onclick = () => fail.click();
    fail.onchange = async () => {
      const file = fail.files && fail.files[0];
      if (!file) return;
      pilih.disabled = true;
      pilih.textContent = 'Memuat naik...';
      try {
        mediaKey = await muatNaikGambar(await sediaGambar(file));
        const im = el('img');
        im.src = `${API}/media/${mediaKey}`;
        im.alt = 'Pratonton gambar';
        const buang = el('button', 'mini-btn mini-btn--danger', 'Buang');
        buang.type = 'button';
        buang.onclick = () => { mediaKey = ''; preview.replaceChildren(); };
        preview.replaceChildren(im, buang);
        $('msg').textContent = '';
      } catch (e) {
        $('msg').textContent = e.message;
      } finally {
        pilih.disabled = false;
        pilih.textContent = '📷 Gambar';
        fail.value = '';
      }
    };
    bar.append(pilih, fail, preview);
    f.append(ta, bar);
  } else {
    f.append(ta);
  }

  const kaki = el('div', 'composer__foot');
  const btn = el('button', 'btn btn--primary', label);
  btn.type = 'submit';
  kaki.append(el('span', 'composer__hint', 'Maks 2000 aksara'), btn);
  f.append(kaki);

  f.addEventListener('submit', (e) => {
    e.preventDefault();
    act(async () => {
      if (!sesi && !$('name').value.trim()) throw new Error('Isi nama anda dahulu.');
      if (!ta.value.trim()) throw new Error('Tulis sesuatu dahulu.');
      await hantar({ name: $('name').value.trim(), guest_id: guest, body: ta.value.trim(), media_key: mediaKey });
      ta.value = '';
      mediaKey = '';
      if (preview) preview.replaceChildren();
      if (!adminKey && !padat) alert('Dihantar. Menunggu kelulusan admin.');
    });
  });
  return f;
}

function komen(k, isAdmin, semuaReaksi) {
  const c = el('article', 'comment');
  const utama = el('div', 'comment__main');
  utama.append(el('span', 'comment__who', k.author_name), el('p', 'comment__body', k.body));
  utama.append(barReaksi('comment', k, semuaReaksi));
  if (isAdmin) utama.append(butangAdmin('comment', k));
  c.append(avatar(k.author_name, true), utama);
  return c;
}

function pos(p, isAdmin, aksen, semuaKomen, semuaReaksi) {
  const senaraiKomen = semuaKomen.filter((k) => k.post_id === p.id);
  const artikel = el('article', 'post' + (p.status === 'pending' ? ' pending' : ''));

  const kepala = el('header', 'post__head');
  kepala.style.background = aksen.latar;
  kepala.style.color = aksen.teks;
  const who = el('div', 'post__who');
  who.append(
    el('strong', '', p.author_name),
    el('span', 'post__meta', p.status === 'pending' ? 'Menunggu kelulusan' : 'Post')
  );
  kepala.append(avatar(p.author_name), who);

  if (p.media_key) {
    const im = el('img', 'post__media');
    im.src = `${API}/media/${p.media_key}`;
    im.alt = 'Gambar dikongsi oleh ' + p.author_name;
    im.loading = 'lazy';
    im.decoding = 'async';
    artikel.append(im);
  }

  const kaki = el('footer', 'post__foot');
  kaki.append(el('span', '', `${senaraiKomen.length} komen`), barReaksi('post', p, semuaReaksi));
  if (isAdmin) kaki.append(butangAdmin('post', p));

  const ruangKomen = el('div', 'post__comments');
  for (const k of senaraiKomen) ruangKomen.append(komen(k, isAdmin, semuaReaksi));
  ruangKomen.append(borang('Tulis komen...', (x) => api('/api/comment', { ...x, post_id: p.id }), 'Komen', true));

  artikel.append(kepala, el('p', 'post__body', p.body), kaki, ruangKomen);
  return artikel;
}

async function act(fn) {
  try {
    await fn();
    $('msg').textContent = '';
    await load();
  } catch (e) {
    $('msg').textContent = e.message;
  }
}

async function load() {
  const d = await api('/api/board?w=' + encodeURIComponent(W) + '&g=' + encodeURIComponent(guest));
  const tajuk = d.workspace ? d.workspace.title : 'Papan belum dicipta';
  $('title').textContent = tajuk;
  document.title = `${tajuk} | Papan KAFA`;
  $('addSection').hidden = !d.isAdmin;
  $('addUser').hidden = !d.isAdmin;

  const papan = $('board');
  papan.replaceChildren();

  if (!d.sections.length) {
    papan.append(el('p', 'empty', d.isAdmin
      ? 'Belum ada section. Tekan "Tambah section" untuk mula.'
      : 'Papan ini belum mempunyai section.'));
    return;
  }

  d.sections.forEach((s, i) => {
    const aksen = AKSEN[i % AKSEN.length];
    const lajur = el('section', 'wall-col');
    const kepala = el('header', 'wall-col__head');
    kepala.style.background = aksen.latar;
    kepala.style.color = aksen.teks;
    const senaraiPos = d.posts.filter((p) => p.section_id === s.id);
    kepala.append(el('h2', 'wall-col__title', s.title), el('span', 'wall-col__count', String(senaraiPos.length)));
    lajur.append(kepala, borang('Tulis post...', (x) => api('/api/post', { ...x, section_id: s.id })));

    if (!senaraiPos.length) lajur.append(el('p', 'empty', 'Belum ada post dalam section ini.'));
    for (const p of senaraiPos) lajur.append(pos(p, d.isAdmin, aksen, d.comments, d.reactions || []));
    papan.append(lajur);
  });
}

$('adminBtn').onclick = () => act(async () => {
  adminKey = prompt('Kunci admin') || '';
  save(sessionStorage, 'papan_admin', adminKey);
  const d = await api('/api/board?w=' + encodeURIComponent(W));
  if (!d.isAdmin) {
    adminKey = '';
    save(sessionStorage, 'papan_admin', '');
    throw new Error('Kunci salah');
  }
  if (!d.workspace) {
    const tajuk = prompt('Nama papan baharu');
    if (tajuk) await api('/api/admin/workspace', { id: W, title: tajuk });
  }
});

$('addSection').onclick = () => {
  const tajuk = prompt('Nama section');
  if (tajuk) act(() => api('/api/admin/section', { workspace_id: W, title: tajuk }));
};

$('loginBtn').onclick = () => {
  $('loginMsg').textContent = '';
  $('loginDialog').showModal();
  $('loginId').focus();
};

$('logoutBtn').onclick = () => act(async () => {
  try { await api('/api/auth/logout', {}); } catch {}
  try { window.google?.accounts?.id?.disableAutoSelect(); } catch {}
  sessionToken = '';
  save(localStorage, 'papan_session', '');
  sesi = null;
  kemasUI();
});

$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const btn = e.submitter || $('loginForm').querySelector('button[type="submit"]');
  btn.disabled = true;
  $('loginMsg').textContent = '';
  (async () => {
    try {
      const d = await api('/api/auth/code', { identifier: $('loginId').value, code: $('loginCode').value });
      sessionToken = d.token;
      save(localStorage, 'papan_session', sessionToken);
      sesi = d.user;
      $('loginDialog').close();
      $('loginForm').reset();
      kemasUI();
      await load();
    } catch (err) {
      $('loginMsg').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  })();
});

$('addUser').onclick = () => {
  $('userMsg').textContent = '';
  $('userResult').hidden = true;
  $('userDialog').showModal();
};

$('userForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const btn = e.submitter || $('userForm').querySelector('button[type="submit"]');
  btn.disabled = true;
  (async () => {
    try {
      const d = await api('/api/admin/user', {
        email: $('newEmail').value,
        username: $('newUsername').value,
        name: $('newName').value,
        role: $('newRole').value,
      });
      $('userResult').hidden = false;
      $('resultUser').textContent = '@' + d.user.username;
      $('resultCode').textContent = d.code;
      $('userMsg').textContent = '';
      $('userForm').reset();
    } catch (err) {
      $('userMsg').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  })();
});

document.querySelectorAll('[data-close]').forEach((b) => {
  b.onclick = () => b.closest('dialog').close();
});

(async () => {
  await muatSesi();
  kemasUI();
  mulakanGoogle();
  await load().catch((e) => { $('msg').textContent = 'Gagal memuatkan: ' + e.message; });
  if (!sesi && new URLSearchParams(location.search).has('login')) $('loginBtn').click();
})();
