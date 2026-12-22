// Papan perbincangan KAFAI As-Syariff Telok Datok - fasa 1.
// Semua kandungan pengguna dipaparkan dengan textContent (bukan innerHTML).

const TEMPATAN = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
const API = TEMPATAN
  ? 'http://127.0.0.1:8787'
  : 'https://papan-worker.asyariff-kafa.workers.dev';
const W = new URLSearchParams(location.search).get('w') || 'utama';
const $ = (id) => document.getElementById(id);
const read = (s, k) => { try { return s.getItem(k) || ''; } catch { return ''; } };
const save = (s, k, v) => { try { s.setItem(k, v); } catch {} };

const guest = read(localStorage, 'papan_guest') || crypto.randomUUID();
save(localStorage, 'papan_guest', guest);
$('name').value = read(localStorage, 'papan_name');
$('name').oninput = () => save(localStorage, 'papan_name', $('name').value);
let adminKey = read(sessionStorage, 'papan_admin');

async function api(path, data) {
  const headers = {};
  if (adminKey) headers['X-Admin-Key'] = adminKey;
  if (data) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { headers, method: data ? 'POST' : 'GET', body: data && JSON.stringify(data) });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error);
  return out;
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
  { latar: '#e3f3ea', teks: '#0a6039' },
  { latar: '#fff2c2', teks: '#755700' },
  { latar: '#fde7e3', teks: '#a0180b' },
  { latar: '#e6effb', teks: '#1d4e89' },
  { latar: '#f0e8fb', teks: '#5b2f8f' },
  { latar: '#e0f4f4', teks: '#0b5e5e' },
];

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
  const kaki = el('div', 'composer__foot');
  const btn = el('button', 'btn btn--primary', label);
  btn.type = 'submit';
  kaki.append(el('span', 'composer__hint', 'Maks 2000 aksara'), btn);
  f.append(ta, kaki);
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    act(async () => {
      if (!$('name').value.trim()) throw new Error('Isi nama anda dahulu.');
      if (!ta.value.trim()) throw new Error('Tulis sesuatu dahulu.');
      await hantar({ name: $('name').value.trim(), guest_id: guest, body: ta.value.trim() });
      ta.value = '';
      if (!adminKey && !padat) alert('Dihantar. Menunggu kelulusan admin.');
    });
  });
  return f;
}

function komen(k, isAdmin) {
  const c = el('article', 'comment');
  const utama = el('div', 'comment__main');
  utama.append(el('span', 'comment__who', k.author_name), el('p', 'comment__body', k.body));
  if (isAdmin) utama.append(butangAdmin('comment', k));
  c.append(avatar(k.author_name, true), utama);
  return c;
}

function pos(p, isAdmin, aksen, semuaKomen) {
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

  const kaki = el('footer', 'post__foot');
  kaki.append(el('span', '', `${senaraiKomen.length} komen`));
  if (isAdmin) kaki.append(butangAdmin('post', p));

  const ruangKomen = el('div', 'post__comments');
  for (const k of senaraiKomen) ruangKomen.append(komen(k, isAdmin));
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
  const d = await api('/api/board?w=' + encodeURIComponent(W));
  const tajuk = d.workspace ? d.workspace.title : 'Papan belum dicipta';
  $('title').textContent = tajuk;
  document.title = `${tajuk} | Papan KAFA`;
  $('addSection').hidden = !d.isAdmin;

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
    for (const p of senaraiPos) lajur.append(pos(p, d.isAdmin, aksen, d.comments));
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

load().catch((e) => { $('msg').textContent = 'Gagal memuatkan: ' + e.message; });
