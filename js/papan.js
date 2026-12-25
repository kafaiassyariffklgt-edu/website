// Papan komuniti KAFAI As-Syariff Telok Datok: saluran kumpulan, mesej peribadi dan ruang guru.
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
let boardData = null;
let people = [];
let threads = [];
let dmData = null;
let roomData = null;
const state = { view: 'channel', channel: 'all', dmUser: '', roomUser: 'me', voiceRoom: '' };
let postMediaKey = '';
let forcedPw = false;
let editTarget = null;

/* Panggilan suara 1:1 (LiveKit). SDK dimuatkan secara lazy daripada vendor tempatan. */
const panggilan = {
  fasa: 'idle', // idle | memanggil | dering | menyambung | aktif | tamat
  other: '',
  room: null,
  muted: false,
  joining: false,
  mula: 0,
  timer: null,
  poll: null,
  pesan: '',
};
let sdkLiveKit = null;

/* Bilik suara berkumpulan (LiveKit): signaling D1 + audio SFU. */
const suara = {
  senarai: [],
  bilik: null,
  poll: null,
  lk: null,
  peranan: '',
  mic: false,
  sig: '',
  sambung: false,
  cubaPada: 0,
};

/* Notifikasi DM dalam tab: polling ringan + bunyi + badge tajuk. */
const TAJUK_ASAL = document.title;
const BUNYI_KEY = 'papan_bunyi';
let bunyiAktif = read(localStorage, BUNYI_KEY) !== '0';
let audioCtx = null;
let baselineDM = null;
let pollDM = null;

const bolehKomuniti = () => Boolean(sesi && sesi.has_password);

async function api(path, data) {
  const headers = {};
  if (adminKey) headers['X-Admin-Key'] = adminKey;
  if (sessionToken) headers.Authorization = 'Bearer ' + sessionToken;
  if (data) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { headers, method: data ? 'POST' : 'GET', body: data && JSON.stringify(data) });
  const out = await res.json();
  if (!res.ok) {
    const err = new Error(out.error);
    err.code = out.code;
    err.status = res.status;
    throw err;
  }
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
  if (bolehKomuniti()) mulaPantauDM();
  else hentiPantauDM();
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
    if (!sesi.has_password) bukaDialogPassword(true);
  } catch (err) {
    $('loginMsg').textContent = err.message;
  }
}

function pautanLogin() {
  const u = new URL(location.href);
  u.searchParams.set('login', '1');
  return u.toString();
}

function pautanKongsiWhatsApp(username, code) {
  // wa.me tanpa nombor membuka pemilih penerima dalam WhatsApp.
  const mesej = [
    'Assalamualaikum. Akaun Papan KAFA anda telah disediakan.',
    '',
    `Username: ${username}`,
    `Kod sekali guna: ${code} (sah 7 hari, sekali guna)`,
    'Atau guna username + kata laluan pertama yang admin berikan.',
    '',
    `Log masuk: ${pautanLogin()}`,
    'Selepas log masuk, anda wajib menetapkan kata laluan sendiri sebelum menggunakan saluran, DM dan ruang peribadi.',
    'Jangan kongsi mesej ini di grup awam.',
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(mesej)}`;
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

/* ---------- Utiliti paparan ---------- */

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

const FORMAT_MASA = new Intl.DateTimeFormat('ms-MY', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});

function masa(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || !n) return '';
  try { return FORMAT_MASA.format(new Date(n)); } catch { return ''; }
}

const FORMAT_MASA_PENUH = new Intl.DateTimeFormat('ms-MY', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function masaPenuh(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || !n) return '—';
  try { return FORMAT_MASA_PENUH.format(new Date(n)); } catch { return '—'; }
}

function isoMasa(ts) {
  const n = Number(ts);
  return Number.isFinite(n) && n ? new Date(n).toISOString() : '';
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

/* ---------- Kad saluran ---------- */

const EDIT_API = { post: '/api/post/edit', comment: '/api/comment/edit', dm: '/api/dm/edit', room: '/api/room/edit' };
const DELETE_API = { post: '/api/post/delete', comment: '/api/comment/delete', dm: '/api/dm/delete', room: '/api/room/delete' };
const LABEL_KANDUNGAN = { post: 'post', comment: 'komen', dm: 'mesej', room: 'mesej' };

function butangTindakan(jenis, item, isAdmin = false) {
  const kotak = el('span', 'post__actions');
  if (item.can_edit) {
    const b = el('button', 'mini-btn', 'Edit');
    b.type = 'button';
    b.onclick = () => bukaDialogEdit(jenis, item);
    kotak.append(b);
  }
  if (item.can_delete) {
    const b = el('button', 'mini-btn mini-btn--danger', 'Padam');
    b.type = 'button';
    b.onclick = () => padamKandungan(jenis, item);
    kotak.append(b);
  }
  if (isAdmin && item.status !== 'approved') {
    const b = el('button', 'mini-btn', 'Lulus');
    b.type = 'button';
    b.onclick = () => act(() => api('/api/admin/moderate', { type: jenis, id: item.id, action: 'approve' }));
    kotak.append(b);
  }
  return kotak.childElementCount ? kotak : null;
}

function bukaDialogEdit(jenis, item) {
  editTarget = { jenis, id: item.id };
  $('editTitle').textContent = 'Edit ' + (LABEL_KANDUNGAN[jenis] || 'kandungan');
  $('editBody').value = item.body || '';
  $('editMsg').textContent = '';
  if (!$('editDialog').open) $('editDialog').showModal();
  $('editBody').focus();
}

function padamKandungan(jenis, item) {
  const label = LABEL_KANDUNGAN[jenis] || 'kandungan';
  const nota = jenis === 'post'
    ? ' Komen, reaksi dan gambar berkaitan juga akan dipadam.'
    : jenis === 'comment'
      ? ' Reaksi berkaitan juga akan dipadam.'
      : jenis === 'dm'
        ? ' Penerima akan melihat “Mesej dipadam”.'
        : '';
  if (!confirm(`Padam ${label} ini?${nota}`)) return;
  act(() => api(DELETE_API[jenis], { id: item.id, guest_id: guest }));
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

function borangRingkas(placeholder, hantar, label = 'Hantar') {
  const f = el('form', 'composer');
  const ta = el('textarea');
  ta.placeholder = placeholder;
  ta.maxLength = 2000;
  ta.rows = 2;
  ta.setAttribute('aria-label', placeholder);

  const kaki = el('div', 'composer__foot');
  const btn = el('button', 'btn btn--primary', label);
  btn.type = 'submit';
  kaki.append(el('span', 'composer__hint', 'Maks 2000 aksara'), btn);
  f.append(ta, kaki);

  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const teks = ta.value.trim();
    if (!teks) return;
    btn.disabled = true;
    act(async () => {
      await hantar(teks);
    }, true).finally(() => { btn.disabled = false; });
  });
  return f;
}

function komen(k, isAdmin, semuaReaksi) {
  const c = el('article', 'comment');
  const utama = el('div', 'comment__main');
  const who = el('span', 'comment__who', k.author_name);
  if (k.edited_at) who.append(el('span', 'penanda-diedit', ' (diedit)'));
  utama.append(who, el('p', 'comment__body', k.body));
  utama.append(barReaksi('comment', k, semuaReaksi));
  const tindakan = butangTindakan('comment', k, isAdmin);
  if (tindakan) utama.append(tindakan);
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
  const meta = el('span', 'post__meta');
  meta.append(p.status === 'pending' ? 'Menunggu kelulusan' : 'Post');
  if (p.created_at) {
    meta.append(' · ');
    const t = el('time', '', masa(p.created_at));
    t.dateTime = isoMasa(p.created_at);
    meta.append(t);
  }
  if (p.edited_at) meta.append(el('span', 'penanda-diedit', ' · (diedit)'));
  who.append(el('strong', '', p.author_name), meta);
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
  const tindakan = butangTindakan('post', p, isAdmin);
  if (tindakan) kaki.append(tindakan);

  const ruangKomen = el('div', 'post__comments');
  for (const k of senaraiKomen) ruangKomen.append(komen(k, isAdmin, semuaReaksi));
  ruangKomen.append(borang('Tulis komen...', (x) => api('/api/comment', { ...x, post_id: p.id }), 'Komen', true));

  artikel.append(kepala, el('p', 'post__body', p.body), kaki, ruangKomen);
  return artikel;
}

/* ---------- Muat data ---------- */

async function muatBoard() {
  boardData = await api('/api/board?w=' + encodeURIComponent(W) + '&g=' + encodeURIComponent(guest));
  const ids = boardData.sections.map((s) => s.id);
  if (!state.channel) state.channel = 'all';
  else if (state.channel !== 'all' && !ids.includes(state.channel)) state.channel = 'all';
  $('addSection').hidden = !boardData.isAdmin;
  $('addUser').hidden = !boardData.isAdmin;
}

async function muatKomuniti() {
  if (!bolehKomuniti()) {
    people = [];
    threads = [];
    return;
  }
  const [p, t] = await Promise.all([api('/api/community/people'), api('/api/dm/threads')]);
  people = p.people || [];
  threads = t.threads || [];
}

async function muatAktif() {
  dmData = null;
  roomData = null;
  if (!bolehKomuniti()) return;
  if (state.view === 'dm' && state.dmUser) {
    try {
      dmData = await api('/api/dm?u=' + encodeURIComponent(state.dmUser));
      threads = (await api('/api/dm/threads')).threads || [];
    } catch (e) {
      state.view = 'channel';
      state.dmUser = '';
      $('msg').textContent = e.message;
    }
  } else if (state.view === 'room') {
    const q = state.roomUser && state.roomUser !== 'me' ? '?u=' + encodeURIComponent(state.roomUser) : '';
    try {
      roomData = await api('/api/room' + q);
    } catch (e) {
      state.view = 'channel';
      state.roomUser = 'me';
      $('msg').textContent = e.message;
    }
  }
}

async function load() {
  await muatBoard();
  if (sesi && !sesi.has_password) {
    people = [];
    threads = [];
    dmData = null;
    roomData = null;
  } else {
    await muatKomuniti();
    await muatAktif();
  }
  renderSemua();
}

/* ---------- Notifikasi DM dalam tab ---------- */

function dapatkanAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function mainkanBunyi() {
  if (!bunyiAktif) return;
  const ctx = dapatkanAudio();
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  [880, 1174.66].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = now + i * 0.12;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  });
}

// AudioContext hanya dibenarkan berbunyi selepas satu gerak isyarat pengguna.
document.addEventListener('pointerdown', () => { if (bunyiAktif) dapatkanAudio(); }, { once: true });
document.addEventListener('keydown', () => { if (bunyiAktif) dapatkanAudio(); }, { once: true });

function kemasTajukDM(jumlah) {
  document.title = jumlah > 0 ? `(${jumlah}) ${TAJUK_ASAL}` : TAJUK_ASAL;
}

function tunaikanToast(judul, username) {
  const host = $('toastHost');
  if (!host) return;
  const item = el('div', 'toast');
  item.append(el('span', 'toast__icon', '💬'));

  const body = el('div', 'toast__body');
  body.append(el('strong', '', judul));
  if (username) body.append(el('span', '', '@' + username));
  item.append(body);

  if (username) {
    const buka = el('button', 'mini-btn', 'Buka');
    buka.type = 'button';
    buka.onclick = () => { item.remove(); bukaDM(username); };
    item.append(buka);
  }

  const tutup = el('button', 'mini-btn', '×');
  tutup.type = 'button';
  tutup.setAttribute('aria-label', 'Tutup notifikasi');
  tutup.onclick = () => item.remove();
  item.append(tutup);

  host.append(item);
  setTimeout(() => item.remove(), 9000);
}

function setBaselineDM(list) {
  baselineDM = new Map();
  for (const t of list) {
    const nama = t.other?.username;
    if (nama) baselineDM.set(nama, Number(t.unread) || 0);
  }
}

async function semakDMBaru() {
  if (!bolehKomuniti()) return;
  try {
    const list = (await api('/api/dm/threads')).threads || [];
    const jumlah = list.reduce((n, t) => n + (Number(t.unread) || 0), 0);
    kemasTajukDM(jumlah);

    if (!baselineDM) {
      setBaselineDM(list);
      return;
    }

    for (const t of list) {
      const nama = t.other?.username;
      if (!nama) continue;
      const sebelum = baselineDM.get(nama) || 0;
      const kini = Number(t.unread) || 0;
      const sedangBuka = state.view === 'dm' && state.dmUser === nama && !document.hidden;
      if (kini > sebelum && !sedangBuka) {
        mainkanBunyi();
        tunaikanToast('Mesej baharu', nama);
      }
      baselineDM.set(nama, kini);
    }
  } catch {
    // Polling senyap: ralat rangkaian tidak mengganggu papan.
  }
}

function mulaPantauDM() {
  if (pollDM) clearInterval(pollDM);
  baselineDM = null;
  pollDM = setInterval(semakDMBaru, 8000);
  semakDMBaru();
}

function hentiPantauDM() {
  if (pollDM) clearInterval(pollDM);
  pollDM = null;
  baselineDM = null;
  kemasTajukDM(0);
}

async function act(fn, ringan = false) {
  try {
    await fn();
    $('msg').textContent = '';
    if (ringan) {
      await muatKomuniti();
      await muatAktif();
      renderSemua();
    } else {
      await load();
    }
  } catch (e) {
    $('msg').textContent = e.message;
  }
}

/* ---------- Navigasi sisi ---------- */

function itemSide({ label, meta = '', badge = 0, aktif = false, onclick, awalan = '', kelas = '' }) {
  const b = el('button', 'side-item' + (kelas ? ' ' + kelas : '') + (aktif ? ' is-active' : ''));
  b.type = 'button';
  if (aktif) b.setAttribute('aria-current', 'page');
  const teks = el('span', 'side-item__text');
  teks.append(el('span', 'side-item__label', (awalan ? awalan + ' ' : '') + label));
  if (meta) teks.append(el('span', 'side-item__meta', meta));
  b.append(teks);
  if (badge > 0) b.append(el('span', 'side-badge', badge > 99 ? '99+' : String(badge)));
  b.onclick = onclick;
  return b;
}

/* Program akan datang: dibaca terus daripada data/aktiviti.json awam. */

const BULAN_PROGRAM = [
  'Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun',
  'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis',
];
const programPapan = { status: 'memuatkan', items: [], semua: [], timer: null };

function tarikhMalaysiaPapan() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuala_Lumpur',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const nilai = Object.fromEntries(
      parts.filter((p) => p.type !== 'literal').map((p) => [p.type, p.value])
    );
    return `${nilai.year}-${nilai.month}-${nilai.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function pecahTarikhProgram(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return null;
  return { tahun: Number(m[1]), bulan: Number(m[2]), hari: Number(m[3]) };
}

function formatTarikhProgram(mula, tamat) {
  const a = pecahTarikhProgram(mula);
  const b = pecahTarikhProgram(tamat || mula);
  if (!a) return '';
  if (!b || (a.tahun === b.tahun && a.bulan === b.bulan && a.hari === b.hari)) {
    return `${a.hari} ${BULAN_PROGRAM[a.bulan - 1]} ${a.tahun}`;
  }
  if (a.tahun === b.tahun && a.bulan === b.bulan) {
    return `${a.hari}-${b.hari} ${BULAN_PROGRAM[b.bulan - 1]} ${b.tahun}`;
  }
  if (a.tahun === b.tahun) {
    return `${a.hari} ${BULAN_PROGRAM[a.bulan - 1]} - ${b.hari} ${BULAN_PROGRAM[b.bulan - 1]} ${a.tahun}`;
  }
  return `${a.hari} ${BULAN_PROGRAM[a.bulan - 1]} ${a.tahun} - ${b.hari} ${BULAN_PROGRAM[b.bulan - 1]} ${b.tahun}`;
}

function binaKumpulanProgram() {
  const kumpulan = el('section', 'side-group side-program-group');
  kumpulan.id = 'sideProgramGroup';
  kumpulan.setAttribute('aria-labelledby', 'sideProgramTitle');
  const tajuk = el('h2', 'side-title', 'Program akan datang');
  tajuk.id = 'sideProgramTitle';
  kumpulan.append(tajuk);

  if (programPapan.status === 'memuatkan') {
    kumpulan.append(el('p', 'side-hint', 'Memuatkan program...'));
    return kumpulan;
  }
  if (programPapan.status === 'ralat') {
    kumpulan.append(el('p', 'side-hint', 'Program tidak dapat dimuatkan buat masa ini.'));
  } else if (!programPapan.items.length) {
    kumpulan.append(el('p', 'side-hint', 'Tiada program akan datang direkodkan.'));
  } else {
    const senarai = el('div', 'side-program-list');
    const hariIni = tarikhMalaysiaPapan();
    programPapan.items.slice(0, 4).forEach((item, index) => {
      const pautan = el('a', 'side-program');
      pautan.href = 'program.html?slug=' + encodeURIComponent(item.slug || item.id || '');
      const meta = el('span', 'side-program__meta');
      meta.append(el('span', 'side-program__date', formatTarikhProgram(item.tarikh, item.tarikh_tamat)));
      if (index === 0) meta.append(el('span', 'side-program__flag', 'Terdekat'));
      if (item.tarikh <= hariIni && item.tarikh_tamat >= hariIni) {
        meta.append(el('span', 'side-program__flag side-program__flag--now', 'Hari ini'));
      }
      pautan.append(meta);
      pautan.append(el('span', 'side-program__title', item.tajuk || 'Program'));
      if (item.kategori) pautan.append(el('span', 'side-program__cat', item.kategori));
      senarai.append(pautan);
    });
    kumpulan.append(senarai);
    if (programPapan.items.length > 4) {
      kumpulan.append(el('p', 'side-hint', `+${programPapan.items.length - 4} program lain di halaman Takwim.`));
    }
  }

  const pautan = el('div', 'side-program__links');
  const takwim = el('a', '', 'Takwim penuh');
  takwim.href = 'takwim.html';
  const semua = el('a', '', 'Semua program');
  semua.href = 'program.html';
  pautan.append(takwim, semua);
  kumpulan.append(pautan);
  return kumpulan;
}

function segarSemulaProgramSide() {
  const lama = $('sideProgramGroup');
  if (lama) lama.replaceWith(binaKumpulanProgram());
}

/* Dashboard milestone program: laluan kereta api, garis masa dan pop-up masa. */

const HARI_MINGGU_PROGRAM = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const programDash = { route: null, dialogItem: null };

function hariMingguProgram(iso) {
  const t = pecahTarikhProgram(iso);
  if (!t) return '';
  return HARI_MINGGU_PROGRAM[new Date(Date.UTC(t.tahun, t.bulan - 1, t.hari)).getUTCDay()];
}

function epokMalaysia(iso, jam = 0, minit = 0) {
  const t = pecahTarikhProgram(iso);
  if (!t) return NaN;
  return Date.UTC(t.tahun, t.bulan - 1, t.hari, jam - 8, minit, 0, 0);
}

function parseJulatMasa(teks) {
  const s = String(teks || '').toLowerCase();
  const re = /(\d{1,2})[.:](\d{2})\s*(pagi|tengah hari|petang|malam)?/g;
  const hasil = [];
  let m;
  while ((m = re.exec(s)) && hasil.length < 2) {
    let jam = Number(m[1]);
    const minit = Number(m[2]);
    const sesi = m[3] || '';
    if (sesi === 'petang' || sesi === 'malam' || sesi === 'tengah hari') jam += jam < 12 ? 12 : 0;
    else if (sesi === 'pagi' && jam === 12) jam = 0;
    if (jam > 23 || minit > 59) continue;
    hasil.push({ jam, minit });
  }
  return hasil;
}

function masaProgram(item) {
  const julat = parseJulatMasa(item.masa);
  const mula = julat[0]
    ? epokMalaysia(item.tarikh, julat[0].jam, julat[0].minit)
    : epokMalaysia(item.tarikh, 0, 0);
  let tamat;
  if (item.tarikh_tamat && item.tarikh_tamat > item.tarikh) {
    tamat = epokMalaysia(item.tarikh_tamat, 23, 59) + 59999;
  } else if (julat[1]) {
    tamat = epokMalaysia(item.tarikh, julat[1].jam, julat[1].minit) + 59999;
  } else {
    tamat = epokMalaysia(item.tarikh, 23, 59) + 59999;
  }
  if (!(tamat > mula)) tamat = mula + 3600000;
  return { mula, tamat };
}

function statusMasaProgram(item, now = Date.now()) {
  const { mula, tamat } = masaProgram(item);
  const hariIni = tarikhMalaysiaPapan();
  if (item.tarikh <= hariIni && hariIni <= item.tarikh_tamat) {
    return { fasa: now < mula ? 'akan' : 'kini', mula, tamat };
  }
  return { fasa: now < mula ? 'akan' : 'lepas', mula, tamat };
}

function kiraanProgram(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    hari: Math.floor(total / 86400),
    jam: Math.floor((total % 86400) / 3600),
    minit: Math.floor((total % 3600) / 60),
    saat: total % 60,
  };
}

function duaDigit(n) { return String(n).padStart(2, '0'); }

function teksKiraan(ms) {
  const k = kiraanProgram(ms);
  const jam = `${duaDigit(k.jam)}:${duaDigit(k.minit)}:${duaDigit(k.saat)}`;
  return k.hari > 0 ? `${k.hari} hari ${jam}` : jam;
}

function labelStatusProgram(item) {
  const hariIni = tarikhMalaysiaPapan();
  if (item.tarikh <= hariIni && hariIni <= item.tarikh_tamat) return 'Hari ini';
  const a = pecahTarikhProgram(item.tarikh);
  const t = pecahTarikhProgram(hariIni);
  if (!a || !t) return '';
  const beza = Math.round(
    (Date.UTC(a.tahun, a.bulan - 1, a.hari) - Date.UTC(t.tahun, t.bulan - 1, t.hari)) / 86400000
  );
  if (beza <= 0) return 'Hari ini';
  if (beza === 1) return 'Esok';
  return `${beza} hari lagi`;
}

function asasKemajuanProgram(item) {
  const lepas = (programPapan.semua || [])
    .filter((p) => p.tarikh_tamat < item.tarikh)
    .sort((a, b) => a.tarikh_tamat.localeCompare(b.tarikh_tamat));
  if (lepas.length) {
    const akhir = lepas[lepas.length - 1];
    const tamat = masaProgram(akhir).tamat;
    if (tamat < masaProgram(item).mula) return { asas: tamat, label: akhir };
  }
  return { asas: masaProgram(item).mula - 7 * 86400000, label: null };
}

function kemajuanKeProgram(item, now = Date.now()) {
  const status = statusMasaProgram(item, now);
  if (status.fasa !== 'akan') return 1;
  const { asas } = asasKemajuanProgram(item);
  const julat = status.mula - asas;
  if (!(julat > 0)) return 1;
  return Math.min(1, Math.max(0, (now - asas) / julat));
}

function binaLaluanProgram(items) {
  const tunjuk = items.slice(0, 4);
  const next = tunjuk[0];
  const asas = asasKemajuanProgram(next);
  const jumlah = tunjuk.length + 1;
  const pusat = (i) => ((i + 0.5) / jumlah) * 100;
  const mulaPos = pusat(0);
  const posNext = pusat(1);
  const akhirPos = pusat(jumlah - 1);
  const frac = kemajuanKeProgram(next);
  const x = mulaPos + frac * (posNext - mulaPos);

  const route = el('div', 'dash-route');
  route.setAttribute('aria-hidden', 'true');
  const inner = el('div', 'dash-route__inner');
  inner.dataset.mula = String(mulaPos);
  inner.dataset.next = String(posNext);
  inner.style.setProperty('--dash-start', mulaPos.toFixed(2) + '%');
  inner.style.setProperty('--dash-end', akhirPos.toFixed(2) + '%');
  inner.style.setProperty('--dash-x', x.toFixed(2) + '%');
  programDash.route = inner;

  inner.append(el('div', 'dash-route__rail'));
  inner.append(el('div', 'dash-route__fill'));
  const train = el('div', 'dash-route__train');
  train.id = 'dashRouteTrain';
  train.append(el('span', 'dash-route__train-icon', '🚆'));
  inner.append(train);

  const stesen = el('ol', 'dash-route__stations');
  const asal = el('li', 'dash-station dash-station--origin');
  asal.append(el('span', 'dash-station__dot'));
  const labelAsal = el('span', 'dash-station__label');
  if (asas.label) {
    labelAsal.append(el('span', 'dash-station__date', formatTarikhProgram(asas.label.tarikh, asas.label.tarikh_tamat)));
    labelAsal.append(el('span', 'dash-station__title', asas.label.tajuk || 'Program lepas'));
  } else {
    labelAsal.append(el('span', 'dash-station__date', 'Hari ini'));
    labelAsal.append(el('span', 'dash-station__title', 'Mula laluan'));
  }
  asal.append(labelAsal);
  stesen.append(asal);

  tunjuk.forEach((item, i) => {
    const li = el(
      'li',
      'dash-station dash-station--program'
        + (i === 0 ? ' dash-station--next' : '')
        + (i === tunjuk.length - 1 ? ' dash-station--last' : '')
    );
    li.onclick = () => bukaDialogMasaProgram(item);
    li.append(el('span', 'dash-station__dot'));
    const label = el('span', 'dash-station__label');
    label.append(el('span', 'dash-station__date', formatTarikhProgram(item.tarikh, item.tarikh_tamat)));
    label.append(el('span', 'dash-station__title', item.tajuk || 'Program'));
    li.append(label);
    stesen.append(li);
  });
  inner.append(stesen);
  route.append(inner);
  return route;
}

function lukisDashProgram() {
  const sec = $('dashboardProgram');
  if (!sec) return;
  const head = sec.querySelector('.dash-program__head');
  [...sec.children].forEach((anak) => { if (anak !== head) anak.remove(); });
  programDash.route = null;

  if (programPapan.status === 'memuatkan') {
    sec.append(el('p', 'dash-program__empty', 'Memuatkan laluan program...'));
    return;
  }
  if (programPapan.status === 'ralat') {
    sec.append(el('p', 'dash-program__empty', 'Laluan program tidak dapat dimuatkan buat masa ini.'));
    return;
  }
  const items = programPapan.items || [];
  if (!items.length) {
    sec.append(el('p', 'dash-program__empty', 'Tiada program akan datang direkodkan buat masa ini.'));
    return;
  }

  const next = items[0];
  const status = statusMasaProgram(next);
  const ringkas = el('div', 'dash-program__summary');

  const kad = el('button', 'dash-program__next');
  kad.type = 'button';
  kad.setAttribute('aria-haspopup', 'dialog');
  kad.onclick = () => bukaDialogMasaProgram(next);
  kad.append(el(
    'span',
    'dash-program__badge',
    labelStatusProgram(next) === 'Hari ini' ? 'Hari ini' : 'Program terdekat'
  ));
  kad.append(el('strong', 'dash-program__next-title', next.tajuk || 'Program'));
  const metaTeks = [
    formatTarikhProgram(next.tarikh, next.tarikh_tamat),
    next.masa,
    next.kategori,
  ].filter(Boolean).join(' · ');
  kad.append(el('span', 'dash-program__next-meta', metaTeks));
  ringkas.append(kad);

  const jam = el('button', 'dash-program__clock');
  jam.type = 'button';
  jam.setAttribute('aria-haspopup', 'dialog');
  jam.setAttribute('aria-label', `Buka pop-up masa untuk ${next.tajuk || 'program terdekat'}`);
  jam.onclick = () => bukaDialogMasaProgram(next);
  jam.append(el('span', 'dash-program__clock-label', status.fasa === 'kini' ? 'Program hari ini' : 'Kiraan masa'));
  const nilai = el('strong', 'dash-program__clock-value');
  nilai.id = 'dashCountdown';
  nilai.textContent = status.fasa === 'akan'
    ? teksKiraan(status.mula - Date.now())
    : status.fasa === 'kini' ? 'Hari ini' : 'Selesai';
  jam.append(nilai);
  ringkas.append(jam);
  sec.append(ringkas);

  sec.append(binaLaluanProgram(items));

  const senarai = el('ol', 'dash-timeline');
  items.slice(0, 6).forEach((item, index) => {
    const li = el('li', 'dash-timeline__row' + (index === 0 ? ' is-next' : ''));
    const btn = el('button', 'dash-timeline__item');
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.onclick = () => bukaDialogMasaProgram(item);
    btn.append(el('span', 'dash-timeline__node'));
    const badan = el('span', 'dash-timeline__body');
    const tarikh = formatTarikhProgram(item.tarikh, item.tarikh_tamat);
    const hari = hariMingguProgram(item.tarikh);
    badan.append(el('span', 'dash-timeline__date', hari ? `${hari}, ${tarikh}` : tarikh));
    badan.append(el('strong', 'dash-timeline__title', item.tajuk || 'Program'));
    const meta = [item.kategori, item.masa].filter(Boolean).join(' · ');
    if (meta) badan.append(el('span', 'dash-timeline__meta', meta));
    btn.append(badan);
    btn.append(el('span', 'dash-timeline__badge', labelStatusProgram(item)));
    li.append(btn);
    senarai.append(li);
  });
  sec.append(senarai);

  if (items.length > 6) {
    sec.append(el('p', 'dash-program__more', `+${items.length - 6} program lain di halaman Takwim.`));
  }

  const kaki = el('div', 'dash-program__foot');
  kaki.append(el('p', 'dash-program__hint', 'Tekan stesen atau kad untuk pop-up masa program.'));
  const pautan = el('div', 'dash-program__links');
  const takwim = el('a', '', 'Takwim penuh');
  takwim.href = 'takwim.html';
  const semua = el('a', '', 'Semua program');
  semua.href = 'program.html';
  pautan.append(takwim, semua);
  kaki.append(pautan);
  sec.append(kaki);
}

function kemasJamProgram() {
  const next = programPapan.items && programPapan.items[0];
  if (!next) return;
  const now = Date.now();
  const status = statusMasaProgram(next, now);
  const kira = $('dashCountdown');
  if (kira) {
    kira.textContent = status.fasa === 'akan'
      ? teksKiraan(status.mula - now)
      : status.fasa === 'kini' ? 'Hari ini' : 'Selesai';
  }
  if (programDash.route) {
    const frac = kemajuanKeProgram(next, now);
    const mulaPos = Number(programDash.route.dataset.mula) || 0;
    const posNext = Number(programDash.route.dataset.next) || 0;
    const x = mulaPos + frac * (posNext - mulaPos);
    programDash.route.style.setProperty('--dash-x', x.toFixed(2) + '%');
  }
  kemasDialogMasaProgram(now);
}

function mulakanJamProgram() {
  if (programPapan.timer) clearInterval(programPapan.timer);
  programPapan.timer = setInterval(kemasJamProgram, 1000);
}

function bukaDialogMasaProgram(item) {
  if (!item) return;
  programDash.dialogItem = item;
  const lencana = labelStatusProgram(item);
  $('masaProgramStatus').textContent = [item.kategori, lencana].filter(Boolean).join(' · ');
  $('masaProgramTitle').textContent = item.tajuk || 'Program';
  const tarikh = formatTarikhProgram(item.tarikh, item.tarikh_tamat);
  const hari = hariMingguProgram(item.tarikh);
  $('masaDialogTarikh').textContent = hari ? `${hari}, ${tarikh}` : tarikh;
  $('masaDialogMasa').textContent = item.masa || 'Sepanjang hari';
  $('masaDialogLokasi').textContent = item.lokasi || 'KAFAI As-Syariff Telok Datok';
  $('masaDialogKategori').textContent = item.kategori || 'Program';
  $('masaDialogHint').textContent = item.ringkas || item.caption || '';
  const pautan = $('masaDialogLink');
  pautan.href = 'program.html?slug=' + encodeURIComponent(item.slug || item.id || '');
  pautan.hidden = !(item.slug || item.id);
  if (!$('masaProgramDialog').open) $('masaProgramDialog').showModal();
  kemasDialogMasaProgram(Date.now());
}

function kemasDialogMasaProgram(now = Date.now()) {
  const item = programDash.dialogItem;
  const dialog = $('masaProgramDialog');
  if (!item || !dialog || !dialog.open) return;
  const kira = $('masaDialogKira');
  const label = $('masaDialogLabel');
  if (!kira || !label) return;
  const status = statusMasaProgram(item, now);
  if (status.fasa === 'akan') {
    const k = kiraanProgram(status.mula - now);
    const unit = [['Hari', k.hari], ['Jam', k.jam], ['Minit', k.minit], ['Saat', k.saat]];
    const seg = unit.map(([nama, nilai]) => {
      const kotak = el('span', 'masa-dialog__seg');
      kotak.append(el('strong', 'masa-dialog__nilai', duaDigit(nilai)));
      kotak.append(el('span', 'masa-dialog__unit', nama));
      return kotak;
    });
    kira.replaceChildren(...seg);
    label.textContent = 'Kiraan masa ke program';
  } else if (status.fasa === 'kini') {
    kira.replaceChildren(el('span', 'masa-dialog__kini', 'Hari ini'));
    label.textContent = 'Program sedang berlangsung';
  } else {
    kira.replaceChildren(el('span', 'masa-dialog__kini', 'Selesai'));
    label.textContent = 'Program telah selesai';
  }
}

async function muatProgramPapan() {
  try {
    const res = await fetch('../data/aktiviti.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Data program tidak sah.');
    const hariIni = tarikhMalaysiaPapan();
    const disahkan = data
      .filter((item) => item && item.status === 'disahkan' && item.tarikh)
      .map((item) => {
        const tarikh = String(item.tarikh);
        const tamatMentah = String(item.tarikh_tamat || '');
        return {
          ...item,
          tarikh,
          tarikh_tamat: tamatMentah && tamatMentah >= tarikh ? tamatMentah : tarikh,
        };
      })
      .sort((a, b) => a.tarikh.localeCompare(b.tarikh));
    programPapan.semua = disahkan;
    programPapan.items = disahkan.filter(
      (item) => item.status_program !== 'selesai' && item.tarikh_tamat >= hariIni
    );
    programPapan.status = 'siap';
  } catch (err) {
    console.error('Program akan datang: gagal memuatkan data -', err.message);
    programPapan.status = 'ralat';
    programPapan.items = [];
    programPapan.semua = [];
  }
  lukisDashProgram();
  mulakanJamProgram();
  segarSemulaProgramSide();
}

function renderSide() {
  const nav = $('sideNav');
  nav.replaceChildren();

  const saluran = el('div', 'side-group');
  saluran.append(el('h2', 'side-title', 'Saluran'));
  saluran.append(itemSide({
    label: 'Semua saluran', awalan: '#',
    aktif: state.view === 'channel' && state.channel === 'all',
    onclick: () => tukarChannel('all'),
  }));
  const sections = boardData?.sections || [];
  for (const s of sections) {
    saluran.append(itemSide({
      label: s.title, awalan: '#',
      aktif: state.view === 'channel' && state.channel === s.id,
      onclick: () => tukarChannel(s.id),
    }));
  }
  if (!sections.length) saluran.append(el('p', 'side-hint', 'Belum ada saluran.'));
  nav.append(saluran);

  const dmGroup = el('div', 'side-group');
  dmGroup.append(el('h2', 'side-title', 'Mesej Peribadi'));
  if (!sesi) {
    dmGroup.append(el('p', 'side-hint', 'Log masuk untuk chat peribadi dengan guru lain.'));
  } else if (!bolehKomuniti()) {
    dmGroup.append(el('p', 'side-hint', 'Tetapkan kata laluan anda untuk membuka mesej peribadi.'));
  } else {
    dmGroup.append(itemSide({
      label: 'Mesej baharu', awalan: '+',
      kelas: 'side-item--new',
      onclick: bukaDialogAhli,
    }));
    if (!threads.length) dmGroup.append(el('p', 'side-hint', 'Belum ada perbualan.'));
    for (const t of threads) {
      dmGroup.append(itemSide({
        label: '@' + t.other.username,
        meta: t.last_body || '',
        badge: Number(t.unread) || 0,
        aktif: state.view === 'dm' && state.dmUser === t.other.username,
        onclick: () => bukaDM(t.other.username),
      }));
    }
  }
  nav.append(dmGroup);

  const ruang = el('div', 'side-group');
  ruang.append(el('h2', 'side-title', 'Ruang Peribadi'));
  if (!sesi) {
    ruang.append(el('p', 'side-hint', 'Log masuk untuk buka ruang guru.'));
  } else if (!bolehKomuniti()) {
    ruang.append(el('p', 'side-hint', 'Tetapkan kata laluan anda untuk membuka ruang peribadi.'));
  } else {
    ruang.append(itemSide({
      label: 'Ruang saya',
      meta: '@' + sesi.username,
      aktif: state.view === 'room' && (state.roomUser === 'me' || state.roomUser === sesi.username),
      onclick: () => bukaRuang('me'),
    }));
    const lain = people.filter((p) => p.username !== sesi.username);
    for (const p of lain) {
      ruang.append(itemSide({
        label: '@' + p.username,
        aktif: state.view === 'room' && state.roomUser === p.username,
        onclick: () => bukaRuang(p.username),
      }));
    }
    if (!lain.length) ruang.append(el('p', 'side-hint', 'Belum ada guru lain lagi.'));
  }
  nav.append(ruang);

  const kumpulanSuara = el('div', 'side-group');
  kumpulanSuara.append(el('h2', 'side-title', 'Bilik Suara'));
  if (!sesi) {
    kumpulanSuara.append(el('p', 'side-hint', 'Log masuk untuk bual suara dengan guru lain.'));
  } else if (!bolehKomuniti()) {
    kumpulanSuara.append(el('p', 'side-hint', 'Tetapkan kata laluan anda untuk membuka bilik suara.'));
  } else {
    kumpulanSuara.append(itemSide({
      label: 'Bilik suara',
      awalan: '🎙',
      meta: state.voiceRoom && suara.bilik ? 'Dalam bilik: ' + suara.bilik.title : '',
      aktif: state.view === 'voice',
      onclick: () => { bukaBilikSuara(); },
    }));
  }
  nav.append(kumpulanSuara);
  nav.append(binaKumpulanProgram());
}

function tutupSideMudah() {
  $('papanSide').classList.remove('is-open');
  $('sideToggle').setAttribute('aria-expanded', 'false');
}

function tukarChannel(id) {
  state.view = 'channel';
  state.channel = id;
  dmData = null;
  roomData = null;
  $('msg').textContent = '';
  tutupSideMudah();
  renderSemua();
  window.scrollTo(0, 0);
}

async function bukaDM(username) {
  state.view = 'dm';
  state.dmUser = username;
  tutupSideMudah();
  await muatAktif();
  renderSemua();
  const feed = document.querySelector('.chat__feed');
  if (feed) feed.scrollTop = feed.scrollHeight;
}

async function bukaRuang(username) {
  state.view = 'room';
  state.roomUser = username || 'me';
  tutupSideMudah();
  await muatAktif();
  renderSemua();
  window.scrollTo(0, 0);
}

function lukisSenaraiAhli(tapis) {
  const list = $('peopleList');
  list.replaceChildren();
  const q = String(tapis || '').trim().toLowerCase();
  const lain = people.filter((p) => p.username !== sesi?.username && (!q || p.username.toLowerCase().includes(q)));
  if (!lain.length) {
    list.append(el('p', 'empty', 'Tiada pengguna ditemui.'));
    return;
  }
  for (const p of lain) {
    const b = el('button', 'people-item');
    b.type = 'button';
    b.append(avatar(p.username, true), el('strong', '', '@' + p.username));
    if (p.role === 'admin') b.append(el('span', 'people-role', 'Admin'));
    b.onclick = () => {
      $('peopleDialog').close();
      bukaDM(p.username);
    };
    list.append(b);
  }
}

function bukaDialogAhli() {
  if (!bolehKomuniti()) {
    if (sesi) bukaDialogPassword(true);
    else $('loginBtn').click();
    return;
  }
  $('peopleSearch').value = '';
  lukisSenaraiAhli('');
  $('peopleDialog').showModal();
  $('peopleSearch').focus();
}

/* ---------- Paparan utama ---------- */

function paparGate({ kicker, title, sub, text, label = 'Log masuk', action }) {
  $('kicker').textContent = kicker;
  $('title').textContent = title;
  $('sub').textContent = sub;
  $('fabPost').hidden = true;
  const view = $('view');
  view.className = 'papan-view';
  const box = el('div', 'gate');
  box.append(el('p', 'gate__title', text));
  const b = el('button', 'btn btn--primary', label);
  b.type = 'button';
  b.onclick = action || (() => $('loginBtn').click());
  box.append(b);
  view.replaceChildren(box);
}

function paparGateKomuniti(kicker, title, sub) {
  if (!sesi) {
    paparGate({
      kicker, title, sub,
      text: title === 'Ruang Peribadi'
        ? 'Log masuk untuk membuka ruang peribadi guru.'
        : 'Log masuk untuk menghantar mesej peribadi kepada guru lain.',
    });
    return;
  }
  paparGate({
    kicker, title, sub,
    text: 'Tetapkan kata laluan anda dahulu untuk membuka ciri komuniti ini.',
    label: 'Tetapkan kata laluan',
    action: () => bukaDialogPassword(true),
  });
}

/* ---------- Senarai semak persediaan ---------- */

function bolehEditSemak() {
  return Boolean(boardData?.isAdmin || (sesi && sesi.has_password));
}

function bolehPadamSemak(row) {
  return Boolean(boardData?.isAdmin || (sesi && row.created_by === sesi.username));
}

function semakCheckbox(item, bolehEdit) {
  const kotak = el('input');
  kotak.type = 'checkbox';
  kotak.checked = Boolean(item.done);
  kotak.disabled = !bolehEdit;
  kotak.setAttribute('aria-label', 'Tanda selesai: ' + item.title);
  if (item.done && item.done_by) kotak.title = 'Disemak oleh @' + item.done_by;
  kotak.onchange = async () => {
    const done = kotak.checked;
    kotak.disabled = true;
    try {
      await api('/api/checklist/item/toggle', { id: item.id, done });
      await load();
      $('msg').textContent = '';
    } catch (e) {
      kotak.checked = !done;
      kotak.disabled = !bolehEdit;
      $('msg').textContent = e.message;
    }
  };
  return kotak;
}

function butangPadamSemakItem(item) {
  const b = el('button', 'mini-btn mini-btn--danger', 'Padam');
  b.type = 'button';
  b.setAttribute('aria-label', 'Padam item: ' + item.title);
  b.onclick = () => {
    if (confirm(`Padam item "${item.title}"?`)) {
      act(() => api('/api/checklist/item/delete', { id: item.id }));
    }
  };
  return b;
}

function barisSemakSub(item, opsi) {
  const li = el('li', 'semak-item semak-item--sub' + (item.done ? ' is-done' : ''));
  const baris = el('div', 'semak-item__row');
  const label = el('label', 'semak-check');
  label.append(semakCheckbox(item, opsi.bolehEdit), el('span', 'semak-item__text', item.title));
  baris.append(label);
  if (opsi.penuh && opsi.bolehEdit && bolehPadamSemak(item)) baris.append(butangPadamSemakItem(item));
  li.append(baris);
  return li;
}

function barisSemakItem(item, subs, groupId, opsi) {
  const li = el('li', 'semak-item' + (item.done ? ' is-done' : ''));
  const baris = el('div', 'semak-item__row');
  const label = el('label', 'semak-check');
  label.append(semakCheckbox(item, opsi.bolehEdit), el('span', 'semak-item__text', item.title));
  baris.append(label);
  if (item.done && item.done_by) baris.append(el('span', 'semak-item__by', '@' + item.done_by));
  if (opsi.penuh && opsi.bolehEdit && bolehPadamSemak(item)) baris.append(butangPadamSemakItem(item));
  li.append(baris);

  if (subs.length || (opsi.penuh && opsi.bolehEdit)) {
    if (subs.length) {
      const subUl = el('ul', 'semak-sub');
      for (const sub of subs) subUl.append(barisSemakSub(sub, opsi));
      li.append(subUl);
    }
    if (opsi.penuh && opsi.bolehEdit) {
      const detail = el('details', 'semak-sub-add');
      detail.append(el('summary', '', '+ Sub-item / nota'));
      const form = el('form', 'semak-add semak-add--sub');
      const inp = el('input', 'semak-add__input');
      inp.type = 'text';
      inp.maxLength = 200;
      inp.placeholder = 'Tambah sub-item atau nota persediaan...';
      inp.setAttribute('aria-label', 'Tambah sub-item untuk ' + item.title);
      const btn = el('button', 'mini-btn', 'Tambah');
      btn.type = 'submit';
      form.append(inp, btn);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = inp.value.trim();
        if (!title) return;
        btn.disabled = true;
        await act(() => api('/api/checklist/item', { group_id: groupId, parent_id: item.id, title }));
        btn.disabled = false;
      });
      detail.append(form);
      li.append(detail);
    }
  }
  return li;
}

function panelSemak(sectionId, penuh = true) {
  const groups = (boardData?.checklist_groups || []).filter((g) => g.section_id === sectionId);
  const items = boardData?.checklist_items || [];
  const bolehEdit = bolehEditSemak();
  if (!penuh && !groups.length) return null;

  const panel = el('section', 'semak');
  panel.setAttribute('aria-label', 'Senarai semak persediaan');
  const kepala = el('header', 'semak__head');
  const kiri = el('div', 'semak__title-wrap');
  kiri.append(el('p', 'semak__kicker', 'Persediaan'), el('h3', 'semak__title', 'Senarai semak'));
  const idGroups = new Set(groups.map((g) => g.id));
  const semua = items.filter((i) => idGroups.has(i.group_id));
  const siap = semua.filter((i) => i.done).length;
  kepala.append(kiri, el('span', 'semak__progress', `${siap}/${semua.length} selesai`));
  panel.append(kepala);

  if (!bolehEdit) {
    panel.append(el('p', 'semak__hint', 'Log masuk sebagai staf untuk menanda atau menambah senarai semak.'));
  }
  if (!groups.length) {
    panel.append(el('p', 'semak__empty', bolehEdit
      ? 'Belum ada senarai semak. Tambah seksyen di bawah.'
      : 'Belum ada senarai semak untuk saluran ini.'));
  }

  for (const g of groups) {
    const kotak = el('article', 'semak-group');
    const gh = el('header', 'semak-group__head');
    const itemsG = items.filter((i) => i.group_id === g.id);
    const siapG = itemsG.filter((i) => i.done).length;
    gh.append(
      el('h4', 'semak-group__title', g.title),
      el('span', 'semak-group__count', `${siapG}/${itemsG.length}`)
    );
    if (penuh && bolehPadamSemak(g)) {
      const btnTajuk = el('button', 'mini-btn', 'Tajuk');
      btnTajuk.type = 'button';
      btnTajuk.setAttribute('aria-label', 'Tukar tajuk seksyen: ' + g.title);
      btnTajuk.onclick = () => {
        const baru = prompt('Tukar tajuk seksyen:', g.title);
        if (baru && baru.trim() && baru.trim() !== g.title) {
          act(() => api('/api/checklist/group/rename', { id: g.id, title: baru.trim().slice(0, 120) }));
        }
      };
      const btnPadam = el('button', 'mini-btn mini-btn--danger', 'Padam');
      btnPadam.type = 'button';
      btnPadam.onclick = () => {
        if (confirm(`Padam seksyen "${g.title}" dan semua item senarai semak?`)) {
          act(() => api('/api/checklist/group/delete', { id: g.id }));
        }
      };
      gh.append(btnTajuk, btnPadam);
    }
    kotak.append(gh);

    const top = itemsG.filter((i) => !i.parent_id);
    if (!top.length) {
      kotak.append(el('p', 'semak__empty', 'Belum ada item.'));
    } else {
      const ul = el('ul', 'semak-list');
      for (const item of top) {
        const subs = itemsG.filter((i) => i.parent_id === item.id);
        ul.append(barisSemakItem(item, subs, g.id, { penuh, bolehEdit }));
      }
      kotak.append(ul);
    }

    if (penuh && bolehEdit) {
      const form = el('form', 'semak-add');
      const inp = el('input', 'semak-add__input');
      inp.type = 'text';
      inp.maxLength = 200;
      inp.placeholder = 'Tambah item semak...';
      inp.setAttribute('aria-label', 'Tambah item senarai semak');
      const btn = el('button', 'mini-btn', 'Tambah');
      btn.type = 'submit';
      form.append(inp, btn);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = inp.value.trim();
        if (!title) return;
        btn.disabled = true;
        await act(() => api('/api/checklist/item', { group_id: g.id, title }));
        btn.disabled = false;
      });
      kotak.append(form);
    }
    panel.append(kotak);
  }

  if (penuh && bolehEdit) {
    const form = el('form', 'semak-add semak-add--group');
    const inp = el('input', 'semak-add__input');
    inp.type = 'text';
    inp.maxLength = 120;
    inp.placeholder = 'Tambah seksyen / tajuk senarai semak...';
    inp.setAttribute('aria-label', 'Tajuk seksyen senarai semak baharu');
    const btn = el('button', 'btn btn--primary', 'Tambah seksyen');
    btn.type = 'submit';
    form.append(inp, btn);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = inp.value.trim();
      if (!title) return;
      btn.disabled = true;
      await act(() => api('/api/checklist/group', { section_id: sectionId, title }));
      btn.disabled = false;
    });
    panel.append(form);
  }

  if (!penuh) {
    const btn = el('button', 'mini-btn', bolehEdit ? 'Buka saluran untuk urus' : 'Buka saluran');
    btn.type = 'button';
    btn.onclick = () => tukarChannel(sectionId);
    panel.append(btn);
  }
  return panel;
}

function renderSaluran() {
  const view = $('view');
  const d = boardData;
  if (!d) {
    $('fabPost').hidden = true;
    $('kicker').textContent = 'Ruang perbincangan';
    $('title').textContent = 'Papan KAFA';
    view.className = 'papan-view';
    view.replaceChildren(el('p', 'empty', 'Memuatkan papan...'));
    return;
  }
  $('fabPost').hidden = !d.sections.length;

  if (state.channel === 'all') {
    $('kicker').textContent = 'Saluran kumpulan';
    $('title').textContent = d.workspace ? d.workspace.title : 'Papan belum dicipta';
    $('sub').textContent = 'Wall perbincangan · post dan komen dipaparkan selepas diluluskan admin.';
    if (!d.sections.length) {
      view.className = 'papan-view';
      view.replaceChildren(el('p', 'empty', d.isAdmin
        ? 'Belum ada saluran. Tekan "Tambah section" untuk mula.'
        : 'Papan ini belum mempunyai saluran.'));
      return;
    }
    view.className = 'papan-view wall';
    view.replaceChildren();
    d.sections.forEach((s, i) => {
      const aksen = AKSEN[i % AKSEN.length];
      const lajur = el('section', 'wall-col');
      const kepala = el('header', 'wall-col__head');
      kepala.style.background = aksen.latar;
      kepala.style.color = aksen.teks;
      const senaraiPos = d.posts.filter((p) => p.section_id === s.id);
      kepala.append(el('h2', 'wall-col__title', s.title), el('span', 'wall-col__count', String(senaraiPos.length)));
      lajur.append(kepala);
      const semakRingkas = panelSemak(s.id, false);
      if (semakRingkas) lajur.append(semakRingkas);
      if (!senaraiPos.length) lajur.append(el('p', 'empty', 'Belum ada post dalam section ini.'));
      for (const p of senaraiPos) lajur.append(pos(p, d.isAdmin, aksen, d.comments, d.reactions || []));
      view.append(lajur);
    });
    return;
  }

  const s = d.sections.find((x) => x.id === state.channel) || d.sections[0];
  if (!s) {
    $('fabPost').hidden = true;
    $('kicker').textContent = 'Saluran kumpulan';
    $('title').textContent = d.workspace ? d.workspace.title : 'Papan';
    $('sub').textContent = 'Belum ada saluran lagi.';
    view.className = 'papan-view';
    view.replaceChildren(el('p', 'empty', d.isAdmin
      ? 'Belum ada saluran. Tekan "Tambah section" untuk mula.'
      : 'Papan ini belum mempunyai saluran.'));
    return;
  }
  state.channel = s.id;
  const idx = d.sections.indexOf(s);
  const aksen = AKSEN[idx % AKSEN.length];
  $('kicker').textContent = 'Saluran kumpulan';
  $('title').textContent = '# ' + s.title;
  $('sub').textContent = 'Saluran kumpulan · post dan komen dipaparkan selepas diluluskan admin.';
  view.className = 'papan-view';
  view.replaceChildren();
  const senaraiPos = d.posts.filter((p) => p.section_id === s.id);
  const kepala = el('header', 'wall-col__head wall-grid__head');
  kepala.style.background = aksen.latar;
  kepala.style.color = aksen.teks;
  kepala.append(el('h2', 'wall-col__title', s.title), el('span', 'wall-col__count', String(senaraiPos.length)));
  view.append(kepala);
  view.append(panelSemak(s.id, true));
  const grid = el('div', 'wall-grid');
  if (!senaraiPos.length) grid.append(el('p', 'empty', 'Belum ada post dalam saluran ini.'));
  for (const p of senaraiPos) grid.append(pos(p, d.isAdmin, aksen, d.comments, d.reactions || []));
  view.append(grid);
}

function tambahRakamVoice(form, username) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return;
  const kaki = form.querySelector('.composer__foot');
  if (!kaki) return;

  const btn = el('button', 'mini-btn', '🎤 Rakam');
  btn.type = 'button';
  const batal = el('button', 'mini-btn mini-btn--danger', 'Batal');
  batal.type = 'button';
  batal.hidden = true;
  kaki.insertBefore(btn, kaki.lastElementChild);
  kaki.insertBefore(batal, kaki.lastElementChild);

  let recorder = null;
  let chunks = [];
  let stream = null;
  let started = 0;
  let timer = null;
  let dibatalkan = false;

  const bersih = () => {
    if (timer) clearInterval(timer);
    timer = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    recorder = null;
    chunks = [];
    btn.textContent = '🎤 Rakam';
    batal.hidden = true;
  };

  const berhenti = () => {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  btn.onclick = async () => {
    if (recorder) { berhenti(); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const jenis = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
      recorder = jenis ? new MediaRecorder(stream, { mimeType: jenis }) : new MediaRecorder(stream);
      chunks = [];
      dibatalkan = false;
      started = Date.now();

      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => {
        const durasi = Math.min(120, Math.max(1, Math.round((Date.now() - started) / 1000)));
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        bersih();
        if (dibatalkan || !blob.size) return;

        btn.disabled = true;
        try {
          const res = await fetch(API + '/api/dm/audio', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + sessionToken, 'Content-Type': blob.type },
            body: blob,
          });
          const out = await res.json();
          if (!res.ok) throw new Error(out.error || 'Gagal memuat naik audio');
          await api('/api/dm', { to: username, body: '', media_key: out.key, media_durasi: durasi });
          await load();
        } catch (e) {
          $('msg').textContent = e.message;
        } finally {
          btn.disabled = false;
        }
      };

      recorder.start();
      btn.textContent = '⏹ Hantar';
      batal.hidden = false;
      timer = setInterval(() => {
        const s = Math.round((Date.now() - started) / 1000);
        btn.textContent = `⏹ Hantar (${s}s)`;
        if (s >= 60) berhenti();
      }, 500);
    } catch (e) {
      bersih();
      $('msg').textContent = 'Mikrofon tidak dibenarkan: ' + e.message;
    }
  };

  batal.onclick = () => { dibatalkan = true; berhenti(); };
}

/* ---------- Panggilan suara DM (LiveKit) ---------- */

function muatLiveKit() {
  if (window.LivekitClient) return Promise.resolve(window.LivekitClient);
  if (sdkLiveKit) return sdkLiveKit;
  sdkLiveKit = new Promise((selesai, gagal) => {
    const s = document.createElement('script');
    s.src = '../js/vendor/livekit/livekit-client.umd.js';
    s.async = true;
    s.onload = () => (window.LivekitClient
      ? selesai(window.LivekitClient)
      : gagal(new Error('SDK LiveKit tidak dimuatkan.')));
    s.onerror = () => gagal(new Error('SDK LiveKit gagal dimuatkan.'));
    document.head.append(s);
  }).catch((e) => {
    sdkLiveKit = null;
    throw e;
  });
  return sdkLiveKit;
}

const hantarIsyarat = (to, action) => api('/api/call', { to, action });

function hentiTimerPanggilan() {
  if (panggilan.timer) clearInterval(panggilan.timer);
  panggilan.timer = null;
}

function kemasTimerPanggilan() {
  const t = $('callTimer');
  if (!t) return;
  if (panggilan.fasa !== 'aktif' || !panggilan.mula) {
    t.hidden = true;
    t.textContent = '00:00';
    return;
  }
  const s = Math.max(0, Math.floor((Date.now() - panggilan.mula) / 1000));
  t.hidden = false;
  t.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function mulaTimerPanggilan() {
  hentiTimerPanggilan();
  panggilan.timer = setInterval(kemasTimerPanggilan, 1000);
  kemasTimerPanggilan();
}

function kemasPantauPanggilan() {
  const perlu = Boolean(sesi && bolehKomuniti() &&
    (state.view === 'dm' || !['idle', 'tamat'].includes(panggilan.fasa)));
  if (perlu && !panggilan.poll) panggilan.poll = setInterval(semakPanggilan, 3000);
  if (!perlu && panggilan.poll) {
    clearInterval(panggilan.poll);
    panggilan.poll = null;
  }
}

function tutupPanggilan() {
  if (panggilan.room) {
    try { panggilan.room.disconnect(); } catch {}
    panggilan.room = null;
  }
  hentiTimerPanggilan();
  panggilan.fasa = 'idle';
  panggilan.other = '';
  panggilan.muted = false;
  panggilan.joining = false;
  panggilan.mula = 0;
  panggilan.pesan = '';
  const audio = $('callAudio');
  if (audio) {
    audio.replaceChildren();
    audio.hidden = true;
  }
  renderPanggilan();
  kemasPantauPanggilan();
}

function tamatPanggilan(pesan, hantar = true) {
  const other = panggilan.other;
  const room = panggilan.room;
  panggilan.room = null;
  panggilan.fasa = 'tamat';
  panggilan.pesan = pesan || 'Panggilan tamat.';
  if (room) {
    try { room.disconnect(); } catch {}
  }
  if (hantar && other) hantarIsyarat(other, 'end').catch(() => {});
  hentiTimerPanggilan();
  const audio = $('callAudio');
  if (audio) {
    audio.replaceChildren();
    audio.hidden = true;
  }
  renderPanggilan();
  setTimeout(() => {
    // Jangan tutup panggilan baharu jika pengguna mula semula dalam 4 saat.
    if (panggilan.fasa === 'tamat') tutupPanggilan();
  }, 4000);
}

async function mulaPanggilan(username) {
  if (!bolehKomuniti() || !username) return;
  if (!['idle', 'tamat'].includes(panggilan.fasa)) {
    renderPanggilan();
    return;
  }
  panggilan.other = username;
  panggilan.fasa = 'memanggil';
  panggilan.pesan = '';
  renderPanggilan();
  kemasPantauPanggilan();
  try {
    await hantarIsyarat(username, 'ring');
  } catch (e) {
    tamatPanggilan('Panggilan gagal: ' + e.message, false);
  }
}

async function sertaiPanggilan() {
  if (panggilan.joining || panggilan.room) return;
  panggilan.joining = true;
  panggilan.fasa = 'menyambung';
  renderPanggilan();
  let room = null;
  try {
    const t = await api('/api/call/token', { to: panggilan.other });
    const LK = await muatLiveKit();
    room = new LK.Room({ adaptiveStream: true, dynacast: true });
    room.on(LK.RoomEvent.TrackSubscribed, (track) => {
      if (track.kind !== 'audio') return;
      const audio = track.attach();
      audio.autoplay = true;
      $('callAudio').append(audio);
      $('callAudio').hidden = false;
      audio.play?.().catch(() => {});
    });
    room.on(LK.RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((e) => e.remove());
    });
    room.on(LK.RoomEvent.Disconnected, () => {
      if (panggilan.fasa === 'aktif' || panggilan.fasa === 'menyambung') {
        tamatPanggilan('Panggilan tamat.', false);
      }
    });
    room.on(LK.RoomEvent.ParticipantConnected, renderPanggilan);
    room.on(LK.RoomEvent.ParticipantDisconnected, renderPanggilan);
    await room.connect(t.url, t.token);
    try { await room.startAudio(); } catch {}
    await room.localParticipant.setMicrophoneEnabled(true);
    panggilan.room = room;
    panggilan.muted = false;
    panggilan.fasa = 'aktif';
    panggilan.mula = Date.now();
    mulaTimerPanggilan();
  } catch (e) {
    if (room) {
      try { room.disconnect(); } catch {}
    }
    tamatPanggilan('Panggilan gagal: ' + e.message, false);
    return;
  } finally {
    panggilan.joining = false;
  }
  renderPanggilan();
}

async function terimaPanggilan() {
  try {
    await hantarIsyarat(panggilan.other, 'accept');
  } catch (e) {
    tamatPanggilan('Panggilan gagal: ' + e.message, false);
    return;
  }
  await sertaiPanggilan();
}

function tolakPanggilan() {
  const other = panggilan.other;
  tamatPanggilan('Panggilan ditolak.', false);
  if (other) hantarIsyarat(other, 'reject').catch(() => {});
}

async function togolMute() {
  if (!panggilan.room) return;
  const mute = !panggilan.muted;
  try {
    await panggilan.room.localParticipant.setMicrophoneEnabled(!mute);
    panggilan.muted = mute;
  } catch (e) {
    $('msg').textContent = 'Mikrofon: ' + e.message;
  }
  renderPanggilan();
}

async function semakPanggilan() {
  if (!sesi || !bolehKomuniti()) return;
  const u = panggilan.other || (state.view === 'dm' ? state.dmUser : '');
  if (!u || panggilan.fasa === 'tamat' || panggilan.joining) return;
  let st;
  try {
    st = await api('/api/call?u=' + encodeURIComponent(u));
  } catch {
    return;
  }
  if (st.status === 'idle') {
    if (panggilan.fasa === 'memanggil' || panggilan.fasa === 'dering') tamatPanggilan('Tiada jawapan.', false);
    return;
  }
  if (st.status === 'ringing') {
    if (panggilan.fasa === 'idle' && !st.caller) {
      panggilan.other = st.from;
      panggilan.fasa = 'dering';
      renderPanggilan();
    }
    return;
  }
  if (st.status === 'accepted') {
    if (panggilan.fasa === 'memanggil' || panggilan.fasa === 'dering') await sertaiPanggilan();
    return;
  }
  if (st.status === 'rejected') {
    if (panggilan.fasa === 'memanggil') tamatPanggilan('Panggilan ditolak.', false);
    return;
  }
  if (st.status === 'ended') {
    if (panggilan.fasa !== 'idle') tamatPanggilan('Panggilan tamat.', false);
  }
}

function butangPanggilan(label, onclick, kelas = '') {
  const b = el('button', 'mini-btn' + (kelas ? ' ' + kelas : ''), label);
  b.type = 'button';
  b.onclick = onclick;
  return b;
}

function renderPanggilan() {
  const dock = $('callDock');
  if (!dock) return;
  if (panggilan.fasa === 'idle') {
    dock.hidden = true;
    return;
  }
  dock.hidden = false;
  const nama = panggilan.other ? '@' + panggilan.other : 'pengguna';
  $('callTitle').textContent = 'Panggilan suara' + (panggilan.other ? ' · ' + nama : '');
  const status = $('callStatus');
  const actions = $('callActions');
  actions.replaceChildren();
  kemasTimerPanggilan();

  if (panggilan.fasa === 'memanggil') {
    status.textContent = 'Memanggil ' + nama + '… menunggu jawapan.';
    actions.append(butangPanggilan('Tamat', () => tamatPanggilan('Panggilan dibatalkan.'), 'mini-btn--danger'));
  } else if (panggilan.fasa === 'dering') {
    status.textContent = nama + ' memanggil anda.';
    actions.append(
      butangPanggilan('Terima', terimaPanggilan, 'mini-btn--terima'),
      butangPanggilan('Tolak', tolakPanggilan, 'mini-btn--danger')
    );
  } else if (panggilan.fasa === 'menyambung') {
    status.textContent = 'Menyambung panggilan…';
    actions.append(butangPanggilan('Tamat', () => tamatPanggilan('Panggilan dibatalkan.'), 'mini-btn--danger'));
  } else if (panggilan.fasa === 'aktif') {
    const lain = panggilan.room?.remoteParticipants?.size || 0;
    status.textContent = lain
      ? 'Tersambung dengan ' + nama + '.'
      : 'Tersambung. Menunggu ' + nama + ' menyertai…';
    const mute = butangPanggilan(panggilan.muted ? '🔇 Buka mikrofon' : '🎤 Senyapkan', togolMute);
    mute.setAttribute('aria-pressed', String(panggilan.muted));
    actions.append(mute, butangPanggilan('Tamat', () => tamatPanggilan('Panggilan tamat.'), 'mini-btn--danger'));
  } else if (panggilan.fasa === 'tamat') {
    status.textContent = panggilan.pesan || 'Panggilan tamat.';
  }
}

/* ---------- Bilik suara berkumpulan (LiveKit) ---------- */

const SUARA_POLL_MS = 4000;

function labelSuara(role) {
  return role === 'host' ? 'Hos' : role === 'speaker' ? 'Speaker' : 'Pendengar';
}

function hentiPollSuara() {
  if (suara.poll) clearInterval(suara.poll);
  suara.poll = null;
}

function putusAudioSuara() {
  if (suara.lk) {
    try { suara.lk.disconnect(); } catch {}
  }
  suara.lk = null;
  suara.peranan = '';
  suara.mic = false;
  $('voiceAudio')?.replaceChildren();
}

async function muatSenaraiSuara() {
  if (!bolehKomuniti()) {
    suara.senarai = [];
    return;
  }
  suara.senarai = (await api('/api/voice/rooms')).rooms || [];
}

/** Selaraskan mikrofon tempatan dengan peranan dan keadaan mute di pelayan. */
async function kemasMicSuara() {
  if (!suara.lk || !suara.bilik?.me) return;
  const saya = suara.bilik.me;
  const boleh = saya.role === 'host' || saya.role === 'speaker';
  const nyala = boleh && !saya.muted;
  if (suara.mic === nyala) return;
  try {
    await suara.lk.localParticipant.setMicrophoneEnabled(nyala);
    suara.mic = nyala;
  } catch (e) {
    suara.mic = false;
    if (nyala) $('msg').textContent = 'Mikrofon tidak dibenarkan: ' + e.message;
  }
}

/** Sambung audio LiveKit. Paksa = putus dan sambung semula (peranan berubah). */
async function sambungAudioSuara(paksa = false) {
  const bilik = suara.bilik;
  if (!bilik || bilik.status !== 'live' || !bilik.me) return;
  const peranan = bilik.me.role;
  if (!paksa && suara.lk && suara.peranan === peranan) {
    await kemasMicSuara();
    return;
  }
  if (suara.sambung) return;
  suara.sambung = true;
  putusAudioSuara();
  try {
    const t = await api('/api/voice/token', { room_id: bilik.id });
    const LK = await muatLiveKit();
    const room = new LK.Room({ adaptiveStream: true, dynacast: true });
    room.on(LK.RoomEvent.TrackSubscribed, (track) => {
      if (track.kind !== 'audio') return;
      const audio = track.attach();
      audio.autoplay = true;
      $('voiceAudio').append(audio);
      audio.play?.().catch(() => {});
    });
    room.on(LK.RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((e) => e.remove());
    });
    room.on(LK.RoomEvent.Disconnected, () => {
      if (suara.lk === room) {
        suara.lk = null;
        suara.peranan = '';
        suara.mic = false;
      }
    });
    await room.connect(t.url, t.token);
    try { await room.startAudio(); } catch {}
    suara.lk = room;
    suara.peranan = t.role || peranan;
    suara.cubaPada = 0;
    await kemasMicSuara();
  } catch (e) {
    $('msg').textContent = 'Audio bilik: ' + e.message;
  } finally {
    suara.sambung = false;
  }
}

function mulaPollSuara() {
  hentiPollSuara();
  suara.poll = setInterval(() => { semakBilikSuara(); }, SUARA_POLL_MS);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && suara.poll) semakBilikSuara();
});

async function semakBilikSuara() {
  const id = state.voiceRoom;
  if (!id || !bolehKomuniti()) return;
  try {
    const d = await api('/api/voice/room?id=' + encodeURIComponent(id));
    const bilik = d.room;
    if (!bilik) return;
    suara.bilik = bilik;
    if (bilik.status !== 'live' || !bilik.me) {
      const sebab = bilik.status !== 'live'
        ? 'Bilik suara telah ditamatkan oleh hos.'
        : 'Anda telah dikeluarkan daripada bilik suara.';
      hentiPollSuara();
      putusAudioSuara();
      state.voiceRoom = '';
      suara.bilik = null;
      suara.sig = '';
      $('msg').textContent = sebab;
      try { await muatSenaraiSuara(); } catch {}
      renderSemua();
      return;
    }
    const sig = JSON.stringify({
      role: bilik.me.role,
      muted: bilik.me.muted,
      hand: bilik.me.hand_raised,
      locked: bilik.locked,
      status: bilik.status,
      peserta: bilik.participants.map((p) => [p.user_id, p.role, p.hand_raised, p.muted]),
    });
    const berubah = sig !== suara.sig;
    suara.sig = sig;
    if (suara.lk && suara.peranan !== bilik.me.role) {
      await sambungAudioSuara(true);
    } else if (!suara.lk && Date.now() - suara.cubaPada > 15000) {
      // Sambung semula selepas terputus, dengan had cubaan setiap 15s.
      suara.cubaPada = Date.now();
      await sambungAudioSuara();
    } else {
      await kemasMicSuara();
    }
    if (berubah && state.view === 'voice') renderVoice();
  } catch (e) {
    if (e.status === 401 || e.status === 403 || e.status === 404) {
      hentiPollSuara();
      putusAudioSuara();
      state.voiceRoom = '';
      suara.bilik = null;
      suara.sig = '';
      $('msg').textContent = e.status === 401
        ? 'Sesi tamat. Log masuk semula untuk menyertai bilik suara.'
        : 'Bilik suara tidak lagi tersedia.';
      renderSemua();
    }
  }
}

async function masukBilikSuara(id) {
  if (!bolehKomuniti()) {
    if (sesi) bukaDialogPassword(true);
    else $('loginBtn').click();
    return;
  }
  try {
    await api('/api/voice/join', { room_id: id });
    state.view = 'voice';
    state.voiceRoom = id;
    tutupSideMudah();
    suara.bilik = (await api('/api/voice/room?id=' + encodeURIComponent(id))).room;
    suara.sig = '';
    try { await muatSenaraiSuara(); } catch {}
    renderSemua();
    mulaPollSuara();
    await sambungAudioSuara();
  } catch (e) {
    $('msg').textContent = e.message;
  }
}

async function ciptaBilikSuara(tajuk) {
  const d = await api('/api/voice/room', { title: tajuk });
  state.view = 'voice';
  state.voiceRoom = d.room.id;
  suara.bilik = d.room;
  suara.sig = '';
  try { await muatSenaraiSuara(); } catch {}
  renderSemua();
  mulaPollSuara();
  await sambungAudioSuara();
}

async function keluarBilikSuara(hantar = true) {
  const id = state.voiceRoom;
  hentiPollSuara();
  putusAudioSuara();
  state.voiceRoom = '';
  suara.bilik = null;
  suara.sig = '';
  if (hantar && id) {
    try { await api('/api/voice/leave', { room_id: id }); } catch {}
  }
  try { await muatSenaraiSuara(); } catch {}
  renderSemua();
}

async function bukaBilikSuara() {
  state.view = 'voice';
  tutupSideMudah();
  if (state.voiceRoom) mulaPollSuara();
  try { await muatSenaraiSuara(); } catch (e) { $('msg').textContent = e.message; }
  if (state.voiceRoom) {
    try {
      suara.bilik = (await api('/api/voice/room?id=' + encodeURIComponent(state.voiceRoom))).room;
      suara.sig = '';
    } catch (e) {
      $('msg').textContent = e.message;
    }
  }
  renderSemua();
}

async function tindakanSuara(fn) {
  try {
    await fn();
    $('msg').textContent = '';
    if (state.voiceRoom) {
      suara.bilik = (await api('/api/voice/room?id=' + encodeURIComponent(state.voiceRoom))).room;
      suara.sig = '';
      if (suara.bilik?.me) await sambungAudioSuara();
    }
    renderSemua();
  } catch (e) {
    $('msg').textContent = e.message;
  }
}

function butangSuara(label, onclick, kelas = '') {
  const b = el('button', 'mini-btn voice-btn' + (kelas ? ' ' + kelas : ''), label);
  b.type = 'button';
  b.onclick = onclick;
  return b;
}

function renderVoice() {
  $('fabPost').hidden = true;
  if (!bolehKomuniti()) {
    paparGateKomuniti('Bilik suara', 'Bilik Suara', 'Bual suara berkumpulan staf.');
    return;
  }
  if (state.voiceRoom) renderBilikSuara();
  else renderSenaraiBilikSuara();
}

function renderSenaraiBilikSuara() {
  const view = $('view');
  $('kicker').textContent = 'Bual suara';
  $('title').textContent = 'Bilik Suara';
  $('sub').textContent = 'Buka bilik sendiri atau sertai bilik staf lain. Hos mengawal speaker, mic dan kunci bilik.';
  view.className = 'papan-view voice';

  const borang = el('form', 'voice-create');
  const input = el('input', 'voice-create__input');
  input.maxLength = 80;
  input.placeholder = 'Tajuk bilik, cth. Taklimat mingguan guru';
  input.setAttribute('aria-label', 'Tajuk bilik suara');
  input.required = true;
  const btn = el('button', 'btn btn--primary', 'Buka bilik');
  btn.type = 'submit';
  borang.append(input, btn);
  borang.addEventListener('submit', (e) => {
    e.preventDefault();
    const tajuk = input.value.trim();
    if (!tajuk) { input.focus(); return; }
    btn.disabled = true;
    ciptaBilikSuara(tajuk)
      .catch((err) => { $('msg').textContent = err.message; })
      .finally(() => { btn.disabled = false; });
  });

  const senarai = el('div', 'voice-list');
  if (!suara.senarai.length) senarai.append(el('p', 'empty', 'Belum ada bilik suara aktif. Buka yang pertama.'));
  for (const b of suara.senarai) {
    const kad = el('article', 'voice-card');
    const info = el('div', 'voice-card__info');
    info.append(el('h2', 'voice-card__title', b.title));
    info.append(el('p', 'voice-card__meta', `@${b.host.username} · ${b.speakers} speaker · ${b.listeners} pendengar`));
    if (b.locked) info.append(el('span', 'voice-badge voice-badge--lock', '🔒 Dikunci'));
    kad.append(info);
    const buka = el('button', 'btn btn--primary', state.voiceRoom === b.id ? 'Kembali' : 'Sertai');
    buka.type = 'button';
    buka.onclick = () => masukBilikSuara(b.id);
    kad.append(buka);
    senarai.append(kad);
  }

  const muat = el('button', 'mini-btn voice-btn', 'Muat semula');
  muat.type = 'button';
  muat.onclick = async () => {
    try { await muatSenaraiSuara(); renderSemua(); } catch (e) { $('msg').textContent = e.message; }
  };
  view.replaceChildren(borang, senarai, muat);
}

function barisPesertaSuara(p, bilik, isHost) {
  const baris = el('article', 'voice-person');
  baris.append(avatar(p.username, true));
  const info = el('div', 'voice-person__info');
  info.append(el('strong', '', '@' + p.username));
  info.append(el('span', 'voice-person__role', labelSuara(p.role)));
  if (p.hand_raised) info.append(el('span', 'voice-badge voice-badge--hand', '✋ Tangan diangkat'));
  if (p.muted && p.role !== 'listener') info.append(el('span', 'voice-badge voice-badge--mute', '🔇 Senyap'));
  baris.append(info);

  if (isHost && !p.is_host) {
    const tindakan = el('div', 'voice-person__actions');
    if (p.role === 'listener') {
      tindakan.append(butangSuara('Naikkan', () => tindakanSuara(() =>
        api('/api/voice/role', { room_id: bilik.id, user_id: p.user_id, role: 'speaker' }))));
    } else {
      tindakan.append(butangSuara('Turunkan', () => tindakanSuara(() =>
        api('/api/voice/role', { room_id: bilik.id, user_id: p.user_id, role: 'listener' }))));
      tindakan.append(butangSuara(p.muted ? 'Buka mic' : 'Senyapkan', () => tindakanSuara(() =>
        api('/api/voice/mute', { room_id: bilik.id, user_id: p.user_id, muted: !p.muted }))));
    }
    tindakan.append(butangSuara('Keluarkan', () => {
      if (!confirm(`Keluarkan @${p.username} daripada bilik suara?`)) return;
      tindakanSuara(() => api('/api/voice/remove', { room_id: bilik.id, user_id: p.user_id }));
    }, 'mini-btn--danger'));
    baris.append(tindakan);
  }
  return baris;
}

function renderBilikSuara() {
  const view = $('view');
  const bilik = suara.bilik;
  $('kicker').textContent = 'Bual suara';
  $('title').textContent = bilik ? bilik.title : 'Bilik Suara';
  $('sub').textContent = bilik
    ? `Hos @${bilik.host.username} · ${bilik.locked ? 'bilik dikunci' : 'bilik terbuka'} · audio LiveKit.`
    : 'Memuatkan bilik…';
  view.className = 'papan-view voice';
  if (!bilik) {
    view.replaceChildren(el('p', 'empty', 'Memuatkan bilik suara...'));
    return;
  }
  if (bilik.status !== 'live') {
    const box = el('div', 'gate');
    box.append(el('p', 'gate__title', 'Bilik suara telah tamat.'));
    const b = el('button', 'btn btn--primary', 'Kembali ke senarai');
    b.type = 'button';
    b.onclick = () => keluarBilikSuara(false).catch(() => {});
    box.append(b);
    view.replaceChildren(box);
    return;
  }

  const saya = bilik.me;
  const isHost = Boolean(saya && saya.is_host);
  const kepala = el('div', 'voice-head');
  if (bilik.locked) kepala.append(el('span', 'voice-badge voice-badge--lock', '🔒 Bilik dikunci'));
  const status = el('p', 'voice-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = saya
    ? `Anda dalam bilik sebagai ${labelSuara(saya.role)}${saya.muted ? ' · mikrofon disenyapkan' : ''}.`
    : 'Anda belum menyertai bilik ini.';
  kepala.append(status);

  const kawalan = el('div', 'voice-controls');
  if (!saya) {
    const masuk = el('button', 'btn btn--primary', bilik.locked ? 'Bilik dikunci' : 'Sertai bilik');
    masuk.type = 'button';
    masuk.disabled = bilik.locked;
    masuk.onclick = () => masukBilikSuara(bilik.id);
    kawalan.append(masuk);
  } else {
    if (saya.role === 'listener') {
      const tangan = el('button', 'btn btn--ghost', saya.hand_raised ? '✋ Turunkan tangan' : '✋ Angkat tangan');
      tangan.type = 'button';
      tangan.setAttribute('aria-pressed', String(saya.hand_raised));
      tangan.onclick = () => tindakanSuara(() => api('/api/voice/hand', { room_id: bilik.id, raised: !saya.hand_raised }));
      kawalan.append(tangan);
    }
    if (saya.role !== 'listener') {
      const mic = el('button', 'btn btn--ghost', saya.muted ? '🔇 Buka mikrofon' : '🎤 Senyapkan');
      mic.type = 'button';
      mic.setAttribute('aria-pressed', String(saya.muted));
      mic.onclick = () => tindakanSuara(() => api('/api/voice/mute', { room_id: bilik.id, muted: !saya.muted }));
      kawalan.append(mic);
    }
    if (isHost) {
      const kunci = el('button', 'btn btn--ghost', bilik.locked ? '🔓 Buka kunci' : '🔒 Kunci bilik');
      kunci.type = 'button';
      kunci.setAttribute('aria-pressed', String(bilik.locked));
      kunci.onclick = () => tindakanSuara(() => api('/api/voice/lock', { room_id: bilik.id, locked: !bilik.locked }));
      kawalan.append(kunci);
      const tamat = el('button', 'btn btn--ghost voice-btn--danger', '⏹ Tamatkan bilik');
      tamat.type = 'button';
      tamat.onclick = () => {
        if (!confirm('Tamatkan bilik suara untuk semua peserta?')) return;
        (async () => {
          try {
            await api('/api/voice/end', { room_id: bilik.id });
            await keluarBilikSuara(false);
            $('msg').textContent = 'Bilik suara ditamatkan.';
          } catch (e) { $('msg').textContent = e.message; }
        })();
      };
      kawalan.append(tamat);
    }
    const keluar = el('button', 'btn btn--ghost voice-btn--danger', 'Keluar');
    keluar.type = 'button';
    keluar.onclick = () => keluarBilikSuara();
    kawalan.append(keluar);
  }

  const pentas = el('section', 'voice-group');
  pentas.append(el('h2', 'voice-group__title', 'Pentas suara'));
  const atas = bilik.participants.filter((p) => p.role === 'host' || p.role === 'speaker');
  if (!atas.length) pentas.append(el('p', 'empty', 'Belum ada speaker.'));
  for (const p of atas) pentas.append(barisPesertaSuara(p, bilik, isHost));

  const pendengar = bilik.participants.filter((p) => p.role === 'listener');
  const bawah = el('section', 'voice-group');
  bawah.append(el('h2', 'voice-group__title', `Pendengar (${pendengar.length})`));
  if (!pendengar.length) bawah.append(el('p', 'empty', 'Belum ada pendengar.'));
  for (const p of pendengar) bawah.append(barisPesertaSuara(p, bilik, isHost));

  view.replaceChildren(kepala, kawalan, pentas, bawah);
}

function renderDM() {
  $('fabPost').hidden = true;
  if (!bolehKomuniti()) {
    paparGateKomuniti('Mesej peribadi', 'Mesej Peribadi', 'Chat peribadi antara guru.');
    return;
  }
  const view = $('view');
  $('kicker').textContent = 'Mesej peribadi';
  if (!state.dmUser) {
    $('title').textContent = 'Mesej Peribadi';
    $('sub').textContent = 'Pilih perbualan di sebelah atau mulakan mesej baharu.';
    view.className = 'papan-view';
    const box = el('div', 'gate');
    box.append(el('p', 'gate__title', 'Belum ada perbualan dipilih.'));
    const b = el('button', 'btn btn--primary', 'Mesej baharu');
    b.type = 'button';
    b.onclick = bukaDialogAhli;
    box.append(b);
    view.replaceChildren(box);
    return;
  }
  if (!dmData || dmData.other.username !== state.dmUser) {
    $('title').textContent = '@' + state.dmUser;
    $('sub').textContent = 'Mesej peribadi.';
    view.className = 'papan-view';
    view.replaceChildren(el('p', 'empty', 'Perbualan tidak dapat dimuatkan.'));
    return;
  }

  const other = dmData.other;
  $('title').textContent = '@' + other.username;
  $('sub').textContent = `Mesej peribadi · hanya anda dan @${other.username} boleh melihat perbualan ini.`;
  view.className = 'papan-view chat';

  const feed = el('div', 'chat__feed');
  if (!dmData.messages.length) feed.append(el('p', 'empty', `Mulakan perbualan dengan @${other.username}.`));
  for (const m of dmData.messages) {
    const dipadam = Boolean(m.deleted);
    const row = el('div', 'chat__msg' + (m.mine ? ' is-mine' : '') + (dipadam ? ' is-deleted' : ''));
    const bubble = el('div', 'chat__bubble');
    bubble.append(el('span', 'chat__who', m.mine ? 'Anda' : '@' + other.username));
    if (dipadam) {
      bubble.append(el('p', 'chat__body chat__body--dipadam', 'Mesej dipadam'));
    } else {
      if (m.has_media) {
        const audioBox = el('div', 'chat__audio');
        const main = el('button', 'mini-btn', `🎤 Main voice note${m.media_durasi ? ' · ' + m.media_durasi + 's' : ''}`);
        main.type = 'button';
        main.onclick = async () => {
          main.disabled = true;
          try {
            const res = await fetch(API + '/api/dm/media?id=' + encodeURIComponent(m.id), {
              headers: { Authorization: 'Bearer ' + sessionToken },
            });
            if (!res.ok) {
              const out = await res.json().catch(() => ({}));
              throw new Error(out.error || 'Audio tidak dapat dimuatkan');
            }
            const url = URL.createObjectURL(await res.blob());
            const audio = el('audio');
            audio.controls = true;
            audio.src = url;
            audio.onended = () => URL.revokeObjectURL(url);
            audioBox.replaceChildren(audio);
            audio.play().catch(() => {});
          } catch (e) {
            $('msg').textContent = e.message;
            main.disabled = false;
          }
        };
        audioBox.append(main);
        bubble.append(audioBox);
      }
      if (m.body) bubble.append(el('p', 'chat__body', m.body));
      if (m.edited) bubble.append(el('span', 'chat__penanda', '(diedit)'));
      if (m.can_edit || m.can_delete) {
        const tindakan = el('div', 'chat__actions');
        if (m.can_edit) {
          const b = el('button', 'mini-btn', 'Edit');
          b.type = 'button';
          b.onclick = () => bukaDialogEdit('dm', m);
          tindakan.append(b);
        }
        if (m.can_delete) {
          const b = el('button', 'mini-btn mini-btn--danger', 'Padam');
          b.type = 'button';
          b.onclick = () => padamKandungan('dm', m);
          tindakan.append(b);
        }
        bubble.append(tindakan);
      }
    }
    row.append(bubble);
    const t = el('time', 'chat__time', masa(m.created_at));
    t.dateTime = isoMasa(m.created_at);
    row.append(t);
    feed.append(row);
  }

  const form = borangRingkas(
    `Tulis mesej kepada @${other.username}...`,
    (body) => api('/api/dm', { to: other.username, body })
  );
  tambahRakamVoice(form, other.username);

  const adaPanggilan = !['idle', 'tamat'].includes(panggilan.fasa);
  const aktifUntuk = adaPanggilan && panggilan.other === other.username;
  const barPanggilan = el('div', 'chat__callbar');
  const btnPanggil = el('button', 'mini-btn chat__callbtn',
    aktifUntuk ? '📞 Panggilan sedang berjalan'
      : adaPanggilan ? '📞 Panggilan lain sedang berjalan'
        : '📞 Panggil suara');
  btnPanggil.type = 'button';
  btnPanggil.disabled = adaPanggilan;
  btnPanggil.onclick = () => mulaPanggilan(other.username);
  barPanggilan.append(btnPanggil, el('span', 'chat__callhint', 'Panggilan suara 1:1 (LiveKit).'));

  view.replaceChildren(barPanggilan, feed, form);
  feed.scrollTop = feed.scrollHeight;
}

function renderRoom() {
  $('fabPost').hidden = true;
  if (!bolehKomuniti()) {
    paparGateKomuniti('Ruang peribadi', 'Ruang Peribadi', 'Ruang peribadi setiap guru.');
    return;
  }
  const view = $('view');
  $('kicker').textContent = 'Ruang peribadi';
  if (!roomData) {
    $('title').textContent = 'Ruang Peribadi';
    $('sub').textContent = 'Pilih ruang guru di sebelah.';
    view.className = 'papan-view';
    view.replaceChildren(el('p', 'empty', 'Ruang tidak dapat dimuatkan.'));
    return;
  }

  const owner = roomData.owner;
  const sendiri = owner.username === sesi.username;
  $('title').textContent = sendiri ? 'Ruang saya' : 'Ruang @' + owner.username;
  $('sub').textContent = sendiri
    ? 'Ruang peribadi anda. Guru lain boleh melawat dan meninggalkan mesej di sini.'
    : `Ruang peribadi @${owner.username}. Tinggalkan mesej untuk beliau.`;
  view.className = 'papan-view ruang';

  const form = borangRingkas(
    sendiri ? 'Tulis mesej di ruang anda...' : `Tulis mesej di ruang @${owner.username}...`,
    (body) => api('/api/room', { owner: owner.username, body })
  );

  const senarai = el('div', 'ruang__list');
  if (!roomData.posts.length) {
    senarai.append(el('p', 'empty', sendiri
      ? 'Belum ada mesej di ruang anda. Guru lain boleh tinggalkan mesej di sini.'
      : 'Belum ada mesej di ruang ini.'));
  }
  for (const p of roomData.posts) {
    const dipadam = Boolean(p.deleted);
    const artikel = el('article', 'ruang-post' + (dipadam ? ' ruang-post--dipadam' : ''));
    const head = el('header', 'ruang-post__head');
    head.append(avatar(p.author_username, true), el('strong', '', '@' + p.author_username));
    const t = el('time', 'ruang-post__time', masa(p.created_at) + (p.edited ? ' · (diedit)' : ''));
    t.dateTime = isoMasa(p.created_at);
    head.append(t);
    artikel.append(head, el('p', 'ruang-post__body' + (dipadam ? ' ruang-post__body--dipadam' : ''),
      dipadam ? 'Mesej dipadam' : p.body));
    const tindakan = butangTindakan('room', p);
    if (tindakan) {
      const foot = el('div', 'ruang-post__foot');
      foot.append(tindakan);
      artikel.append(foot);
    }
    senarai.append(artikel);
  }
  view.replaceChildren(form, senarai);
}

function renderView() {
  if (state.view === 'dm') renderDM();
  else if (state.view === 'room') renderRoom();
  else if (state.view === 'voice') renderVoice();
  else renderSaluran();
}

function kemasDrawer() {
  const masuk = Boolean(sesi);
  $('drawerUserInfo').textContent = masuk
    ? '@' + sesi.username + (sesi.role === 'admin' ? ' · Admin' : ' · Guru') +
      (sesi.has_password ? ' · Akaun disahkan' : ' · Belum tetapkan kata laluan')
    : (adminKey ? 'Mod admin aktif' : 'Tetamu');
  $('drawerAuth').textContent = masuk ? 'Keluar' : 'Log masuk';
  $('drawerPassword').hidden = !masuk;
  $('drawerSessions').hidden = !masuk;
  $('drawerSound').textContent = 'Bunyi mesej: ' + (bunyiAktif ? 'On' : 'Off');
  if (masuk) $('drawerPassword').textContent = sesi.has_password ? 'Tukar kata laluan' : 'Tetapkan kata laluan';
  const admin = Boolean(boardData?.isAdmin);
  $('drawerSection').hidden = !admin;
  $('drawerManageSection').hidden = !admin;
  $('drawerUser').hidden = !admin;
  $('drawerAdminSessions').hidden = !admin;
}

function renderSemua() {
  renderSide();
  renderView();
  kemasDrawer();
  kemasPantauPanggilan();
}

/* ---------- Kata laluan, log masuk dan urus saluran ---------- */

function kemasKiniSampleLogin() {
  const input = $('loginId');
  const sample = $('loginIdSample');
  if (!input || !sample) return;
  const asas = input.dataset.sample || 'ustaz-namaanda';
  const alt = input.dataset.sampleAlt || 'ustazah-namaanda';
  const prefixAlt = input.dataset.sampleAltPrefix || 'ustazah';
  const nilai = input.value.trim().toLowerCase();
  const contoh = nilai.startsWith(prefixAlt) ? alt : asas;
  input.placeholder = contoh;
  sample.textContent = `Contoh: ${contoh}`;
}

function bukaDialogPassword(forced = false) {
  if (!sesi) return;
  forcedPw = Boolean(forced || !sesi.has_password);
  const ada = Boolean(sesi.has_password);
  $('passwordTitle').textContent = forcedPw ? 'Tetapkan kata laluan anda' : (ada ? 'Tukar kata laluan' : 'Tetapkan kata laluan');
  $('passwordLead').textContent = forcedPw
    ? 'Anda perlu menetapkan kata laluan sendiri sebelum meneruskan. Kata laluan ini akan digunakan untuk log masuk seterusnya.'
    : (ada
      ? 'Masukkan kata laluan baharu pilihan anda. Kata laluan lama tidak lagi sah selepas disimpan.'
      : 'Tetapkan kata laluan sendiri. Selepas ini anda boleh log masuk guna e-mel/username dan kata laluan ini.');
  $('passwordHint').textContent = forcedPw
    ? 'Selepas disimpan, akaun anda disahkan dan semua ciri komuniti dibuka.'
    : 'Minimum 8 aksara. Jangan kongsi kata laluan dengan orang lain.';
  $('passwordClose').hidden = forcedPw;
  $('passwordForm').reset();
  $('passwordMsg').textContent = '';
  if (!$('passwordDialog').open) $('passwordDialog').showModal();
  $('newPassword').focus();
}

async function muatSenaraiPengguna() {
  const list = $('userList');
  list.replaceChildren(el('p', 'empty', 'Memuatkan...'));
  try {
    const d = await api('/api/admin/users');
    list.replaceChildren();
    const users = d.users || [];
    if (!users.length) {
      list.append(el('p', 'empty', 'Belum ada pengguna.'));
      return;
    }
    for (const u of users) {
      const row = el('div', 'user-row');
      row.append(el('strong', '', '@' + u.username));
      row.append(el('span', 'user-row__role', u.role === 'admin' ? 'Admin' : 'Guru'));
      const st = el('span', 'user-status ' + (u.has_password ? 'user-status--ok' : 'user-status--pending'),
        u.has_password ? 'Disahkan' : 'Belum tetapkan');
      if (u.has_password && u.password_updated_at) st.title = 'Kata laluan ditetapkan ' + masa(u.password_updated_at);
      row.append(st);
      list.append(row);
    }
  } catch (e) {
    list.replaceChildren(el('p', 'empty', e.message));
  }
}

function lukisSenaraiSaluran() {
  const list = $('sectionList');
  list.replaceChildren();
  const sections = boardData?.sections || [];
  if (!sections.length) {
    list.append(el('p', 'empty', 'Belum ada saluran.'));
    return;
  }
  for (const s of sections) {
    const row = el('div', 'section-row');
    const inp = el('input');
    inp.value = s.title;
    inp.maxLength = 80;
    inp.setAttribute('aria-label', 'Nama saluran');
    const simpan = el('button', 'mini-btn', 'Simpan');
    simpan.type = 'button';
    simpan.onclick = async () => {
      const tajuk = inp.value.trim();
      if (!tajuk) {
        $('sectionMsg').textContent = 'Nama saluran diperlukan.';
        return;
      }
      try {
        await api('/api/admin/section/rename', { id: s.id, title: tajuk });
        $('sectionMsg').textContent = 'Nama saluran disimpan.';
        await load();
        lukisSenaraiSaluran();
      } catch (e) {
        $('sectionMsg').textContent = e.message;
      }
    };
    const padam = el('button', 'mini-btn mini-btn--danger', 'Padam');
    padam.type = 'button';
    padam.onclick = async () => {
      if (!confirm(`Padam saluran "${s.title}" dan semua post, komen serta gambarnya?`)) return;
      try {
        await api('/api/admin/section/delete', { id: s.id });
        if (state.channel === s.id) state.channel = 'all';
        $('sectionMsg').textContent = 'Saluran dipadam.';
        await load();
        lukisSenaraiSaluran();
      } catch (e) {
        $('sectionMsg').textContent = e.message;
      }
    };
    row.append(inp, simpan, padam);
    list.append(row);
  }
}

function bukaDialogSaluran() {
  $('sectionMsg').textContent = '';
  lukisSenaraiSaluran();
  $('sectionDialog').showModal();
}

/* ---------- Rekod log masuk ---------- */

const LABEL_SESI = {
  aktif: 'Aktif',
  keluar: 'Keluar',
  reset: 'Reset admin',
  luput: 'Luput',
  ditamatkan: 'Ditamatkan',
};

let sesiAdminMode = false;
let sesiData = [];

function tempohSesi(ms) {
  const n = Math.max(0, Number(ms) || 0);
  const min = Math.floor(n / 60000);
  if (min < 1) return '< 1 min';
  if (min < 60) return `${min} min`;
  const jam = Math.floor(min / 60);
  if (jam < 24) return `${jam}j ${min % 60}m`;
  const hari = Math.floor(jam / 24);
  return `${hari}h ${jam % 24}j`;
}

function lukisSenaraiSesi() {
  const list = $('sessionsList');
  const q = sesiAdminMode ? $('sessionsFilter').value.trim().toLowerCase() : '';
  const data = q
    ? sesiData.filter((s) =>
        String(s.username || '').toLowerCase().includes(q) ||
        String(s.name || '').toLowerCase().includes(q))
    : sesiData;

  const aktif = data.filter((s) => s.status === 'aktif').length;
  $('sessionsRingkasan').textContent =
    `Jumlah ${data.length} · Aktif ${aktif} · Tamat ${data.length - aktif}`;

  list.replaceChildren();
  if (!data.length) {
    list.append(el('p', 'empty', q ? 'Tiada sesi sepadan dengan tapisan.' : 'Belum ada rekod sesi.'));
    return;
  }

  for (const s of data) {
    const item = el('article', 'session-item' + (s.is_current ? ' session-item--current' : ''));
    const head = el('div', 'session-item__head');
    head.append(el('strong', '', sesiAdminMode ? '@' + s.username : (s.is_current ? 'Sesi semasa' : 'Sesi')));
    head.append(el('span', 'session-badge session-badge--' + s.status, LABEL_SESI[s.status] || s.status));
    if (sesiAdminMode && s.name) head.append(el('span', 'session-item__meta', s.name));
    item.append(head);

    const akhir = s.revoked_at || s.last_seen_at || s.expires_at || Date.now();
    const labelAkhir = s.revoked_at
      ? 'Tamat: ' + masaPenuh(s.revoked_at)
      : s.status === 'luput'
        ? 'Luput: ' + masaPenuh(s.expires_at)
        : 'Akhir aktif: ' + masaPenuh(s.last_seen_at || s.created_at);

    item.append(el('p', 'session-item__meta',
      'Masuk: ' + masaPenuh(s.created_at) + ' · ' + labelAkhir +
      ' · Tempoh: ' + tempohSesi(akhir - s.created_at)));
    list.append(item);
  }
}

async function muatSesiSenarai() {
  $('sessionsMsg').textContent = '';
  $('sessionsList').replaceChildren(el('p', 'empty', 'Memuatkan…'));
  try {
    const d = sesiAdminMode ? await api('/api/admin/sessions') : await api('/api/auth/sessions');
    sesiData = Array.isArray(d.sessions) ? d.sessions : [];
    lukisSenaraiSesi();
  } catch (e) {
    $('sessionsList').replaceChildren();
    $('sessionsRingkasan').textContent = 'Gagal memuatkan.';
    $('sessionsMsg').textContent = e.message;
  }
}

function bukaDialogSesi(adminMode = false) {
  if (!sesi && !boardData?.isAdmin) {
    $('loginBtn').click();
    return;
  }
  if (adminMode && !boardData?.isAdmin) return;
  sesiAdminMode = adminMode;
  $('sessionsLead').textContent = adminMode
    ? 'Semua sesi staf: masa masuk, akhir aktif, tamat dan tempoh. Tiada alamat IP atau data peranti direkodkan.'
    : 'Sejarah sesi masuk dan keluar untuk akaun anda. Tiada alamat IP atau data peranti direkodkan.';
  $('sessionsFilterWrap').hidden = !adminMode;
  $('sessionsFilter').value = '';
  if (!$('sessionsDialog').open) $('sessionsDialog').showModal();
  muatSesiSenarai();
}

/* ---------- Dialog + Post dan panel pilihan ---------- */

function bukaDialogPost() {
  if (!boardData) return;
  const sections = boardData.sections || [];
  if (!sections.length) {
    $('msg').textContent = boardData.isAdmin
      ? 'Belum ada saluran. Tekan "Tambah section" dahulu.'
      : 'Belum ada saluran untuk dihantar.';
    return;
  }
  $('postMsg').textContent = '';
  $('postBody').value = '';
  $('postImage').value = '';
  $('postPreview').replaceChildren();
  postMediaKey = '';
  $('postPickImage').disabled = false;
  $('postPickImage').textContent = '📷 Gambar';

  const sel = $('postSection');
  sel.replaceChildren();
  for (const s of sections) {
    const o = el('option', '', s.title);
    o.value = s.id;
    sel.append(o);
  }
  const tetap = state.view === 'channel' && state.channel !== 'all' ? state.channel : '';
  if (tetap) sel.value = tetap;
  $('postSectionWrap').hidden = Boolean(tetap);
  $('postDialog').showModal();
  $('postBody').focus();
}

/* ---------- Interaksi ---------- */

$('sideToggle').onclick = () => {
  const buka = !$('papanSide').classList.contains('is-open');
  $('papanSide').classList.toggle('is-open', buka);
  $('sideToggle').setAttribute('aria-expanded', String(buka));
};

$('optionsBtn').onclick = () => {
  kemasDrawer();
  $('optionsDialog').showModal();
};

$('optionsClose').onclick = () => $('optionsDialog').close();

$('drawerAuth').onclick = () => {
  $('optionsDialog').close();
  if (sesi) $('logoutBtn').click();
  else $('loginBtn').click();
};

$('drawerPassword').onclick = () => {
  $('optionsDialog').close();
  bukaDialogPassword();
};

$('drawerSound').onclick = () => {
  bunyiAktif = !bunyiAktif;
  save(localStorage, BUNYI_KEY, bunyiAktif ? '1' : '0');
  $('drawerSound').textContent = 'Bunyi mesej: ' + (bunyiAktif ? 'On' : 'Off');
  if (bunyiAktif) {
    dapatkanAudio();
    mainkanBunyi();
  }
};

$('drawerManageSection').onclick = () => {
  $('optionsDialog').close();
  bukaDialogSaluran();
};

$('drawerWall').onclick = () => {
  $('optionsDialog').close();
  tukarChannel('all');
};

$('drawerDm').onclick = () => {
  $('optionsDialog').close();
  if (sesi && !state.dmUser && threads.length) state.dmUser = threads[0].other.username;
  bukaDM(state.dmUser || '');
};

$('drawerRoom').onclick = () => {
  $('optionsDialog').close();
  bukaRuang('me');
};

$('drawerVoice').onclick = () => {
  $('optionsDialog').close();
  bukaBilikSuara();
};

$('drawerAdminKey').onclick = () => {
  $('optionsDialog').close();
  $('adminBtn').click();
};

$('drawerSection').onclick = () => {
  $('optionsDialog').close();
  $('addSection').click();
};

$('drawerUser').onclick = () => {
  $('optionsDialog').close();
  $('addUser').click();
};

$('drawerSessions').onclick = () => {
  $('optionsDialog').close();
  bukaDialogSesi(false);
};

$('drawerAdminSessions').onclick = () => {
  $('optionsDialog').close();
  bukaDialogSesi(true);
};

$('sessionsRefresh').onclick = muatSesiSenarai;
$('sessionsFilter').oninput = lukisSenaraiSesi;
$('sessionsForm').addEventListener('submit', (e) => e.preventDefault());

function bukaPanduan() {
  if (!$('guideDialog').open) $('guideDialog').showModal();
}

$('loginGuide').onclick = bukaPanduan;
$('drawerGuide').onclick = () => {
  $('optionsDialog').close();
  bukaPanduan();
};
$('guideForm').addEventListener('submit', (e) => e.preventDefault());

$('fabPost').onclick = bukaDialogPost;

$('postPickImage').onclick = () => $('postImage').click();

$('postImage').onchange = async () => {
  const file = $('postImage').files && $('postImage').files[0];
  if (!file) return;
  const btn = $('postPickImage');
  btn.disabled = true;
  btn.textContent = 'Memuat naik...';
  $('postMsg').textContent = '';
  try {
    postMediaKey = await muatNaikGambar(await sediaGambar(file));
    const im = el('img');
    im.src = `${API}/media/${postMediaKey}`;
    im.alt = 'Pratonton gambar';
    const buang = el('button', 'mini-btn mini-btn--danger', 'Buang');
    buang.type = 'button';
    buang.onclick = () => {
      postMediaKey = '';
      $('postPreview').replaceChildren();
    };
    $('postPreview').replaceChildren(im, buang);
  } catch (e) {
    $('postMsg').textContent = e.message;
  } finally {
    btn.disabled = false;
    btn.textContent = '📷 Gambar';
    $('postImage').value = '';
  }
};

$('postForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const sectionId = $('postSection').value;
  const body = $('postBody').value.trim();
  if (!sesi && !$('name').value.trim()) {
    $('postMsg').textContent = 'Isi nama anda di bar atas dahulu.';
    return;
  }
  if (!sectionId) {
    $('postMsg').textContent = 'Pilih saluran.';
    return;
  }
  if (!body) {
    $('postMsg').textContent = 'Tulis sesuatu dahulu.';
    return;
  }
  const btn = e.submitter || $('postForm').querySelector('button[type="submit"]');
  btn.disabled = true;
  (async () => {
    try {
      await api('/api/post', {
        name: $('name').value.trim(),
        guest_id: guest,
        body,
        media_key: postMediaKey,
        section_id: sectionId,
      });
      const lulus = Boolean(adminKey || sesi?.role === 'admin');
      $('postDialog').close();
      $('postBody').value = '';
      postMediaKey = '';
      $('postPreview').replaceChildren();
      await load();
      if (!lulus) $('msg').textContent = 'Post dihantar dan menunggu kelulusan admin.';
    } catch (err) {
      $('postMsg').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  })();
});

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
  const tajuk = prompt('Nama saluran');
  if (tajuk) act(() => api('/api/admin/section', { workspace_id: W, title: tajuk }));
};

$('loginBtn').onclick = () => {
  $('loginDialog').showModal();
  $('loginId').focus();
};

$('loginId').addEventListener('input', kemasKiniSampleLogin);
kemasKiniSampleLogin();

$('logoutBtn').onclick = () => {
  (async () => {
    if (state.voiceRoom) {
      try { await api('/api/voice/leave', { room_id: state.voiceRoom }); } catch {}
    }
    hentiPollSuara();
    putusAudioSuara();
    state.voiceRoom = '';
    suara.bilik = null;
    suara.sig = '';
    suara.senarai = [];
    try { await api('/api/auth/logout', {}); } catch {}
    try { window.google?.accounts?.id?.disableAutoSelect(); } catch {}
    if (panggilan.fasa !== 'idle' || panggilan.room) {
      const other = panggilan.other;
      if (other) hantarIsyarat(other, 'end').catch(() => {});
      tutupPanggilan();
    }
    sessionToken = '';
    save(localStorage, 'papan_session', '');
    sesi = null;
    state.view = 'channel';
    state.dmUser = '';
    state.roomUser = 'me';
    dmData = null;
    roomData = null;
    people = [];
    threads = [];
    kemasUI();
    try { await load(); } catch (e) { $('msg').textContent = e.message; }
  })();
};

$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const btn = e.submitter || $('loginForm').querySelector('button[type="submit"]');
  btn.disabled = true;
  $('loginMsg').textContent = '';
  (async () => {
    try {
      const d = await api('/api/auth/password-login', { identifier: $('loginId').value, password: $('loginPassword').value });
      sessionToken = d.token;
      save(localStorage, 'papan_session', sessionToken);
      sesi = d.user;
      $('loginDialog').close();
      $('loginForm').reset();
      kemasUI();
      await load();
      if (!sesi.has_password) bukaDialogPassword(true);
    } catch (err) {
      $('loginMsg').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  })();
});

function kunciDialogWajib(e) {
  if (forcedPw && $('passwordDialog').open && e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    $('newPassword').focus();
  }
}
document.addEventListener('keydown', kunciDialogWajib, true);
$('passwordDialog').addEventListener('cancel', (e) => {
  if (forcedPw) e.preventDefault();
});
$('passwordDialog').addEventListener('close', () => {
  // Sesetengah pelayar menghantar cancel tidak boleh-batal; buka semula jika masih wajib.
  if (forcedPw && sesi && !sesi.has_password) {
    $('passwordDialog').showModal();
    $('newPassword').focus();
  }
});

$('passwordForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const p1 = $('newPassword').value;
  const p2 = $('confirmPassword').value;
  if (p1.length < 8) {
    $('passwordMsg').textContent = 'Kata laluan mesti sekurang-kurangnya 8 aksara.';
    return;
  }
  if (p1 !== p2) {
    $('passwordMsg').textContent = 'Kata laluan dan pengesahan tidak sepadan.';
    return;
  }
  const btn = e.submitter || $('passwordForm').querySelector('button[type="submit"]');
  btn.disabled = true;
  $('passwordMsg').textContent = '';
  (async () => {
    try {
      const wasForced = forcedPw;
      const d = await api('/api/auth/password', { password: p1 });
      if (sesi) {
        sesi.has_password = Boolean(d.has_password ?? true);
        sesi.must_set_password = false;
      }
      forcedPw = false;
      $('passwordDialog').close();
      $('passwordForm').reset();
      kemasDrawer();
      if (wasForced) {
        $('msg').textContent = 'Kata laluan disimpan. Akaun anda disahkan.';
        await load();
      } else {
        $('msg').textContent = 'Kata laluan disimpan. Log masuk seterusnya boleh guna e-mel/username dan kata laluan anda.';
      }
    } catch (err) {
      if ($('passwordDialog').open) $('passwordMsg').textContent = err.message;
      else $('msg').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  })();
});

$('addUser').onclick = () => {
  $('userMsg').textContent = '';
  $('userResult').hidden = true;
  $('userDialog').showModal();
  muatSenaraiPengguna();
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
      $('resultUser').textContent = '@' + d.user.username;
      $('resultCode').textContent = d.code;
      $('shareWhatsApp').href = pautanKongsiWhatsApp(d.user.username, d.code);
      $('userResult').hidden = false;
      $('userMsg').textContent = '';
      $('userForm').reset();
      muatSenaraiPengguna();
    } catch (err) {
      $('userMsg').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  })();
});

$('editForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!editTarget) return;
  const body = $('editBody').value.trim();
  if (!body) {
    $('editMsg').textContent = 'Mesej tidak boleh kosong.';
    return;
  }
  const btn = e.submitter || $('editForm').querySelector('button[type="submit"]');
  btn.disabled = true;
  $('editMsg').textContent = '';
  (async () => {
    try {
      await api(EDIT_API[editTarget.jenis], { id: editTarget.id, body, guest_id: guest });
      $('editDialog').close();
      await load();
    } catch (err) {
      $('editMsg').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  })();
});
$('editDialog').addEventListener('close', () => { editTarget = null; });

$('peopleForm').addEventListener('submit', (e) => e.preventDefault());
$('sectionForm').addEventListener('submit', (e) => e.preventDefault());
$('peopleSearch').oninput = () => lukisSenaraiAhli($('peopleSearch').value);

$('masaProgramForm').addEventListener('submit', (e) => e.preventDefault());
$('masaProgramDialog').addEventListener('close', () => { programDash.dialogItem = null; });

document.querySelectorAll('[data-close]').forEach((b) => {
  b.onclick = () => b.closest('dialog').close();
});

(async () => {
  await muatSesi();
  kemasUI();
  mulakanGoogle();
  muatProgramPapan();
  try {
    await load();
  } catch (e) {
    $('msg').textContent = 'Gagal memuatkan: ' + e.message;
  }
  if (sesi && !sesi.has_password) bukaDialogPassword(true);
  else if (!sesi && new URLSearchParams(location.search).has('login')) $('loginBtn').click();
})();

/* PWA: daftar service worker menggunakan URL manifest sebagai asas. */
function daftarServiceWorker() {
  const manifest = document.querySelector('link[rel="manifest"]');
  if (!manifest || !('serviceWorker' in navigator)) return;
  const sw = new URL('sw.js', manifest.href);
  const scope = new URL('./', manifest.href);
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(sw, { scope }).catch(() => {});
  });
}
daftarServiceWorker();
